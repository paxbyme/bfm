import { FastifyRequest, FastifyReply } from "fastify";
import { verifyToken } from "../services/jwt";
import prisma from "../prisma";

export interface AuthUser {
  userId: string;
  companyId: string;
  role: "ADMIN" | "VIEWER";
  email: string;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return reply.status(401).send({ error: "Unauthorized" });
  }

  const token = authHeader.slice(7);
  const payload = verifyToken(token);
  if (!payload || typeof payload.userId !== "string") {
    return reply.status(401).send({ error: "Invalid token" });
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId as string },
    select: { id: true, companyId: true, role: true, email: true },
  });

  if (!user) {
    return reply.status(401).send({ error: "User not found" });
  }

  request.authUser = {
    userId: user.id,
    companyId: user.companyId,
    role: user.role,
    email: user.email,
  };
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply
) {
  await requireAuth(request, reply);
  if (request.authUser?.role !== "ADMIN") {
    return reply.status(403).send({ error: "Admin required" });
  }
}
