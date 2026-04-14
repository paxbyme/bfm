"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createApiClient } from "@/lib/api";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";

interface Props { token: string; }

export default function QuickAddForm({ token }: Props) {
  const api = createApiClient(token);
  const queryClient = useQueryClient();
  const [type, setType] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [note, setNote] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.getCategories(),
  });

  const filtered = categories?.filter((c) => c.type === type) ?? [];

  const mutation = useMutation({
    mutationFn: () =>
      api.createTransaction({
        type,
        amount: parseFloat(amount),
        categoryId,
        date,
        note: note || undefined,
        source: "WEB",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      setAmount("");
      setNote("");
      setCategoryId("");
      toast.success("Transaction added!");
    },
    onError: () => toast.error("Failed to add transaction."),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !categoryId) return;
    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {/* Type toggle */}
      <div className="grid grid-cols-2 gap-2">
        {(["INCOME", "EXPENSE"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => { setType(t); setCategoryId(""); }}
            className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
              type === t
                ? t === "INCOME"
                  ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300"
                : "bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 transition-colors"
            }`}
          >
            <span className="flex items-center justify-center gap-1.5">
              {t === "INCOME"
                ? <ArrowUpRight className="w-3.5 h-3.5" />
                : <ArrowDownRight className="w-3.5 h-3.5" />}
              {t === "INCOME" ? "Income" : "Expense"}
            </span>
          </button>
        ))}
      </div>

      {/* Amount */}
      <input
        type="number"
        required
        placeholder="Amount (UZS)"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        min="0"
        step="100"
        className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
      />

      {/* Category */}
      <select
        required
        value={categoryId}
        onChange={(e) => setCategoryId(e.target.value)}
        className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="">Select category</option>
        {filtered.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>

      {/* Date */}
      <input
        type="date"
        required
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />

      {/* Note */}
      <input
        type="text"
        placeholder="Note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />

      <button
        type="submit"
        disabled={mutation.isPending || !amount || !categoryId}
        className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
      >
        {mutation.isPending ? "Saving..." : "Add Transaction"}
      </button>
    </form>
  );
}
