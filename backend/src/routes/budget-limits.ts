import { FastifyInstance } from "fastify";
import { z } from "zod";
import { format } from "date-fns";
import prisma from "../prisma";
import { requireAuth } from "../middleware/auth";

export async function budgetLimitsRoutes(fastify: FastifyInstance) {
  fastify.get("/budget-limits", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      month: z.string().optional(), // "2026-04"
    });
    const q = schema.safeParse(request.query);
    const month = q.data?.month ?? format(new Date(), "yyyy-MM");
    const companyId = request.authUser!.companyId;

    const limits = await prisma.budgetLimit.findMany({
      where: { companyId, month },
      include: { category: true },
    });

    // Get spending for this month per category
    const from = new Date(`${month}-01T00:00:00Z`);
    const to = new Date(from.getFullYear(), from.getMonth() + 1, 0, 23, 59, 59);

    const spending = await prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        companyId,
        type: "EXPENSE",
        date: { gte: from, lte: to },
        categoryId: { in: limits.map((l) => l.categoryId) },
      },
      _sum: { amount: true },
    });

    const spendMap = Object.fromEntries(
      spending.map((s) => [s.categoryId, Number(s._sum.amount ?? 0n) / 100])
    );

    return reply.send(
      limits.map((l) => ({
        ...l,
        limitAmount: Number(l.limitAmount) / 100,
        spent: spendMap[l.categoryId] ?? 0,
        pct: spendMap[l.categoryId]
          ? Math.round((spendMap[l.categoryId] / (Number(l.limitAmount) / 100)) * 100)
          : 0,
      }))
    );
  });

  fastify.put("/budget-limits", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      categoryId: z.string(),
      month: z.string().regex(/^\d{4}-\d{2}$/),
      limitAmount: z.number().positive(),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const companyId = request.authUser!.companyId;

    // Verify category belongs to company and is EXPENSE type
    const category = await prisma.category.findFirst({
      where: { id: parsed.data.categoryId, companyId, type: "EXPENSE" },
    });
    if (!category) return reply.status(404).send({ error: "Expense category not found" });

    const limit = await prisma.budgetLimit.upsert({
      where: {
        companyId_categoryId_month: {
          companyId,
          categoryId: parsed.data.categoryId,
          month: parsed.data.month,
        },
      },
      create: {
        companyId,
        categoryId: parsed.data.categoryId,
        month: parsed.data.month,
        limitAmount: BigInt(Math.round(parsed.data.limitAmount * 100)),
      },
      update: {
        limitAmount: BigInt(Math.round(parsed.data.limitAmount * 100)),
      },
    });

    return reply.send({ ...limit, limitAmount: Number(limit.limitAmount) / 100 });
  });

  fastify.delete("/budget-limits/:id", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const companyId = request.authUser!.companyId;

    const limit = await prisma.budgetLimit.findFirst({ where: { id, companyId } });
    if (!limit) return reply.status(404).send({ error: "Not found" });

    await prisma.budgetLimit.delete({ where: { id } });
    return reply.status(204).send();
  });
}
