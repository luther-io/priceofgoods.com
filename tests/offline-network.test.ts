import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const register = new URL("../scripts/register-offline.ts", import.meta.url).href;

const probes = {
  fetch: 'await fetch("https://api.anthropic.com/v1/messages").catch(() => {});',
  http: 'try { (await import("node:http")).get("http://example.invalid"); } catch {}',
  https: 'try { (await import("node:https")).get("https://api.perplexity.ai"); } catch {}',
  tls: 'try { (await import("node:tls")).connect(443, "api.anthropic.com"); } catch {}',
  socket: 'try { (await import("node:net")).connect(443, "api.anthropic.com"); } catch {}',
};

for (const [name, code] of Object.entries(probes)) {
  test(`offline guard fails caught ${name} requests, even with an explicit successful exit`, () => {
    const result = spawnSync(process.execPath, [
      "--import", register, "--input-type=module", "--eval", `${code}\nprocess.exit(0);`,
    ], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /Offline network guard: unexpected/);
  });
}

test("a caught network attempt fails the actual Node test runner", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "offline-test-runner-"));
  try {
    const file = path.join(directory, "unexpected-network.test.mjs");
    await writeFile(file, `import { test } from "node:test";
test("caught network error", async () => {
  await fetch("https://api.anthropic.com/v1/messages").catch(() => {});
});`);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, ["--import", register, "--test", file], {
      encoding: "utf8", timeout: 10000, env,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /Offline network guard/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("offline guard allows injected SDK mocks without opening a connection", () => {
  const result = spawnSync(process.execPath, [
    "--import", register, "--input-type=module", "--eval",
    `const { default: Anthropic } = await import("@anthropic-ai/sdk");
const client = new Anthropic({ apiKey: "mock", fetch: async () => Response.json({
  id: "msg_mock", type: "message", role: "assistant", model: "mock",
  content: [{ type: "text", text: "Mock report" }], stop_reason: "end_turn",
  stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 },
}) });
await client.messages.create({ model: "mock", max_tokens: 10, messages: [{ role: "user", content: "Test" }] });`,
  ], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
});
