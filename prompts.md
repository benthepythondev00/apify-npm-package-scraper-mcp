# Ready-to-run prompts for npm Package Scraper MCP

Copy and paste these prompts into Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, or ChatGPT once the MCP server is connected.

## 1. Dependency and license due diligence

```text
Use audit_npm_dependencies on ["express", "zod", "fastify", "pino"] with allowedLicenses ["MIT", "ISC", "Apache-2.0"] and maxDependencies 30. Flag any package with single-maintainer risk or missing TypeScript types.
```

## 2. Compare competing libraries in a category

```text
Use search_npm_packages with scrapeMode "keyword", keyword "validation", sortBy "popularity", and maxResults 10. Then fetch full details for the top 5 packages with get_npm_package_details and compare weekly downloads, dependency counts, and TypeScript support.
```

## 3. Audit all packages by a maintainer

```text
Use search_npm_packages with scrapeMode "author", author "sindresorhus", maxResults 25, and summarize_npm_ecosystem to report top keywords, quality scores, and download concentration.
```

## 4. Ecosystem market snapshot

```text
Use summarize_npm_ecosystem with scrapeMode "search", searchQuery "graphql", sortBy "quality", maxResults 20, and summarize the top packages, license distribution, and TypeScript coverage.
```
