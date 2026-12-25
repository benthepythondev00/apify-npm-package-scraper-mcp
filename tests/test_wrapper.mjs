import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  ACTOR_URL,
  PROTOCOL_VERSION,
  SERVER_NAME,
  TOOLS,
  auditPackages,
  buildApifyUrl,
  buildDetailsPayload,
  buildSearchPayload,
  handleRpcMessage,
  summarizeEcosystem,
} from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_PATH = path.resolve(__dirname, "../examples/live-sample-packages.json");
const SAMPLE_ROWS = JSON.parse(fs.readFileSync(SAMPLE_PATH, "utf-8"));

function mockFetch(rows = SAMPLE_ROWS) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(rows),
    };
  };
  return { fetchImpl, calls };
}

test("initialize and tools/list return four read-only tools", async () => {
  const init = await handleRpcMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion, PROTOCOL_VERSION);
  assert.equal(init.result.serverInfo.name, SERVER_NAME);

  const listed = await handleRpcMessage({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  assert.equal(listed.result.tools.length, 4);
  assert.deepEqual(
    listed.result.tools.map((t) => t.name),
    [
      "search_npm_packages",
      "get_npm_package_details",
      "audit_npm_dependencies",
      "summarize_npm_ecosystem",
    ]
  );
  for (const tool of TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
  }
});

test("buildSearchPayload and buildDetailsPayload validate inputs and bounds", () => {
  const search = buildSearchPayload({ scrapeMode: "search", searchQuery: "graphql", sortBy: "quality", maxResults: 25 });
  assert.deepEqual(search, {
    scrapeMode: "search",
    searchQuery: "graphql",
    sortBy: "quality",
    maxResults: 25,
  });

  const kw = buildSearchPayload({ scrapeMode: "keyword", keyword: "cli", maxResults: 10 });
  assert.equal(kw.keyword, "cli");

  const author = buildSearchPayload({ scrapeMode: "author", author: "sindresorhus", maxResults: 15 });
  assert.equal(author.author, "sindresorhus");

  const pop = buildSearchPayload({ scrapeMode: "popular", maxResults: 5 });
  assert.equal(pop.scrapeMode, "popular");

  const details = buildDetailsPayload({ packageNames: ["express", "zod", "@types/node"] });
  assert.deepEqual(details, {
    scrapeMode: "details",
    packageNames: ["express", "zod", "@types/node"],
    maxResults: 3,
  });

  assert.throws(() => buildSearchPayload({ scrapeMode: "search", searchQuery: "   " }), /searchQuery/);
  assert.throws(() => buildSearchPayload({ scrapeMode: "keyword" }), /keyword/);
  assert.throws(() => buildSearchPayload({ scrapeMode: "author" }), /author/);
  assert.throws(() => buildSearchPayload({ sortBy: "invalid" }), /sortBy/);
  assert.throws(() => buildDetailsPayload({ packageNames: [] }), /non-empty/);
  assert.match(buildApifyUrl(0.25), /maxTotalChargeUsd=0\.25/);
});

test("audit_npm_dependencies evaluates licenses, dependency count, types, and bus factor", async () => {
  const { fetchImpl, calls } = mockFetch();
  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "audit_npm_dependencies",
        arguments: {
          packageNames: ["express", "zod"],
          allowedLicenses: ["MIT"],
          maxDependencies: 20,
          requireTypes: true,
          maxTotalChargeUsd: 0.2,
        },
      },
    },
    { token: "test-token", fetchImpl }
  );
  assert.equal(resp.result.isError, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.scrapeMode, "details");
  assert.match(calls[0].url, /maxTotalChargeUsd=0\.2/);
  const data = resp.result.structuredContent;
  assert.equal(data.totalAudited, 3);
  const byName = Object.fromEntries(data.packages.map((p) => [p.name, p]));
  assert.equal(byName.express.dependency_count, 28);
  assert.ok(byName.express.flags.includes("exceeds_max_dependencies"));
  assert.ok(byName.express.flags.includes("missing_typescript_types"));
  assert.equal(byName.zod.has_types, true);
  assert.ok(byName.zod.flags.includes("single_maintainer_risk"));
  assert.ok(byName.lodash.flags.includes("missing_license"));

  const lenient = auditPackages([SAMPLE_ROWS[0]], { maxDependencies: 50, requireTypes: false });
  assert.equal(lenient.passedCount, 1);
});

test("summarize_npm_ecosystem aggregates live sample packages", () => {
  const summary = summarizeEcosystem(SAMPLE_ROWS, { scrapeMode: "details" });
  assert.equal(summary.actor, ACTOR_URL);
  assert.equal(summary.totalPackages, 3);
  assert.equal(summary.totalWeeklyDownloads, 214709236 + 492505422);
  assert.equal(summary.totalMonthlyDownloads, 943020618 + 2066457022);
  assert.equal(summary.withTypesCount, 1);
  assert.equal(summary.missingLicenseCount, 1);
  assert.equal(summary.licenses[0].name, "MIT");
  assert.equal(summary.licenses[0].value, 2);
  assert.equal(summary.topPackages[0].name, "zod");
});

test("tools/call returns isError when APIFY_TOKEN is missing", async () => {
  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "search_npm_packages", arguments: { scrapeMode: "search", searchQuery: "express" } },
    },
    { token: "" }
  );
  assert.equal(resp.result.isError, true);
  assert.match(resp.result.content[0].text, /APIFY_TOKEN/);
});
