import { fixtureResponse } from "./fixture-responses.ts";
import { installOfflineNetwork } from "./offline-network.ts";

// Override local .env credentials before Astro loads them.
process.env.PUBLIC_ANTHROPIC_API_KEY = "offline-fixture-key";
process.env.PUBLIC_PERPLEXITY_API_KEY = "offline-fixture-key";
process.env.PUBLIC_CACHE_AI_RESPONSE = "true";
process.env.ASTRO_TELEMETRY_DISABLED = "1";
installOfflineNetwork(fixtureResponse);
