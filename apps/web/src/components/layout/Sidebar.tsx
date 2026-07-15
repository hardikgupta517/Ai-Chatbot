"use client";

import { useEffect, useState } from "react";
import { useChatStore } from "@/store/useChatStore";
import { Button } from "../ui/button";
import { PlusCircle, MessageSquare, Settings, Trash2, X, Sun, Moon, Monitor, ShieldAlert } from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";

export function Sidebar() {
  const [showSettings, setShowSettings] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [usage, setUsage] = useState<any>(null);
  const { setTheme, theme, resolvedTheme } = useTheme();
  const router = useRouter();
  const { 
    isSidebarOpen, 
    conversations, 
    fetchConversations, 
    createNewChat, 
    deleteChat,
    setActiveConversationId
  } = useChatStore();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (showSettings) {
      fetch('http://localhost:3001/v1/auth/me/usage')
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.tokens === 'number') {
          setUsage(data);
        }
      })
      .catch(console.error);
    }
  }, [showSettings]);

  if (!isSidebarOpen) return null;

  return (
    <>
      <div className="w-64 h-screen bg-slate-900/80 dark:bg-[#0B0E14]/90 backdrop-blur-2xl text-slate-200 flex flex-col border-r border-white/10 dark:border-white/5 transition-all relative z-10 shadow-2xl">
        <div className="p-5 border-b border-white/5">
          <Button 
            className="w-full justify-start gap-3 bg-white/10 hover:bg-white/20 dark:bg-white/5 dark:hover:bg-white/10 text-slate-100 border border-white/10 shadow-lg backdrop-blur-md transition-all hover:scale-[1.02] active:scale-[0.98]" 
            variant="secondary"
            onClick={createNewChat}
          >
            <PlusCircle size={18} className="text-blue-400" />
            <span className="font-medium tracking-wide">New Chat</span>
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
          <p className="text-xs text-slate-400 font-bold mb-4 uppercase tracking-widest pl-2">Recent</p>
          <div className="flex flex-col gap-1.5">
            {conversations.map((chat) => (
              <div key={chat.id} className="group flex items-center justify-between p-2.5 hover:bg-white/10 dark:hover:bg-white/5 rounded-xl text-sm transition-all cursor-pointer">
                <button 
                  className="flex items-center gap-3 flex-1 overflow-hidden text-left"
                  onClick={() => setActiveConversationId(chat.id)}
                >
                  <MessageSquare size={16} className="flex-shrink-0 text-indigo-400/70 group-hover:text-indigo-400 transition-colors" />
                  <span className="truncate font-medium text-slate-300 group-hover:text-white transition-colors">{chat.title || 'New Chat'}</span>
                </button>
                <button 
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-all"
                  onClick={() => deleteChat(chat.id)}
                  title="Delete Chat"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-auto pb-6 pt-4 border-t border-white/5 px-4 bg-gradient-to-t from-black/20 to-transparent flex flex-col gap-1">

            <button 
              onClick={() => router.push('/admin')}
              className="flex items-center gap-3 w-full p-3 hover:bg-white/10 dark:hover:bg-white/5 rounded-xl text-sm text-left transition-all group"
            >
              <ShieldAlert size={18} className="text-indigo-400 group-hover:text-indigo-300 transition-colors" />
              <span className="font-medium text-slate-300 group-hover:text-white transition-colors">Admin Dashboard</span>
            </button>

          <button 
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-3 w-full p-3 hover:bg-white/10 dark:hover:bg-white/5 rounded-xl text-sm text-left transition-all group"
          >
            <Settings size={18} className="text-slate-400 group-hover:text-white transition-colors" />
            <span className="font-medium text-slate-300 group-hover:text-white transition-colors">Settings</span>
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-md p-6 relative border border-slate-200 dark:border-slate-700">
            <button 
              onClick={() => setShowSettings(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={20} />
            </button>
            <h2 className="text-xl font-semibold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
              <Settings size={20} />
              Platform Settings
            </h2>
            
            <div className="space-y-6">
              {/* Theme Preference */}
              <div>
                <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Theme Preference</h3>
                {mounted ? (
                  <div className="flex gap-2">
                    <button 
                      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        theme === 'light' 
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md' 
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      onClick={() => setTheme('light')}
                    >
                      <Sun size={16} />
                      Light
                    </button>
                    <button 
                      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        theme === 'dark' 
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md' 
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      onClick={() => setTheme('dark')}
                    >
                      <Moon size={16} />
                      Dark
                    </button>
                    <button 
                      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        theme === 'system' 
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md' 
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      onClick={() => setTheme('system')}
                    >
                      <Monitor size={16} />
                      System
                    </button>
                  </div>
                ) : (
                  <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                )}
                {mounted && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    Currently using: <span className="font-medium capitalize">{resolvedTheme}</span> mode
                  </p>
                )}
              </div>

              {/* API Configuration */}
              <div>
                <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">API Configuration</h3>
                <input 
                  type="password" 
                  placeholder="sk-..." 
                  className="w-full text-sm p-2.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-600" 
                  defaultValue="••••••••••••••••••••••••"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Your API keys are stored securely on your local device.</p>
              </div>

              {/* Usage Stats */}
              {usage && usage.tokens !== undefined && usage.limit !== undefined && (
                <div>
                  <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 flex justify-between">
                    <span>Usage Statistics</span>
                    <span className="text-xs text-indigo-500 font-bold">{((usage.tokens / usage.limit) * 100).toFixed(1)}%</span>
                  </h3>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5 mb-1.5">
                    <div className="bg-indigo-500 h-2.5 rounded-full" style={{ width: `${Math.min((usage.tokens / usage.limit) * 100, 100)}%` }}></div>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {usage.tokens.toLocaleString()} / {usage.limit.toLocaleString()} tokens used
                  </p>
                </div>
              )}
              
              {/* Save */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                <Button onClick={() => setShowSettings(false)}>Save Changes</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
