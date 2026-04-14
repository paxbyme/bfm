"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createApiClient, Transaction } from "@/lib/api";
import { formatAmount, formatAmountCompact, formatDate } from "@/lib/utils";
import { ArrowUpRight, ArrowDownRight, Plus, Bot, Globe, TrendingUp, TrendingDown, Zap } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import QuickAddForm from "./QuickAddForm";
import KPICard from "./KPICard";

type Period = "today" | "week" | "month";

interface Props { token: string; }

export default function OverviewClient({ token }: Props) {
  const [period, setPeriod] = useState<Period>("month");
  const api = createApiClient(token);

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ["analytics", "summary", period],
    queryFn: () => api.getSummary({ period }),
  });

  const { data: trend } = useQuery({
    queryKey: ["analytics", "trend", period],
    queryFn: () => api.getTrend({ period }),
  });

  const { data: txData } = useQuery({
    queryKey: ["transactions", "recent"],
    queryFn: () => api.getTransactions({ limit: 10, sortBy: "date", sortDir: "desc" }),
  });

  const { data: budgets } = useQuery({
    queryKey: ["budget-limits"],
    queryFn: () => api.getBudgetLimits(),
  });

  const periods: { value: Period; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "week", label: "This Week" },
    { value: "month", label: "This Month" },
  ];

  const hasData = txData?.items && txData.items.length > 0;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Overview</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Your business financial snapshot</p>
        </div>
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
          {periods.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                period === p.value
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Total Income"
          value={summaryLoading ? null : summary?.income ?? 0}
          pct={summary?.incomePct}
          color="income"
          loading={summaryLoading}
        />
        <KPICard
          label="Total Expenses"
          value={summaryLoading ? null : summary?.expense ?? 0}
          pct={summary?.expensePct}
          color="expense"
          loading={summaryLoading}
        />
        <KPICard
          label="Net Balance"
          value={summaryLoading ? null : summary?.net ?? 0}
          pct={summary?.netPct}
          color="neutral"
          loading={summaryLoading}
        />
        <KPICard
          label="Transactions"
          value={summaryLoading ? null : summary?.transactionCount ?? 0}
          color="count"
          loading={summaryLoading}
          isCount
        />
      </div>

      {/* Cash Flow Chart + Quick Add */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Cash Flow</h3>
              <p className="text-xs text-slate-400 mt-0.5">Income vs expenses over time</p>
            </div>
            {trend?.data && trend.data.length > 0 && (
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />Income</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" />Expense</span>
              </div>
            )}
          </div>

          {trend?.data && trend.data.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={trend.data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" strokeOpacity={0.8} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatAmountCompact}
                />
                <Tooltip
                  formatter={(value: number) => formatAmount(value)}
                  contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12, boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }}
                />
                <Area type="monotone" dataKey="income" stroke="#10b981" strokeWidth={2} fill="url(#incomeGrad)" name="Income" dot={false} activeDot={{ r: 4, fill: "#10b981" }} />
                <Area type="monotone" dataKey="expense" stroke="#f43f5e" strokeWidth={2} fill="url(#expenseGrad)" name="Expense" dot={false} activeDot={{ r: 4, fill: "#f43f5e" }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-3">
                <TrendingUp className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No data yet for this period</p>
              <p className="text-xs text-slate-400 mt-1">Log your first transaction to see the chart.</p>
            </div>
          )}
        </div>

        {/* Quick Add */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <div className="w-5 h-5 bg-indigo-600 rounded-md flex items-center justify-center">
              <Plus className="w-3 h-3 text-white" />
            </div>
            Quick Add
          </h3>
          <QuickAddForm token={token} />
        </div>
      </div>

      {/* Budget Alerts + Recent Transactions */}
      <div className={`grid gap-4 ${budgets && budgets.length > 0 ? "lg:grid-cols-3" : "lg:grid-cols-1"}`}>
        {/* Budget Progress */}
        {budgets && budgets.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Budget Alerts</h3>
            </div>
            <div className="space-y-4">
              {budgets.slice(0, 5).map((b) => {
                const isCritical = b.pct >= 100;
                const isWarning = b.pct >= 80;
                return (
                  <div key={b.id}>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{b.category.name}</span>
                      <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                        isCritical ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                          : isWarning ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                      }`}>
                        {b.pct}%
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isCritical ? "bg-rose-500" : isWarning ? "bg-amber-400" : "bg-emerald-500"
                        }`}
                        style={{ width: `${Math.min(b.pct, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                      {formatAmountCompact(b.spent)} / {formatAmountCompact(b.limitAmount)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent Transactions */}
        <div className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 ${budgets && budgets.length > 0 ? "lg:col-span-2" : ""}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Transactions</h3>
            {hasData && (
              <a href="/dashboard/transactions" className="text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 font-medium">
                View all
              </a>
            )}
          </div>

          {hasData ? (
            <div className="space-y-1">
              {txData!.items.slice(0, 8).map((tx: Transaction) => (
                <div key={tx.id} className="flex items-center gap-3 py-2.5 border-b border-slate-50 dark:border-slate-800/50 last:border-0">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    tx.type === "INCOME" ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-rose-100 dark:bg-rose-900/30"
                  }`}>
                    {tx.type === "INCOME" ? (
                      <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 text-rose-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: tx.category?.color ?? "#6366f1" }} />
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{tx.category.name}</p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <p className="text-xs text-slate-400">{formatDate(tx.date)}</p>
                      <span className={`inline-flex items-center gap-0.5 text-[10px] px-1 py-0.5 rounded font-medium ${
                        tx.source === "BOT"
                          ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400"
                          : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                      }`}>
                        {tx.source === "BOT" ? <Bot className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                        {tx.source}
                      </span>
                    </div>
                  </div>
                  <span className={`text-sm font-bold font-mono tabular-nums shrink-0 ${tx.type === "INCOME" ? "text-emerald-600" : "text-rose-500"}`}>
                    {tx.type === "INCOME" ? "+" : "−"}{formatAmountCompact(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-10">
              <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Bot className="w-7 h-7 text-indigo-500" />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">No transactions yet</p>
              <p className="text-xs text-slate-400 max-w-56 mx-auto">
                Send a voice message to your Telegram bot — or use Quick Add above.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
