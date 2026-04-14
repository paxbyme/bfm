import { Bot } from "grammy";
import fetch from "node-fetch";
import prisma from "../../prisma";
import { transcribeAudio } from "../services/transcription";
import { parseIntent } from "../services/ai";
import {
  confirmationMessage, unknownMessage, notLinkedMessage,
  transcribingMessage, Lang
} from "../services/responses";
import { sseManager } from "../../services/sse";
import { checkBudgetAlert } from "../services/budget-alert";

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

export function registerVoiceHandler(bot: Bot) {
  bot.on("message:voice", async (ctx) => {
    const telegramId = String(ctx.from!.id);

    const tgUser = await prisma.telegramUser.findUnique({
      where: { telegramId },
      include: { company: true },
    });

    if (!tgUser) {
      await ctx.reply(notLinkedMessage("uz"), { parse_mode: "Markdown" });
      return;
    }

    const lang = tgUser.language as Lang;

    // Acknowledge receipt
    const processingMsg = await ctx.reply(transcribingMessage(lang));

    try {
      // 1. Get file info from Telegram
      const fileId = ctx.message.voice.file_id;
      const file = await ctx.api.getFile(fileId);
      const fileUrl = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`;

      // 2. Download audio
      const audioResponse = await fetch(fileUrl);
      if (!audioResponse.ok) throw new Error("Failed to download voice file");
      const audioBuffer = Buffer.from(await audioResponse.arrayBuffer());

      // 3. Transcribe via Groq Whisper
      const transcript = await transcribeAudio(audioBuffer, "voice.ogg", lang);

      // 4. Parse intent via Claude
      const parsed = await parseIntent(transcript, lang);

      if (parsed.needs_clarification && parsed.clarification_question) {
        await ctx.api.editMessageText(ctx.chat.id, processingMsg.message_id, `🎙️ "${transcript}"\n\n${parsed.clarification_question}`);
        return;
      }

      if (parsed.intent !== "LOG_INCOME" && parsed.intent !== "LOG_EXPENSE") {
        await ctx.api.editMessageText(ctx.chat.id, processingMsg.message_id, `🎙️ "${transcript}"\n\n${unknownMessage(lang)}`);
        return;
      }

      if (!parsed.amount || !parsed.type) {
        await ctx.api.editMessageText(ctx.chat.id, processingMsg.message_id, unknownMessage(lang));
        return;
      }

      // 5. Find category
      const companyId = tgUser.companyId;
      const date = parsed.date ? new Date(parsed.date) : new Date();
      const categories = await prisma.category.findMany({
        where: { companyId, type: parsed.type },
        orderBy: { order: "asc" },
      });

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

      // 6a. Low confidence → save pending state and ask for confirmation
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
              note: parsed.note ?? `Voice: ${transcript.slice(0, 100)}`,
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
              note: parsed.note ?? `Voice: ${transcript.slice(0, 100)}`,
            },
          },
        });

        await ctx.api.editMessageText(
          ctx.chat.id,
          processingMsg.message_id,
          `🎙️ _"${transcript}"_\n\n${parsed.clarification_question}`,
          { parse_mode: "Markdown" }
        );
        return;
      }

      const amountTiyin = BigInt(Math.round(parsed.amount * 100));

      // 6. Save transaction
      const tx = await prisma.transaction.create({
        data: {
          companyId,
          type: parsed.type,
          amount: amountTiyin,
          categoryId,
          date,
          note: parsed.note ?? `Voice: ${transcript.slice(0, 100)}`,
          source: "BOT",
        },
        include: { category: true },
      });

      // 7. Broadcast via SSE
      sseManager.broadcast(companyId, "transaction", serializeBigInt(tx));

      // 8. Check budget alert
      if (parsed.type === "EXPENSE") {
        checkBudgetAlert(companyId, categoryId).catch(console.error);
      }

      // 9. Reply with confirmation
      const confirmation = confirmationMessage(lang, {
        type: parsed.type,
        amount: Number(amountTiyin),
        category: category.name,
        date,
        note: parsed.note,
      });

      await ctx.api.editMessageText(
        ctx.chat.id,
        processingMsg.message_id,
        `🎙️ _"${transcript}"_\n\n${confirmation}`,
        { parse_mode: "Markdown" }
      );
    } catch (err) {
      console.error("Voice handler error:", err);
      await ctx.api.editMessageText(
        ctx.chat.id,
        processingMsg.message_id,
        lang === "uz"
          ? "❌ Xatolik yuz berdi. Iltimos, qayta urinib ko'ring."
          : lang === "ru"
          ? "❌ Произошла ошибка. Попробуйте снова."
          : "❌ An error occurred. Please try again."
      ).catch(console.error);
    }
  });
}
