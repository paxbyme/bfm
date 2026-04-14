import "dotenv/config";
import { Bot } from "grammy";
import { registerCommands } from "./handlers/commands";
import { registerTextHandler } from "./handlers/text";
import { registerVoiceHandler } from "./handlers/voice";
import { setBotRef } from "./services/budget-alert";

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (!BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN is required");

export const bot = new Bot(BOT_TOKEN);

// Register all handlers
registerCommands(bot);
registerVoiceHandler(bot);
registerTextHandler(bot); // Text handler must be last (catches all text)

// Share bot reference with budget alert service
setBotRef(bot);

// Error handler
bot.catch((err) => {
  console.error("Grammy error:", err.message, err.ctx?.update);
});

// ── Bot command suggestions (shows when user types "/") ───────────────────────
async function registerBotCommands() {
  const base = [
    { command: "start",       description: "Botni boshlash" },
    { command: "help",        description: "Yordam va buyruqlar ro'yxati" },
    { command: "report",      description: "Bu oylik moliyaviy hisobot" },
    { command: "today",       description: "Bugungi hisobot" },
    { command: "week",        description: "Haftalik hisobot" },
    { command: "categories",  description: "Kategoriyalar ro'yxati" },
    { command: "addcategory", description: "Yangi kategoriya qo'shish" },
    { command: "language",    description: "Tilni o'zgartirish" },
    { command: "undo",        description: "Oxirgi tranzaksiyani bekor qilish" },
  ];
  const ru = [
    { command: "start",       description: "Начать работу с ботом" },
    { command: "help",        description: "Помощь и список команд" },
    { command: "report",      description: "Финансовый отчёт за месяц" },
    { command: "today",       description: "Отчёт за сегодня" },
    { command: "week",        description: "Отчёт за неделю" },
    { command: "categories",  description: "Список категорий" },
    { command: "addcategory", description: "Добавить новую категорию" },
    { command: "language",    description: "Изменить язык" },
    { command: "undo",        description: "Отменить последнюю транзакцию" },
  ];
  const en = [
    { command: "start",       description: "Start the bot" },
    { command: "help",        description: "Help and command list" },
    { command: "report",      description: "Monthly financial report" },
    { command: "today",       description: "Today's report" },
    { command: "week",        description: "Weekly report" },
    { command: "categories",  description: "List categories" },
    { command: "addcategory", description: "Add a new category" },
    { command: "language",    description: "Change language" },
    { command: "undo",        description: "Undo last transaction" },
  ];

  await Promise.all([
    bot.api.setMyCommands(base),                              // default (uz)
    bot.api.setMyCommands(ru, { language_code: "ru" }),
    bot.api.setMyCommands(en, { language_code: "en" }),
  ]);
  console.log("Bot commands registered.");
}

// Start mode: webhook (production) or long polling (dev)
export async function startBot() {
  await registerBotCommands();

  const webhookUrl = process.env.BOT_WEBHOOK_URL;

  if (webhookUrl) {
    // Production: set webhook
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "webhook-secret";
    await bot.api.setWebhook(webhookUrl, {
      secret_token: secret,
      allowed_updates: ["message", "callback_query"],
    });
    console.log(`Telegram webhook set to: ${webhookUrl}`);
  } else {
    // Development: long polling
    console.log("Starting bot in long polling mode...");
    bot.start({
      allowed_updates: ["message", "callback_query"],
      onStart: (info) => console.log(`Bot @${info.username} started (polling)`),
    });
  }
}

// When run as a standalone process (dev mode)
if (require.main === module) {
  startBot().catch(console.error);
}
