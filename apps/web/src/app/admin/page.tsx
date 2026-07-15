"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ShieldAlert, Users, MessageSquare, Files, Activity, Loader2, Zap } from "lucide-react";

interface AdminStats {
  overview: {
    totalUsers: number;
    totalConversations: number;
    totalMessages: number;
    totalFiles: number;
    totalTokens: number;
  };
  recentUsers: any[];
  activeUsers: any[];
}

export default function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('http://localhost:3001/v1/admin/dashboard')
      .then(res => {
        if (!res.ok) throw new Error("Not authorized");
        return res.json();
      })
      .then(data => {
        setStats(data);
        setLoading(false);
      })
      .catch(() => {
        router.push("/");
      });
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#06080C]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#06080C] p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
              <ShieldAlert className="text-indigo-500" />
              Admin Dashboard
            </h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1">Platform overview and analytics</p>
          </div>
          <button 
            onClick={() => router.push('/')}
            className="px-4 py-2 bg-indigo-500 text-white rounded-xl font-medium hover:bg-indigo-600 transition-all shadow-lg shadow-indigo-500/20"
          >
            Back to App
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
          <StatCard icon={<Users />} label="Total Users" value={stats?.overview.totalUsers || 0} />
          <StatCard icon={<MessageSquare />} label="Conversations" value={stats?.overview.totalConversations || 0} />
          <StatCard icon={<Activity />} label="Total Messages" value={stats?.overview.totalMessages || 0} />
          <StatCard icon={<Files />} label="Files Uploaded" value={stats?.overview.totalFiles || 0} />
          <StatCard icon={<Zap />} label="Tokens Used" value={stats?.overview.totalTokens || 0} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="glass-card rounded-3xl p-6 border border-slate-200 dark:border-white/10">
            <h2 className="text-xl font-semibold mb-6 text-slate-800 dark:text-slate-100">Recent Signups</h2>
            <div className="space-y-4">
              {stats?.recentUsers.map(user => (
                <div key={user.id} className="flex justify-between items-center p-4 bg-slate-100/50 dark:bg-white/5 rounded-2xl">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{user.email}</p>
                    <p className="text-xs text-slate-500">{new Date(user.createdAt).toLocaleDateString()}</p>
                  </div>
                  {user.isAdmin && <span className="bg-indigo-100 text-indigo-700 text-xs px-2 py-1 rounded-lg font-bold">ADMIN</span>}
                </div>
              ))}
            </div>
          </div>
          
          <div className="glass-card rounded-3xl p-6 border border-slate-200 dark:border-white/10">
            <h2 className="text-xl font-semibold mb-6 text-slate-800 dark:text-slate-100">Top Users (Conversations)</h2>
            <div className="space-y-4">
              {stats?.activeUsers.map(user => (
                <div key={user.id} className="flex justify-between items-center p-4 bg-slate-100/50 dark:bg-white/5 rounded-2xl">
                  <p className="font-medium text-slate-900 dark:text-slate-100">{user.email}</p>
                  <span className="font-bold text-lg text-indigo-500">{user._count.conversations}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: number }) {
  return (
    <div className="glass-card p-6 rounded-3xl border border-slate-200 dark:border-white/10 relative overflow-hidden group">
      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity transform group-hover:scale-110">
        <div className="w-16 h-16 [&>svg]:w-full [&>svg]:h-full text-indigo-500">{icon}</div>
      </div>
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">{label}</p>
      <p className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">{value}</p>
    </div>
  );
}
