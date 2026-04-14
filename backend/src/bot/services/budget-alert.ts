import { format } from "date-fns";
import prisma from "../../prisma";
import { Bot } from "grammy";

let botRef: Bot | null = null;

export function setBotRef(bot: Bot) {
  botRef = bot;
}

function formatAmount(tiyin: number): string {
  return new Intl.NumberFormat("uz-UZ").format(tiyin / 100) + " UZS";
}

export async function checkBudgetAlert(companyId: string, categoryId: string) {
  const month = format(new Date(), "yyyy-MM");

  const limit = await prisma.budgetLimit.findFirst({
    where: { companyId, categoryId, month },
    include: { category: true },
  });

  if (!limit) return;

  // Calculate total spent this month for this category
  const from = new Date(`${month}-01T00:00:00Z`);
  const to = new Date(from.getFullYear(), from.getMonth() + 1, 0, 23, 59, 59);

  const agg = await prisma.transaction.aggregate({
    where: { companyId, categoryId, type: "EXPENSE", date: { gte: from, lte: to } },
    _sum: { amount: true },
  });

  const spent = Number(agg._sum.amount ?? 0n);
  const budget = Number(limit.limitAmount);
  const pct = Math.round((spent / budget) * 100);

  // Alert thresholds: 80% and 100%
  if (pct < 80) return;

  const threshold = pct >= 100 ? 100 : 80;

  // Prevent duplicate alerts — check if we already sent one at this threshold
  // Simple check: store in BotSession context? We'll use a simple flag in company name for now.
  // Production: use a dedicated AlertLog table. For now, fire every time threshold is crossed.

  if (!botRef) return;

  // Get admin telegram users for this company
  const admins = await prisma.user.findMany({
    where: { companyId, role: "ADMIN" },
  });

  const telegramAdmins = await prisma.telegramUser.findMany({
    where: { companyId },
  });

  const monthName = new Date(from).toLocaleString("en-US", { month: "long", year: "numeric" });
  const remaining = Math.max(0, budget - spent);
  const icon = pct >= 100 ? "🚨" : "⚠️";
  const status = pct >= 100 ? "EXCEEDED" : `${pct}% used`;

  for (const tgUser of telegramAdmins) {
    const lang = tgUser.language;
    let msg: string;

    if (lang === "uz") {
      msg =
        `${icon} *Byudjet ogohlantirishи — ${limit.category.name}*\n` +
        `${monthName} oyining byudjetidan ${pct}% foydalandingiz.\n` +
        `Sarflangan: ${formatAmount(spent)}\n` +
        `Byudjet: ${formatAmount(budget)}\n` +
        `Qolgan: ${formatAmount(remaining)}`;
    } else if (lang === "ru") {
      msg =
        `${icon} *Предупреждение о бюджете — ${limit.category.name}*\n` +
        `Вы использовали ${pct}% бюджета за ${monthName}.\n` +
        `Потрачено: ${formatAmount(spent)}\n` +
        `Бюджет: ${formatAmount(budget)}\n` +
        `Осталось: ${formatAmount(remaining)}`;
    } else {
      msg =
        `${icon} *Budget Alert — ${limit.category.name}*\n` +
        `You've used ${pct}% of your ${monthName} budget.\n` +
        `Spent: ${formatAmount(spent)}\n` +
        `Budget: ${formatAmount(budget)}\n` +
        `Remaining: ${formatAmount(remaining)}`;
    }

    try {
      await botRef.api.sendMessage(tgUser.telegramId, msg, { parse_mode: "Markdown" });
    } catch (err) {
      console.error(`Failed to send budget alert to ${tgUser.telegramId}:`, err);
    }
  }
}
