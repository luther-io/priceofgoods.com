import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { citation, goods, items, prices, responseModel } from "./fixtures/site.ts";
import { slugify } from "../src/lib/stringUtilities.js";
import { analysisModelName } from "../src/lib/analysisModel.ts";

const directory = path.resolve("dist-fixtures");

test("fixture build includes every configured page and social preview", async () => {
  const slugs = [
    ...Object.values(goods.categories).map((category) => slugify(category.name)),
    ...items.map((item) => slugify(item.name)),
  ];
  await readFile(path.join(directory, "index.html"));
  await readFile(path.join(directory, "about", "index.html"));
  for (const slug of slugs) await readFile(path.join(directory, slug, "index.html"));
  const entries = await readdir(directory, { recursive: true });
  assert.equal(entries.filter((entry) => entry.endsWith(".html")).length, slugs.length + 2);
  assert.equal(entries.filter((entry) => entry.endsWith(".png")).length, slugs.length + 1);
});

test("fixture item pages render successful reports, source passages, prices, and returned models", async () => {
  for (const item of items) {
    const html = await readFile(path.join(directory, slugify(item.name), "index.html"), "utf8");
    assert.ok(html.includes(`Offline fixture report for ${item.name}`), item.name);
    for (const heading of ["Summary", "Price Trends", "Possible Drivers", "Limitations"]) {
      assert.ok(html.includes(`>${heading}</h2>`), `${item.name}: ${heading}`);
    }
    assert.ok(html.includes(citation.url), item.name);
    assert.ok(html.includes(citation.title), item.name);
    assert.ok(html.includes(citation.cited_text), item.name);
    assert.ok(html.includes(analysisModelName(responseModel)), item.name);
    assert.ok(html.includes(`$${prices[item.dataKey][0].toFixed(2)}`), item.name);
    assert.ok(!html.includes("Price analysis data is currently unavailable"), item.name);
    assert.ok(!html.includes("offline-fixture-key"), item.name);
  }
});
