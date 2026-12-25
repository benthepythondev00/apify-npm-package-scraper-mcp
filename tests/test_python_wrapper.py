import json
import pathlib
import sys
import unittest

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "python"))

import npm_package_scraper_apify_mcp as mcp  # noqa: E402

SAMPLE_PATH = REPO_ROOT / "examples" / "live-sample-packages.json"


class TestNpmPackageScraperPythonMcp(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.sample_rows = json.loads(SAMPLE_PATH.read_text(encoding="utf-8"))

    def test_initialize_and_tools_list(self) -> None:
        init = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
        self.assertEqual(init["result"]["protocolVersion"], mcp.PROTOCOL_VERSION)
        self.assertEqual(init["result"]["serverInfo"]["name"], mcp.SERVER_NAME)

        listed = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        names = [t["name"] for t in listed["result"]["tools"]]
        self.assertEqual(
            names,
            [
                "search_npm_packages",
                "get_npm_package_details",
                "audit_npm_dependencies",
                "summarize_npm_ecosystem",
            ],
        )

    def test_payload_builders(self) -> None:
        p = mcp.build_search_payload({"scrapeMode": "keyword", "keyword": "testing", "sortBy": "maintenance", "maxResults": 12})
        self.assertEqual(p, {"scrapeMode": "keyword", "keyword": "testing", "sortBy": "maintenance", "maxResults": 12})
        d = mcp.build_details_payload({"packageNames": ["express", "zod"]})
        self.assertEqual(d, {"scrapeMode": "details", "packageNames": ["express", "zod"], "maxResults": 2})
        with self.assertRaises(ValueError):
            mcp.build_search_payload({"scrapeMode": "search", "searchQuery": ""})
        with self.assertRaises(ValueError):
            mcp.build_details_payload({"packageNames": []})

    def test_audit_and_summary(self) -> None:
        captured: list[tuple[str, dict]] = []

        def fake_transport(url: str, payload: dict, headers: dict) -> tuple[int, str]:
            captured.append((url, payload))
            return 200, json.dumps(self.sample_rows)

        resp = mcp.handle_rpc_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "audit_npm_dependencies",
                    "arguments": {
                        "packageNames": ["express", "zod"],
                        "maxDependencies": 20,
                        "requireTypes": True,
                        "maxTotalChargeUsd": 0.15,
                    },
                },
            },
            token="test-token",
            transport=fake_transport,
        )
        self.assertFalse(resp["result"]["isError"])
        self.assertIn("maxTotalChargeUsd=0.15", captured[0][0])
        data = resp["result"]["structuredContent"]
        self.assertEqual(data["totalAudited"], 3)

        summary = mcp.summarize_ecosystem(self.sample_rows, {"scrapeMode": "details"})
        self.assertEqual(summary["totalPackages"], 3)
        self.assertEqual(summary["totalWeeklyDownloads"], 214709236 + 492505422)
        self.assertEqual(summary["topPackages"][0]["name"], "zod")

    def test_missing_token_returns_tool_error(self) -> None:
        resp = mcp.handle_rpc_message(
            {
                "jsonrpc": "2.0",
                "id": 4,
                "method": "tools/call",
                "params": {"name": "search_npm_packages", "arguments": {"scrapeMode": "popular", "maxResults": 5}},
            },
            token="",
        )
        self.assertTrue(resp["result"]["isError"])
        self.assertIn("APIFY_TOKEN", resp["result"]["content"][0]["text"])

    def test_manifest_schema_and_configs(self) -> None:
        server = json.loads((REPO_ROOT / "server.json").read_text(encoding="utf-8"))
        self.assertEqual(server["name"], "io.github.benthepythondev00/npm-package-scraper")
        self.assertEqual(server["websiteUrl"], mcp.ACTOR_URL)
        schema = json.loads((REPO_ROOT / "schema.jsonld").read_text(encoding="utf-8"))
        self.assertEqual(schema["@context"], "https://schema.org")
        self.assertEqual(schema["@graph"][0]["@type"], "SoftwareSourceCode")
        glama = json.loads((REPO_ROOT / "glama.json").read_text(encoding="utf-8"))
        self.assertIn("benthepythondev00", glama["maintainers"])


if __name__ == "__main__":
    unittest.main()
