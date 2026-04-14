import { FastifyInstance } from "fastify";
import { z } from "zod";
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, subMonths, addDays, format } from "date-fns";
import prisma from "../prisma";
import { requireAuth } from "../middleware/auth";

function toNum(n: bigint | null | undefined): number {
  return Number(n ?? 0n);
}

function getPeriodBounds(period: string, dateFrom?: string, dateTo?: string) {
  const now = new Date();
  switch (period) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "week":
      return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
    case "month":
      return { from: startOfMonth(now), to: endOfMonth(now) };
    case "custom":
      if (dateFrom && dateTo) return { from: new Date(dateFrom), to: new Date(dateTo + "T23:59:59Z") };
      return { from: startOfMonth(now), to: endOfMonth(now) };
    default:
      return { from: startOfMonth(now), to: endOfMonth(now) };
  }
}

function getPreviousBounds(current: { from: Date; to: Date }) {
  const duration = current.to.getTime() - current.from.getTime();
  return {
    from: new Date(current.from.getTime() - duration),
    to: new Date(current.to.getTime() - duration),
  };
}

export async function analyticsRoutes(fastify: FastifyInstance) {
  // Summary KPIs
  fastify.get("/analytics/summary", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      period: z.enum(["today", "week", "month", "custom"]).default("month"),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    });

    const q = schema.safeParse(request.query);
    if (!q.success) return reply.status(400).send({ error: q.error.flatten() });

    const companyId = request.authUser!.companyId;
    const bounds = getPeriodBounds(q.data.period, q.data.dateFrom, q.data.dateTo);
    const prevBounds = getPreviousBounds(bounds);

    const where = (from: Date, to: Date) => ({
      companyId,
      date: { gte: from, lte: to },
    });

    const [curr, prev, txCount] = await Promise.all([
      prisma.transaction.groupBy({
        by: ["type"],
        where: where(bounds.from, bounds.to),
        _sum: { amount: true },
      }),
      prisma.transaction.groupBy({
        by: ["type"],
        where: where(prevBounds.from, prevBounds.to),
        _sum: { amount: true },
      }),
      prisma.transaction.count({ where: where(bounds.from, bounds.to) }),
    ]);

    const get = (arr: typeof curr, type: string) =>
      toNum(arr.find((r) => r.type === type)?._sum.amount);

    const income = get(curr, "INCOME");
    const expense = get(curr, "EXPENSE");
    const prevIncome = get(prev, "INCOME");
    const prevExpense = get(prev, "EXPENSE");

    const pct = (curr: number, prev: number) =>
      prev === 0 ? null : ((curr - prev) / prev) * 100;

    return reply.send({
      income: income / 100,
      expense: expense / 100,
      net: (income - expense) / 100,
      transactionCount: txCount,
      prevIncome: prevIncome / 100,
      prevExpense: prevExpense / 100,
      prevNet: (prevIncome - prevExpense) / 100,
      incomePct: pct(income, prevIncome),
      expensePct: pct(expense, prevExpense),
      netPct: pct(income - expense, prevIncome - prevExpense),
    });
  });

  // By category breakdown
  fastify.get("/analytics/by-category", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      period: z.enum(["today", "week", "month", "custom"]).default("month"),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    });

    const q = schema.safeParse(request.query);
    if (!q.success) return reply.status(400).send({ error: q.error.flatten() });

    const companyId = request.authUser!.companyId;
    const bounds = getPeriodBounds(q.data.period, q.data.dateFrom, q.data.dateTo);

    const rows = await prisma.transaction.groupBy({
      by: ["categoryId", "type"],
      where: { companyId, date: { gte: bounds.from, lte: bounds.to } },
      _sum: { amount: true },
      _count: true,
    });

    const categoryIds = [...new Set(rows.map((r) => r.categoryId))];
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
    });
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));

    const result = rows.map((r) => ({
      categoryId: r.categoryId,
      category: catMap[r.categoryId],
      type: r.type,
      total: toNum(r._sum.amount) / 100,
      count: r._count,
    }));

    return reply.send(result);
  });

  // Daily trend for last 30 days or custom range
  fastify.get("/analytics/trend", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      period: z.enum(["today", "week", "month", "custom", "6months"]).default("month"),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    });

    const q = schema.safeParse(request.query);
    if (!q.success) return reply.status(400).send({ error: q.error.flatten() });

    const companyId = request.authUser!.companyId;
    const now = new Date();

    let from: Date;
    let to: Date;

    if (q.data.period === "6months") {
      from = startOfMonth(subMonths(now, 5));
      to = endOfMonth(now);
    } else {
      const b = getPeriodBounds(q.data.period, q.data.dateFrom, q.data.dateTo);
      from = b.from;
      to = b.to;
    }

    const transactions = await prisma.transaction.findMany({
      where: { companyId, date: { gte: from, lte: to } },
      select: { date: true, type: true, amount: true },
      orderBy: { date: "asc" },
    });

    // Group by date (daily or monthly depending on range)
    const rangeMs = to.getTime() - from.getTime();
    const byMonth = rangeMs > 60 * 24 * 60 * 60 * 1000; // > 60 days → monthly

    const map = new Map<string, { income: number; expense: number }>();

    for (const tx of transactions) {
      const key = byMonth
        ? format(tx.date, "yyyy-MM")
        : format(tx.date, "yyyy-MM-dd");
      const existing = map.get(key) ?? { income: 0, expense: 0 };
      if (tx.type === "INCOME") existing.income += toNum(tx.amount) / 100;
      else existing.expense += toNum(tx.amount) / 100;
      map.set(key, existing);
    }

    const data = Array.from(map.entries()).map(([date, vals]) => ({ date, ...vals }));
    return reply.send({ data, granularity: byMonth ? "month" : "day" });
  });

  // ── Cash Flow Forecast ─────────────────────────────────────────────────────
  // Computes a 30-day forward projection based on each category's 3-month rolling average.
  // This is the "one feature we didn't ask for" — Uzbek SMBs need to know if they'll
  // have cash for next month's payroll before the month actually arrives.
  fastify.get("/analytics/forecast", { preHandler: requireAuth }, async (request, reply) => {
    const companyId = request.authUser!.companyId;
    const now = new Date();

    // Gather last 3 complete months + current partial month
    const months = [3, 2, 1].map((i) => ({
      from: startOfMonth(subMonths(now, i)),
      to: endOfMonth(subMonths(now, i)),
      label: format(subMonths(now, i), "yyyy-MM"),
    }));

    const txs = await prisma.transaction.findMany({
      where: {
        companyId,
        date: { gte: months[0].from, lte: months[months.length - 1].to },
      },
      include: { category: true },
      orderBy: { date: "asc" },
    });

    // Build per-category per-month totals
    type CatEntry = { category: typeof txs[0]["category"]; type: string; monthly: number[] };
    const catMap = new Map<string, CatEntry>();

    for (const tx of txs) {
      const mIdx = months.findIndex((m) => tx.date >= m.from && tx.date <= m.to);
      if (mIdx === -1) continue;

      if (!catMap.has(tx.categoryId)) {
        catMap.set(tx.categoryId, { category: tx.category, type: tx.type, monthly: [0, 0, 0] });
      }
      catMap.get(tx.categoryId)!.monthly[mIdx] += toNum(tx.amount) / 100;
    }

    const categories = Array.from(catMap.values()).map(({ category, type, monthly }) => {
      const avg = monthly.reduce((s, v) => s + v, 0) / months.length;
      const recent = monthly[2]; // most recent complete month
      const older = monthly[0];
      const trend: "up" | "down" | "stable" =
        recent > older * 1.15 ? "up" : recent < older * 0.85 ? "down" : "stable";
      return { categoryId: category.id, category, type, avgMonthly: avg, trend, monthly };
    });

    const projectedIncome = categories
      .filter((c) => c.type === "INCOME")
      .reduce((s, c) => s + c.avgMonthly, 0);

    const projectedExpense = categories
      .filter((c) => c.type === "EXPENSE")
      .reduce((s, c) => s + c.avgMonthly, 0);

    // Build 30-day day-by-day projection starting tomorrow
    const dailyIncome = projectedIncome / 30;
    const dailyExpense = projectedExpense / 30;
    const dailyForecast = Array.from({ length: 30 }, (_, i) => ({
      date: format(addDays(now, i + 1), "yyyy-MM-dd"),
      income: Math.round(dailyIncome),
      expense: Math.round(dailyExpense),
    }));

    // Also fetch actual data for current month so far (to show actual vs. forecast overlay)
    const currentMonthStart = startOfMonth(now);
    const actualTxs = await prisma.transaction.findMany({
      where: { companyId, date: { gte: currentMonthStart, lte: now } },
      select: { date: true, type: true, amount: true },
    });

    const actualByDay = new Map<string, { income: number; expense: number }>();
    for (const tx of actualTxs) {
      const key = format(tx.date, "yyyy-MM-dd");
      const entry = actualByDay.get(key) ?? { income: 0, expense: 0 };
      if (tx.type === "INCOME") entry.income += toNum(tx.amount) / 100;
      else entry.expense += toNum(tx.amount) / 100;
      actualByDay.set(key, entry);
    }

    return reply.send({
      projectedIncome,
      projectedExpense,
      projectedNet: projectedIncome - projectedExpense,
      monthsOfData: months.length,
      categories: categories.sort((a, b) => b.avgMonthly - a.avgMonthly),
      dailyForecast,
      actualThisMonth: Array.from(actualByDay.entries()).map(([date, vals]) => ({ date, ...vals })),
    });
  });

  // Day-of-week spending heatmap
  fastify.get("/analytics/heatmap", { preHandler: requireAuth }, async (request, reply) => {
    const companyId = request.authUser!.companyId;
    const from = subDays(new Date(), 90);

    const txs = await prisma.transaction.findMany({
      where: { companyId, date: { gte: from }, type: "EXPENSE" },
      select: { date: true, amount: true },
    });

    // 0=Sun, 1=Mon, ... 6=Sat
    const dow = new Array(7).fill(0) as number[];
    for (const tx of txs) {
      dow[tx.date.getDay()] += toNum(tx.amount) / 100;
    }

    const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return reply.send(labels.map((label, i) => ({ label, total: dow[i] })));
  });
}
