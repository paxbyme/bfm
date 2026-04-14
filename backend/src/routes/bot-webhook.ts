import { FastifyInstance } from "fastify";
import { Bot } from "grammy";

let botInstance: Bot | null = null;

export function setBotInstance(bot: Bot) {
  botInstance = bot;
}

export async function botWebhookRoutes(fastify: FastifyInstance) {
  fastify.post("/bot/webhook", async (request, reply) => {
    const secret = request.headers["x-telegram-bot-api-secret-token"];
    if (secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
      return reply.status(403).send({ error: "Forbidden" });
    }

    if (!botInstance) {
      return reply.status(503).send({ error: "Bot not initialized" });
    }

    // Let Grammy handle the update
    await botInstance.handleUpdate(request.body as Parameters<Bot["handleUpdate"]>[0]);
    return reply.status(200).send({ ok: true });
  });
}
