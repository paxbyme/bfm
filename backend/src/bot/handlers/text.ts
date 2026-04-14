import { Bot } from "grammy";
import prisma from "../../prisma";
import { parseIntent, generateQueryAnswer } from "../services/ai";
import {
  confirmationMessage, unknownMessage, helpMessage, categoriesMessage,
  inviteSuccessMessage, invalidInviteMessage,
  undoSuccessMessage, noTransactionToUndoMessage, Lang
} from "../services/responses";
import { sseManager } from "../../services/sse";
import { checkBudgetAlert } from "../services/budget-alert";
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfDay, endOfDay } from "date-fns";
import { ALL_MENU_TEXTS, MENU_BUTTONS, mainMenu, languageKeyboard } from "../services/keyboards";
import { sendReport } from "../services/report";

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

function fmtAmount(tiyin: number): string {
  return new Intl.NumberFormat("uz-UZ").format(tiyin / 100) + " UZS";
}

const YES_WORDS = ["ha", "yes", "да", "ok", "+", "to'g'ri", "right", "верно", "1", "sure", "correct", "confirm", "tasdiq"];
const NO_WORDS = ["yo'q", "no", "нет", "bekor", "0", "cancel", "отмена", "x", "wrong", "noto'g'ri", "не верно"];

export function registerTextHandler(bot: Bot) {
  // ── Text messages ─────────────────────────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    const telegramId = String(ctx.from!.id);
    const text = ctx.message.text;

    const tgUser = await prisma.telegramUser.findUnique({
      where: { telegramId },
      include: { company: true },
    });

    if (!tgUser) {
      // User might be sending invite code
      if (!text.startsWith("/")) {
        const company = await prisma.company.findFirst({
          where: { inviteCode: text.trim() },
        });

        if (!company) {
          await ctx.reply(invalidInviteMessage("uz"), { parse_mode: "Markdown" });
          return;
        }

        const newTgUser = await prisma.telegramUser.create({
          data: {
            telegramId,
            companyId: company.id,
            firstName: ctx.from!.first_name,
            username: ctx.from!.username,
            language: "uz",
          },
        });

        await prisma.botSession.upsert({
          where: { telegramUserId: newTgUser.id },
          create: { telegramUserId: newTgUser.id, state: "idle", context: {} },
          update: { state: "idle", context: {} },
        });

        await ctx.reply(
          inviteSuccessMessage("uz", company.name),
          { parse_mode: "Markdown", reply_markup: mainMenu("uz") }
        );
        return;
      }

      await ctx.reply("Please send /start to begin.");
      return;
    }

    const lang = tgUser.language as Lang;

    // ─── Quick-reply keyboard buttons ─────────────────────────────────────────
    if ((ALL_MENU_TEXTS as Set<string>).has(text)) {
      const b = MENU_BUTTONS[lang];

      // Report buttons
      if (text === b.month) { await sendReport(ctx, "month"); return; }
      if (text === b.today) { await sendReport(ctx, "today"); return; }
      if (text === b.week) { await sendReport(ctx, "week"); return; }

      // Categories
      if (text === b.categories) {
        const cats = await prisma.category.findMany({
          where: { companyId: tgUser.companyId },
          orderBy: [{ type: "asc" }, { order: "asc" }],
        });
        const income = cats.filter((c) => c.type === "INCOME").map((c) => c.name);
        const expense = cats.filter((c) => c.type === "EXPENSE").map((c) => c.name);
        await ctx.reply(categoriesMessage(lang, income, expense), { parse_mode: "Markdown" });
        return;
      }

      // Help
      if (text === b.help) {
        await ctx.reply(helpMessage(lang), { parse_mode: "Markdown" });
        return;
      }

      // Language — show inline keyboard for selection
      if (text === b.language) {
        const prompt = lang === "uz" ? "Tilni tanlang:" : lang === "ru" ? "Выберите язык:" : "Choose language:";
        await ctx.reply(prompt, { reply_markup: languageKeyboard() });
        return;
      }
    }

    // ─── Session state: check for pending confirmation ─────────────────────
    const session = await prisma.botSession.findUnique({
      where: { telegramUserId: tgUser.id },
    });

    if (session?.state === "confirm_category") {
      const ctxData = session.context as {
        amount: number;
        type: "INCOME" | "EXPENSE";
        categoryId: string;
        categoryName: string;
        date: string;
        note: string | null;
      };

      const lower = text.toLowerCase().trim();
      const isNo = NO_WORDS.some(w => lower.includes(w));
      const isYes = YES_WORDS.some(w => lower.includes(w));

      // Always clear the pending state
      await prisma.botSession.update({
        where: { telegramUserId: tgUser.id },
        data: { state: "idle", context: {} },
      });

      if (isNo) {
        await ctx.reply(
          lang === "uz" ? "❌ Tranzaksiya bekor qilindi."
            : lang === "ru" ? "❌ Транзакция отменена."
            : "❌ Transaction cancelled."
        );
        return;
      }

      if (isYes) {
        const category = await prisma.category.findUnique({ where: { id: ctxData.categoryId } });
        if (!category) { await ctx.reply(unknownMessage(lang)); return; }

        const amountTiyin = BigInt(Math.round(ctxData.amount * 100));
        const tx = await prisma.transaction.create({
          data: {
            companyId: tgUser.companyId,
            type: ctxData.type,
            amount: amountTiyin,
            categoryId: ctxData.categoryId,
            date: new Date(ctxData.date),
            note: ctxData.note,
            source: "BOT",
          },
          include: { category: true },
        });

        sseManager.broadcast(tgUser.companyId, "transaction", serializeBigInt(tx));
        if (ctxData.type === "EXPENSE") checkBudgetAlert(tgUser.companyId, ctxData.categoryId).catch(console.error);

        await ctx.reply(
          confirmationMessage(lang, {
            type: ctxData.type,
            amount: Number(amountTiyin),
            category: category.name,
            date: new Date(ctxData.date),
            note: ctxData.note,
          }),
          { parse_mode: "Markdown" }
        );
        return;
      }

      // If neither yes nor no — fall through to normal parsing
    }

    // ─── Parse intent via AI ──────────────────────────────────────────────────
    let parsed;
    try {
      parsed = await parseIntent(text, lang);
    } catch (err) {
      console.error("AI parse error:", err);
      await ctx.reply(unknownMessage(lang));
      return;
    }

    if (parsed.needs_clarification && parsed.clarification_question) {
      await ctx.reply(parsed.clarification_question);
      return;
    }

    switch (parsed.intent) {
      // ── Log income or expense ────────────────────────────────────────────
      case "LOG_INCOME":
      case "LOG_EXPENSE": {
        if (!parsed.amount || !parsed.type) {
          await ctx.reply(unknownMessage(lang));
          return;
        }

        const companyId = tgUser.companyId;
        const date = parsed.date ? new Date(parsed.date) : new Date();

        const categories = await prisma.category.findMany({
          where: { companyId, type: parsed.type },
          orderBy: { order: "asc" },
        });

        if (!categories.length) {
          await ctx.reply(
            lang === "uz" ? "❌ Kategoriya topilmadi."
              : lang === "ru" ? "❌ Категория не найдена."
              : "❌ No category found."
          );
          return;
        }

        let categoryId: string;
        if (parsed.category_guess) {
          const guess = parsed.category_guess.toLowerCase();
          const match = categories.find(
            (c) => c.name.toLowerCase().includes(guess) || guess.includes(c.name.toLowerCase().split("/")[0].trim())
          );
          categoryId = match?.id ?? categories[0]?.id;
        } else {
          categoryId = categories[0]?.id;
        }

        const category = categories.find((c) => c.id === categoryId)!;

        // Low confidence → ask for confirmation before saving
        if (parsed.category_confidence === "LOW" && parsed.clarification_question) {
          await prisma.botSession.upsert({
            where: { telegramUserId: tgUser.id },
            create: {
              telegramUserId: tgUser.id,
              state: "confirm_category",
              context: {
                amount: parsed.amount,
                type: parsed.type,
                categoryId,
                categoryName: category.name,
                date: date.toISOString(),
                note: parsed.note,
              },
            },
            update: {
              state: "confirm_category",
              context: {
                amount: parsed.amount,
                type: parsed.type,
                categoryId,
                categoryName: category.name,
                date: date.toISOString(),
                note: parsed.note,
              },
            },
          });

          await ctx.reply(parsed.clarification_question);
          return;
        }

        const amountTiyin = BigInt(Math.round(parsed.amount * 100));
        const tx = await prisma.transaction.create({
          data: {
            companyId,
            type: parsed.type,
            amount: amountTiyin,
            categoryId,
            date,
            note: parsed.note,
            source: "BOT",
          },
          include: { category: true },
        });

        sseManager.broadcast(companyId, "transaction", serializeBigInt(tx));
        if (parsed.type === "EXPENSE") checkBudgetAlert(companyId, categoryId).catch(console.error);

        await ctx.reply(
          confirmationMessage(lang, {
            type: parsed.type,
            amount: Number(amountTiyin),
            category: category.name,
            date,
            note: parsed.note,
          }),
          { parse_mode: "Markdown" }
        );
        break;
      }

      // ── Delete last transaction ──────────────────────────────────────────
      case "DELETE_TRANSACTION": {
        const last = await prisma.transaction.findFirst({
          where: { companyId: tgUser.companyId },
          orderBy: { createdAt: "desc" },
        });

        if (!last) {
          await ctx.reply(noTransactionToUndoMessage(lang), { parse_mode: "Markdown" });
          return;
        }

        await prisma.transaction.delete({ where: { id: last.id } });
        sseManager.broadcast(tgUser.companyId, "transaction_deleted", { id: last.id });
        await ctx.reply(undoSuccessMessage(lang), { parse_mode: "Markdown" });
        break;
      }

      // ── Correct last transaction ─────────────────────────────────────────
      case "CORRECT_TRANSACTION": {
        const last = await prisma.transaction.findFirst({
          where: { companyId: tgUser.companyId },
          orderBy: { createdAt: "desc" },
          include: { category: true },
        });

        if (!last) {
          await ctx.reply(
            lang === "uz" ? "❌ Tahrirlash uchun tranzaksiya topilmadi."
              : lang === "ru" ? "❌ Нет транзакции для изменения."
              : "❌ No recent transaction to correct.",
            { parse_mode: "Markdown" }
          );
          return;
        }

        const updates: Record<string, unknown> = {};
        if (parsed.amount) updates.amount = BigInt(Math.round(parsed.amount * 100));
        if (parsed.date) updates.date = new Date(parsed.date);
        if (parsed.note) updates.note = parsed.note;

        if (Object.keys(updates).length === 0) {
          await ctx.reply(
            lang === "uz" ? "🤔 Nima o'zgartirish kerakligini aniqlay olmadim. Summani ayting."
              : lang === "ru" ? "🤔 Назовите правильную сумму."
              : "🤔 Specify the correct amount to update.",
            { parse_mode: "Markdown" }
          );
          return;
        }

        const updated = await prisma.transaction.update({
          where: { id: last.id },
          data: updates as Parameters<typeof prisma.transaction.update>[0]["data"],
          include: { category: true },
        });

        sseManager.broadcast(tgUser.companyId, "transaction_updated", serializeBigInt(updated));

        await ctx.reply(
          lang === "uz" ? `✏️ *Yangilandi* — ${updated.category.name}: ${fmtAmount(Number(updated.amount))}`
            : lang === "ru" ? `✏️ *Обновлено* — ${updated.category.name}: ${fmtAmount(Number(updated.amount))}`
            : `✏️ *Updated* — ${updated.category.name}: ${fmtAmount(Number(updated.amount))}`,
          { parse_mode: "Markdown" }
        );
        break;
      }

      // ── Create category ──────────────────────────────────────────────────
      case "CREATE_CATEGORY": {
        await ctx.reply(
          lang === "uz"
            ? "📂 Kategoriya qo'shish uchun:\n`/addcategory [nom] [income|expense]`\n\nMasalan: `/addcategory Yoqilg'i expense`"
            : lang === "ru"
            ? "📂 Для добавления категории:\n`/addcategory [имя] [income|expense]`\n\nПример: `/addcategory Топливо expense`"
            : "📂 To add a category:\n`/addcategory [name] [income|expense]`\n\nExample: `/addcategory Fuel expense`",
          { parse_mode: "Markdown" }
        );
        break;
      }

      // ── List categories ──────────────────────────────────────────────────
      case "LIST_CATEGORIES": {
        const cats = await prisma.category.findMany({
          where: { companyId: tgUser.companyId },
          orderBy: [{ type: "asc" }, { order: "asc" }],
        });
        const income = cats.filter((c) => c.type === "INCOME").map((c) => c.name);
        const expense = cats.filter((c) => c.type === "EXPENSE").map((c) => c.name);
        await ctx.reply(categoriesMessage(lang, income, expense), { parse_mode: "Markdown" });
        break;
      }

      // ── Data query / report ──────────────────────────────────────────────
      case "QUERY_DATA":
      case "REQUEST_REPORT": {
        const now = new Date();
        let from: Date, to: Date;

        if (parsed.query_type === "WEEKLY_SUMMARY") {
          from = startOfWeek(now, { weekStartsOn: 1 }); to = endOfWeek(now, { weekStartsOn: 1 });
        } else if (parsed.query_type === "TODAY_SUMMARY") {
          from = startOfDay(now); to = endOfDay(now);
        } else {
          from = startOfMonth(now); to = endOfMonth(now);
        }

        const [grouped, count] = await Promise.all([
          prisma.transaction.groupBy({
            by: ["type"],
            where: { companyId: tgUser.companyId, date: { gte: from, lte: to } },
            _sum: { amount: true },
          }),
          prisma.transaction.count({
            where: { companyId: tgUser.companyId, date: { gte: from, lte: to } },
          }),
        ]);

        const income = Number(grouped.find((r) => r.type === "INCOME")?._sum.amount ?? 0n);
        const expense = Number(grouped.find((r) => r.type === "EXPENSE")?._sum.amount ?? 0n);

        const answer = await generateQueryAnswer(
          text,
          { income: income / 100, expense: expense / 100, net: (income - expense) / 100, transactionCount: count },
          lang
        );

        await ctx.reply(answer, { parse_mode: "Markdown" });
        break;
      }

      default:
        await ctx.reply(unknownMessage(lang));
    }
  });
}
