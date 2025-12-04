import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../store';
import {
    loadMcpTools,
    sendMessageToJan,
    addMessage,
    setLoading,
    setError,
    ChatMessage
} from '../store/chatSlice';
import { MessageCircle, Send, Bot, Loader2, AlertCircle } from 'lucide-react';
import clsx from 'clsx';

const JAN_MODEL = process.env.REACT_APP_JAN_MODEL || 'llama3.2';

const McpNanoPilotChatbot: React.FC = () => {
    const dispatch = useDispatch();
    const { messages, tools, isLoading, error } = useSelector((state: RootState) => state.chat);
    const [input, setInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    useEffect(() => {
        dispatch(loadMcpTools() as any);
    }, [dispatch]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Auto-resize textarea when input changes
    useEffect(() => {
        const ta = textareaRef.current;
        if (!ta) return;
        ta.style.height = 'auto';
        const newHeight = Math.min(ta.scrollHeight, 300); // cap height
        ta.style.height = `${newHeight}px`;
    }, [input]);

    const handleSend = useCallback(async () => {
        if (!input.trim() || isLoading) return;

        const userMessage: ChatMessage = {
            id: `user_${Date.now()}`,
            role: 'user',
            content: input,
            timestamp: Date.now()
        };

        dispatch(setLoading(true));
        dispatch(addMessage(userMessage));
        setInput('');

        try {
            console.log('🎯 Calling Jan API...');
            const result: any = await dispatch(sendMessageToJan({ message: input, tools }) as any);

            const choice = result.payload?.choices?.[0];

            if (choice?.message?.tool_calls?.length) {
                for (const toolCall of choice.message.tool_calls) {
                    const args = JSON.parse(toolCall.function.arguments || '{}');
                    dispatch(addMessage({
                        id: `tool_${Date.now()}`,
                        role: 'tool',
                        content: `🛠️ ${toolCall.function.name}(${JSON.stringify(args)}) → Executed`,
                        timestamp: Date.now()
                    }));
                }
            }

            dispatch(addMessage({
                id: `assistant_${Date.now()}`,
                role: 'assistant',
                content: choice?.message?.content || '✅ Processed with MCP tools!',
                timestamp: Date.now()
            }));

        } catch (e: any) {
            console.error('💥 Error:', e);
            dispatch(setError(e.message || 'Request failed'));
        } finally {
            dispatch(setLoading(false));
        }
    }, [input, tools, dispatch, isLoading]);

    return (
        <div className="h-screen flex flex-col app-container text-white overflow-hidden">
            <div className="p-6 border-b border-[rgba(124,58,237,0.12)] flex items-center justify-between" style={{ background: 'linear-gradient(90deg, rgba(12,10,30,0.4), rgba(8,12,30,0.2))' }}>
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'linear-gradient(90deg,var(--nano-indigo), var(--nano-cyan))', boxShadow: '0 6px 18px rgba(124,58,237,0.18)' }}>
                        <MessageCircle className="w-7 h-7 text-black" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-extrabold" style={{ background: 'linear-gradient(90deg, #ffffff, #cfefff)', WebkitBackgroundClip: 'text', color: 'transparent' }}>
                            MCP Nano Pilot
                        </h1>
                        <p className="text-sm" style={{ color: 'var(--muted)' }}>
                            <span className="text-[var(--nano-cyan)]">{tools.length}</span> MCP Tools • <span className="text-[var(--nano-indigo)]">{JAN_MODEL}</span> • Bearer Auth Ready
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {messages.length === 0 && !isLoading && (
                    <div className="flex flex-col items-center justify-center h-96 text-center" style={{ color: 'var(--muted)' }}>
                        <Bot className="w-24 h-24 mb-6 opacity-80 text-[var(--nano-cyan)]" />
                        <h3 className="text-xl font-semibold mb-2 text-[var(--nano-indigo)]">MCP Nano Pilot Ready</h3>
                        <p className="mb-6 max-w-md">MCP tools + Bearer auth working!</p>
                        <div className="p-4 rounded-xl max-w-md" style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.12)' }}>
                            <p style={{ color: 'var(--nano-cyan)' }}>💡 Try: "Echo MCP Nano Pilot test"</p>
                        </div>
                    </div>
                )}

                {messages.map((message) => (
                    <div
                        key={message.id}
                        className={clsx(
                            'flex gap-4',
                            message.role === 'user' ? 'justify-end' : 'justify-start'
                        )}
                    >
                        <div
                            className={clsx(
                                'max-w-3xl px-6 py-4 rounded-3xl',
                                message.role === 'user'
                                    ? 'rounded-br-sm'
                                    : 'backdrop-blur-xl rounded-bl-sm'
                            )}
                            style={message.role === 'user' ? { background: 'linear-gradient(90deg,var(--nano-cyan), rgba(124,58,237,0.9))', boxShadow: '0 8px 30px rgba(0,245,212,0.06)' } : { background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
                        >
                            <p className="text-lg leading-relaxed" style={{ color: 'var(--muted)' }}>{message.content}</p>
                            <p className="text-xs mt-3" style={{ color: 'rgba(230,238,246,0.6)' }}>{new Date(message.timestamp).toLocaleTimeString()}</p>
                        </div>
                    </div>
                ))}

                {isLoading && (
                    <div className="flex justify-start">
                        <div className="flex items-center gap-3 px-6 py-4 rounded-3xl" style={{ background: 'rgba(126,240,215,0.04)', border: '1px solid rgba(126,240,215,0.06)' }}>
                            <Loader2 className="w-6 h-6 animate-spin text-[var(--nano-cyan)]" />
                            <span style={{ color: 'var(--muted)' }}>Calling Jan AI + MCP tools...</span>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="flex justify-start">
                        <div className="px-6 py-4 rounded-3xl max-w-2xl" style={{ background: 'rgba(255,60,121,0.06)', border: '1px solid rgba(255,60,121,0.12)', color: '#ffb6c9' }}>
                            <AlertCircle className="w-5 h-5 inline mr-2 text-[var(--pilot-pink)]" />
                            {error}
                        </div>
                    </div>
                )}
            </div>

            <div className="p-6 border-t" style={{ borderTop: '1px solid rgba(124,58,237,0.06)' }}>
                <div className="max-w-4xl mx-auto flex gap-3">
                    <textarea
                        ref={textareaRef}
                        className="flex-1 rounded-2xl px-6 py-4 resize-none leading-relaxed"
                        style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', color: 'var(--muted)', minHeight: '48px', maxHeight: '300px', overflow: 'auto' }}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            // Send on Ctrl+Enter or Cmd+Enter; allow plain Enter to insert newline
                            if ((e.key === 'Enter' && (e.ctrlKey || e.metaKey)) && !isLoading && input.trim()) {
                                e.preventDefault();
                                handleSend();
                            }
                        }}
                        placeholder="Ask MCP Nano Pilot... (Ctrl/Cmd+Enter to send)"
                        disabled={isLoading}
                    />
                    <button
                        onClick={handleSend}
                        disabled={isLoading || !input.trim()}
                        className="p-4 rounded-2xl shadow-xl flex items-center min-w-[52px]"
                        style={{ background: 'linear-gradient(90deg,var(--nano-indigo), var(--nano-cyan))', boxShadow: '0 8px 30px rgba(124,58,237,0.12)' }}
                    >
                        <Send className="w-6 h-6 text-black" />
                    </button>
                </div>
            </div>

            <div ref={messagesEndRef} />
        </div>
    );
};

export default McpNanoPilotChatbot;
