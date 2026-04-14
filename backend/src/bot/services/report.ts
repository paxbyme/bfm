import { Context } from "grammy";
import { startOfWeek, endOfWeek, startOfDay, endOfDay, startOfMonth, endOfMonth } from "date-fns";
import prisma from "../../prisma";
import { reportMessage, Lang } from "./responses";

export async function sendReport(ctx: Context, period: "today" | "week" | "month") {
  const telegramId = String(ctx.from!.id);
  const tgUser = await prisma.telegramUser.findUnique({
    where: { telegramId },
    include: { company: true },
  });
  if (!tgUser) { await ctx.reply("Please /start first."); return; }

  const lang = tgUser.language as Lang;
  const now = new Date();
  let from: Date, to: Date, label: string;

  if (period === "today") {
    from = startOfDay(now); to = endOfDay(now);
    label = lang === "uz" ? "Bugun" : lang === "ru" ? "Сегодня" : "Today";
  } else if (period === "week") {
    from = startOfWeek(now, { weekStartsOn: 1 }); to = endOfWeek(now, { weekStartsOn: 1 });
    label = lang === "uz" ? "Shu hafta" : lang === "ru" ? "Эта неделя" : "This Week";
  } else {
    from = startOfMonth(now); to = endOfMonth(now);
    label = lang === "uz" ? "Bu oy" : lang === "ru" ? "Этот месяц" : "This Month";
  }

  const [grouped, count] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["type"],
      where: { companyId: tgUser.companyId, date: { gte: from, lte: to } },
      _sum: { amount: true },
    }),
    prisma.transaction.count({
      where: { companyId: tgUser.companyId, date: { gte: from, lte: to } },
    }),
  ]);

  const income = Number(grouped.find((r) => r.type === "INCOME")?._sum.amount ?? 0n);
  const expense = Number(grouped.find((r) => r.type === "EXPENSE")?._sum.amount ?? 0n);

  await ctx.reply(reportMessage(lang, label, income, expense, count), { parse_mode: "Markdown" });
}
