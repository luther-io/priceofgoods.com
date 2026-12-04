import { Socket } from "node:net";

export type FixtureResponse = (request: Request) => Response | undefined | Promise<Response | undefined>;

/** Block transport access and retain failures even when application fallbacks catch them. */
export function installOfflineNetwork(respond?: FixtureResponse): void {
  const violations: string[] = [];
  const block = (description: string): never => {
    const message = `Offline network guard: unexpected ${description}`;
    violations.push(message);
    throw new Error(message);
  };

  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const description = `${request.method} ${url.origin}${url.pathname}`;
    let response: Response | undefined;
    try {
      response = await respond?.(request);
    } catch {
      return block(`invalid fixture request: ${description}`);
    }
    if (response) return response;
    return block(description);
  };

  Socket.prototype.connect = function (): never {
    return block("socket connection");
  };

  process.on("exit", () => {
    if (violations.length === 0) return;
    console.error(violations.join("\n"));
    process.exitCode = 1;
  });
}
