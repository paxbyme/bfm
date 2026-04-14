import { Bot } from "grammy";
import prisma from "../../prisma";
import {
  startMessage, helpMessage, categoriesMessage, categoryCreatedMessage,
  languageChangedMessage, undoSuccessMessage, noTransactionToUndoMessage, Lang
} from "../services/responses";
import { mainMenu, languageKeyboard } from "../services/keyboards";
import { sendReport } from "../services/report";

async function getTelegramUser(telegramId: string) {
  return prisma.telegramUser.findUnique({
    where: { telegramId },
    include: { company: true },
  });
}

export function registerCommands(bot: Bot) {
  // /start — onboarding
  bot.command("start", async (ctx) => {
    const telegramId = String(ctx.from!.id);

    const existingUser = await getTelegramUser(telegramId);
    if (existingUser) {
      const lang = existingUser.language as Lang;
      await ctx.reply(
        lang === "uz"
          ? `👋 Salom! Siz allaqachon *${existingUser.company.name}* kompaniyasiga bog'langansiz.`
          : lang === "ru"
          ? `👋 Привет! Вы уже подключены к *${existingUser.company.name}*.`
          : `👋 Hello! You're already linked to *${existingUser.company.name}*.`,
        { parse_mode: "Markdown", reply_markup: mainMenu(lang) }
      );
      return;
    }

    await ctx.reply(startMessage("uz", ctx.from!.first_name), { parse_mode: "Markdown" });
  });

  // /help
  bot.command("help", async (ctx) => {
    const telegramId = String(ctx.from!.id);
    const tgUser = await getTelegramUser(telegramId);
    const lang = (tgUser?.language ?? "uz") as Lang;
    await ctx.reply(helpMessage(lang), {
      parse_mode: "Markdown",
      reply_markup: mainMenu(lang),
    });
  });

  // /language — show inline keyboard for selection
  bot.command("language", async (ctx) => {
    const telegramId = String(ctx.from!.id);
    const tgUser = await getTelegramUser(telegramId);
    if (!tgUser) { await ctx.reply("Please /start first."); return; }

    const lang = tgUser.language as Lang;
    const arg = ctx.message?.text?.split(" ")[1]?.toLowerCase();
    const validLangs: Lang[] = ["uz", "ru", "en"];

    if (!arg || !validLangs.includes(arg as Lang)) {
      const prompt =
        lang === "uz" ? "🌐 Tilni tanlang:"
        : lang === "ru" ? "🌐 Выберите язык:"
        : "🌐 Choose language:";
      await ctx.reply(prompt, { reply_markup: languageKeyboard() });
      return;
    }

    const newLang = arg as Lang;
    await prisma.telegramUser.update({ where: { telegramId }, data: { language: newLang } });
    await ctx.reply(languageChangedMessage(newLang), {
      parse_mode: "Markdown",
      reply_markup: mainMenu(newLang),
    });
  });

  // /undo
  bot.command("undo", async (ctx) => {
    const telegramId = String(ctx.from!.id);
    const tgUser = await getTelegramUser(telegramId);
    if (!tgUser) { await ctx.reply("Please /start first."); return; }

    const lang = tgUser.language as Lang;
    const last = await prisma.transaction.findFirst({
      where: { companyId: tgUser.companyId, source: "BOT" },
      orderBy: { createdAt: "desc" },
    });

    if (!last) {
      await ctx.reply(noTransactionToUndoMessage(lang), { parse_mode: "Markdown" });
      return;
    }

    await prisma.transaction.delete({ where: { id: last.id } });
    await ctx.reply(undoSuccessMessage(lang), { parse_mode: "Markdown" });
  });

  // /categories
  bot.command("categories", async (ctx) => {
    const telegramId = String(ctx.from!.id);
    const tgUser = await getTelegramUser(telegramId);
    if (!tgUser) { await ctx.reply("Please /start first."); return; }

    const lang = tgUser.language as Lang;
    const categories = await prisma.category.findMany({
      where: { companyId: tgUser.companyId },
      orderBy: [{ type: "asc" }, { order: "asc" }],
    });

    const income = categories.filter((c) => c.type === "INCOME").map((c) => c.name);
    const expense = categories.filter((c) => c.type === "EXPENSE").map((c) => c.name);
    await ctx.reply(categoriesMessage(lang, income, expense), { parse_mode: "Markdown" });
  });

  // /addcategory
  bot.command("addcategory", async (ctx) => {
    const telegramId = String(ctx.from!.id);
    const tgUser = await getTelegramUser(telegramId);
    if (!tgUser) { await ctx.reply("Please /start first."); return; }

    const lang = tgUser.language as Lang;
    const parts = ctx.message?.text?.split(" ").slice(1) ?? [];
    if (parts.length < 2) {
      await ctx.reply("Usage: /addcategory [name] [income|expense]");
      return;
    }

    const typeArg = parts[parts.length - 1].toLowerCase();
    const name = parts.slice(0, -1).join(" ");
    const type = typeArg === "income" ? "INCOME" : typeArg === "expense" ? "EXPENSE" : null;

    if (!type) { await ctx.reply("Type must be 'income' or 'expense'"); return; }

    const maxOrder = await prisma.category.aggregate({
      where: { companyId: tgUser.companyId, type },
      _max: { order: true },
    });

    await prisma.category.create({
      data: { name, type, companyId: tgUser.companyId, order: (maxOrder._max.order ?? -1) + 1 },
    });

    await ctx.reply(categoryCreatedMessage(lang, name, type), { parse_mode: "Markdown" });
  });

  // /report, /week, /today
  bot.command("report", async (ctx) => sendReport(ctx, "month"));
  bot.command("week",   async (ctx) => sendReport(ctx, "week"));
  bot.command("today",  async (ctx) => sendReport(ctx, "today"));

  // ── Language selection callback ───────────────────────────────────────────
  bot.callbackQuery(/^lang:/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const telegramId = String(ctx.from!.id);
    const tgUser = await getTelegramUser(telegramId);
    if (!tgUser) return;

    const lang = ctx.callbackQuery.data.split(":")[1] as Lang;
    await prisma.telegramUser.update({ where: { telegramId }, data: { language: lang } });

    try {
      await ctx.editMessageText(languageChangedMessage(lang), { parse_mode: "Markdown" });
    } catch (e: any) {
      if (!e.message?.includes("message is not modified")) throw e;
    }

    // Re-send the persistent menu in the new language
    await ctx.reply(
      lang === "uz" ? "✅ Menyu yangilandi." : lang === "ru" ? "✅ Меню обновлено." : "✅ Menu updated.",
      { reply_markup: mainMenu(lang) }
    );
  });
}
