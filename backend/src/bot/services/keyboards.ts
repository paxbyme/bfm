import { Keyboard, InlineKeyboard } from "grammy";
import { Lang } from "./responses";

export const MENU_BUTTONS = {
  uz: {
    month:      "📊 Bu oy",
    today:      "📅 Bugun",
    week:       "📆 Hafta",
    categories: "📂 Kategoriyalar",
    help:       "❓ Yordam",
    language:   "🌐 Til",
  },
  ru: {
    month:      "📊 Месяц",
    today:      "📅 Сегодня",
    week:       "📆 Неделя",
    categories: "📂 Категории",
    help:       "❓ Помощь",
    language:   "🌐 Язык",
  },
  en: {
    month:      "📊 Month",
    today:      "📅 Today",
    week:       "📆 Week",
    categories: "📂 Categories",
    help:       "❓ Help",
    language:   "🌐 Language",
  },
} as const;

// All possible button texts across all languages — for fast matching in text handler
export const ALL_MENU_TEXTS = new Set(
  Object.values(MENU_BUTTONS).flatMap((b) => Object.values(b))
);

/** Persistent Reply Keyboard shown at the bottom of the chat */
export function mainMenu(lang: Lang) {
  const b = MENU_BUTTONS[lang];
  return new Keyboard()
    .text(b.month).text(b.today).text(b.week)
    .row()
    .text(b.categories).text(b.help).text(b.language)
    .resized()
    .persistent();
}

/** Inline keyboard for language selection dialog */
export function languageKeyboard() {
  return new InlineKeyboard()
    .text("🇺🇿 O'zbek", "lang:uz")
    .text("🇷🇺 Русский", "lang:ru")
    .text("🇬🇧 English", "lang:en");
}
