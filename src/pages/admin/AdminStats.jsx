import { useState } from "react";
import { useAdminStats } from "@/hooks/admin/useAdminStats";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import {
  Users, Eye, UserPlus, Mail, RefreshCw, TrendingUp, Loader2,
  DatabaseZap, Key, Globe, MailCheck, Server, ShieldAlert, CheckCircle2
} from "lucide-react";

export function AdminStats() {
  const {
    loading,
    refreshing,
    flushing,
    todayStats,
    historyData,
    pageRequests,
    chatroomDisabled,
    savingRollback,
    liveQuotas,
    loadingQuotas,
    dbReadsTotal,
    dbWritesTotal,
    dbReads,
    dbWrites,
    fetchData,
    handleAuthorizeDiagnostics,
    handleClearDiagnosticsToken,
    handleFlush,
    handleToggleChatroom
  } = useAdminStats();

  const [chartMode, setChartMode] = useState("requests"); // "requests" | "database"

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#E8B84B]" />
        <p className="text-xs text-white/35 font-mono uppercase tracking-widest">Loading stats dashboard…</p>
      </div>
    );
  }

  // Calculate 30-Day stats summaries
  const totalPageRequests = historyData.reduce((acc, curr) => acc + (curr.page_views || 0), 0);
  const avgActiveUsers = Math.round(historyData.reduce((acc, curr) => acc + (curr.active_users || 0), 0) / (historyData.length || 1));
  const totalEmailsSent = historyData.reduce((acc, curr) => acc + (curr.resend_emails_sent || curr.emails_sent || 0), 0);

  // Map the real Appwrite page requests count
  const pageRequestsList = Object.entries(pageRequests)
    .map(([path, count]) => {
      let name = path;
      if (path === "/") name = "Homepage";
      else if (path === "/chat") name = "Live Chatroom";
      else if (path === "/artist") name = "Artist Hub";
      else if (path === "/forum") name = "Discussion Forum";
      return { path, name, count };
    })
    .sort((a, b) => b.count - a.count);

  const maxPageRequests = pageRequestsList.length > 0 ? pageRequestsList[0].count : 1;

  // Build Database Operations Chart data
  const databaseChartData = dbReads.map((item, idx) => {
    const writeItem = dbWrites?.[idx] || { value: 0 };
    const dateObj = new Date(item.date);
    return {
      date: dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      reads: item.value,
      writes: writeItem.value
    };
  });

  // Calculate database quota details
  const dbLimit = 500000;
  const dbUsageTotal = dbReadsTotal + dbWritesTotal;
  const readsPercent = Math.min(Math.round((dbReadsTotal / dbLimit) * 100), 100);
  const quotaExceeded = dbReadsTotal >= dbLimit;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/30">Analytics Portal</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold uppercase tracking-tight text-white font-display mt-1">Quota & Operations Stats</h1>
          <p className="text-xs text-white/40 font-light mt-0.5">Visualize request distributions, user interactions, and billing usage metrics.</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-white/8 hover:border-white/15 bg-white/[0.02] hover:bg-white/[0.04] text-white/80 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          
          <button
            onClick={handleFlush}
            disabled={flushing}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#E8B84B]/10 hover:bg-[#E8B84B]/15 border border-[#E8B84B]/20 text-[#E8B84B] rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            <DatabaseZap className="h-3.5 w-3.5" />
            {flushing ? "Syncing..." : "Sync Stats"}
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={Users}
          iconColor="text-[#E8B84B]"
          label="Active Users (Today)"
          value={todayStats.active_users}
          desc="Unique active user sessions"
        />
        <StatsCard
          icon={Eye}
          iconColor="text-blue-500"
          label="Page Requests (Today)"
          value={todayStats.page_views}
          desc="Cumulative requests logged"
        />
        <StatsCard
          icon={UserPlus}
          iconColor="text-emerald-500"
          label="New Signups (Today)"
          value={todayStats.new_signups}
          desc="Newly registered accounts"
        />
        <StatsCard
          icon={Mail}
          iconColor="text-purple-500"
          label="Resend Emails (Today)"
          value={todayStats.resend_emails_sent}
          desc="Resend delivery requests"
        />
      </div>

      {/* 30-Day Summaries and Database Billing Quota Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cumulative Summary */}
        <div className="lg:col-span-2 rounded-2xl border border-white/8 bg-white/[0.015] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-4 w-4 text-[#E8B84B]" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-white/50">30-Day Cumulative Summary</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-white/5">
              <div className="pt-4 sm:pt-0 sm:pl-0">
                <span className="text-xs text-white/35 font-light">Avg. Daily Active Users</span>
                <p className="text-2xl font-black text-white mt-1">{avgActiveUsers} <span className="text-[10px] text-[#E8B84B]">Users</span></p>
              </div>
              <div className="pt-4 sm:pt-0 sm:pl-6">
                <span className="text-xs text-white/35 font-light">Total Page Requests</span>
                <p className="text-2xl font-black text-white mt-1">{totalPageRequests.toLocaleString()} <span className="text-[10px] text-blue-500">Requests</span></p>
              </div>
              <div className="pt-4 sm:pt-0 sm:pl-6">
                <span className="text-xs text-white/35 font-light">Resend Emails Delivered</span>
                <p className="text-2xl font-black text-white mt-1">{totalEmailsSent.toLocaleString()} <span className="text-[10px] text-purple-500">Mails</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* Database Billing Quotas */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.015] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-rose-500" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-white/50">Appwrite Database Quota</h2>
            </div>
            {quotaExceeded ? (
              <span className="flex items-center gap-1 text-[9px] font-bold text-rose-500 uppercase tracking-widest px-2 py-0.5 rounded bg-rose-500/10">
                <ShieldAlert className="h-2.5 w-2.5" /> Exceeded
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-500 uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/10">
                <CheckCircle2 className="h-2.5 w-2.5" /> Healthy
              </span>
            )}
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-white/40">
                <span>Database Reads (30d)</span>
                <span className="font-bold text-white font-mono">{dbReadsTotal.toLocaleString()} / {dbLimit.toLocaleString()}</span>
              </div>
              <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${quotaExceeded ? "bg-rose-600" : "bg-rose-500"}`} 
                  style={{ width: `${readsPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[9px] text-white/20 font-light">
                <span>Quota limit: 500,000 Reads</span>
                <span>{readsPercent}% Consumed</span>
              </div>
            </div>

            <div className="border-t border-white/5 pt-3 flex justify-between items-center text-xs">
              <span className="text-white/40">Database Writes (30d)</span>
              <span className="font-black text-white font-mono">{dbWritesTotal.toLocaleString()} <span className="text-[10px] text-teal-400 font-light">Writes</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts & Breakdown Container */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Visual Charts */}
        <div className="lg:col-span-2 rounded-2xl border border-white/8 bg-white/[0.015] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-white/50">
                {chartMode === "requests" ? "Daily Page Requests & Active Sessions (30 Days)" : "Appwrite Database Queries (30 Days)"}
              </h3>
              <p className="text-[10px] text-white/30 font-light mt-0.5">
                {chartMode === "requests" ? "Comparison between route navigations and unique sessions." : "Comparison between reads and writes operations."}
              </p>
            </div>

            {/* Toggle switch */}
            <div className="flex bg-zinc-900 border border-white/5 p-1 rounded-xl shrink-0">
              <button
                onClick={() => setChartMode("requests")}
                className={`px-3 py-1 text-[9px] uppercase font-bold rounded-lg transition-all ${chartMode === "requests" ? "bg-white/10 text-white" : "text-white/40 hover:text-white/70"}`}
              >
                Requests
              </button>
              <button
                onClick={() => setChartMode("database")}
                className={`px-3 py-1 text-[9px] uppercase font-bold rounded-lg transition-all ${chartMode === "database" ? "bg-white/10 text-white" : "text-white/40 hover:text-white/70"}`}
              >
                DB Operations
              </button>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === "requests" ? (
                <BarChart data={historyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.3)" fontSize={9} tickLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={9} tickLine={false} />
                  <Tooltip contentStyle={{ background: "#18181B", borderColor: "rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "11px" }} />
                  <Legend wrapperStyle={{ fontSize: "10px", pt: 10 }} />
                  <Bar name="Page Requests" dataKey="page_views" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar name="Active Users" dataKey="active_users" fill="#E8B84B" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <BarChart data={databaseChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.3)" fontSize={9} tickLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={9} tickLine={false} />
                  <Tooltip contentStyle={{ background: "#18181B", borderColor: "rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "11px" }} />
                  <Legend wrapperStyle={{ fontSize: "10px", pt: 10 }} />
                  <Bar name="Database Reads" dataKey="reads" fill="#EC4899" radius={[4, 4, 0, 0]} />
                  <Bar name="Database Writes" dataKey="writes" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Page Request Breakdown List */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.015] p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-white/50">Page requests breakdown</h3>
            <p className="text-[10px] text-white/30 font-light mt-0.5">Real distribution of requests by router path.</p>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar max-h-[280px] space-y-4">
            {pageRequestsList.length === 0 ? (
              <div className="h-full flex items-center justify-center py-12 text-center text-xs text-white/20 italic">
                No route activity logged yet.
              </div>
            ) : (
              pageRequestsList.map((page) => {
                const percent = Math.round((page.count / maxPageRequests) * 100);
                return (
                  <div key={page.path} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-white/80 select-all">{page.path}</span>
                      <span className="font-bold text-white">{page.count} <span className="text-[9px] text-white/30 font-light">requests</span></span>
                    </div>
                    <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-rose-500 rounded-full transition-all duration-500" 
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chatroom Rollback & Global Controls */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.015] p-5 space-y-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-white/50">Global Rollback Controls</h3>
            <p className="text-[10px] text-white/30 font-light mt-0.5">Toggle site features offline for all users to cut database costs during spikes.</p>
          </div>

          <div className="p-4 rounded-xl border border-white/5 bg-white/[0.005] flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">Live Chatroom Public Access</span>
                {chatroomDisabled && (
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-500 tracking-wider">
                    OFFLINE
                  </span>
                )}
              </div>
              <p className="text-[10px] text-white/40 font-light max-w-sm leading-relaxed">
                When active, all users (including admins) visiting /chat see a maintenance view, preventing all chat message reads/writes.
              </p>
            </div>

            <button
              onClick={handleToggleChatroom}
              disabled={savingRollback}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${savingRollback ? "opacity-50 cursor-not-allowed" : ""} ${chatroomDisabled ? "bg-rose-500" : "bg-zinc-800"}`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${chatroomDisabled ? "translate-x-4" : "translate-x-0"}`}
              />
            </button>
          </div>
        </div>

        {/* Live Diagnostics Quota Panel */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.015] p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-white/50">Live Quota Diagnostics</h3>
                <p className="text-[10px] text-white/30 font-light mt-0.5">Real-time free tier consumption limits direct from platforms.</p>
              </div>
              {liveQuotas && (
                <button
                  onClick={handleClearDiagnosticsToken}
                  className="text-[9px] font-mono text-zinc-500 hover:text-zinc-300 transition-colors uppercase"
                >
                  Clear Key
                </button>
              )}
            </div>

            {!liveQuotas ? (
              <div className="p-6 rounded-xl border border-dashed border-white/8 bg-white/[0.005] flex flex-col items-center justify-center text-center gap-3">
                <Key className="h-6 w-6 text-zinc-500 animate-pulse" />
                <p className="text-xs text-white/45 max-w-xs leading-normal">
                  Live diagnostics requires authentication. Click below to authorize this session with your worker secret.
                </p>
                <button
                  onClick={handleAuthorizeDiagnostics}
                  disabled={loadingQuotas}
                  className="inline-flex items-center justify-center gap-1.5 px-4 h-9 bg-zinc-900 border border-zinc-800 hover:border-zinc-700/80 rounded-lg text-zinc-300 text-xs font-semibold"
                >
                  {loadingQuotas ? <Loader2 className="h-3 w-3 animate-spin" /> : "Authorize Diagnostics"}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {/* Cloudflare Worker */}
                <div className="p-3 rounded-xl border border-white/5 bg-white/[0.01] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-white/80">
                    <Globe className="h-3.5 w-3.5 text-blue-500" />
                    <span className="font-semibold">Cloudflare</span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Today Invocs</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.cloudflare?.today}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Monthly Total</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.cloudflare?.monthly}</span>
                    </div>
                  </div>
                </div>

                {/* Resend mail quota */}
                <div className="p-3 rounded-xl border border-white/5 bg-white/[0.01] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-white/80">
                    <MailCheck className="h-3.5 w-3.5 text-purple-500" />
                    <span className="font-semibold">Resend SMTP</span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Daily Deliveries</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.resend?.daily}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Monthly Active</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.resend?.monthly}</span>
                    </div>
                  </div>
                </div>

                {/* ImprovMX email forwards */}
                <div className="p-3 rounded-xl border border-white/5 bg-white/[0.01] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-white/80">
                    <Mail className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="font-semibold">ImprovMX Limit</span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Daily Used</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.improvmx?.dailyUsed}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Daily Limit</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.improvmx?.dailyLimit}</span>
                    </div>
                  </div>
                </div>

                {/* Appwrite executions */}
                <div className="p-3 rounded-xl border border-white/5 bg-white/[0.01] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-white/80">
                    <Server className="h-3.5 w-3.5 text-rose-500" />
                    <span className="font-semibold">Appwrite Cloud</span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Function Execs</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.appwrite?.count}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-white/45">
                      <span>Exec Status</span>
                      <span className="font-mono text-white/80 font-bold">{liveQuotas.appwrite?.live ? "Online" : "Offline"}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Sub-components
function StatsCard({ icon: Icon, iconColor, label, value, desc }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.015] p-4 flex items-center gap-4">
      <div className={`p-3 rounded-xl bg-white/5 ${iconColor} shrink-0`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-white/30">{label}</span>
        <p className="text-xl font-black text-white mt-0.5">{value?.toLocaleString()}</p>
        <span className="text-[9px] text-white/20 font-light leading-none">{desc}</span>
      </div>
    </div>
  );
}
