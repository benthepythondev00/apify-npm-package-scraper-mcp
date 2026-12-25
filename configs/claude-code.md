# Claude Code setup for npm Package Scraper MCP

## Option 1: Hosted Apify MCP (Streamable HTTP, no local clone)

```bash
claude mcp add --transport http apify-npm-package-scraper \
  "https://mcp.apify.com/?actors=benthepythondev/npm-package-scraper" \
  --header "Authorization: Bearer YOUR_APIFY_TOKEN"
```

## Option 2: Local Node.js stdio wrapper

```bash
claude mcp add apify-npm-package-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-npm-package-scraper-mcp/src/server.mjs"
```

## Option 3: Local Python stdio wrapper

```bash
claude mcp add apify-npm-package-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- python3 "/ABSOLUTE/PATH/TO/apify-npm-package-scraper-mcp/python/npm_package_scraper_apify_mcp.py"
```
