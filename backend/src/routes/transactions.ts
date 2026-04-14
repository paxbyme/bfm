import { FastifyInstance } from "fastify";
import { z } from "zod";
import prisma from "../prisma";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { sseManager } from "../services/sse";
import { checkBudgetAlert } from "../bot/services/budget-alert";

function serializeBigInt(obj: unknown): unknown {
  if (typeof obj === "bigint") return Number(obj);
  if (Array.isArray(obj)) return obj.map(serializeBigInt);
  if (obj && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, serializeBigInt(v)])
    );
  }
  return obj;
}

export async function transactionsRoutes(fastify: FastifyInstance) {
  // List transactions with filters
  fastify.get("/transactions", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
      category: z.string().optional(),
      type: z.enum(["INCOME", "EXPENSE"]).optional(),
      search: z.string().optional(),
      minAmount: z.coerce.number().optional(),
      maxAmount: z.coerce.number().optional(),
      page: z.coerce.number().default(1),
      limit: z.coerce.number().default(25),
      sortBy: z.enum(["date", "amount", "category", "type"]).default("date"),
      sortDir: z.enum(["asc", "desc"]).default("desc"),
    });

    const q = schema.safeParse(request.query);
    if (!q.success) return reply.status(400).send({ error: q.error.flatten() });

    const { dateFrom, dateTo, category, type, search, minAmount, maxAmount, page, limit, sortBy, sortDir } = q.data;
    const companyId = request.authUser!.companyId;

    const where: Record<string, unknown> = { companyId };
    if (dateFrom || dateTo) {
      where.date = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo + "T23:59:59Z") } : {}),
      };
    }
    if (category) where.categoryId = category;
    if (type) where.type = type;
    if (minAmount || maxAmount) {
      where.amount = {
        ...(minAmount ? { gte: BigInt(Math.round(minAmount * 100)) } : {}),
        ...(maxAmount ? { lte: BigInt(Math.round(maxAmount * 100)) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { note: { contains: search, mode: "insensitive" } },
        { category: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orderBy: any =
      sortBy === "category" ? { category: { name: sortDir } } : { [sortBy]: sortDir };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prismaWhere = where as any;

    const [total, items] = await Promise.all([
      prisma.transaction.count({ where: prismaWhere }),
      prisma.transaction.findMany({
        where: prismaWhere,
        include: { category: true, createdBy: { select: { id: true, name: true, avatarUrl: true } } },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return reply.send(serializeBigInt({ total, page, limit, items }));
  });

  // Create transaction
  fastify.post("/transactions", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      type: z.enum(["INCOME", "EXPENSE"]),
      amount: z.number().positive(),
      categoryId: z.string(),
      date: z.string(),
      note: z.string().optional(),
      source: z.enum(["BOT", "WEB"]).default("WEB"),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const { type, amount, categoryId, date, note, source } = parsed.data;
    const companyId = request.authUser!.companyId;
    const createdById = request.authUser!.userId;

    // Verify category belongs to this company
    const category = await prisma.category.findFirst({ where: { id: categoryId, companyId } });
    if (!category) return reply.status(404).send({ error: "Category not found" });

    const tx = await prisma.transaction.create({
      data: {
        companyId,
        createdById,
        type,
        amount: BigInt(Math.round(amount * 100)),
        categoryId,
        date: new Date(date),
        note,
        source,
      },
      include: { category: true },
    });

    // Broadcast SSE
    sseManager.broadcast(companyId, "transaction", serializeBigInt(tx));

    // Check budget alert if expense
    if (type === "EXPENSE") {
      checkBudgetAlert(companyId, categoryId).catch(console.error);
    }

    return reply.status(201).send(serializeBigInt(tx));
  });

  // Update transaction
  fastify.patch("/transactions/:id", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const schema = z.object({
      type: z.enum(["INCOME", "EXPENSE"]).optional(),
      amount: z.number().positive().optional(),
      categoryId: z.string().optional(),
      date: z.string().optional(),
      note: z.string().optional().nullable(),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const companyId = request.authUser!.companyId;
    const existing = await prisma.transaction.findFirst({ where: { id, companyId } });
    if (!existing) return reply.status(404).send({ error: "Not found" });

    const data: Record<string, unknown> = {};
    if (parsed.data.type !== undefined) data.type = parsed.data.type;
    if (parsed.data.amount !== undefined) data.amount = BigInt(Math.round(parsed.data.amount * 100));
    if (parsed.data.categoryId !== undefined) data.categoryId = parsed.data.categoryId;
    if (parsed.data.date !== undefined) data.date = new Date(parsed.data.date);
    if (parsed.data.note !== undefined) data.note = parsed.data.note;

    const updated = await prisma.transaction.update({
      where: { id },
      data: data as Parameters<typeof prisma.transaction.update>[0]["data"],
      include: { category: true },
    });

    sseManager.broadcast(companyId, "transaction_updated", serializeBigInt(updated));

    return reply.send(serializeBigInt(updated));
  });

  // Delete transaction
  fastify.delete("/transactions/:id", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const companyId = request.authUser!.companyId;

    const existing = await prisma.transaction.findFirst({ where: { id, companyId } });
    if (!existing) return reply.status(404).send({ error: "Not found" });

    await prisma.transaction.delete({ where: { id } });
    sseManager.broadcast(companyId, "transaction_deleted", { id });

    return reply.status(204).send();
  });

  // Bulk delete
  fastify.delete("/transactions", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({ ids: z.array(z.string()) });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const companyId = request.authUser!.companyId;
    const { count } = await prisma.transaction.deleteMany({
      where: { id: { in: parsed.data.ids }, companyId },
    });

    return reply.send({ deleted: count });
  });

  // Export CSV
  fastify.get("/transactions/export", { preHandler: requireAuth }, async (request, reply) => {
    const companyId = request.authUser!.companyId;
    const transactions = await prisma.transaction.findMany({
      where: { companyId },
      include: { category: true },
      orderBy: { date: "desc" },
    });

    const rows = [
      "Date,Type,Amount (UZS),Category,Note,Source",
      ...transactions.map((t) => {
        const amount = (Number(t.amount) / 100).toFixed(2);
        const note = (t.note ?? "").replace(/,/g, ";");
        return `${t.date.toISOString().split("T")[0]},${t.type},${amount},${t.category.name},${note},${t.source}`;
      }),
    ].join("\n");

    reply
      .header("Content-Type", "text/csv")
      .header("Content-Disposition", `attachment; filename="transactions.csv"`)
      .send(rows);
  });
}
