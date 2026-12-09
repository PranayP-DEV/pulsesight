export interface DemoDataset {
  id: string;
  name: string;
  description: string;
  metricLabel: string;
  unit: string;
  horizonDays: number;
  csvText: string;
  unstructuredNotes: string;
}

export const DEMO_DATASETS: readonly DemoDataset[] = [
  {
    id: "ecommerce-revenue-shock",
    name: "E-Commerce Revenue Shock",
    description:
      "25 days of checkout revenue paired with payment gateway and campaign incident logs.",
    metricLabel: "Daily Revenue (USD)",
    unit: "USD",
    horizonDays: 14,
    csvText: `date,value,category
2026-11-01,48200,checkout
2026-11-02,49100,checkout
2026-11-03,47850,checkout
2026-11-04,50100,checkout
2026-11-05,49600,checkout
2026-11-06,51200,checkout
2026-11-07,52400,checkout
2026-11-08,48900,checkout
2026-11-09,49750,checkout
2026-11-10,50400,checkout
2026-11-11,51100,checkout
2026-11-12,49800,checkout
2026-11-13,50600,checkout
2026-11-14,51900,checkout
2026-11-15,50300,checkout
2026-11-16,49900,checkout
2026-11-17,50800,checkout
2026-11-18,16400,checkout
2026-11-19,29500,checkout
2026-11-20,46800,checkout
2026-11-21,49200,checkout
2026-11-22,51500,checkout
2026-11-23,53100,checkout
2026-11-24,74200,promo
2026-11-25,52900,checkout`,
    unstructuredNotes: `[2026-11-12] OPS: Routine CDN cache invalidation completed with zero checkout impact.
[2026-11-18] INCIDENT SEV-1: Payment gateway TLS certificate rotation failed at 08:15 UTC; 68% of card authorizations timed out for 9 hours.
[2026-11-19] INCIDENT FOLLOW-UP: Rollback completed at 03:30 UTC, but mobile Apple Pay token refresh lagged through morning traffic.
[2026-11-21] SUPPORT: Abandoned cart recovery emails sent to 1,420 affected shoppers.
[2026-11-24] MARKETING: Early VIP Black Friday flash bundle launched at 00:00 UTC driving 2.1x average order volume.`,
  },
  {
    id: "saas-churn-surge",
    name: "SaaS Churn Surge",
    description:
      "25 days of daily account churn percentage paired with release notes and support escalations.",
    metricLabel: "Daily Churn Rate (%)",
    unit: "%",
    horizonDays: 14,
    csvText: `date,value,category
2026-11-01,1.9,subscription
2026-11-02,2.0,subscription
2026-11-03,1.8,subscription
2026-11-04,2.1,subscription
2026-11-05,1.9,subscription
2026-11-06,2.0,subscription
2026-11-07,1.7,subscription
2026-11-08,1.9,subscription
2026-11-09,2.2,subscription
2026-11-10,2.0,subscription
2026-11-11,1.8,subscription
2026-11-12,2.1,subscription
2026-11-13,2.0,subscription
2026-11-14,6.4,billing
2026-11-15,4.8,billing
2026-11-16,2.5,subscription
2026-11-17,2.2,subscription
2026-11-18,2.1,subscription
2026-11-19,1.9,subscription
2026-11-20,2.0,subscription
2026-11-21,1.8,subscription
2026-11-22,1.9,subscription
2026-11-23,2.0,subscription
2026-11-24,1.8,subscription
2026-11-25,1.9,subscription`,
    unstructuredNotes: `[2026-11-09] PRODUCT: Minor UI refresh shipped to workspace settings page.
[2026-11-14] RELEASE v4.2.0: Billing webhook refactor triggered duplicate invoice retries and broke SAML SSO login for 42 mid-market tenants.
[2026-11-15] SUPPORT: Ticket queue hit 4.5x normal volume; 19 teams canceled auto-renewal before SSO patch deployed at 17:40 UTC.
[2026-11-17] CS TEAM: Proactive account credits issued to impacted billing contacts; renewal sentiment stabilizing.`,
  },
  {
    id: "logistics-delay-cascade",
    name: "Logistics Delay Cascade",
    description:
      "25 days of average fulfillment delay hours paired with hub maintenance and carrier dispatches.",
    metricLabel: "Avg Fulfillment Delay (hrs)",
    unit: "hrs",
    horizonDays: 14,
    csvText: `date,value,category
2026-11-01,4.1,midwest-hub
2026-11-02,4.3,midwest-hub
2026-11-03,3.9,midwest-hub
2026-11-04,4.2,midwest-hub
2026-11-05,4.0,midwest-hub
2026-11-06,4.4,midwest-hub
2026-11-07,4.1,midwest-hub
2026-11-08,3.8,midwest-hub
2026-11-09,4.2,midwest-hub
2026-11-10,4.3,midwest-hub
2026-11-11,4.5,midwest-hub
2026-11-12,16.2,midwest-hub
2026-11-13,11.8,carrier-reroute
2026-11-14,6.4,carrier-reroute
2026-11-15,4.6,midwest-hub
2026-11-16,4.2,midwest-hub
2026-11-17,4.0,midwest-hub
2026-11-18,4.1,midwest-hub
2026-11-19,3.9,midwest-hub
2026-11-20,4.2,midwest-hub
2026-11-21,4.0,midwest-hub
2026-11-22,4.3,midwest-hub
2026-11-23,4.1,midwest-hub
2026-11-24,4.2,midwest-hub
2026-11-25,4.0,midwest-hub`,
    unstructuredNotes: `[2026-11-06] WAREHOUSE: Standard conveyor belt tensioning completed during overnight window.
[2026-11-12] HUB ALERT: Midwest Hub primary automated sorter PLC fault halted parcel scanning for 11 hours; 3,800 orders missed linehaul cutoff.
[2026-11-13] DISPATCH: Overflow freight rerouted to East Hub; regional winter storm slowed secondary carrier handoffs.
[2026-11-15] OPS: Sorter PLC module replaced and overnight backlog cleared.`,
  },
];
