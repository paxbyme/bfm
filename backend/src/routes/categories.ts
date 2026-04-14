import { FastifyInstance } from "fastify";
import { z } from "zod";
import prisma from "../prisma";
import { requireAuth } from "../middleware/auth";

export async function categoriesRoutes(fastify: FastifyInstance) {
  fastify.get("/categories", { preHandler: requireAuth }, async (request, reply) => {
    const categories = await prisma.category.findMany({
      where: { companyId: request.authUser!.companyId },
      include: { _count: { select: { transactions: true } } },
      orderBy: [{ type: "asc" }, { order: "asc" }],
    });

    // Get totals per category
    const totals = await prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { companyId: request.authUser!.companyId },
      _sum: { amount: true },
    });
    const totalMap = Object.fromEntries(
      totals.map((t) => [t.categoryId, Number(t._sum.amount ?? 0n) / 100])
    );

    return reply.send(
      categories.map((c) => ({
        ...c,
        transactionCount: c._count.transactions,
        totalAmount: totalMap[c.id] ?? 0,
      }))
    );
  });

  fastify.post("/categories", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      name: z.string().min(1).max(100),
      type: z.enum(["INCOME", "EXPENSE"]),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366f1"),
      icon: z.string().default("tag"),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const companyId = request.authUser!.companyId;
    const maxOrder = await prisma.category.aggregate({
      where: { companyId, type: parsed.data.type },
      _max: { order: true },
    });

    const category = await prisma.category.create({
      data: {
        ...parsed.data,
        companyId,
        order: (maxOrder._max.order ?? -1) + 1,
      },
    });

    return reply.status(201).send(category);
  });

  fastify.patch("/categories/:id", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const schema = z.object({
      name: z.string().min(1).max(100).optional(),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      icon: z.string().optional(),
      order: z.number().int().optional(),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const existing = await prisma.category.findFirst({
      where: { id, companyId: request.authUser!.companyId },
    });
    if (!existing) return reply.status(404).send({ error: "Not found" });

    const updated = await prisma.category.update({
      where: { id },
      data: parsed.data,
    });

    return reply.send(updated);
  });

  fastify.delete("/categories/:id", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const schema = z.object({ reassignTo: z.string().optional() });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const companyId = request.authUser!.companyId;
    const existing = await prisma.category.findFirst({ where: { id, companyId } });
    if (!existing) return reply.status(404).send({ error: "Not found" });

    const txCount = await prisma.transaction.count({ where: { categoryId: id } });

    if (txCount > 0) {
      if (!parsed.data.reassignTo) {
        return reply.status(409).send({
          error: "Category has transactions",
          transactionCount: txCount,
          requiresReassignment: true,
        });
      }
      // Reassign transactions
      const target = await prisma.category.findFirst({
        where: { id: parsed.data.reassignTo, companyId },
      });
      if (!target) return reply.status(404).send({ error: "Target category not found" });

      await prisma.transaction.updateMany({
        where: { categoryId: id },
        data: { categoryId: parsed.data.reassignTo },
      });
    }

    await prisma.category.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Reorder
  fastify.put("/categories/reorder", { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      orders: z.array(z.object({ id: z.string(), order: z.number().int() })),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const companyId = request.authUser!.companyId;

    await Promise.all(
      parsed.data.orders.map(({ id, order }) =>
        prisma.category.updateMany({ where: { id, companyId }, data: { order } })
      )
    );

    return reply.send({ ok: true });
  });
}
