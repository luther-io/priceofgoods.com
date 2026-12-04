import type { BlsObservation } from "../../src/lib/analysisPrompt.ts";
import type { GoodsConfig } from "../../src/lib/types.ts";

// Synthetic prices and reports for build verification, not published BLS observations.
export const goods: GoodsConfig = {
  categories: {
    groceries: {
      name: "Groceries",
      items: {
        eggs: {
          name: "Eggs", dataKey: "eggs", unit: "dozen", icon: "🥚",
          bgColor: "#fef3c7", lineColor: "#d97706",
          seriesId: { national: "APU0000708111" },
        },
        apples: {
          name: "Apples", dataKey: "apples", unit: "pound", icon: "🍎",
          bgColor: "#fee2e2", lineColor: "#dc2626",
          seriesId: { national: "APU0000711111" },
        },
      },
    },
    utilities: {
      name: "Utilities",
      items: {
        electricity: {
          name: "Electricity", dataKey: "electricity", unit: "kWh", icon: "⚡",
          bgColor: "#dbeafe", lineColor: "#2563eb",
          seriesId: { national: "APU000072610" },
        },
      },
    },
  },
};

export const items = Object.values(goods.categories).flatMap((category) => Object.values(category.items));
export const regions = ["national", "northeast", "midwest", "south", "west"];
export const prices: Record<string, number[]> = {
  eggs: [2.5, 2.4, 2.3, 3.5],
  apples: [1.9, 1.8, 1.7, 1.6],
  electricity: [0.183, 0.181, 0.179, 0.172],
};

interface FixtureObservation extends BlsObservation {
  periodName: string;
  calculations: {
    net_changes: Record<string, string>;
    pct_changes: Record<string, string>;
  };
}

export function history(itemKey: string, region: string): { data: FixtureObservation[] } {
  const values = prices[itemKey];
  const regionIndex = regions.indexOf(region);
  if (!values || regionIndex === -1) throw new Error("Unknown fixture history");
  const periods = [
    ["2026", "M09", "September"],
    ["2026", "M08", "August"],
    ["2026", "M06", "June"],
    ["2025", "M09", "September"],
  ];
  return {
    data: periods.map(([year, period, periodName], index) => {
      const value = values[index] * (1 + regionIndex * 0.02);
      const previous = values[index + 1];
      return {
        year, period, periodName, value: value.toFixed(3),
        footnotes: index === 0 ? [{ code: "P", text: "Synthetic preliminary fixture" }] : [],
        calculations: {
          net_changes: { "1": previous ? ((values[index] - previous) * (1 + regionIndex * 0.02)).toFixed(3) : "0" },
          pct_changes: { "1": previous ? ((values[index] / previous - 1) * 100).toFixed(3) : "0" },
        },
      };
    }),
  };
}

export const responseModel = "claude-opus-5";
export const citation = {
  url: "https://www.bls.gov/fixture-source",
  title: "Offline fixture source",
  cited_text: "Synthetic source passage retained in the rendered citations.",
};

export function report(name: string): string {
  const item = items.find((candidate) => candidate.name === name);
  if (!item) throw new Error("Unknown fixture report");
  return `# ${name} Price Analysis - September 2026

## Summary

Offline fixture report for ${name}. The synthetic national price is $${prices[item.dataKey][0].toFixed(3)} per ${item.unit}.

## Price Trends

The supplied monthly history contains both recent and year-earlier observations. Regional prices differ from the national average.

## Possible Drivers

This fixture provides no evidence for a causal explanation.

## Limitations

These are synthetic test observations, not live market research. Missing months remain unavailable.`;
}
