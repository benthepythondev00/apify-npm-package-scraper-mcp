"""Connect OpenAI Agents SDK to the local npm Package Scraper MCP stdio server."""
import asyncio
import os
from agents import Agent, Runner
from agents.mcp import MCPServerStdio


async def main() -> None:
    token = os.environ["APIFY_TOKEN"]
    async with MCPServerStdio(
        params={
            "command": "node",
            "args": ["/ABSOLUTE/PATH/TO/apify-npm-package-scraper-mcp/src/server.mjs"],
            "env": {"APIFY_TOKEN": token},
        }
    ) as server:
        agent = Agent(
            name="npm Dependency Analyst",
            instructions="Use the npm Package Scraper MCP tools to inspect npm package downloads, dependency trees, licenses, maintainers, and TypeScript support.",
            mcp_servers=[server],
        )
        result = await Runner.run(
            agent,
            "Audit express and zod for license compliance, dependency count, weekly downloads, and TypeScript types.",
        )
        print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
