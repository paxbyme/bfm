import { FastifyInstance } from "fastify";
import { z } from "zod";
import prisma from "../prisma";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { randomUUID } from "crypto";

export async function companyRoutes(fastify: FastifyInstance) {
  // Get company details
  fastify.get("/company", { preHandler: requireAuth }, async (request, reply) => {
    const company = await prisma.company.findUnique({
      where: { id: request.authUser!.companyId },
      include: {
        users: { select: { id: true, name: true, email: true, role: true, avatarUrl: true, createdAt: true } },
        telegramUsers: { select: { id: true, firstName: true, username: true, language: true, createdAt: true } },
      },
    });
    if (!company) return reply.status(404).send({ error: "Company not found" });
    return reply.send(company);
  });

  // Update company
  fastify.patch("/company", { preHandler: requireAdmin }, async (request, reply) => {
    const schema = z.object({
      name: z.string().min(1).optional(),
      timezone: z.string().optional(),
      currency: z.string().optional(),
      logoUrl: z.string().url().optional().nullable(),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    const updated = await prisma.company.update({
      where: { id: request.authUser!.companyId },
      data: parsed.data,
    });

    return reply.send(updated);
  });

  // Regenerate invite code
  fastify.post("/company/regenerate-invite", { preHandler: requireAdmin }, async (request, reply) => {
    const updated = await prisma.company.update({
      where: { id: request.authUser!.companyId },
      data: { inviteCode: randomUUID() },
    });
    return reply.send({ inviteCode: updated.inviteCode });
  });

  // Update team member role
  fastify.patch("/company/members/:userId/role", { preHandler: requireAdmin }, async (request, reply) => {
    const { userId } = request.params as { userId: string };
    const schema = z.object({ role: z.enum(["ADMIN", "VIEWER"]) });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.flatten() });

    // Cannot change own role
    if (userId === request.authUser!.userId) {
      return reply.status(400).send({ error: "Cannot change your own role" });
    }

    const member = await prisma.user.findFirst({
      where: { id: userId, companyId: request.authUser!.companyId },
    });
    if (!member) return reply.status(404).send({ error: "Member not found" });

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role: parsed.data.role },
    });

    return reply.send(updated);
  });

  // Remove team member
  fastify.delete("/company/members/:userId", { preHandler: requireAdmin }, async (request, reply) => {
    const { userId } = request.params as { userId: string };

    if (userId === request.authUser!.userId) {
      return reply.status(400).send({ error: "Cannot remove yourself" });
    }

    const member = await prisma.user.findFirst({
      where: { id: userId, companyId: request.authUser!.companyId },
    });
    if (!member) return reply.status(404).send({ error: "Member not found" });

    await prisma.user.delete({ where: { id: userId } });
    return reply.status(204).send();
  });

  // Delete all transactions (danger zone)
  fastify.delete("/company/transactions", { preHandler: requireAdmin }, async (request, reply) => {
    const companyId = request.authUser!.companyId;
    const { count } = await prisma.transaction.deleteMany({ where: { companyId } });
    return reply.send({ deleted: count });
  });
}
