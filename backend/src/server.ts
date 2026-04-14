import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";

import { transactionsRoutes } from "./routes/transactions";
import { analyticsRoutes } from "./routes/analytics";
import { categoriesRoutes } from "./routes/categories";
import { budgetLimitsRoutes } from "./routes/budget-limits";
import { streamRoutes } from "./routes/stream";
import { authRoutes } from "./routes/auth";
import { botWebhookRoutes, setBotInstance } from "./routes/bot-webhook";
import { companyRoutes } from "./routes/company";
import { bot, startBot } from "./bot/index";

const server = Fastify({ logger: true });

const FRONTEND_URL = process.env.FRONTEND_URL ?? "http://localhost:3000";

async function start() {
  // Share bot instance with webhook handler before registering routes
  setBotInstance(bot);

  await server.register(cors, {
    origin: [FRONTEND_URL],
    credentials: true,
  });

  await server.register(helmet, { global: true, contentSecurityPolicy: false });
  await server.register(multipart, { limits: { fileSize: 25 * 1024 * 1024 } }); // 25MB for voice

  // Routes
  await server.register(authRoutes, { prefix: "/api/v1/auth" });
  await server.register(transactionsRoutes, { prefix: "/api/v1" });
  await server.register(analyticsRoutes, { prefix: "/api/v1" });
  await server.register(categoriesRoutes, { prefix: "/api/v1" });
  await server.register(budgetLimitsRoutes, { prefix: "/api/v1" });
  await server.register(streamRoutes, { prefix: "/api/v1" });
  await server.register(companyRoutes, { prefix: "/api/v1" });
  await server.register(botWebhookRoutes, { prefix: "/api/v1" });

  server.get("/health", async () => ({ status: "ok", timestamp: new Date().toISOString() }));

  try {
    const port = Number(process.env.PORT ?? 4000);
    await server.listen({ port, host: "0.0.0.0" });
    console.log(`BizFlow backend listening on port ${port}`);

    // Start bot AFTER server is listening
    await startBot();
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

start();
