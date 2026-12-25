# npm Package Scraper MCP Wrapper Kit for Apify (MIT)

npm Package Scraper MCP is an open-source, MIT-licensed Model Context Protocol (MCP) stdio wrapper and hosted MCP configuration kit for the [npm Package Scraper - Downloads & Dependencies](https://apify.com/benthepythondev/npm-package-scraper) Actor on Apify. It connects Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, and OpenAI Agents SDK to structured npm registry data (weekly and monthly downloads, dependencies, devDependencies, licenses, TypeScript types flags, maintainers, and npm quality scores) in one synchronous call.

- **Runtimes:** Zero-dependency Node.js (`>= 18`, `src/server.mjs`) and Python (`>= 3.10`, `python/npm_package_scraper_apify_mcp.py`)
- **Apify Actor:** [benthepythondev/npm-package-scraper](https://apify.com/benthepythondev/npm-package-scraper) (Actor ID `qiYwY5j3NVU9NUXrD`, build `1.0.12`, 568+ total runs)
- **Hosted Apify MCP:** `https://mcp.apify.com/?actors=benthepythondev/npm-package-scraper` (tool `benthepythondev--npm-package-scraper`)
- **REST Endpoint:** `POST https://api.apify.com/v2/acts/benthepythondev~npm-package-scraper/run-sync-get-dataset-items?clean=true&format=json`
- **Companion templates:** [n8n and Make.com workflow templates](https://github.com/benthepythondev00/apify-npm-package-scraper-n8n-make-templates)
- **License:** MIT (`LICENSE`)
- **Author:** [benthepythondev00](https://github.com/benthepythondev00)
- **Last verified:** 2026-12-25 (live Apify build `1.0.12` runs `QO8AdsMUtKCUQT2lU` and `9nCahb38fcLspYLOT`, datasets `DhucFLYcNL4G62P5x` and `HPZBRWJAPh8D0hV7N`)

## Why use this instead of stitching three npm APIs by hand?

| Requirement | DIY npm API Scripts | npm Package Scraper on Apify |
|---|---|---|
| Multi-endpoint assembly | Separate calls to `registry.npmjs.org`, `/-/v1/search`, and `api.npmjs.org/downloads/point/last-week` + `last-month` | Single synchronous call returns 27 flat fields per package across search, keyword, author, popular, and details modes |
| Dependency & license auditing | Manual `dist-tags.latest` version lookup, `dependencies` / `devDependencies` extraction, and `types`/`typings` detection | Built-in `details` mode plus `audit_npm_dependencies` tool checking license compliance, dependency ceiling, TypeScript types, and single-maintainer bus factor |
| Pagination & batching | Manual `from`/`size` pagination loops and rate-limit sleeps | Up to 1,000 packages per run with automatic pagination and normalized JSON rows |
| Ecosystem aggregation | Custom scripts to summarize downloads, licenses, and maintainers | Built-in `summarize_npm_ecosystem` tool returning total weekly/monthly downloads, TypeScript coverage, license breakdown, and top maintainers |
| Spend predictability | Unmanaged cloud compute and maintenance | Transparent Apify pay-per-event pricing ($0.002/package on Free, down to $0.0016/package on Gold) with optional `maxTotalChargeUsd` cap |

This project is an independent open-source wrapper and is not affiliated with, endorsed by, or sponsored by npm, Inc. or GitHub, Inc. It reads publicly available npm registry data only.

## What tools does this MCP server provide?

All four tools are read-only (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: true`).

| Tool | Purpose | Key arguments |
|---|---|---|
| `search_npm_packages` | Search npm packages using `search`, `keyword`, `author`, or `popular` mode | `scrapeMode`, `searchQuery`, `keyword`, `author`, `sortBy`, `maxResults`, `maxTotalChargeUsd` |
| `get_npm_package_details` | Fetch exact packages in `details` mode with weekly/monthly downloads, dependencies, license, Node version, and `has_types` | `packageNames`, `maxTotalChargeUsd` |
| `audit_npm_dependencies` | Audit a package list for license allowlist compliance, dependency count ceiling, TypeScript types, and single-maintainer risk | `packageNames`, `allowedLicenses`, `maxDependencies`, `requireTypes`, `maxTotalChargeUsd` |
| `summarize_npm_ecosystem` | Aggregate weekly/monthly downloads, average dependencies, TypeScript coverage, license counts, top keywords, and top maintainers | `packageNames` or `scrapeMode` + query/keyword/author, `sortBy`, `maxResults`, `maxTotalChargeUsd` |

## Quick start (2 minutes)

1. Get your Apify API token from [Apify Console Integrations](https://console.apify.com/settings/integrations) and inspect the Actor on [Apify Store](https://apify.com/benthepythondev/npm-package-scraper).
2. Clone this repository (no `npm install` or `pip install` needed):

```bash
git clone https://github.com/benthepythondev00/apify-npm-package-scraper-mcp.git
cd apify-npm-package-scraper-mcp
```

3. Run the offline test suite to verify both runtimes:

```bash
node --test tests/test_wrapper.mjs
python3 -m unittest discover -s tests -p "test_*.py" -v
```

4. Add the server to your MCP client using the copy-paste configs below, or connect directly to Hosted Apify MCP without cloning.

## Copy-paste MCP client configs

Ready-to-use config files live in `configs/`.

### Hosted Apify MCP (Streamable HTTP, no local clone)

```json
{
  "mcpServers": {
    "apify-npm-package-scraper": {
      "url": "https://mcp.apify.com/?actors=benthepythondev/npm-package-scraper",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Desktop (`configs/claude-desktop.json`)

```json
{
  "mcpServers": {
    "apify-npm-package-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-npm-package-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Code (`configs/claude-code.md`)

```bash
claude mcp add apify-npm-package-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-npm-package-scraper-mcp/src/server.mjs"
```

### Cursor (`configs/cursor.mcp.json`) and Windsurf (`configs/windsurf.mcp.json`)

```json
{
  "mcpServers": {
    "apify-npm-package-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-npm-package-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### VS Code (`configs/vscode.mcp.json`)

Copy `configs/vscode.mcp.json` into `.vscode/mcp.json`. VS Code prompts for `APIFY_TOKEN` securely instead of storing it in plaintext.

### Codex CLI (`configs/codex-cli.toml`)

```toml
[mcp_servers.apify-npm-package-scraper]
command = "node"
args = ["/ABSOLUTE/PATH/TO/apify-npm-package-scraper-mcp/src/server.mjs"]

[mcp_servers.apify-npm-package-scraper.env]
APIFY_TOKEN = "YOUR_APIFY_TOKEN"
```

### Python runtime alternative

Replace `"command": "node"` and `"src/server.mjs"` with `"command": "python3"` and `"python/npm_package_scraper_apify_mcp.py"` in any config above. Both runtimes expose the exact same four MCP tools and JSON-RPC 2.0 interface.

### OpenAI Responses API and Agents SDK

- Remote MCP config: `configs/chatgpt-responses-api.json`
- Python Agents SDK stdio script: `configs/openai-agents-sdk.py`
- Ready-to-run prompts: `prompts.md`

## Live sample output (verified 2026-12-25)

Three verbatim live rows from Apify build `1.0.12` runs `QO8AdsMUtKCUQT2lU` (dataset `DhucFLYcNL4G62P5x`, details mode `["express", "zod"]`) and `9nCahb38fcLspYLOT` (dataset `HPZBRWJAPh8D0hV7N`, search mode `lodash`) are committed in `examples/live-sample-packages.json`.

Details-mode request payload:

```json
{
  "scrapeMode": "details",
  "packageNames": ["express", "zod"],
  "maxResults": 2
}
```

Excerpt from `zod` (run `QO8AdsMUtKCUQT2lU`, 27 fields):

```json
{
  "name": "zod",
  "version": "4.6.7",
  "description": "TypeScript-first schema declaration and validation library with static type inference",
  "keywords": ["typescript", "schema", "validation", "type", "inference"],
  "author_name": "Colin McDonnell",
  "maintainers": ["colinhacks"],
  "license": "MIT",
  "homepage": "https://zod.dev",
  "repository_url": "https://github.com/colinhacks/zod",
  "npm_url": "https://www.npmjs.com/package/zod",
  "downloads_weekly": 492505422,
  "downloads_monthly": 2066457022,
  "dependencies": [],
  "dev_dependencies": [],
  "has_types": true
}
```

## Apify pay-per-event pricing

Verified from [npm Package Scraper on Apify](https://apify.com/benthepythondev/npm-package-scraper) on 2026-12-25:

| Apify Plan | Per Package Result (`apify-default-dataset-item`) | Per 1,000 Packages | Run Start (`apify-actor-start`, per GB) |
|---|---|---|---|
| Free | $0.002 | $2.00 | $0.00005 |
| Bronze | $0.0018 | $1.80 | $0.000045 |
| Silver | $0.0017 | $1.70 | $0.0000425 |
| Gold | $0.0016 | $1.60 | $0.00004 |

## Frequently asked questions

### What is the difference between search modes and details mode?
Search modes (`search`, `keyword`, `author`, `popular`) query the npm search API and return fast ranked matches with `score_final`, `score_quality`, `score_popularity`, and `score_maintenance`. Use `get_npm_package_details` or `audit_npm_dependencies` (`scrapeMode: "details"`) when you need full `dependencies`, `dev_dependencies`, `license`, `downloads_weekly`, `downloads_monthly`, `node_version`, and `has_types`.

### Do I need an npm account or token?
No. Only `APIFY_TOKEN` is required. The Actor reads public npm registry, search, and downloads endpoints.

### Is there an n8n or Make.com template?
Yes. See the companion MIT-licensed workflow template repository: [benthepythondev00/apify-npm-package-scraper-n8n-make-templates](https://github.com/benthepythondev00/apify-npm-package-scraper-n8n-make-templates).
