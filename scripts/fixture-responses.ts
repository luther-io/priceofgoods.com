import assert from "node:assert/strict";
import { citation, goods, history, items, report, responseModel } from "../tests/fixtures/site.ts";

export async function fixtureResponse(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (url.search) return;
  if (url.origin === "https://data.priceofgoods.com" && request.method === "GET") {
    if (url.pathname === "/goods.json") return Response.json(goods);
    const match = url.pathname.match(/^\/(national|northeast|midwest|south|west)\/([a-z]+)\.json$/);
    if (match) return Response.json(history(match[2], match[1]));
  }
  if (url.href === "https://api.anthropic.com/v1/messages" && request.method === "POST") {
    const body = await request.json();
    assert.equal(body.messages.length, 1);
    assert.equal(body.messages[0].role, "user");
    const input = JSON.parse(body.messages[0].content);
    assert.ok(items.some((item) => item.name === input.name));
    return Response.json({
      id: `msg_fixture_${input.name.toLowerCase()}`,
      type: "message",
      role: "assistant",
      model: responseModel,
      content: [{
        type: "text",
        text: report(input.name),
        citations: [{ type: "web_search_result_location", ...citation, encrypted_index: "fixture-index" }],
      }],
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: {
        input_tokens: 100, output_tokens: 100,
        cache_creation_input_tokens: 0, cache_read_input_tokens: 0,
        server_tool_use: { web_search_requests: 0 },
      },
    });
  }
}
