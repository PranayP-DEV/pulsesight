import { describe, expect, it } from "vitest";
import {
  CsvParseError,
  parseRfc4180Rows,
  parseTimeSeriesCsv,
  sanitizeCsvCell,
} from "@/lib/parser";

describe("sanitizeCsvCell", () => {
  it("neutralizes spreadsheet formula triggers (=, +, -, @, tab, CR)", () => {
    expect(sanitizeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeCsvCell("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvCell("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(sanitizeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(sanitizeCsvCell("\r=1+1")).toBe("'\r=1+1");
    expect(sanitizeCsvCell("  =1+1")).toBe("'  =1+1");
  });

  it("leaves safe strings and empty strings untouched", () => {
    expect(sanitizeCsvCell("")).toBe("");
    expect(sanitizeCsvCell("checkout")).toBe("checkout");
    expect(sanitizeCsvCell("2026-11-01")).toBe("2026-11-01");
  });
});

describe("parseRfc4180Rows", () => {
  it("handles BOM, CRLF/LF line endings, quoted commas, and escaped quotes", () => {
    const csv =
      '\uFEFFdate,value,category\r\n2026-11-01,100,"checkout, mobile"\n2026-11-02,120,"tier ""A"""\r\n';
    const rows = parseRfc4180Rows(csv);
    expect(rows).toEqual([
      ["date", "value", "category"],
      ["2026-11-01", "100", "checkout, mobile"],
      ["2026-11-02", "120", 'tier "A"'],
    ]);
  });

  it("throws CsvParseError on unterminated quoted field", () => {
    expect(() => parseRfc4180Rows('date,value\n2026-11-01,"unclosed')).toThrow(
      CsvParseError
    );
  });

  it("throws CsvParseError on unexpected quote inside unquoted field", () => {
    expect(() => parseRfc4180Rows('date,value\n2026-11-01,12"3')).toThrow(
      CsvParseError
    );
  });
});

describe("parseTimeSeriesCsv", () => {
  it("parses valid RFC-4180 CSV with category column and negative numbers", () => {
    const csv = [
      "date,value,category",
      '2026-11-01,105.5,"ops, west"',
      "2026-11-02,-12.25,refund",
      "2026-11-03,98,ops",
    ].join("\r\n");

    const parsed = parseTimeSeriesCsv(csv);
    expect(parsed).toEqual([
      { date: "2026-11-01", value: 105.5, category: "ops, west" },
      { date: "2026-11-02", value: -12.25, category: "refund" },
      { date: "2026-11-03", value: 98, category: "ops" },
    ]);
  });

  it("sanitizes formula injection in category text cells", () => {
    const csv = [
      "date,value,category",
      '2026-11-01,10,"=HYPERLINK(""http://evil"")"',
      "2026-11-02,20,+CMD",
      "2026-11-03,30,@SUM(1)",
    ].join("\n");

    const parsed = parseTimeSeriesCsv(csv);
    expect(parsed[0]?.category).toBe('\'=HYPERLINK("http://evil")');
    expect(parsed[1]?.category).toBe("'+CMD");
    expect(parsed[2]?.category).toBe("'@SUM(1)");
  });

  it("rejects empty input, missing columns, non-numeric values, invalid dates, and <3 rows", () => {
    expect(() => parseTimeSeriesCsv("")).toThrow(CsvParseError);
    expect(() =>
      parseTimeSeriesCsv("time,amount\n2026-11-01,10\n2026-11-02,20\n2026-11-03,30")
    ).toThrow(CsvParseError);
    expect(() =>
      parseTimeSeriesCsv("date,value\n2026-11-01,abc\n2026-11-02,20\n2026-11-03,30")
    ).toThrow(CsvParseError);
    expect(() =>
      parseTimeSeriesCsv("date,value\nnot-a-date,10\n2026-11-02,20\n2026-11-03,30")
    ).toThrow(CsvParseError);
    expect(() =>
      parseTimeSeriesCsv("date,value\n,10\n2026-11-02,20\n2026-11-03,30")
    ).toThrow(CsvParseError);
    expect(() =>
      parseTimeSeriesCsv("date,value\n2026-11-01,10\n2026-11-02,20")
    ).toThrow(CsvParseError);
  });
});
