import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export interface ToolSchema {
    name: string;
    description: string;
    inputSchema: object;
}

class MCPClientService {
    private client: Client | null = null;
    private transport: SSEClientTransport | null = null;
    private mcpBaseUrl: string;
    private mcpToken: string;

    constructor(baseUrl: string, token: string) {
        this.mcpBaseUrl = baseUrl;
        this.mcpToken = token;
    }

    async connect(): Promise<void> {
        try {
            if (this.client) {
                console.log('🔗 MCP Client already connected');
                return;
            }

            console.log('🚀 Connecting to MCP server via SSE:', this.mcpBaseUrl);
            console.log('🔐 Bearer Token:', this.mcpToken ? '✅ Present' : '❌ Missing');

            // Create custom fetch for eventSourceInit
            // This ensures authorization is set on the initial SSE connection
            const customFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
                const headers = new Headers(init?.headers || {});
                if (this.mcpToken) {
                    headers.set('authorization', `Bearer ${this.mcpToken}`);
                }
                return fetch(input, { ...init, headers });
            };

            // Create SSE transport with both requestInit and eventSourceInit for authorization
            const transportOptions: any = {
                requestInit: {
                    headers: this.mcpToken ? {
                        'authorization': `Bearer ${this.mcpToken}`
                    } : {}
                },
                eventSourceInit: {
                    // Use custom fetch to set authorization header on SSE connection
                    fetch: customFetch
                }
            };

            this.transport = new SSEClientTransport(
                new URL(this.mcpBaseUrl),
                transportOptions as any
            );

            // Create and connect client
            this.client = new Client({
                name: 'mcp-nano-pilot',
                version: '1.0.0'
            });

            await this.client.connect(this.transport);
            console.log('✅ MCP Client connected successfully via SSE');
        } catch (error) {
            console.error('❌ Failed to connect MCP client:', error);
            this.client = null;
            this.transport = null;
            throw error;
        }
    }

    async disconnect(): Promise<void> {
        try {
            if (this.transport) {
                await this.transport.close();
                console.log('🔌 MCP Client disconnected');
            }
            this.client = null;
            this.transport = null;
        } catch (error) {
            console.error('Error disconnecting MCP client:', error);
        }
    }

    async listTools(): Promise<ToolSchema[]> {
        try {
            if (!this.client) {
                console.log('📌 Client not connected, attempting to connect...');
                await this.connect();
            }

            if (!this.client) {
                throw new Error('MCP client connection failed');
            }

            console.log('📋 Fetching MCP tools...');
            const response = await this.client.listTools();

            const tools: ToolSchema[] = response.tools.map(tool => ({
                name: tool.name,
                type: 'tool',
                description: tool.description || '',
                inputSchema: tool.inputSchema || {}
            }));

            console.log(`✅ Loaded ${tools.length} MCP tools:`, tools.map(t => t.name).join(', '));
            return tools;
        } catch (error) {
            console.error('❌ Error listing tools:', error);
            // Return mock tools as fallback
            console.log('ℹ️ Using mock tools as fallback');
            return [
                {
                    name: 'GetJobGuidByName',
                    description: 'Fetches a job GUID by the job name',
                    inputSchema: { jobName: { type: 'string' } }
                },
                {
                    name: 'GetResourceGuidByName',
                    description: 'Fetches a resource GUID by the resource name',
                    inputSchema: { resourceName: { type: 'string' } }
                },
                {
                    name: 'CreateBooking',
                    description: 'Creates a new booking with job, resource, and date range',
                    inputSchema: {
                        jobGuid: { type: 'string' },
                        resourceGuid: { type: 'string' },
                        startDate: { type: 'string' },
                        endDate: { type: 'string' },
                        notes: { type: 'string' }
                    }
                }
            ];
        }
    }

    async callTool(name: string, input: Record<string, unknown>): Promise<string> {
        try {
            if (!this.client) {
                throw new Error('MCP client not connected');
            }

            console.log(`🔧 Calling tool: ${name}`);
            const response = await this.client.callTool({
                name,
                arguments: input
            });

            // Extract text content from response
            const textContent = (response.content as Array<{ type: string; text?: string }>).find(
                (c: any) => c.type === 'text'
            );
            const result = (textContent && 'text' in textContent ? textContent.text : JSON.stringify(response.content)) || '';

            console.log(`✅ Tool ${name} executed successfully`);
            return result;
        } catch (error) {
            console.error(`❌ Error calling tool ${name}:`, error);
            throw error;
        }
    }

    isConnected(): boolean {
        return !!this.client;
    }
}

// Create singleton instance
const mcpBaseUrl = process.env.REACT_APP_MCP_BASE_URL || 'http://localhost:5000/mcp/sse';
const mcpToken = process.env.REACT_APP_MCP_BEARER_TOKEN || '';

export const mcpClientService = new MCPClientService(mcpBaseUrl, mcpToken);
