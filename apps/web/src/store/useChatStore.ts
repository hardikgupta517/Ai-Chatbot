import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  fileId?: string;
  mimeType?: string;
}

export interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
}

interface ChatState {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  messages: Message[];
  addMessage: (msg: Message) => void;
  appendMessageContent: (id: string, content: string) => void;
  clearMessages: () => void;
  conversations: Conversation[];
  fetchConversations: () => Promise<void>;
  fetchMessages: (conversationId: string) => Promise<void>;
  createNewChat: () => void;
  deleteChat: (id: string) => Promise<void>;
}

export const useChatStore = create<ChatState>((set, get) => ({
  isSidebarOpen: true,
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  activeConversationId: null,
  setActiveConversationId: (id) => set({ activeConversationId: id }),
  messages: [
    {
      id: 'system-init',
      role: 'assistant',
      content: 'Hello! I am your Enterprise AI Assistant. How can I help you architect your solution today?'
    }
  ],
  addMessage: (msg) => set((state) => ({ messages: [...state.messages, msg] })),
  appendMessageContent: (id, content) => set((state) => ({
    messages: state.messages.map(msg => 
      msg.id === id ? { ...msg, content: msg.content + content } : msg
    )
  })),
  clearMessages: () => set({ messages: [] }),
  conversations: [],
  fetchConversations: async () => {
    try {
      const res = await fetch('http://localhost:3001/v1/chat/conversations');
      if (res.ok) {
        const data = await res.json();
        set({ conversations: data });
      }
    } catch (e) {
      console.error('Failed to fetch conversations', e);
    }
  },
  fetchMessages: async (conversationId: string) => {
    try {
      const res = await fetch(`http://localhost:3001/v1/chat/conversations/${conversationId}/messages`);
      if (res.ok) {
        const data = await res.json();
        if (data.length > 0) {
          set({ 
            messages: data.map((m: { id: string; role: string; content: string; fileId?: string; file?: { mimeType: string } }) => ({
              id: m.id,
              role: m.role.toLowerCase(),
              content: m.content,
              fileId: m.fileId,
              mimeType: m.file?.mimeType
            }))
          });
        }
      }
    } catch (e) {
      console.error('Failed to fetch messages', e);
    }
  },
  createNewChat: () => {
    set({ 
      activeConversationId: uuidv4(),
      messages: [
        {
          id: 'system-init',
          role: 'assistant',
          content: 'Hello! I am your Enterprise AI Assistant. How can I help you architect your solution today?'
        }
      ] 
    });
  },
  deleteChat: async (id: string) => {
    try {
      await fetch(`http://localhost:3001/v1/chat/conversations/${id}`, { method: 'DELETE' });
      const currentConversations = get().conversations;
      set({ conversations: currentConversations.filter(c => c.id !== id) });
      
      if (get().activeConversationId === id) {
        get().createNewChat();
      }
    } catch (e) {
      console.error('Failed to delete chat', e);
    }
  }
}));
