import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { mcpClientService } from '../services/mcpClient';
import type { ToolSchema } from '../services/mcpClient';

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'tool';
    content: string;
    timestamp: number;
}

interface ChatState {
    messages: ChatMessage[];
    tools: ToolSchema[];
    isLoading: boolean;
    error: string | null;
}

// CONFIG
const JAN_API_URL = process.env.REACT_APP_JAN_URL || 'http://localhost:8000/v1';
const janToken = process.env.REACT_APP_JAN_BEARER_TOKEN || '';
const JAN_MODEL = process.env.REACT_APP_JAN_MODEL || 'llama3.2';

console.log('🔧 JAN:', JAN_API_URL, janToken ? '✅' : '❌');
console.log('🤖 Model:', JAN_MODEL);

// MCP Tools - using official SDK client
export const loadMcpTools = createAsyncThunk<ToolSchema[], void>(
    'chat/loadMcpTools',
    async (_, { rejectWithValue }) => {
        try {
            const tools = await mcpClientService.listTools();
            return tools;
        } catch (error: any) {
            console.log('ℹ️ Failed to load MCP tools');
            return rejectWithValue(error.message || 'Failed to load MCP tools');
        }
    }
);
// Jan Chat
export const sendMessageToJan = createAsyncThunk(
    'chat/sendMessageToJan',
    async ({ message, tools }: { message: string; tools: ToolSchema[] }, { rejectWithValue }) => {
        console.log('🚀 JAN chat:', message);
        console.log('🔧 Tools:', tools.length);
        try {
            const requestBody: any = {
                model: JAN_MODEL,
                messages: [
                    {
                        role: 'system',
                        content: 'You are a helpful assistant. When the user asks for information that can be obtained via available functions, you MUST call the appropriate function. Do not explain how to get the information - just call the function.'
                    },
                    { role: 'user', content: message }
                ],
                temperature: 0.1,
                max_tokens: 1024
            };

            // Add functions if available - OpenAI format for llama.cpp
            if (tools && tools.length > 0) {
                requestBody.functions = tools.map((tool: any) => ({
                    name: tool.name,
                    description: tool.description,
                    parameters: tool.inputSchema || {}
                }));
                requestBody.function_call = 'auto'; // Enable function calling mode
                console.log('✅ Functions included in request (OpenAI format) - function_call: auto');
            }

            console.log('📤 Sending request to Jan API');

            const response = await fetch(`${JAN_API_URL}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(janToken && { 'Authorization': `Bearer ${janToken}` })
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) throw new Error(`Jan ${response.status}`);
            const janResponse = await response.json();

            // Check if response contains a function call pattern like: functionName("arg1", "arg2", ...)
            const content = janResponse.choices?.[0]?.message?.content || '';

            // Parse function calls: functionName("arg1", "arg2", "arg3", ...)
            const functionCallMatch = content.match(/(\w+)\s*\((.*)\)\s*$/);

            if (functionCallMatch) {
                const functionName = functionCallMatch[1];
                const argsString = functionCallMatch[2];

                // Parse arguments - extract quoted strings
                const argsMatches = argsString.match(/"([^"]*)"/g) || [];
                const args = argsMatches.map((arg: string) => arg.slice(1, -1));

                console.log(`🔧 Detected function call: ${functionName}(${args.map((a: string) => `"${a}"`).join(', ')})`);

                try {
                    let toolResult: any;

                    // Normalize function name to lowercase for comparison
                    const normalizedFunctionName = functionName.toLowerCase();

                    if (normalizedFunctionName === 'get_resource_guid' || normalizedFunctionName === 'get_resource_guid_by_name') {
                        toolResult = await mcpClientService.callTool('get_resource_guid_by_name', { resourceName: args[0] });
                    } else if (normalizedFunctionName === 'get_job_guid' || normalizedFunctionName === 'get_job_guid_by_name') {
                        toolResult = await mcpClientService.callTool('get_job_guid_by_name', { jobName: args[0] });
                    } else if (normalizedFunctionName === 'create_booking') {
                        // create_booking("jobGuid", "resourceGuid", "startDate", "endDate", "notes")
                        // But we receive job name and resource name, so we need to get their GUIDs first
                        const jobName = args[0];
                        const resourceName = args[1];
                        const startDate = args[2];
                        const endDate = args[3];
                        const notes = args[4] || '';

                        console.log(`📋 Creating booking: Job=${jobName}, Resource=${resourceName}, Start=${startDate}, End=${endDate}`);

                        // Get GUIDs for job and resource
                        const jobGuidResult = await mcpClientService.callTool('get_job_guid_by_name', { jobName });
                        const resourceGuidResult = await mcpClientService.callTool('get_resource_guid_by_name', { resourceName });

                        console.log(`✅ Job GUID: ${jobGuidResult}, Resource GUID: ${resourceGuidResult}`);

                        // Now create the booking with the GUIDs
                        toolResult = await mcpClientService.callTool('create_booking', {
                            jobGuid: jobGuidResult,
                            resourceGuid: resourceGuidResult,
                            startDate,
                            endDate,
                            notes
                        });
                    } else {
                        throw new Error(`Unknown function: ${functionName}`);
                    }

                    console.log('✅ Tool result:', toolResult);

                    // Send the tool result back to Jan in a follow-up message
                    const followUpRequest: any = {
                        model: JAN_MODEL,
                        messages: [
                            ...requestBody.messages,
                            { role: 'assistant', content },
                            { role: 'user', content: `The function ${functionName}(${args.map((a: string) => `"${a}"`).join(', ')}) returned: ${JSON.stringify(toolResult)}. Please provide the result to the user.` }
                        ],
                        temperature: 0.1,
                        max_tokens: 1024
                    };

                    const followUpResponse = await fetch(`${JAN_API_URL}/chat/completions`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            ...(janToken && { 'Authorization': `Bearer ${janToken}` })
                        },
                        body: JSON.stringify(followUpRequest)
                    });

                    if (!followUpResponse.ok) throw new Error(`Jan follow-up ${followUpResponse.status}`);
                    return await followUpResponse.json();
                } catch (toolError: any) {
                    console.error('❌ Tool execution failed:', toolError.message);
                    // Return the original response if tool execution fails
                    return janResponse;
                }
            }

            return janResponse;
        } catch (error: any) {
            return rejectWithValue(error.message) as any;
        }
    }
);

const initialState: ChatState = {
    messages: [],
    tools: [],
    isLoading: false,
    error: null
};

const chatSlice = createSlice({
    name: 'chat',
    initialState,
    reducers: {
        clearChat: (state) => {
            state.messages = [];
            state.error = null;
        },
        addMessage: (state, action: PayloadAction<ChatMessage>) => {
            state.messages.push(action.payload);
        },
        setLoading: (state, action: PayloadAction<boolean>) => {
            state.isLoading = action.payload;
        },
        setError: (state, action: PayloadAction<string | null>) => {
            state.error = action.payload;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(loadMcpTools.fulfilled, (state, action) => {
                state.tools = action.payload;
            })
            .addCase(loadMcpTools.rejected, (state, action) => {
                state.error = action.payload as string || 'MCP failed';
            });
    }
});

export const { clearChat, addMessage, setLoading, setError } = chatSlice.actions;
export default chatSlice.reducer;
