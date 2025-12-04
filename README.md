# MCP Nano Pilot

A small React + Tailwind demo that connects to an MCP (Model Context Protocol) server and a Jan AI model, exposing an interactive chat UI with tool invocation support.

## What this repo contains

- `src/components/McpNanoPilotChatbot.tsx` — Main chat UI component (renamed from `EnterpriseChatbot`).
- `src/services/mcpClient.ts` — MCP client wrapper that connects via SSE and calls tools.
- `src/store` — Redux slice and store wiring for messages, tools and API calls.
- `public/index.html` — App entry HTML.
- `package.json` / `package-lock.json` — Project metadata and dependencies.

## Quick start

1. Install dependencies

```pwsh
npm install
```

2. Set environment variables (optional)

- `REACT_APP_MCP_BASE_URL` — MCP SSE endpoint (default: `http://localhost:5000/mcp/sse`)
- `REACT_APP_MCP_BEARER_TOKEN` — Bearer token for MCP SSE + API requests
- `REACT_APP_JAN_MODEL` — Model to use when calling Jan (default: `llama3.2`)

3. Run the dev server

```pwsh
npm start
```

Open `http://localhost:3000` in your browser.

## Notes

- The UI uses Tailwind CSS and is intentionally simple so you can plug in your own MCP server and tools.
- The MCP client sets the `name` to `mcp-nano-pilot` when registering the client with the MCP server.
- The main UI component was renamed to `McpNanoPilotChatbot` to match the repository branding.

### Theme (MCP Nano Pilot)

- A neon-on-dark theme was added to match the `MCP-NANO-PILOT` brand.
- Theme tokens and CSS variables are in `tailwind.config.js` and `src/index.css`:
	- `--nano-cyan`, `--nano-indigo`, `--pilot-pink`, `--muted`
- To adjust colors, edit `tailwind.config.js` and the CSS variables in `src/index.css`.

## Contributing

Make edits in `src/components` or `src/services`. If you change environment variable names, update this README accordingly.

## License

Open-source for demo purposes.
