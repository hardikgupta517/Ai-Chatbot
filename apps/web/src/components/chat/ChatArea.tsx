"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { Send, Menu, Paperclip, Loader2, Bot, User, Globe, Copy, Check, X, Mic, Volume2, Square, ImageIcon, Download, ZoomIn } from "lucide-react";
import { useChatStore, Message } from "@/store/useChatStore";
import { fetchEventSource } from '@microsoft/fetch-event-source';
import { v4 as uuidv4 } from 'uuid';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';

// Declare SpeechRecognition for TS
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export function ChatArea() {
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileRecord, setFileRecord] = useState<{ id: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  
  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  
  const speakText = (id: string, text: string) => {
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert("Speech recognition is not supported in your browser.");
      return;
    }
    
    if (!recognitionRef.current) {
      recognitionRef.current = new SpeechRec();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      
      recognitionRef.current.onresult = (e: any) => {
        let finalTranscript = '';
        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) {
            finalTranscript += e.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setInput(prev => prev + (prev ? ' ' : '') + finalTranscript);
        }
      };
      
      recognitionRef.current.onerror = () => setIsListening(false);
      recognitionRef.current.onend = () => setIsListening(false);
    }
    
    recognitionRef.current.start();
    setIsListening(true);
  };

  const { 
    toggleSidebar, 
    messages, 
    addMessage, 
    appendMessageContent,
    activeConversationId,
    setActiveConversationId,
    fetchConversations,
    fetchMessages
  } = useChatStore();

  useEffect(() => {
    if (activeConversationId) {
      fetchMessages(activeConversationId);
    }
  }, [activeConversationId, fetchMessages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: uuidv4(),
      role: 'user',
      content: input.trim(),
      fileId: fileRecord?.id,
      mimeType: selectedFile?.type
    };

    addMessage(userMessage);
    setInput("");
    setIsLoading(true);

    const assistantMsgId = uuidv4();
    addMessage({
      id: assistantMsgId,
      role: 'assistant',
      content: ''
    });

    let convoId = activeConversationId;
    if (!convoId) {
      convoId = uuidv4();
      setActiveConversationId(convoId);
    }

    try {
      await fetchEventSource(`http://localhost:3001/v1/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({
          conversationId: convoId,
          message: userMessage.content,
          fileId: fileRecord?.id || undefined,
          useWebSearch
        }),
        onmessage(ev) {
          if (!ev.data) return;
          try {
            const data = JSON.parse(ev.data);
            if (data.error) {
               appendMessageContent(assistantMsgId, `\n\n**Error:** ${data.error}`);
               return;
            }
            if (data.content) {
              appendMessageContent(assistantMsgId, data.content);
            }
          } catch (e) {
            console.error('Error parsing SSE message:', ev.data, e);
          }
        },
        onerror(err) {
          console.error("SSE Error:", err);
          appendMessageContent(assistantMsgId, "\n\n**Error:** " + (err.message || "Connection failed or rate limit exceeded. Please try again."));
          throw err;
        },
        onclose() {
          setIsLoading(false);

          setSelectedFile(null);
          setFileRecord(null);
          fetchConversations();
        }
      });
    } catch (error) {
      console.error("Chat error:", error);
      setIsLoading(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setSelectedFile(file);
    setIsUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);
    if (activeConversationId) {
      formData.append('conversationId', activeConversationId);
    }

    try {
      const res = await fetch('http://localhost:3001/v1/files/upload', {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        const record = await res.json();
        setFileRecord(record);
      }
    } catch (e) {
      console.error('File upload failed', e);
      setSelectedFile(null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex-1 flex flex-col h-screen bg-slate-50 dark:bg-[#06080C] relative">
      {/* Background gradients for a premium feel */}
      <div className="absolute top-0 inset-x-0 h-[500px] bg-gradient-to-b from-blue-500/10 via-purple-500/5 to-transparent pointer-events-none" />
      
      {/* Header */}
      <header className="h-16 border-b border-white/20 dark:border-white/5 flex items-center px-4 glass sticky top-0 z-20">
        <button onClick={toggleSidebar} className="p-2.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl mr-3 transition-all active:scale-95">
          <Menu size={20} className="text-slate-700 dark:text-slate-200" />
        </button>
        <div className="flex flex-col">
          <h1 className="font-semibold text-lg text-slate-900 dark:text-white tracking-tight">Enterprise Chat</h1>
          <span className="text-[10px] uppercase font-bold tracking-widest text-blue-500 dark:text-blue-400">Premium Edition</span>
        </div>
      </header>

      {/* Messages */}
      <main className="flex-1 overflow-y-auto p-4 w-full flex justify-center relative z-10 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
        <div className="w-full max-w-4xl flex flex-col gap-8 py-8 pb-64">
          {messages.map((msg, idx) => (
            <div key={msg.id} className={`flex gap-5 animate-message ${msg.role === 'user' ? 'justify-end' : ''}`} style={{ animationDelay: `${idx * 0.05}s` }}>
              {msg.role === 'assistant' && (
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center flex-shrink-0 shadow-lg shadow-indigo-500/20">
                  <Bot size={20} />
                </div>
              )}
              
              {msg.role === 'user' ? (
                <div className="flex flex-col items-end gap-2 max-w-[80%]">
                  {msg.fileId && msg.mimeType?.startsWith('image/') && (
                    <img 
                      src={`http://localhost:3001/v1/files/${msg.fileId}`} 
                      alt="Uploaded image" 
                      className="rounded-2xl max-w-sm max-h-64 object-cover shadow-md border border-slate-200/20"
                    />
                  )}
                  {msg.fileId && !msg.mimeType?.startsWith('image/') && (
                    <div className="flex items-center gap-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl text-sm font-medium">
                      <Paperclip size={14} className="text-indigo-500" />
                      <span>Attached Document</span>
                    </div>
                  )}
                  <div className="bg-gradient-to-br from-blue-600 to-indigo-600 text-white px-5 py-4 rounded-3xl rounded-tr-sm shadow-xl shadow-blue-600/20 text-[15px] leading-relaxed font-medium">
                    <p className="whitespace-pre-wrap m-0">{msg.content}</p>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-[85%] text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 glass-card px-6 py-5 rounded-3xl rounded-tl-sm relative group">
                  <div className="prose prose-slate dark:prose-invert max-w-none
                    prose-p:my-2 prose-p:leading-loose
                    prose-headings:font-bold prose-headings:text-slate-900 dark:prose-headings:text-white
                    prose-code:bg-slate-100/50 prose-code:dark:bg-black/30 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:text-sm prose-code:font-mono prose-code:before:content-none prose-code:after:content-none prose-code:border prose-code:border-slate-200/50 dark:prose-code:border-white/5
                    prose-pre:bg-[#0d1117] prose-pre:p-4 prose-pre:rounded-xl prose-pre:border prose-pre:border-slate-800
                    prose-ul:my-3 prose-ol:my-3 prose-li:my-1
                    prose-strong:font-bold prose-strong:text-slate-900 dark:prose-strong:text-white
                    prose-blockquote:border-l-4 prose-blockquote:border-indigo-500 prose-blockquote:bg-indigo-500/5 prose-blockquote:px-4 prose-blockquote:py-1 prose-blockquote:rounded-r-lg prose-blockquote:not-italic">
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]} 
                      rehypePlugins={[rehypeHighlight]}

                    >
                      {msg.content}</ReactMarkdown>
                  </div>
                  {!msg.content && isLoading && (
                    <div className="flex gap-2 items-center text-indigo-400 mt-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm font-medium animate-pulse">Thinking...</span>
                    </div>
                  )}
                  {msg.content && (
                    <div className="absolute top-4 right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                      <button 
                        onClick={() => speakText(msg.id, msg.content)}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:shadow-md"
                        title={speakingId === msg.id ? "Stop reading" : "Read aloud"}
                      >
                        {speakingId === msg.id ? <Square size={16} className="text-red-500 fill-red-500" /> : <Volume2 size={16} />}
                      </button>
                      <button 
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:shadow-md"
                        title="Copy to clipboard"
                      >
                        {copiedId === msg.id ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {msg.role === 'user' && (
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-800 flex items-center justify-center flex-shrink-0 shadow-md">
                  <User size={20} className="text-slate-600 dark:text-slate-300" />
                </div>
              )}
            </div>
          ))}
          {/* Spacer to push messages above the absolute input overlay when scrolling to bottom */}
          <div className="h-32 flex-shrink-0" />
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input area */}
      <div className="p-4 absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent dark:from-[#06080C] dark:via-[#06080C] pt-10 pb-6 z-20">
        <div className="max-w-4xl mx-auto flex flex-col gap-3 relative">
          {selectedFile && (
            <div className="absolute -top-14 left-0 flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-200 glass-card px-4 py-2 rounded-xl animate-message">
              {selectedFile.type === 'application/pdf' ? (
                 <span className="bg-red-100 text-red-600 px-1.5 py-0.5 rounded text-xs font-bold">PDF</span>
              ) : selectedFile.name.endsWith('.docx') ? (
                 <span className="bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded text-xs font-bold">DOCX</span>
              ) : selectedFile.type.startsWith('image/') ? (
                 <span className="bg-green-100 text-green-600 px-1.5 py-0.5 rounded text-xs font-bold">IMG</span>
              ) : (
                 <span className="bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded text-xs font-bold">TXT</span>
              )}
              <span className="truncate max-w-[200px]">{selectedFile.name}</span>
              {isUploading ? (
                <div className="flex items-center gap-1.5 ml-1">
                  <Loader2 size={12} className="animate-spin text-indigo-500" />
                  <span className="text-[10px] text-indigo-500 font-bold uppercase">Processing...</span>
                </div>
              ) : (
                <button onClick={() => { setSelectedFile(null); setFileRecord(null); }} className="hover:text-red-500 ml-1 p-1 bg-black/5 dark:bg-white/10 rounded-full transition-colors">
                  <X size={12} />
                </button>
              )}
            </div>
          )}
          <div className="relative flex items-end gap-3 glass-card rounded-3xl p-2 shadow-2xl focus-within:ring-2 focus-within:ring-indigo-500/50 transition-all border border-slate-200/50 dark:border-white/10">
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={handleFileSelect}
              accept=".pdf,.docx,.txt,image/*"
            />
            <button 
              className="p-3 text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 mb-0.5 rounded-2xl hover:bg-indigo-500/10 transition-all active:scale-95"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || isLoading}
              title="Attach Document or Image"
            >
              <Paperclip size={22} />
            </button>
            <button 
              className={`p-3 mb-0.5 rounded-2xl transition-all active:scale-95 ${isListening ? 'text-red-500 bg-red-500/10 animate-pulse' : 'text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 dark:hover:text-indigo-400'}`}
              onClick={toggleListening}
              disabled={isLoading}
              title={isListening ? "Stop listening" : "Voice Input"}
            >
              <Mic size={22} />
            </button>
            <button 
              className={`p-3 mb-0.5 rounded-2xl transition-all active:scale-95 ${useWebSearch ? 'text-indigo-500 bg-indigo-500/10' : 'text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 dark:hover:text-indigo-400'}`}
              onClick={() => setUseWebSearch(!useWebSearch)}
              disabled={isLoading}
              title={useWebSearch ? "Web Search Enabled" : "Enable Web Search"}
            >
              <Globe size={22} />
            </button>
            <Textarea 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message AI Assistant..."
              className="min-h-[52px] max-h-[250px] w-full resize-none border-0 bg-transparent p-3.5 focus-visible:ring-0 shadow-none text-[15px] font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400/80 scrollbar-thin"
              rows={1}
              disabled={isLoading}
            />
            <Button 
              size="icon" 
              onClick={handleSubmit}
              disabled={!input.trim() || isLoading || isUploading}
              className="h-12 w-12 rounded-2xl mb-1 ml-2 flex-shrink-0 bg-gradient-to-br from-indigo-500 to-purple-600 hover:opacity-90 shadow-lg shadow-indigo-500/25 transition-all hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 border-0"
            >
              {isLoading ? <Loader2 size={20} className="animate-spin text-white" /> : <Send size={20} className="text-white ml-0.5" />}
            </Button>
          </div>
        </div>
        <p className="text-center text-xs font-medium text-slate-500 dark:text-slate-400 mt-4 tracking-wide">
          AI Assistant can make mistakes. Consider verifying important information.
        </p>
      </div>


    </div>
  );
}
