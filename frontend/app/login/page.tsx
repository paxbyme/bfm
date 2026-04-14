import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { BarChart3 } from "lucide-react";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.bizflowToken) redirect("/dashboard");
  if (session?.user?.needsOnboarding) redirect("/onboarding");

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      {/* Background grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:48px_48px]" />

      <div className="relative w-full max-w-md">
        {/* Logo card */}
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-10 shadow-2xl">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">BizFlow</h1>
              <p className="text-xs text-slate-400">Business Finance Manager</p>
            </div>
          </div>

          {/* Headline */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">
              Take control of your finances
            </h2>
            <p className="text-slate-400 text-sm leading-relaxed">
              Log transactions via voice on Telegram. Track everything on your dashboard. Built for Uzbek SMBs.
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            {[
              { label: "Voice logging", icon: "🎙️" },
              { label: "Real-time sync", icon: "⚡" },
              { label: "Smart alerts", icon: "📊" },
            ].map((f) => (
              <div key={f.label} className="bg-white/5 rounded-xl p-3 text-center border border-white/5">
                <div className="text-lg mb-1">{f.icon}</div>
                <p className="text-xs text-slate-400 font-medium">{f.label}</p>
              </div>
            ))}
          </div>

          {/* Sign in form */}
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/" });
            }}
          >
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-3 bg-white text-slate-900 hover:bg-slate-50 font-semibold py-3 px-4 rounded-xl transition-all duration-200 shadow-sm hover:shadow group"
            >
              <GoogleIcon />
              <span>Continue with Google</span>
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-500">
            By signing in, you agree to our terms of service and privacy policy.
          </p>
        </div>

        {/* Decorative elements */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4" />
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853" />
      <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335" />
    </svg>
  );
}
