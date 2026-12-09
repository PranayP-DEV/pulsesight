import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActionPlanPanel } from "@/components/ActionPlanPanel";
import { AnomalyFeed } from "@/components/AnomalyFeed";
import { DataInputPanel } from "@/components/DataInputPanel";
import { ForecastChart } from "@/components/ForecastChart";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";
import { computeAnalytics, simulateWhatIf } from "@/lib/analytics";
import { DEMO_DATASETS } from "@/lib/demo-datasets";
import { formatMetricValue } from "@/lib/format";
import { parseTimeSeriesCsv } from "@/lib/parser";
import type { IntelligenceOutput } from "@/lib/schemas";

const FIRST_DEMO = DEMO_DATASETS[0]!;
const SAMPLE_ANALYTICS = computeAnalytics(
  parseTimeSeriesCsv(FIRST_DEMO.csvText),
  14
);

const SAMPLE_INTELLIGENCE: IntelligenceOutput = {
  executiveSummary: "Gateway TLS failure caused a sharp revenue drop on 2026-11-18.",
  crossSourceCorrelations: [
    {
      metricDate: "2026-11-18",
      metricSignal: "CRITICAL drop (value 16400, z=-3.29)",
      qualitativeEvidence: "[2026-11-18] INCIDENT SEV-1: Payment gateway TLS certificate rotation failed.",
      confidence: "high",
      explanation: "TLS timeout directly explains the 1-day checkout drop.",
    },
  ],
  riskForecast: {
    overallRiskScore: 72,
    riskLevel: "high",
    trendDirection: "deteriorating",
    rationale: "Critical anomaly depresses short-term linear trajectory.",
  },
  recommendedActions: [
    {
      priority: "P0",
      title: "Automate TLS certificate pre-flight checks",
      action: "Validate certificate chains in staging before gateway rotation.",
      expectedImpact: "Prevents multi-hour checkout authorization outages.",
      timeframe: "24 hours",
    },
    {
      priority: "P1",
      title: "Configure secondary processor failover",
      action: "Route failed authorizations to backup gateway after 3s timeout.",
      expectedImpact: "Recovers up to 65% of impacted card volume.",
      timeframe: "3 days",
    },
  ],
};

describe("DataInputPanel accessibility", () => {
  it("associates labels with controls, renders 3 demo buttons with aria-pressed, and shows alert on invalid submit", () => {
    const onSubmit = vi.fn();
    const onSelectScenario = vi.fn();

    render(
      <DataInputPanel
        selectedScenarioId={FIRST_DEMO.id}
        datasetName=""
        csvText=""
        unstructuredNotes=""
        horizonDays={14}
        isLoading={false}
        serverError={null}
        onSelectScenario={onSelectScenario}
        onDatasetNameChange={vi.fn()}
        onCsvTextChange={vi.fn()}
        onNotesChange={vi.fn()}
        onHorizonChange={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByLabelText(/Dataset Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Forecast Horizon/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Upload CSV File/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Quantitative Time-Series CSV/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Unstructured Operational Logs/i)).toBeInTheDocument();

    const demoButtons = DEMO_DATASETS.map((d) =>
      screen.getByRole("button", { name: new RegExp(d.name, "i") })
    );
    expect(demoButtons).toHaveLength(3);
    expect(demoButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(demoButtons[1]).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(demoButtons[1]!);
    expect(onSelectScenario).toHaveBeenCalledWith(DEMO_DATASETS[1]);

    // Trigger invalid form submission (empty datasetName & csvText)
    fireEvent.click(
      screen.getByRole("button", { name: /Run Intelligence Engine/i })
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Dataset name is required/i
    );
    expect(screen.getByLabelText(/Dataset Name/i)).toHaveAttribute(
      "aria-invalid",
      "true"
    );
  });
});

describe("ForecastChart accessibility & table toggle", () => {
  it("renders accessible SVG and toggles to semantic HTML table with caption and column headers", () => {
    const simulated = simulateWhatIf(SAMPLE_ANALYTICS.forecast, 10);

    const { container } = render(
      <ForecastChart
        analytics={SAMPLE_ANALYTICS}
        simulatedForecast={simulated}
        improvementPercent={10}
        unit="USD"
      />
    );

    const chartSvg = screen.getByRole("img", {
      name: /Time-series and 14-day forecast chart/i,
    });
    expect(chartSvg).toBeInTheDocument();
    expect(container.querySelector("svg title")).not.toBeNull();
    expect(container.querySelector("svg desc")).not.toBeNull();

    const toggleBtn = screen.getByRole("button", { name: /Data Table View/i });
    expect(toggleBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-pressed", "true");

    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();
    expect(container.querySelector("table caption")).not.toBeNull();
    const colHeaders = container.querySelectorAll('th[scope="col"]');
    expect(colHeaders.length).toBe(5);
  });
});

describe("WhatIfSimulator accessibility", () => {
  it("exposes slider ARIA attributes, preset buttons, and aria-live summary", () => {
    const onChange = vi.fn();
    const simulated = simulateWhatIf(SAMPLE_ANALYTICS.forecast, 15);

    const { container } = render(
      <WhatIfSimulator
        baselineForecast={SAMPLE_ANALYTICS.forecast}
        simulatedForecast={simulated}
        improvementPercent={15}
        onImprovementChange={onChange}
        unit="USD"
      />
    );

    const slider = screen.getByRole("slider", {
      name: /Intervention Impact Adjustment/i,
    });
    expect(slider).toHaveAttribute("aria-valuemin", "-30");
    expect(slider).toHaveAttribute("aria-valuemax", "40");
    expect(slider).toHaveAttribute("aria-valuenow", "15");
    expect(slider).toHaveAttribute("aria-valuetext", "+15% forecast adjustment");

    const presetBtn = screen.getByRole("button", { name: "+30%" });
    fireEvent.click(presetBtn);
    expect(onChange).toHaveBeenCalledWith(30);

    const plus20Btn = screen.getByRole("button", { name: "+20%" });
    fireEvent.click(plus20Btn);
    expect(onChange).toHaveBeenCalledWith(20);

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).not.toBeNull();
    expect(liveRegion).toHaveTextContent(/\+15%/);
  });

  it("updates projected end value cleanly when clicking a What-If preset button in stateful wrapper", () => {
    const baseline = SAMPLE_ANALYTICS.forecast;
    const baseEnd = baseline[baseline.length - 1]!.predicted;
    const sim20 = simulateWhatIf(baseline, 20);
    const simEnd20 = sim20[sim20.length - 1]!.predicted;

    const { rerender } = render(
      <WhatIfSimulator
        baselineForecast={baseline}
        simulatedForecast={baseline}
        improvementPercent={0}
        onImprovementChange={vi.fn()}
        unit="USD"
      />
    );
    expect(screen.getByText(formatMetricValue(baseEnd, "USD"))).toBeInTheDocument();

    rerender(
      <WhatIfSimulator
        baselineForecast={baseline}
        simulatedForecast={sim20}
        improvementPercent={20}
        onImprovementChange={vi.fn()}
        unit="USD"
      />
    );
    expect(screen.getByText(formatMetricValue(simEnd20, "USD"))).toBeInTheDocument();
  });
});

describe("AnomalyFeed & ActionPlanPanel accessibility", () => {
  it("renders anomaly cards with linked clues and handles empty state", () => {
    const { rerender } = render(
      <AnomalyFeed
        anomalies={SAMPLE_ANALYTICS.anomalies}
        correlations={SAMPLE_INTELLIGENCE.crossSourceCorrelations}
        unit="USD"
      />
    );

    expect(screen.getByText("2026-11-18")).toBeInTheDocument();
    expect(screen.getByText(/TLS timeout directly explains/i)).toBeInTheDocument();

    rerender(<AnomalyFeed anomalies={[]} correlations={[]} unit="USD" />);
    expect(
      screen.getByText(/No statistical anomalies detected/i)
    ).toBeInTheDocument();
  });

  it("renders provenance badge and accessible progressbar confidence meters", () => {
    render(
      <ActionPlanPanel
        intelligence={SAMPLE_INTELLIGENCE}
        mode="gemini"
        cached={true}
      />
    );

    expect(screen.getByText("Gemini AI")).toBeInTheDocument();
    expect(screen.getByText("Cache: HIT")).toBeInTheDocument();

    const bars = screen.getAllByRole("progressbar");
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveAttribute("aria-valuenow", "92");
    expect(bars[0]).toHaveAttribute("aria-valuemin", "0");
    expect(bars[0]).toHaveAttribute("aria-valuemax", "100");
  });
});
