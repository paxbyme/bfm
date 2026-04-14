import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { verifyToken } from "../services/jwt";
import prisma from "../prisma";
import { sseManager } from "../services/sse";

export async function streamRoutes(fastify: FastifyInstance) {
  // SSE endpoint: accepts token via query string (EventSource doesn't support custom headers)
  fastify.get("/stream", async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as Record<string, string>;
    const token = query.token ?? request.headers.authorization?.split(" ")[1];

    if (!token) {
      return reply.status(401).send({ error: "Unauthorized" });
    }

    const payload = verifyToken(token);
    if (!payload || typeof payload.companyId !== "string") {
      return reply.status(401).send({ error: "Invalid token" });
    }

    const companyId = payload.companyId as string;

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": process.env.FRONTEND_URL ?? "*",
      "X-Accel-Buffering": "no", // Disable Nginx buffering
    });

    // Send initial ping
    reply.raw.write("event: connected\ndata: {}\n\n");

    sseManager.addClient(companyId, reply);

    // Heartbeat every 25 seconds
    const heartbeat = setInterval(() => {
      try {
        reply.raw.write(": heartbeat\n\n");
      } catch {
        clearInterval(heartbeat);
      }
    }, 25000);

    request.raw.on("close", () => {
      clearInterval(heartbeat);
      sseManager.removeClient(companyId, reply);
    });

    // Keep the connection open
    await new Promise<void>((resolve) => {
      request.raw.on("close", resolve);
    });
  });
}
