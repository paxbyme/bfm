"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { formatAmount } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface KPICardProps {
  label: string;
  value: number | null;
  prevValue?: number;
  pct?: number | null;
  color: "income" | "expense" | "neutral" | "count";
  loading?: boolean;
  isCount?: boolean;
}

const colorMap = {
  income: {
    border: "border-l-emerald-500",
    value: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    badge: "text-emerald-600",
    glow: "shadow-emerald-100 dark:shadow-emerald-900/20",
  },
  expense: {
    border: "border-l-rose-500",
    value: "text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
    badge: "text-rose-600",
    glow: "shadow-rose-100 dark:shadow-rose-900/20",
  },
  neutral: {
    border: "border-l-indigo-500",
    value: "text-indigo-700 dark:text-indigo-300",
    dot: "bg-indigo-500",
    badge: "text-indigo-600",
    glow: "shadow-indigo-100 dark:shadow-indigo-900/20",
  },
  count: {
    border: "border-l-slate-400",
    value: "text-slate-700 dark:text-slate-300",
    dot: "bg-slate-400",
    badge: "text-slate-500",
    glow: "shadow-slate-100 dark:shadow-none",
  },
};

export default function KPICard({ label, value, pct, color, loading, isCount }: KPICardProps) {
  const c = colorMap[color];
  const isPositive = pct !== null && pct !== undefined && pct > 0;
  const isNegative = pct !== null && pct !== undefined && pct < 0;

  return (
    <div className={cn(
      "bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 p-5 shadow-sm",
      c.border,
      c.glow,
    )}>
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</p>
        <div className={cn("w-2 h-2 rounded-full mt-1 shadow-sm", c.dot)} />
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="h-8 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse w-3/4" />
          <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse w-1/2" />
        </div>
      ) : (
        <>
          <p className={cn("text-2xl font-bold font-mono tabular-nums tracking-tight leading-none mb-2", c.value)}>
            {isCount ? (value ?? 0).toLocaleString() : formatAmount(value ?? 0)}
          </p>

          {pct !== null && pct !== undefined ? (
            <div className="flex items-center gap-1.5">
              <span className={cn(
                "flex items-center gap-0.5 text-xs font-bold px-1.5 py-0.5 rounded-full",
                isPositive ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                  : isNegative ? "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                  : "bg-slate-100 text-slate-500 dark:bg-slate-800",
              )}>
                {isPositive ? <TrendingUp className="w-3 h-3" /> : isNegative ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {isPositive ? "+" : ""}{pct?.toFixed(1)}%
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">vs prev period</span>
            </div>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500">Current period</p>
          )}
        </>
      )}
    </div>
  );
}
