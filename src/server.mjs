#!/usr/bin/env node
/**
 * Zero-dependency MIT-licensed MCP stdio server for:
 * npm Package Scraper - Downloads & Dependencies on Apify.
 *
 * Actor URL: https://apify.com/benthepythondev/npm-package-scraper
 * Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/npm-package-scraper
 * Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~npm-package-scraper/run-sync-get-dataset-items
 */

import readline from "node:readline";
import { fileURLToPath } from "node:url";

export const SERVER_NAME = "apify-npm-package-scraper-mcp";
export const SERVER_VERSION = "1.0.0";
export const PROTOCOL_VERSION = "2025-06-18";
export const ACTOR_SLUG = "benthepythondev~npm-package-scraper";
export const ACTOR_URL = "https://apify.com/benthepythondev/npm-package-scraper";
export const HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/npm-package-scraper";
export const APIFY_SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR_SLUG}/run-sync-get-dataset-items`;

export const MAX_RESULTS = 1000;
export const VALID_SEARCH_MODES = ["popular", "search", "keyword", "author"];
export const VALID_SORT_BY = ["popularity", "quality", "maintenance", "optimal"];
export const PERMISSIVE_LICENSES = ["MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "0BSD", "Unlicense"];

const TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const SPEND_CAP_PROPERTY = {
  maxTotalChargeUsd: {
    type: "number",
    minimum: 0.01,
    maximum: 100,
    description: "Optional Apify run spend cap in USD passed as query parameter maxTotalChargeUsd.",
  },
};

export const TOOLS = [
  {
    name: "search_npm_packages",
    title: "Search npm Packages by Query, Keyword, Maintainer, or Popularity",
    description:
      "Search the public npm registry via benthepythondev/npm-package-scraper on Apify using popular, search, keyword, or author mode. Returns structured package metadata, maintainers, links, downloads, and npm quality/popularity/maintenance scores.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        scrapeMode: {
          type: "string",
          enum: VALID_SEARCH_MODES,
          default: "search",
          description: "Search mode: search, keyword, author, or popular.",
        },
        searchQuery: {
          type: "string",
          description: "Search term required when scrapeMode is 'search' (for example 'graphql' or 'validation').",
        },
        keyword: {
          type: "string",
          description: "Package keyword/tag required when scrapeMode is 'keyword' (for example 'cli' or 'testing').",
        },
        author: {
          type: "string",
          description: "npm maintainer username required when scrapeMode is 'author' (for example 'sindresorhus').",
        },
        sortBy: {
          type: "string",
          enum: VALID_SORT_BY,
          default: "popularity",
          description: "Sort order: popularity, quality, maintenance, or optimal.",
        },
        maxResults: {
          type: "integer",
          minimum: 1,
          maximum: MAX_RESULTS,
          default: 20,
          description: "Maximum packages to return (1 to 1000).",
        },
        ...SPEND_CAP_PROPERTY,
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_npm_package_details",
    title: "Fetch Full npm Package Details, Downloads & Dependencies",
    description:
      "Fetch exact npm packages in details mode via Apify. Accepts up to 1,000 package names (including scoped packages such as @types/node) and returns weekly/monthly downloads, dependency and devDependency lists, license, TypeScript has_types flag, Node engine version, maintainers, and timestamps.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      required: ["packageNames"],
      properties: {
        packageNames: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_RESULTS,
          description: "List of exact npm package names (for example ['express', 'zod', '@types/node']).",
        },
        ...SPEND_CAP_PROPERTY,
      },
      additionalProperties: false,
    },
  },
  {
    name: "audit_npm_dependencies",
    title: "Audit npm Packages for License, Dependency Count, Types & Bus Factor",
    description:
      "Fetch full package details for a list of npm packages and evaluate supply-chain hygiene: license compliance against allowedLicenses, dependency count ceiling, TypeScript types flag, single-maintainer risk, and weekly/monthly download volume.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      required: ["packageNames"],
      properties: {
        packageNames: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_RESULTS,
          description: "List of npm package names to audit in details mode.",
        },
        allowedLicenses: {
          type: "array",
          items: { type: "string" },
          description: "Optional list of allowed SPDX license strings (defaults to common permissive licenses).",
        },
        maxDependencies: {
          type: "integer",
          minimum: 0,
          maximum: 500,
          default: 50,
          description: "Flag packages whose direct dependency count exceeds this threshold.",
        },
        requireTypes: {
          type: "boolean",
          default: false,
          description: "When true, flag packages where has_types is false.",
        },
        ...SPEND_CAP_PROPERTY,
      },
      additionalProperties: false,
    },
  },
  {
    name: "summarize_npm_ecosystem",
    title: "Summarize npm Package Ecosystem, Downloads, Licenses & Maintainers",
    description:
      "Fetch npm packages by exact packageNames or search/keyword/author/popular mode and aggregate total weekly and monthly downloads, TypeScript coverage, license distribution, average dependency count, top keywords, top maintainers, and top packages.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        packageNames: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_RESULTS,
          description: "Optional exact package names. When provided, runs in details mode.",
        },
        scrapeMode: {
          type: "string",
          enum: VALID_SEARCH_MODES,
          default: "search",
          description: "Search mode used when packageNames is omitted.",
        },
        searchQuery: { type: "string", default: "typescript" },
        keyword: { type: "string" },
        author: { type: "string" },
        sortBy: { type: "string", enum: VALID_SORT_BY, default: "popularity" },
        maxResults: { type: "integer", minimum: 1, maximum: MAX_RESULTS, default: 20 },
        ...SPEND_CAP_PROPERTY,
      },
      additionalProperties: false,
    },
  },
];

function clampInt(value, minVal, maxVal, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") throw new Error(`Expected an integer, got boolean ${JSON.stringify(value)}`);
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Expected an integer, got ${JSON.stringify(value)}`);
  const i = Math.trunc(n);
  if (i < minVal || i > maxVal) throw new Error(`Value ${i} out of range [${minVal}, ${maxVal}]`);
  return i;
}

export function normalizePackageNames(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error("packageNames must be a non-empty array of npm package names");
  }
  if (raw.length > MAX_RESULTS) {
    throw new Error(`packageNames supports at most ${MAX_RESULTS} entries per call`);
  }
  const cleaned = raw.map((item) => String(item ?? "").trim()).filter(Boolean);
  if (cleaned.length === 0) {
    throw new Error("packageNames must contain at least one non-empty package name");
  }
  return cleaned;
}

export function buildSearchPayload(args = {}) {
  const scrapeMode = String(args.scrapeMode ?? "search").trim().toLowerCase();
  if (!VALID_SEARCH_MODES.includes(scrapeMode)) {
    throw new Error(`scrapeMode must be one of: ${VALID_SEARCH_MODES.join(", ")}`);
  }
  const sortBy = String(args.sortBy ?? "popularity").trim().toLowerCase();
  if (!VALID_SORT_BY.includes(sortBy)) {
    throw new Error(`sortBy must be one of: ${VALID_SORT_BY.join(", ")}`);
  }
  const maxResults = clampInt(args.maxResults, 1, MAX_RESULTS, 20);
  const payload = { scrapeMode, sortBy, maxResults };

  if (scrapeMode === "search") {
    const searchQuery = String(args.searchQuery ?? "").trim();
    if (!searchQuery) throw new Error("searchQuery is required when scrapeMode is 'search'");
    payload.searchQuery = searchQuery;
  } else if (scrapeMode === "keyword") {
    const keyword = String(args.keyword ?? "").trim();
    if (!keyword) throw new Error("keyword is required when scrapeMode is 'keyword'");
    payload.keyword = keyword;
  } else if (scrapeMode === "author") {
    const author = String(args.author ?? "").trim();
    if (!author) throw new Error("author is required when scrapeMode is 'author'");
    payload.author = author;
  }
  return payload;
}

export function buildDetailsPayload(args = {}) {
  const packageNames = normalizePackageNames(args.packageNames);
  return {
    scrapeMode: "details",
    packageNames,
    maxResults: packageNames.length,
  };
}

export function buildApifyUrl(maxTotalChargeUsd) {
  const params = new URLSearchParams({ clean: "true", format: "json" });
  if (maxTotalChargeUsd !== undefined && maxTotalChargeUsd !== null && maxTotalChargeUsd !== "") {
    const cap = Number(maxTotalChargeUsd);
    if (!Number.isFinite(cap) || cap < 0.01 || cap > 100) {
      throw new Error("maxTotalChargeUsd must be between 0.01 and 100");
    }
    params.set("maxTotalChargeUsd", String(cap));
  }
  return `${APIFY_SYNC_URL}?${params.toString()}`;
}

export async function callApifyActor(payload, options = {}) {
  const token = (options.token ?? process.env.APIFY_TOKEN ?? "").trim();
  if (!token) {
    throw new Error(
      "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
    );
  }
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const url = buildApifyUrl(options.maxTotalChargeUsd);
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Apify API error HTTP ${response.status}: ${text.slice(0, 300)}`);
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("Unexpected Apify dataset response: expected JSON array");
  return parsed.filter((row) => row && typeof row === "object" && row.name && row.status !== "no_results");
}

export function auditPackages(rows, args = {}) {
  const allowedList =
    Array.isArray(args.allowedLicenses) && args.allowedLicenses.length > 0
      ? args.allowedLicenses.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
      : PERMISSIVE_LICENSES.map((x) => x.toLowerCase());
  const allowedSet = new Set(allowedList);
  const maxDependencies = clampInt(args.maxDependencies, 0, 500, 50);
  const requireTypes = Boolean(args.requireTypes);

  const audited = rows.map((row) => {
    const deps = Array.isArray(row.dependencies) ? row.dependencies : [];
    const devDeps = Array.isArray(row.dev_dependencies) ? row.dev_dependencies : [];
    const maintainers = Array.isArray(row.maintainers) ? row.maintainers : [];
    const license = row.license ? String(row.license).trim() : null;
    const licenseAllowed = Boolean(license && allowedSet.has(license.toLowerCase()));
    const hasTypes = Boolean(row.has_types);
    const singleMaintainerRisk = maintainers.length <= 1;

    const flags = [];
    if (!license) flags.push("missing_license");
    else if (!licenseAllowed) flags.push("disallowed_license");
    if (deps.length > maxDependencies) flags.push("exceeds_max_dependencies");
    if (requireTypes && !hasTypes) flags.push("missing_typescript_types");
    if (singleMaintainerRisk) flags.push("single_maintainer_risk");

    return {
      name: row.name,
      version: row.version ?? null,
      license,
      license_allowed: licenseAllowed,
      dependency_count: deps.length,
      dev_dependency_count: devDeps.length,
      has_types: hasTypes,
      maintainer_count: maintainers.length,
      single_maintainer_risk: singleMaintainerRisk,
      downloads_weekly: Number(row.downloads_weekly ?? 0),
      downloads_monthly: Number(row.downloads_monthly ?? 0),
      node_version: row.node_version ?? null,
      npm_url: row.npm_url ?? `https://www.npmjs.com/package/${row.name}`,
      flags,
      passed: flags.length === 0,
    };
  });

  return {
    actor: ACTOR_URL,
    totalAudited: audited.length,
    passedCount: audited.filter((p) => p.passed).length,
    flaggedCount: audited.filter((p) => !p.passed).length,
    packages: audited,
  };
}

export function summarizeEcosystem(rows, query = {}) {
  let totalWeeklyDownloads = 0;
  let totalMonthlyDownloads = 0;
  let totalDependencies = 0;
  let withTypesCount = 0;
  let missingLicenseCount = 0;

  const licenses = new Map();
  const keywords = new Map();
  const maintainers = new Map();

  for (const row of rows) {
    totalWeeklyDownloads += Number(row.downloads_weekly ?? 0);
    totalMonthlyDownloads += Number(row.downloads_monthly ?? 0);
    const deps = Array.isArray(row.dependencies) ? row.dependencies : [];
    totalDependencies += deps.length;
    if (row.has_types) withTypesCount += 1;

    if (row.license) {
      const lic = String(row.license).trim();
      licenses.set(lic, (licenses.get(lic) ?? 0) + 1);
    } else {
      missingLicenseCount += 1;
      licenses.set("None", (licenses.get("None") ?? 0) + 1);
    }

    if (Array.isArray(row.keywords)) {
      for (const kw of row.keywords) {
        const key = String(kw ?? "").trim().toLowerCase();
        if (key) keywords.set(key, (keywords.get(key) ?? 0) + 1);
      }
    }

    if (Array.isArray(row.maintainers)) {
      for (const m of row.maintainers) {
        const key = String(m ?? "").trim().toLowerCase();
        if (key) maintainers.set(key, (maintainers.get(key) ?? 0) + 1);
      }
    }
  }

  const sortEntries = (map, limit = 15) =>
    Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit)
      .map(([name, value]) => ({ name, value }));

  const topPackages = [...rows]
    .sort((a, b) => {
      const dlDiff = Number(b.downloads_weekly ?? 0) - Number(a.downloads_weekly ?? 0);
      if (dlDiff !== 0) return dlDiff;
      return Number(b.score_final ?? 0) - Number(a.score_final ?? 0);
    })
    .slice(0, 10)
    .map((r) => ({
      name: r.name,
      version: r.version ?? null,
      npm_url: r.npm_url ?? null,
      downloads_weekly: Number(r.downloads_weekly ?? 0),
      downloads_monthly: Number(r.downloads_monthly ?? 0),
      dependency_count: Array.isArray(r.dependencies) ? r.dependencies.length : 0,
      license: r.license ?? null,
      has_types: Boolean(r.has_types),
      score_final: r.score_final ?? null,
    }));

  return {
    actor: ACTOR_URL,
    query,
    totalPackages: rows.length,
    totalWeeklyDownloads,
    totalMonthlyDownloads,
    avgDependencies: rows.length > 0 ? Number((totalDependencies / rows.length).toFixed(2)) : 0,
    withTypesCount,
    missingLicenseCount,
    licenses: sortEntries(licenses),
    topKeywords: sortEntries(keywords, 20),
    topMaintainers: sortEntries(maintainers, 15),
    topPackages,
  };
}

export async function handleToolCall(name, args = {}, options = {}) {
  if (name === "search_npm_packages") {
    const payload = buildSearchPayload(args);
    const packages = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: packages.length, packages };
  }
  if (name === "get_npm_package_details") {
    const payload = buildDetailsPayload(args);
    const packages = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: packages.length, packages };
  }
  if (name === "audit_npm_dependencies") {
    const payload = buildDetailsPayload(args);
    const raw = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { query: payload, ...auditPackages(raw, args) };
  }
  if (name === "summarize_npm_ecosystem") {
    const useDetails = Array.isArray(args.packageNames) && args.packageNames.length > 0;
    const payload = useDetails ? buildDetailsPayload(args) : buildSearchPayload(args);
    const raw = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return summarizeEcosystem(raw, payload);
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleRpcMessage(msg, options = {}) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" } };
  }
  if (msg.id === undefined) return null;
  try {
    if (msg.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        },
      };
    }
    if (msg.method === "ping") return { jsonrpc: "2.0", id: msg.id, result: {} };
    if (msg.method === "tools/list") return { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
    if (msg.method === "tools/call") {
      const data = await handleToolCall(msg.params?.name, msg.params?.arguments ?? {}, options);
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        },
      };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
  } catch (err) {
    if (msg.method === "tools/call") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true },
      };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: err.message } };
  }
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"
      );
      return;
    }
    const response = await handleRpcMessage(parsed);
    if (response !== null) process.stdout.write(JSON.stringify(response) + "\n");
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startStdioServer();
}
