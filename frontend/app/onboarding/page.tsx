"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { BarChart3, CheckCircle2, Building2, Bot, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

const STEPS = ["Company Setup", "Connect Telegram", "Add Transaction", "Done"];

export default function OnboardingPage() {
  const { data: session, update } = useSession();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  // Step 1 form
  const [companyName, setCompanyName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Tashkent");
  const [currency, setCurrency] = useState("UZS");
  const [inviteCode, setInviteCode] = useState("");

  // Step 3 quick transaction
  const [txAmount, setTxAmount] = useState("");
  const [txType, setTxType] = useState<"INCOME" | "EXPENSE">("INCOME");

  const handleCompanySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user) return;
    setLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/auth/onboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          googleId: session.user.googleId,
          email: session.user.pendingEmail ?? session.user.email,
          name: session.user.pendingName ?? session.user.name,
          avatarUrl: session.user.pendingAvatar ?? session.user.image,
          companyName,
          timezone,
          currency,
        }),
      });

      if (!res.ok) throw new Error("Failed to create company");
      const data = await res.json();
      setToken(data.token);

      // Fetch company to get invite code
      const companyRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/company`, {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      const company = await companyRes.json();
      setInviteCode(company.inviteCode);

      await update({ ...session, user: { ...session.user, bizflowToken: data.token, needsOnboarding: false } });
      setStep(1);
    } catch {
      toast.error("Failed to create company. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = () => {
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 dark:from-slate-950 dark:to-indigo-950 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-slate-900 dark:text-white">BizFlow</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Welcome! Let&apos;s set up your workspace</h1>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-between mb-8">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
                i < step ? "bg-indigo-600 text-white" : i === step ? "bg-indigo-600 text-white ring-4 ring-indigo-100" : "bg-slate-200 text-slate-500"
              }`}>
                {i < step ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-1 rounded-full mx-1 transition-colors ${i < step ? "bg-indigo-600" : "bg-slate-200"}`} style={{ width: 40 }} />
              )}
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-8">
          {/* Step 1: Company Setup */}
          {step === 0 && (
            <form onSubmit={handleCompanySetup} className="space-y-5">
              <div className="flex items-center gap-3 mb-6">
                <Building2 className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Company Setup</h2>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Company Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Toshkent Trading LLC"
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Timezone</label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Asia/Tashkent">Asia/Tashkent (UZT)</option>
                    <option value="Asia/Almaty">Asia/Almaty (ALMT)</option>
                    <option value="Europe/Moscow">Europe/Moscow (MSK)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="UZS">UZS — Uzbek Som</option>
                    <option value="USD">USD — US Dollar</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !companyName.trim()}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-semibold py-2.5 rounded-xl transition-colors mt-2"
              >
                {loading ? "Creating..." : "Continue"}
              </button>
            </form>
          )}

          {/* Step 2: Connect Telegram */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 mb-6">
                <Bot className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Connect Telegram Bot</h2>
              </div>

              <ol className="space-y-4">
                {[
                  { step: "1", text: "Open Telegram and search for your bot" },
                  { step: "2", text: `Send /start to the bot` },
                  { step: "3", text: "Paste the invite code below when prompted" },
                ].map((item) => (
                  <li key={item.step} className="flex gap-3">
                    <div className="w-6 h-6 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {item.step}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{item.text}</p>
                  </li>
                ))}
              </ol>

              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                <p className="text-xs text-slate-500 mb-2 font-medium">Your Invite Code</p>
                <div className="flex items-center gap-2">
                  <code className="text-base font-mono font-bold text-indigo-600 dark:text-indigo-400 flex-1">
                    {inviteCode}
                  </code>
                  <button
                    onClick={() => { navigator.clipboard.writeText(inviteCode); toast.success("Copied!"); }}
                    className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div className="flex gap-3 mt-2">
                <button
                  onClick={() => setStep(2)}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl transition-colors"
                >
                  I&apos;ve connected the bot
                </button>
                <button
                  onClick={() => setStep(2)}
                  className="flex-1 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium py-2.5 rounded-xl transition-colors text-sm"
                >
                  Skip for now
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Add first transaction */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 mb-6">
                <Plus className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Log your first transaction</h2>
              </div>

              <div>
                <div className="flex gap-2 mb-4">
                  {(["INCOME", "EXPENSE"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setTxType(t)}
                      className={`flex-1 py-2 rounded-lg font-medium text-sm transition-colors ${
                        txType === t
                          ? t === "INCOME" ? "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300" : "bg-rose-100 text-rose-700 ring-1 ring-rose-300"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                      }`}
                    >
                      {t === "INCOME" ? "💚 Income" : "🔴 Expense"}
                    </button>
                  ))}
                </div>

                <input
                  type="number"
                  placeholder="Amount (UZS)"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleFinish}
                  className="flex-1 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium py-2.5 rounded-xl transition-colors text-sm"
                >
                  Skip
                </button>
                <button
                  onClick={handleFinish}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl transition-colors"
                >
                  Go to Dashboard
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
