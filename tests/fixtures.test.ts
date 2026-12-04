import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fetchAnthropicAnalysis } from "../src/lib/analysisClient.ts";
import { buildAnalysisPrompt } from "../src/lib/analysisPrompt.ts";
import { fixtureResponse } from "../scripts/fixture-responses.ts";
import { citation, goods, history, items, report, responseModel } from "./fixtures/site.ts";

test("fixture responses cover configuration and all regional histories", async () => {
  const config = await fixtureResponse(new Request("https://data.priceofgoods.com/goods.json"));
  assert.deepEqual(await config?.json(), goods);
  for (const item of items) {
    for (const region of ["national", "northeast", "midwest", "south", "west"]) {
      const response = await fixtureResponse(new Request(`https://data.priceofgoods.com/${region}/${item.dataKey}.json`));
      assert.deepEqual(await response?.json(), history(item.dataKey, region));
    }
  }
});

test("fixture analysis exercises SDK parsing, citations, and provider-reported model", async () => {
  for (const item of items) {
    const prompt = buildAnalysisPrompt(item, history(item.dataKey, "national").data, "2026-11-08");
    const result = await fetchAnthropicAnalysis(prompt, {
      apiKey: "offline-fixture-key",
      maxRetries: 0,
      logger: { info: () => {} },
      fetch: async (input, init) => {
        const response = await fixtureResponse(new Request(input, init));
        assert.ok(response);
        return response;
      },
    });
    assert.equal(result.markdown, report(item.name));
    assert.equal(result.usage?.model, responseModel);
    assert.deepEqual(result.citations, [{ url: citation.url, title: citation.title, text: citation.cited_text }]);
  }
});

for (const code of [
  'await fetch("https://api.perplexity.ai/chat/completions").catch(() => {});',
  'await fetch("https://data.priceofgoods.com/national/unknown.json").catch(() => {});',
  'await fetch("https://data.priceofgoods.com/goods.json?unexpected=1").catch(() => {});',
  'await fetch("https://api.anthropic.com/v1/messages", { method: "POST", body: "{}" }).catch(() => {});',
]) {
  test(`fixture mode rejects unrecognized requests: ${code}`, () => {
    const result = spawnSync(process.execPath, [
      "--import", new URL("../scripts/register-fixtures.ts", import.meta.url).href,
      "--input-type=module", "--eval", code,
    ], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /Offline network guard/);
  });
}

test("fixtures require the explicit preloader, not an environment flag", () => {
  const result = spawnSync(process.execPath, [
    "--import", new URL("../scripts/register-offline.ts", import.meta.url).href,
    "--input-type=module", "--eval",
    'await fetch("https://data.priceofgoods.com/goods.json").catch(() => {});',
  ], { encoding: "utf8", timeout: 10000, env: { ...process.env, BUILD_FIXTURES: "true" } });
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stderr);
});
