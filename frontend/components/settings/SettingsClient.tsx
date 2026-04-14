"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createApiClient } from "@/lib/api";
import { formatAmount, currentMonth } from "@/lib/utils";
import { Copy, RefreshCw, UserMinus, Shield, Bot, Building2, AlertTriangle, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import Image from "next/image";

interface Props { token: string; userId: string; }

export default function SettingsClient({ token, userId }: Props) {
  const api = createApiClient(token);
  const queryClient = useQueryClient();
  const month = currentMonth();
  const [saving, setSaving] = useState(false);

  const { data: company, isLoading } = useQuery({
    queryKey: ["company"],
    queryFn: () => api.getCompany(),
  });

  const { data: budgets } = useQuery({
    queryKey: ["budget-limits", month],
    queryFn: () => api.getBudgetLimits(month),
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.getCategories(),
  });

  const [companyForm, setCompanyForm] = useState({ name: "", timezone: "", currency: "" });
  const [budgetInputs, setBudgetInputs] = useState<Record<string, string>>({});

  // Initialize form from company data
  if (company && !companyForm.name) {
    setCompanyForm({ name: company.name, timezone: company.timezone, currency: company.currency });
  }

  const updateCompany = useMutation({
    mutationFn: () => api.updateCompany(companyForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company"] });
      toast.success("Company updated.");
    },
    onError: () => toast.error("Failed to update."),
  });

  const regenerateInvite = useMutation({
    mutationFn: () => api.regenerateInvite(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company"] });
      toast.success("Invite code regenerated.");
    },
  });

  const updateRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: "ADMIN" | "VIEWER" }) =>
      api.updateMemberRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company"] });
      toast.success("Role updated.");
    },
  });

  const removeMember = useMutation({
    mutationFn: (uid: string) => api.removeMember(uid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company"] });
      toast.success("Member removed.");
    },
  });

  const upsertBudget = useMutation({
    mutationFn: ({ categoryId, amount }: { categoryId: string; amount: number }) =>
      api.upsertBudgetLimit({ categoryId, month, limitAmount: amount }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budget-limits"] });
      toast.success("Budget limit saved.");
    },
    onError: () => toast.error("Failed to save budget."),
  });

  const deleteAllTx = useMutation({
    mutationFn: () => fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/company/transactions`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }).then(r => r.json()),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      toast.success(`Deleted ${data.deleted} transactions.`);
    },
  });

  const expenseCategories = categories?.filter(c => c.type === "EXPENSE") ?? [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Manage your company and integrations</p>
      </div>

      {/* Company Profile */}
      <Section title="Company Profile" icon={<Building2 className="w-4 h-4" />}>
        <div className="space-y-4">
          <FormField label="Company Name">
            <input
              type="text"
              value={companyForm.name}
              onChange={(e) => setCompanyForm(f => ({ ...f, name: e.target.value }))}
              className={inputClass}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Timezone">
              <select value={companyForm.timezone} onChange={(e) => setCompanyForm(f => ({ ...f, timezone: e.target.value }))} className={inputClass}>
                <option value="Asia/Tashkent">Asia/Tashkent</option>
                <option value="Asia/Almaty">Asia/Almaty</option>
                <option value="Europe/Moscow">Europe/Moscow</option>
                <option value="UTC">UTC</option>
              </select>
            </FormField>
            <FormField label="Currency">
              <select value={companyForm.currency} onChange={(e) => setCompanyForm(f => ({ ...f, currency: e.target.value }))} className={inputClass}>
                <option value="UZS">UZS — Uzbek Som</option>
                <option value="USD">USD — US Dollar</option>
              </select>
            </FormField>
          </div>
          <button
            onClick={() => updateCompany.mutate()}
            disabled={updateCompany.isPending}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            {updateCompany.isPending ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </Section>

      {/* Telegram Integration */}
      <Section title="Telegram Bot" icon={<Bot className="w-4 h-4" />}>
        <div className="space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4">
            <p className="text-xs text-slate-500 mb-1 font-medium">Invite Code</p>
            <div className="flex items-center gap-2">
              <code className="text-base font-mono font-bold text-indigo-600 dark:text-indigo-400 flex-1 truncate">
                {company?.inviteCode ?? "—"}
              </code>
              <button
                onClick={() => { if (company) { navigator.clipboard.writeText(company.inviteCode); toast.success("Copied!"); } }}
                className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={() => regenerateInvite.mutate()}
                disabled={regenerateInvite.isPending}
                className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${regenerateInvite.isPending ? "animate-spin" : ""}`} />
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-2">Share this code with team members to link their Telegram accounts.</p>
          </div>

          {/* Connected Telegram users */}
          {company?.telegramUsers && company.telegramUsers.length > 0 && (
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">Connected Telegram Users</p>
              <div className="space-y-2">
                {company.telegramUsers.map(u => (
                  <div key={u.id} className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                    <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/40 rounded-full flex items-center justify-center text-indigo-600 font-bold text-sm">
                      {u.firstName[0]}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{u.firstName}</p>
                      {u.username && <p className="text-xs text-slate-400">@{u.username}</p>}
                    </div>
                    <span className="text-xs px-2 py-0.5 bg-slate-200 dark:bg-slate-700 rounded-full text-slate-600 dark:text-slate-400 font-medium">
                      {u.language}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* Team Members */}
      <Section title="Team Members" icon={<Shield className="w-4 h-4" />}>
        <div className="space-y-2">
          {company?.users?.map(member => (
            <div key={member.id} className="flex items-center gap-3 px-3 py-2.5 border border-slate-100 dark:border-slate-800 rounded-xl">
              {member.avatarUrl ? (
                <Image src={member.avatarUrl} alt={member.name} width={32} height={32} className="rounded-full" />
              ) : (
                <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-white text-sm font-semibold">
                  {member.name[0]}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{member.name}</p>
                <p className="text-xs text-slate-400 truncate">{member.email}</p>
              </div>
              <select
                value={member.role}
                disabled={member.id === userId}
                onChange={(e) => updateRole.mutate({ userId: member.id, role: e.target.value as "ADMIN" | "VIEWER" })}
                className="text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
              >
                <option value="ADMIN">Admin</option>
                <option value="VIEWER">Viewer</option>
              </select>
              {member.id !== userId && (
                <button
                  onClick={() => { if (confirm("Remove this member?")) removeMember.mutate(member.id); }}
                  className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors"
                >
                  <UserMinus className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </Section>

      {/* Budget Limits */}
      <Section title="Budget Limits" icon={<AlertTriangle className="w-4 h-4" />}>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Set monthly spending limits per expense category. You&apos;ll get alerted at 80% and 100%.
        </p>
        <div className="space-y-3">
          {expenseCategories.map(cat => {
            const existing = budgets?.find(b => b.categoryId === cat.id);
            const inputVal = budgetInputs[cat.id] ?? (existing ? (existing.limitAmount).toFixed(0) : "");
            return (
              <div key={cat.id} className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full shrink-0" style={{ background: cat.color }} />
                <p className="text-sm text-slate-700 dark:text-slate-300 flex-1 truncate">{cat.name}</p>
                {existing && (
                  <div className="text-xs text-slate-400 w-24 text-right">
                    {existing.pct}% used
                  </div>
                )}
                <input
                  type="number"
                  placeholder="Limit (UZS)"
                  value={inputVal}
                  onChange={(e) => setBudgetInputs(prev => ({ ...prev, [cat.id]: e.target.value }))}
                  className="w-36 text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <button
                  onClick={() => {
                    const amount = parseFloat(inputVal);
                    if (!isNaN(amount) && amount > 0) {
                      upsertBudget.mutate({ categoryId: cat.id, amount });
                    }
                  }}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  Save
                </button>
              </div>
            );
          })}
        </div>
      </Section>

      {/* Danger Zone */}
      <Section title="Danger Zone" icon={<Trash2 className="w-4 h-4 text-rose-600" />} danger>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-3 border-b border-rose-100 dark:border-rose-900/30">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Delete all transactions</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Permanently remove all transaction data for this company.</p>
            </div>
            <button
              onClick={() => { if (confirm("Delete ALL transactions? This cannot be undone.")) deleteAllTx.mutate(); }}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-semibold transition-colors shrink-0"
            >
              Delete All
            </button>
          </div>
        </div>
      </Section>
    </div>
  );
}

const inputClass = "w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500";

function Section({ title, icon, children, danger }: { title: string; icon: React.ReactNode; children: React.ReactNode; danger?: boolean }) {
  return (
    <div className={`bg-white dark:bg-slate-900 rounded-2xl border p-6 ${danger ? "border-rose-200 dark:border-rose-900/50" : "border-slate-200 dark:border-slate-800"}`}>
      <div className={`flex items-center gap-2 mb-5 ${danger ? "text-rose-600" : "text-slate-900 dark:text-white"}`}>
        {icon}
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{label}</label>
      {children}
    </div>
  );
}
