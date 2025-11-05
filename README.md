# LODE ODBus MCP Server

Public MCP server (HTTP + Server-Sent Events) exposing tools to explore and query the Statistics Canada Linkable Open Data Environment (LODE) — Open Database of Businesses (ODBus) v1.0.

## Live SSE URL

- SSE stream: `https://YOUR_PUBLIC_DOMAIN/sse`
- Companion POST: `https://YOUR_PUBLIC_DOMAIN/sse/messages`

Use this URL in ChatGPT → Settings → Apps & connectors → Create → Server URL.

Authentication: None.

## Assigned Dataset

- Name: Open Database of Businesses (ODBus) v1.0
- Official LODE page: https://www150.statcan.gc.ca/n1/pub/21-26-0003/212600032023001-eng.htm
- Licence: Open Government Licence – Canada
- Licence link: https://open.canada.ca/en/open-government-licence-canada

The server reads from the `ODBus_v1_data` folder during development. In deployment, configure it to fetch and cache the official CSV/ZIP link (see Architecture).

## Dataset Folder

- `ODBus_v1_data/ODBus_v1.csv` — harmonized microdata (∼450k records)
- `ODBus_v1_data/ODBus-record-layout.csv` — schema and field descriptions
- `ODBus_v1_data/ODBus_Sources.csv` — original provider links and licences

## Architecture Overview

- Transport: HTTP with Server-Sent Events (SSE), compatible with MCP clients.
- Server: Node.js + Express + `@modelcontextprotocol/sdk`.
- Endpoints:
  - `GET /sse` — opens SSE stream.
  - `POST /sse/messages` — JSON-RPC channel for client → server messages.
  - `GET /health` — health check.
- Tools (discoverable via `list_tools`):
  - `describe_dataset` — schema, fields, units, official source and licence.
  - `query_data` — filter by `province`, `city`, `sector`, `naics`, `limit`.
  - `get_metadata` — release info, licence, and provider catalogue sample.
  - `get_download_links` — official dataset page and local file paths.
- Query Flow:
  1. ChatGPT connects to `/sse` and initializes.
  2. Client calls `list_tools`; tools are returned.
  3. Client invokes a tool with validated inputs.
  4. Server returns compact, normalized JSON within 5–10 seconds.

### Data Access Strategy

- Development: Reads from local CSVs in `ODBus_v1_data` (fast, reliable).
- Deployment: Configure an environment variable with the official ODBus CSV/ZIP URL to fetch and cache on startup. The cache refreshes periodically to keep latency low.

### Safety Limits and Errors

- Over-broad filters return: “Your filter is too broad; please narrow by province or date.”
- Invalid inputs return structured validation errors (no HTTP 500).
- All outputs are compact JSON, include units where applicable.

## Licence Attribution

This server uses data released under the Open Government Licence – Canada.

- Licence: Open Government Licence – Canada
- Link: https://open.canada.ca/en/open-government-licence-canada

© His Majesty the King in Right of Canada, as represented by the Minister of Industry.

## Local Development

```bash
npm install
npm run dev
# SSE stream: http://localhost:3000/sse
```

Optionally test with MCP Inspector:

```bash
npx @modelcontextprotocol/inspector http://localhost:3000/sse
```

## Public Deployment (HTTPS)

For a quick public URL without authentication, use a tunnel (e.g., Cloudflare Tunnel) pointing to `http://localhost:3000`.

```bash
cloudflared tunnel --url http://localhost:3000
# Copy the HTTPS URL and use it for ChatGPT connector.
```

No tracking, analytics, or PII collection are implemented. Logs are minimal and local only.