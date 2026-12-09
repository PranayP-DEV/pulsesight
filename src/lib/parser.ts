export interface ParsedCsvRow {
  date: string;
  value: number;
  category?: string;
}

export class CsvParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvParseError";
  }
}

const FORMULA_TRIGGER_PATTERN = /^(?:[=+\-@\t\r]| +[=+\-@])/;
const MIN_CSV_DATA_ROWS = 3;

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) for cells starting
 * with =, +, -, @, tab, or carriage return.
 */
export function sanitizeCsvCell(cell: string): string {
  if (cell.length === 0) {
    return cell;
  }
  return FORMULA_TRIGGER_PATTERN.test(cell) ? `'${cell}` : cell;
}

/**
 * Parses RFC-4180 compliant CSV text into raw string rows without external dependencies.
 */
export function parseRfc4180Rows(csvText: string): string[][] {
  const input = csvText.startsWith("\uFEFF") ? csvText.slice(1) : csvText;
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;
  let fieldStarted = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === undefined) {
      break;
    }

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += char;
      }
      continue;
    }

    if (char === '"' && !fieldStarted) {
      inQuotes = true;
      fieldStarted = true;
      continue;
    }

    if (char === '"' && fieldStarted) {
      throw new CsvParseError("Unexpected quote inside unquoted CSV field.");
    }

    if (char === ",") {
      currentRow.push(currentField);
      currentField = "";
      fieldStarted = false;
      continue;
    }

    if (char === "\r" || char === "\n") {
      if (char === "\r" && input[i + 1] === "\n") {
        i += 1;
      }
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
      fieldStarted = false;
      continue;
    }

    currentField += char;
    fieldStarted = true;
  }

  if (inQuotes) {
    throw new CsvParseError("Unterminated quoted field in CSV input.");
  }

  if (fieldStarted || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.trim() !== "")) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Parses time-series CSV (`date,value,category?`) and sanitizes string cells.
 */
export function parseTimeSeriesCsv(csvText: string): ParsedCsvRow[] {
  const rawRows = parseRfc4180Rows(csvText);
  const headerRow = rawRows[0];
  if (!headerRow) {
    throw new CsvParseError("CSV input is empty.");
  }

  const normalizedHeaders = headerRow.map((h) => h.trim().toLowerCase());
  const dateIdx = normalizedHeaders.indexOf("date");
  const valueIdx = normalizedHeaders.indexOf("value");
  const categoryIdx = normalizedHeaders.indexOf("category");

  if (dateIdx === -1 || valueIdx === -1) {
    throw new CsvParseError(
      'CSV header must include "date" and "value" columns.'
    );
  }

  const dataRows: ParsedCsvRow[] = [];

  for (let rowIdx = 1; rowIdx < rawRows.length; rowIdx += 1) {
    const row = rawRows[rowIdx];
    if (!row) {
      continue;
    }

    const rawDate = row[dateIdx]?.trim() ?? "";
    const rawValue = row[valueIdx]?.trim() ?? "";

    if (!rawDate) {
      throw new CsvParseError(`Row ${rowIdx + 1} is missing a date value.`);
    }

    if (!Number.isFinite(Date.parse(rawDate))) {
      throw new CsvParseError(
        `Row ${rowIdx + 1} has an invalid date value: "${rawDate}".`
      );
    }

    const numericValue = Number(rawValue);
    if (!rawValue || !Number.isFinite(numericValue)) {
      throw new CsvParseError(
        `Row ${rowIdx + 1} has an invalid numeric value: "${rawValue}".`
      );
    }

    const rawCategory =
      categoryIdx !== -1 ? row[categoryIdx]?.trim() ?? "" : "";

    const parsedRow: ParsedCsvRow = {
      date: sanitizeCsvCell(rawDate),
      value: numericValue,
    };

    if (rawCategory) {
      parsedRow.category = sanitizeCsvCell(rawCategory);
    }

    dataRows.push(parsedRow);
  }

  if (dataRows.length < MIN_CSV_DATA_ROWS) {
    throw new CsvParseError(
      "At least 3 valid data rows are required for statistical analysis."
    );
  }

  return dataRows;
}
