import { FastifyInstance } from "fastify";
import { z } from "zod";
import prisma from "../prisma";
import { signToken } from "../services/jwt";
import { seedDefaultCategories } from "../seed";
import { requireAuth } from "../middleware/auth";

const GoogleUserSchema = z.object({
  googleId: z.string(),
  email: z.string().email(),
  name: z.string(),
  avatarUrl: z.string().optional(),
});

export async function authRoutes(fastify: FastifyInstance) {
  // Called by Next.js after Google OAuth — exchange Google profile for a BizFlow JWT
  fastify.post("/google", async (request, reply) => {
    const parsed = GoogleUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Invalid payload" });
    }
    const { googleId, email, name, avatarUrl } = parsed.data;

    let user = await prisma.user.findUnique({ where: { googleId } });

    if (!user) {
      // No company yet — return 202 so the frontend redirects to onboarding
      return reply.status(202).send({ needsOnboarding: true, googleId, email, name, avatarUrl });
    }

    const token = signToken({ userId: user.id, companyId: user.companyId, role: user.role });
    return reply.send({ token, userId: user.id, companyId: user.companyId, role: user.role });
  });

  // Onboarding: create company + user in one shot
  fastify.post("/onboard", async (request, reply) => {
    const schema = z.object({
      googleId: z.string(),
      email: z.string().email(),
      name: z.string(),
      avatarUrl: z.string().optional(),
      companyName: z.string().min(1),
      timezone: z.string().default("Asia/Tashkent"),
      currency: z.string().default("UZS"),
    });

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    const { googleId, email, name, avatarUrl, companyName, timezone, currency } = parsed.data;

    // Idempotent: check if already onboarded
    const existing = await prisma.user.findUnique({ where: { googleId } });
    if (existing) {
      const token = signToken({ userId: existing.id, companyId: existing.companyId, role: existing.role });
      return reply.send({ token, userId: existing.id, companyId: existing.companyId });
    }

    const company = await prisma.company.create({
      data: { name: companyName, timezone, currency },
    });

    const user = await prisma.user.create({
      data: { googleId, email, name, avatarUrl, companyId: company.id, role: "ADMIN" },
    });

    // Seed default categories
    await seedDefaultCategories(company.id);

    const token = signToken({ userId: user.id, companyId: company.id, role: user.role });
    return reply.status(201).send({ token, userId: user.id, companyId: company.id, role: user.role });
  });

  // Get current user profile
  fastify.get("/me", { preHandler: requireAuth }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.authUser!.userId },
      include: { company: true },
    });
    if (!user) return reply.status(404).send({ error: "Not found" });
    return reply.send(user);
  });
}
