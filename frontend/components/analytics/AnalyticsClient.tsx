"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createApiClient, ForecastCategory, ForecastData } from "@/lib/api";
import { formatAmount, formatAmountCompact } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, ReferenceLine,
} from "recharts";
import { TrendingUp, TrendingDown, Minus, Zap, Calendar, Target, BarChart3, Sparkles } from "lucide-react";

interface Props { token: string; }

type Period = "week" | "month" | "6months";

const INCOME_COLORS = ["#10b981", "#34d399", "#6ee7b7", "#a7f3d0", "#d1fae5"];
const EXPENSE_COLORS = ["#f43f5e", "#fb7185", "#fda4af", "#fecdd3", "#ffe4e6"];

export default function AnalyticsClient({ token }: Props) {
  const [period, setPeriod] = useState<Period>("month");
  const [activeTab, setActiveTab] = useState<"overview" | "forecast">("overview");
  const api = createApiClient(token);

  const { data: byCategory } = useQuery({
    queryKey: ["analytics", "by-category", period],
    queryFn: () => api.getByCategory({ period: period === "6months" ? "month" : period }),
  });

  const { data: trend } = useQuery({
    queryKey: ["analytics", "trend", period],
    queryFn: () => api.getTrend({ period }),
  });

  const { data: heatmap } = useQuery({
    queryKey: ["analytics", "heatmap"],
    queryFn: () => api.getHeatmap(),
  });

  const { data: forecast, isLoading: forecastLoading } = useQuery({
    queryKey: ["analytics", "forecast"],
    queryFn: () => api.getForecast(),
    enabled: activeTab === "forecast",
  });

  const incomeBreakdown = byCategory?.filter(c => c.type === "INCOME").sort((a, b) => b.total - a.total) ?? [];
  const expenseBreakdown = byCategory?.filter(c => c.type === "EXPENSE").sort((a, b) => b.total - a.total) ?? [];

  const periods: { value: Period; label: string }[] = [
    { value: "week", label: "This Week" },
    { value: "month", label: "This Month" },
    { value: "6months", label: "Last 6 Months" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {activeTab === "forecast" ? "30-day cash flow projection" : "Deep dive into your financials"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Tab switcher */}
          <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
            <button
              onClick={() => setActiveTab("overview")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === "overview"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"}`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab("forecast")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === "forecast"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"}`}
            >
              <Zap className="w-3.5 h-3.5" />
              Forecast
            </button>
          </div>

          {/* Period selector — only on overview */}
          {activeTab === "overview" && (
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
              {periods.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setPeriod(p.value)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${period === p.value
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── OVERVIEW TAB ──────────────────────────────────────────────────── */}
      {activeTab === "overview" && (
        <>
          {/* Income vs Expense bar chart */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Income vs Expense</h3>
            <p className="text-xs text-slate-400 mb-4">Grouped by {period === "6months" ? "month" : "day"}</p>
            {trend?.data && trend.data.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={trend.data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" strokeOpacity={0.8} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={formatAmountCompact} />
                  <Tooltip
                    formatter={(v: number) => formatAmount(v)}
                    contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12, boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="income" fill="#10b981" name="Income" radius={[4, 4, 0, 0]} maxBarSize={48} />
                  <Bar dataKey="expense" fill="#f43f5e" name="Expense" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart />
            )}
          </div>

          {/* Net profit trend */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Net Profit Trend</h3>
            <p className="text-xs text-slate-400 mb-4">Positive = more income than expenses</p>
            {trend?.data && trend.data.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trend.data.map(d => ({ ...d, net: d.income - d.expense }))}>
                  <defs>
                    <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" strokeOpacity={0.8} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={formatAmountCompact} />
                  <ReferenceLine y={0} stroke="#e2e8f0" strokeDasharray="4 4" />
                  <Tooltip
                    formatter={(v: number) => formatAmount(v)}
                    contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="net" stroke="#6366f1" strokeWidth={2.5} fill="url(#netGrad)" name="Net Profit" dot={{ r: 3, fill: "#6366f1" }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart />
            )}
          </div>

          {/* Donut charts row */}
          <div className="grid lg:grid-cols-2 gap-4">
            <DonutCard title="Expense Breakdown" data={expenseBreakdown} colors={EXPENSE_COLORS} emptyLabel="No expenses recorded" />
            <DonutCard title="Income Breakdown" data={incomeBreakdown} colors={INCOME_COLORS} emptyLabel="No income recorded" />
          </div>

          {/* Top categories */}
          <div className="grid lg:grid-cols-2 gap-4">
            <TopBarsCard title="Top Expense Categories" data={expenseBreakdown.slice(0, 5)} color="#f43f5e" />
            <TopBarsCard title="Top Income Sources" data={incomeBreakdown.slice(0, 5)} color="#10b981" />
          </div>

          {/* Day of week heatmap */}
          {heatmap && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Spending by Day of Week</h3>
              <p className="text-xs text-slate-400 mb-4">Last 90 days of expense activity</p>
              <div className="flex gap-2 items-end">
                {heatmap.map((d) => {
                  const max = Math.max(...heatmap.map(x => x.total));
                  const height = max > 0 ? Math.max(12, (d.total / max) * 120) : 12;
                  return (
                    <div key={d.label} className="flex-1 flex flex-col items-center gap-1.5">
                      {d.total > 0 && <p className="text-[10px] text-slate-400">{formatAmountCompact(d.total)}</p>}
                      <div
                        className="w-full rounded-t-lg transition-all"
                        style={{
                          height,
                          background: `linear-gradient(to top, #6366f1, #818cf8)`,
                          opacity: d.total === 0 ? 0.2 : Math.max(0.3, d.total / max),
                        }}
                      />
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{d.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── FORECAST TAB ──────────────────────────────────────────────────── */}
      {activeTab === "forecast" && (
        <ForecastSection data={forecast ?? null} loading={forecastLoading} />
      )}
    </div>
  );
}

// ── Forecast Section ────────────────────────────────────────────────────────

function ForecastSection({ data, loading }: { data: ForecastData | null; loading: boolean }) {
  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-40 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
        <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Sparkles className="w-7 h-7 text-indigo-400" />
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Not enough data yet</p>
        <p className="text-xs text-slate-400 mt-1">Log at least one month of transactions for a forecast.</p>
      </div>
    );
  }

  const net = data.projectedNet;
  const isPositiveNet = net >= 0;

  // Build 14-day projected chart data
  const forecastChartData = data.dailyForecast.slice(0, 14).map(d => ({
    date: d.date.slice(5), // MM-DD
    projected_income: d.income,
    projected_expense: d.expense,
  }));

  const incomeCats = data.categories.filter(c => c.type === "INCOME").slice(0, 5);
  const expenseCats = data.categories.filter(c => c.type === "EXPENSE").slice(0, 5);

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-2xl p-6 text-white">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Target className="w-4 h-4 opacity-80" />
              <p className="text-sm font-medium opacity-90">30-Day Cash Flow Forecast</p>
            </div>
            <p className="text-xs opacity-70 mb-5">Based on your last {data.monthsOfData} months of data</p>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <p className="text-xs opacity-70 mb-0.5">Expected Income</p>
                <p className="text-xl font-bold font-mono tabular-nums">{formatAmountCompact(data.projectedIncome)}</p>
              </div>
              <div>
                <p className="text-xs opacity-70 mb-0.5">Expected Expenses</p>
                <p className="text-xl font-bold font-mono tabular-nums">{formatAmountCompact(data.projectedExpense)}</p>
              </div>
              <div>
                <p className="text-xs opacity-70 mb-0.5">Projected Net</p>
                <p className={`text-xl font-bold font-mono tabular-nums ${isPositiveNet ? "text-emerald-300" : "text-rose-300"}`}>
                  {isPositiveNet ? "+" : ""}{formatAmountCompact(net)}
                </p>
              </div>
            </div>
          </div>
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${isPositiveNet ? "bg-emerald-500/20" : "bg-rose-500/20"}`}>
            {isPositiveNet ? <TrendingUp className="w-7 h-7 text-emerald-300" /> : <TrendingDown className="w-7 h-7 text-rose-300" />}
          </div>
        </div>
      </div>

      {/* Projected daily chart */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center gap-2 mb-1">
          <Calendar className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Next 14 Days — Daily Projection</h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">Based on average daily rates from past months</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={forecastChartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={formatAmountCompact} />
            <Tooltip
              formatter={(v: number) => formatAmount(v)}
              contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="projected_income" fill="#10b981" fillOpacity={0.7} name="Proj. Income" radius={[3, 3, 0, 0]} maxBarSize={28} />
            <Bar dataKey="projected_expense" fill="#f43f5e" fillOpacity={0.7} name="Proj. Expense" radius={[3, 3, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Category breakdown */}
      <div className="grid lg:grid-cols-2 gap-4">
        <ForecastCategoryCard
          title="Projected Income Sources"
          categories={incomeCats}
          color="#10b981"
          accentClass="text-emerald-600"
        />
        <ForecastCategoryCard
          title="Projected Expense Categories"
          categories={expenseCats}
          color="#f43f5e"
          accentClass="text-rose-600"
        />
      </div>
    </div>
  );
}

function ForecastCategoryCard({
  title,
  categories,
  color,
  accentClass,
}: {
  title: string;
  categories: ForecastCategory[];
  color: string;
  accentClass: string;
}) {
  const max = Math.max(...categories.map(c => c.avgMonthly), 1);
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">{title}</h3>
      {categories.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">No data</p>
      ) : (
        <div className="space-y-3.5">
          {categories.map((c) => (
            <div key={c.categoryId}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{c.category.name}</p>
                  <TrendBadge trend={c.trend} />
                </div>
                <p className={`text-sm font-semibold font-mono tabular-nums ${accentClass}`}>{formatAmountCompact(c.avgMonthly)}</p>
              </div>
              <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${(c.avgMonthly / max) * 100}%`, background: color }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TrendBadge({ trend }: { trend: "up" | "down" | "stable" }) {
  if (trend === "up") return <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded-full"><TrendingUp className="w-2.5 h-2.5" />up</span>;
  if (trend === "down") return <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-rose-600 bg-rose-50 dark:bg-rose-900/30 px-1.5 py-0.5 rounded-full"><TrendingDown className="w-2.5 h-2.5" />down</span>;
  return <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full"><Minus className="w-2.5 h-2.5" />stable</span>;
}

// ── Shared helpers ────────────────────────────────────────────────────────

function EmptyChart() {
  return (
    <div className="h-[200px] flex flex-col items-center justify-center text-center">
      <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-3">
        <BarChart3 className="w-6 h-6 text-slate-400" />
      </div>
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No data for this period</p>
      <p className="text-xs text-slate-400 mt-1">Log transactions to see your analytics.</p>
    </div>
  );
}

function DonutCard({ title, data, colors, emptyLabel }: {
  title: string;
  data: { category: { name: string }; total: number }[];
  colors: string[];
  emptyLabel: string;
}) {
  const total = data.reduce((s, d) => s + d.total, 0);
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">{title}</h3>
      {data.length > 0 ? (
        <div className="flex gap-4 items-center">
          <PieChart width={150} height={150}>
            <Pie data={data} cx={70} cy={70} innerRadius={45} outerRadius={70} dataKey="total" paddingAngle={2}>
              {data.map((_, i) => (
                <Cell key={i} fill={colors[i % colors.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v: number) => formatAmount(v)} contentStyle={{ borderRadius: 8, fontSize: 11 }} />
          </PieChart>
          <div className="flex-1 space-y-2 min-w-0">
            {data.slice(0, 5).map((d, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: colors[i % colors.length] }} />
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate flex-1">{d.category.name}</p>
                <p className="text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-white shrink-0">{Math.round((d.total / total) * 100)}%</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-10">
          <p className="text-sm text-slate-400">{emptyLabel}</p>
        </div>
      )}
    </div>
  );
}

function TopBarsCard({ title, data, color }: {
  title: string;
  data: { category: { name: string }; total: number }[];
  color: string;
}) {
  const max = data[0]?.total ?? 1;
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">{title}</h3>
      {data.length > 0 ? (
        <div className="space-y-3">
          {data.map((d, i) => (
            <div key={i}>
              <div className="flex justify-between items-center mb-1">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{d.category.name}</p>
                <p className="text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-white ml-2 shrink-0">{formatAmountCompact(d.total)}</p>
              </div>
              <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${(d.total / max) * 100}%`, background: color }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-400 text-center py-6">No data</p>
      )}
    </div>
  );
}
