#!/usr/bin/env python3
"""Zero-dependency MIT-licensed Python MCP stdio server for npm Package Scraper on Apify.

Actor URL: https://apify.com/benthepythondev/npm-package-scraper
Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/npm-package-scraper
Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~npm-package-scraper/run-sync-get-dataset-items
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

SERVER_NAME = "apify-npm-package-scraper-mcp"
SERVER_VERSION = "1.0.0"
PROTOCOL_VERSION = "2025-06-18"
ACTOR_SLUG = "benthepythondev~npm-package-scraper"
ACTOR_URL = "https://apify.com/benthepythondev/npm-package-scraper"
HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/npm-package-scraper"
APIFY_SYNC_URL = f"https://api.apify.com/v2/acts/{ACTOR_SLUG}/run-sync-get-dataset-items"

MAX_RESULTS = 1000
VALID_SEARCH_MODES = ("popular", "search", "keyword", "author")
VALID_SORT_BY = ("popularity", "quality", "maintenance", "optimal")
PERMISSIVE_LICENSES = ("MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "0BSD", "Unlicense")

TOOL_ANNOTATIONS = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": True,
}

SPEND_CAP_PROPERTY: dict[str, Any] = {
    "maxTotalChargeUsd": {
        "type": "number",
        "minimum": 0.01,
        "maximum": 100,
        "description": "Optional Apify run spend cap in USD passed as query parameter maxTotalChargeUsd.",
    }
}

TOOLS = [
    {
        "name": "search_npm_packages",
        "title": "Search npm Packages by Query, Keyword, Maintainer, or Popularity",
        "description": "Search the public npm registry via benthepythondev/npm-package-scraper on Apify using popular, search, keyword, or author mode.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "scrapeMode": {"type": "string", "enum": list(VALID_SEARCH_MODES), "default": "search"},
                "searchQuery": {"type": "string"},
                "keyword": {"type": "string"},
                "author": {"type": "string"},
                "sortBy": {"type": "string", "enum": list(VALID_SORT_BY), "default": "popularity"},
                "maxResults": {"type": "integer", "minimum": 1, "maximum": MAX_RESULTS, "default": 20},
                **SPEND_CAP_PROPERTY,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "get_npm_package_details",
        "title": "Fetch Full npm Package Details, Downloads & Dependencies",
        "description": "Fetch exact npm packages in details mode via Apify with weekly/monthly downloads, dependencies, devDependencies, license, TypeScript has_types flag, and maintainers.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "required": ["packageNames"],
            "properties": {
                "packageNames": {
                    "type": "array",
                    "items": {"type": "string"},
                    "minItems": 1,
                    "maxItems": MAX_RESULTS,
                },
                **SPEND_CAP_PROPERTY,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "audit_npm_dependencies",
        "title": "Audit npm Packages for License, Dependency Count, Types & Bus Factor",
        "description": "Audit a list of npm packages in details mode for license compliance, dependency count ceiling, TypeScript types flag, and single-maintainer bus-factor risk.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "required": ["packageNames"],
            "properties": {
                "packageNames": {
                    "type": "array",
                    "items": {"type": "string"},
                    "minItems": 1,
                    "maxItems": MAX_RESULTS,
                },
                "allowedLicenses": {"type": "array", "items": {"type": "string"}},
                "maxDependencies": {"type": "integer", "minimum": 0, "maximum": 500, "default": 50},
                "requireTypes": {"type": "boolean", "default": False},
                **SPEND_CAP_PROPERTY,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "summarize_npm_ecosystem",
        "title": "Summarize npm Package Ecosystem, Downloads, Licenses & Maintainers",
        "description": "Aggregate total weekly and monthly downloads, TypeScript coverage, license distribution, average dependency count, top keywords, top maintainers, and top packages.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "packageNames": {
                    "type": "array",
                    "items": {"type": "string"},
                    "minItems": 1,
                    "maxItems": MAX_RESULTS,
                },
                "scrapeMode": {"type": "string", "enum": list(VALID_SEARCH_MODES), "default": "search"},
                "searchQuery": {"type": "string", "default": "typescript"},
                "keyword": {"type": "string"},
                "author": {"type": "string"},
                "sortBy": {"type": "string", "enum": list(VALID_SORT_BY), "default": "popularity"},
                "maxResults": {"type": "integer", "minimum": 1, "maximum": MAX_RESULTS, "default": 20},
                **SPEND_CAP_PROPERTY,
            },
            "additionalProperties": False,
        },
    },
]


def _clamp_int(value: Any, min_val: int, max_val: int, fallback: int) -> int:
    if value is None or value == "":
        return fallback
    if isinstance(value, bool):
        raise ValueError(f"Expected an integer, got boolean {value!r}")
    try:
        parsed = int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Expected an integer, got {value!r}") from exc
    if parsed < min_val or parsed > max_val:
        raise ValueError(f"Value {parsed} out of range [{min_val}, {max_val}]")
    return parsed


def normalize_package_names(raw: Any) -> list[str]:
    if not isinstance(raw, list) or len(raw) == 0:
        raise ValueError("packageNames must be a non-empty array of npm package names")
    if len(raw) > MAX_RESULTS:
        raise ValueError(f"packageNames supports at most {MAX_RESULTS} entries per call")
    cleaned = [str(item).strip() for item in raw if item is not None and str(item).strip()]
    if not cleaned:
        raise ValueError("packageNames must contain at least one non-empty package name")
    return cleaned


def build_search_payload(args: dict[str, Any] | None = None) -> dict[str, Any]:
    args = args or {}
    scrape_mode = str(args.get("scrapeMode", "search")).strip().lower()
    if scrape_mode not in VALID_SEARCH_MODES:
        raise ValueError(f"scrapeMode must be one of: {', '.join(VALID_SEARCH_MODES)}")
    sort_by = str(args.get("sortBy", "popularity")).strip().lower()
    if sort_by not in VALID_SORT_BY:
        raise ValueError(f"sortBy must be one of: {', '.join(VALID_SORT_BY)}")
    max_results = _clamp_int(args.get("maxResults"), 1, MAX_RESULTS, 20)
    payload: dict[str, Any] = {
        "scrapeMode": scrape_mode,
        "sortBy": sort_by,
        "maxResults": max_results,
    }
    if scrape_mode == "search":
        query = str(args.get("searchQuery") or "").strip()
        if not query:
            raise ValueError("searchQuery is required when scrapeMode is 'search'")
        payload["searchQuery"] = query
    elif scrape_mode == "keyword":
        kw = str(args.get("keyword") or "").strip()
        if not kw:
            raise ValueError("keyword is required when scrapeMode is 'keyword'")
        payload["keyword"] = kw
    elif scrape_mode == "author":
        author = str(args.get("author") or "").strip()
        if not author:
            raise ValueError("author is required when scrapeMode is 'author'")
        payload["author"] = author
    return payload


def build_details_payload(args: dict[str, Any] | None = None) -> dict[str, Any]:
    args = args or {}
    names = normalize_package_names(args.get("packageNames"))
    return {
        "scrapeMode": "details",
        "packageNames": names,
        "maxResults": len(names),
    }


def build_apify_url(max_total_charge_usd: Any = None) -> str:
    params: dict[str, str] = {"clean": "true", "format": "json"}
    if max_total_charge_usd is not None and max_total_charge_usd != "":
        cap = float(max_total_charge_usd)
        if cap < 0.01 or cap > 100:
            raise ValueError("maxTotalChargeUsd must be between 0.01 and 100")
        params["maxTotalChargeUsd"] = str(cap)
    return f"{APIFY_SYNC_URL}?{urllib.parse.urlencode(params)}"


def call_apify_actor(
    payload: dict[str, Any],
    *,
    token: str | None = None,
    max_total_charge_usd: Any = None,
    transport: Callable[[str, dict[str, Any], dict[str, str]], tuple[int, str]] | None = None,
) -> list[dict[str, Any]]:
    tok = (os.environ.get("APIFY_TOKEN", "") if token is None else token).strip()
    if not tok:
        raise ValueError(
            "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
        )
    url = build_apify_url(max_total_charge_usd)
    headers = {
        "Authorization": f"Bearer {tok}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if transport is not None:
        status, body = transport(url, payload, headers)
    else:
        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                status, body = resp.status, resp.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            status, body = exc.code, exc.read().decode("utf-8", errors="replace")
    if status < 200 or status >= 300:
        raise RuntimeError(f"Apify API error HTTP {status}: {body[:300]}")
    parsed = json.loads(body)
    if not isinstance(parsed, list):
        raise RuntimeError("Unexpected Apify dataset response: expected JSON array")
    return [row for row in parsed if isinstance(row, dict) and row.get("name") and row.get("status") != "no_results"]


def audit_packages(rows: list[dict[str, Any]], args: dict[str, Any] | None = None) -> dict[str, Any]:
    args = args or {}
    raw_allowed = args.get("allowedLicenses")
    if isinstance(raw_allowed, list) and raw_allowed:
        allowed_set = {str(x).strip().lower() for x in raw_allowed if str(x).strip()}
    else:
        allowed_set = {x.lower() for x in PERMISSIVE_LICENSES}
    max_deps = _clamp_int(args.get("maxDependencies"), 0, 500, 50)
    require_types = bool(args.get("requireTypes", False))

    audited: list[dict[str, Any]] = []
    for row in rows:
        deps = row.get("dependencies") if isinstance(row.get("dependencies"), list) else []
        dev_deps = row.get("dev_dependencies") if isinstance(row.get("dev_dependencies"), list) else []
        maintainers = row.get("maintainers") if isinstance(row.get("maintainers"), list) else []
        lic = str(row["license"]).strip() if row.get("license") else None
        license_allowed = bool(lic and lic.lower() in allowed_set)
        has_types = bool(row.get("has_types"))
        single_maintainer_risk = len(maintainers) <= 1

        flags: list[str] = []
        if not lic:
            flags.append("missing_license")
        elif not license_allowed:
            flags.append("disallowed_license")
        if len(deps) > max_deps:
            flags.append("exceeds_max_dependencies")
        if require_types and not has_types:
            flags.append("missing_typescript_types")
        if single_maintainer_risk:
            flags.append("single_maintainer_risk")

        audited.append(
            {
                "name": row["name"],
                "version": row.get("version"),
                "license": lic,
                "license_allowed": license_allowed,
                "dependency_count": len(deps),
                "dev_dependency_count": len(dev_deps),
                "has_types": has_types,
                "maintainer_count": len(maintainers),
                "single_maintainer_risk": single_maintainer_risk,
                "downloads_weekly": int(row.get("downloads_weekly") or 0),
                "downloads_monthly": int(row.get("downloads_monthly") or 0),
                "node_version": row.get("node_version"),
                "npm_url": row.get("npm_url") or f"https://www.npmjs.com/package/{row['name']}",
                "flags": flags,
                "passed": len(flags) == 0,
            }
        )

    return {
        "actor": ACTOR_URL,
        "totalAudited": len(audited),
        "passedCount": sum(1 for p in audited if p["passed"]),
        "flaggedCount": sum(1 for p in audited if not p["passed"]),
        "packages": audited,
    }


def summarize_ecosystem(rows: list[dict[str, Any]], query: dict[str, Any] | None = None) -> dict[str, Any]:
    total_weekly = 0
    total_monthly = 0
    total_deps = 0
    with_types = 0
    missing_license = 0
    licenses: dict[str, int] = {}
    keywords: dict[str, int] = {}
    maintainers: dict[str, int] = {}

    for row in rows:
        total_weekly += int(row.get("downloads_weekly") or 0)
        total_monthly += int(row.get("downloads_monthly") or 0)
        deps = row.get("dependencies") if isinstance(row.get("dependencies"), list) else []
        total_deps += len(deps)
        if row.get("has_types"):
            with_types += 1
        if row.get("license"):
            lic = str(row["license"]).strip()
            licenses[lic] = licenses.get(lic, 0) + 1
        else:
            missing_license += 1
            licenses["None"] = licenses.get("None", 0) + 1
        for kw in row.get("keywords") or []:
            key = str(kw).strip().lower()
            if key:
                keywords[key] = keywords.get(key, 0) + 1
        for m in row.get("maintainers") or []:
            key = str(m).strip().lower()
            if key:
                maintainers[key] = maintainers.get(key, 0) + 1

    def sort_entries(counts: dict[str, int], limit: int = 15) -> list[dict[str, Any]]:
        return [
            {"name": k, "value": v}
            for k, v in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:limit]
        ]

    top_packages = sorted(
        rows,
        key=lambda r: (int(r.get("downloads_weekly") or 0), float(r.get("score_final") or 0.0)),
        reverse=True,
    )[:10]

    return {
        "actor": ACTOR_URL,
        "query": query or {},
        "totalPackages": len(rows),
        "totalWeeklyDownloads": total_weekly,
        "totalMonthlyDownloads": total_monthly,
        "avgDependencies": round(total_deps / len(rows), 2) if rows else 0,
        "withTypesCount": with_types,
        "missingLicenseCount": missing_license,
        "licenses": sort_entries(licenses),
        "topKeywords": sort_entries(keywords, 20),
        "topMaintainers": sort_entries(maintainers, 15),
        "topPackages": [
            {
                "name": r["name"],
                "version": r.get("version"),
                "npm_url": r.get("npm_url"),
                "downloads_weekly": int(r.get("downloads_weekly") or 0),
                "downloads_monthly": int(r.get("downloads_monthly") or 0),
                "dependency_count": len(r.get("dependencies") or []),
                "license": r.get("license"),
                "has_types": bool(r.get("has_types")),
                "score_final": r.get("score_final"),
            }
            for r in top_packages
        ],
    }


def handle_tool_call(
    name: str,
    args: dict[str, Any] | None = None,
    *,
    token: str | None = None,
    transport: Callable[[str, dict[str, Any], dict[str, str]], tuple[int, str]] | None = None,
) -> dict[str, Any]:
    args = args or {}
    cap = args.get("maxTotalChargeUsd")
    if name == "search_npm_packages":
        payload = build_search_payload(args)
        packages = call_apify_actor(payload, token=token, max_total_charge_usd=cap, transport=transport)
        return {"actor": ACTOR_URL, "query": payload, "count": len(packages), "packages": packages}
    if name == "get_npm_package_details":
        payload = build_details_payload(args)
        packages = call_apify_actor(payload, token=token, max_total_charge_usd=cap, transport=transport)
        return {"actor": ACTOR_URL, "query": payload, "count": len(packages), "packages": packages}
    if name == "audit_npm_dependencies":
        payload = build_details_payload(args)
        raw = call_apify_actor(payload, token=token, max_total_charge_usd=cap, transport=transport)
        return {"query": payload, **audit_packages(raw, args)}
    if name == "summarize_npm_ecosystem":
        use_details = isinstance(args.get("packageNames"), list) and len(args["packageNames"]) > 0
        payload = build_details_payload(args) if use_details else build_search_payload(args)
        raw = call_apify_actor(payload, token=token, max_total_charge_usd=cap, transport=transport)
        return summarize_ecosystem(raw, payload)
    raise ValueError(f"Unknown tool: {name}")


def handle_rpc_message(
    msg: Any,
    *,
    token: str | None = None,
    transport: Callable[[str, dict[str, Any], dict[str, str]], tuple[int, str]] | None = None,
) -> dict[str, Any] | None:
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return {
            "jsonrpc": "2.0",
            "id": msg.get("id") if isinstance(msg, dict) else None,
            "error": {"code": -32600, "message": "Invalid JSON-RPC 2.0 request"},
        }
    if "id" not in msg:
        return None
    method = msg["method"]
    req_id = msg["id"]
    try:
        if method == "initialize":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": PROTOCOL_VERSION,
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                },
            }
        if method == "ping":
            return {"jsonrpc": "2.0", "id": req_id, "result": {}}
        if method == "tools/list":
            return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}
        if method == "tools/call":
            params = msg.get("params") or {}
            data = handle_tool_call(params.get("name", ""), params.get("arguments") or {}, token=token, transport=transport)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(data, indent=2)}],
                    "structuredContent": data,
                    "isError": False,
                },
            }
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}
    except Exception as exc:
        if method == "tools/call":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"content": [{"type": "text", "text": f"Error: {exc}"}], "isError": True},
            }
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32603, "message": str(exc)}}


def main() -> int:
    for raw_line in sys.stdin:
        trimmed = raw_line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except json.JSONDecodeError:
            sys.stdout.write(
                json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}) + "\n"
            )
            sys.stdout.flush()
            continue
        response = handle_rpc_message(parsed)
        if response is not None:
            sys.stdout.write(json.dumps(response) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
