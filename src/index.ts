import express from 'express';
import cors from 'cors';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { registerAllTools } from './tools.js';

const app = express();
app.use(cors());
app.use(express.json());

// Better diagnostics during early development
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err instanceof Error ? err.stack || err.message : err);
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});

// Initialize MCP server and register tools
const server = new McpServer({ name: 'lode-odbus-mcp', version: '1.0.0' });
registerAllTools(server);

// SSE transport endpoint compatible with MCP clients (e.g., ChatGPT Custom Connector)
let sseTransport: SSEServerTransport | null = null;

app.get('/sse', async (req, res) => {
  // Create transport bound to this response and connect server
  sseTransport = new SSEServerTransport('/sse/messages', res);
  await server.connect(sseTransport);
  console.log('SSE connection established');
});

// JSON-RPC over HTTP for client-to-server messages (SSE companion)
app.post('/sse/messages', async (req, res) => {
  // Route POST messages to the current SSE transport
  if (!sseTransport) {
    res.status(500).send('SSE connection not established');
    return;
  }
  await sseTransport.handlePostMessage(req, res, req.body);
});

// Health endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', name: 'LODE ODBus MCP', version: '1.0.0' });
});

const port = process.env.PORT ? Number(process.env.PORT) : 3000;
app.listen(port, () => {
  console.log(`MCP SSE server listening on http://localhost:${port}/sse`);
});