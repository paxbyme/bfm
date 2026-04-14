import { format } from "date-fns";

export type Lang = "uz" | "ru" | "en";

function fmtAmount(tiyin: number): string {
  return new Intl.NumberFormat("uz-UZ").format(tiyin / 100);
}

function fmtDate(date: Date, lang: Lang): string {
  const locale = lang === "uz" ? "uz-UZ" : lang === "ru" ? "ru-RU" : "en-US";
  return date.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
}

function buildTable(rows: [string, string][]): string {
  const labelWidth = Math.max(...rows.map(([l]) => l.length));
  const lines = rows.map(([label, value]) => `  ${label.padEnd(labelWidth)}  ${value}`);
  return "```\n" + lines.join("\n") + "\n```";
}

export function confirmationMessage(
  lang: Lang,
  params: {
    type: "INCOME" | "EXPENSE";
    amount: number; // in tiyin
    category: string;
    date: Date;
    note?: string | null;
  }
): string {
  const { type, amount, category, date, note } = params;
  const amountStr = `${fmtAmount(amount)} UZS`;
  const dateStr = fmtDate(date, lang);

  if (lang === "uz") {
    const typeLabel = type === "INCOME" ? "Daromad" : "Xarajat";
    const typeIcon = type === "INCOME" ? "💚" : "🔴";
    const rows: [string, string][] = [
      ["Tur:", typeLabel],
      ["Summa:", amountStr],
      ["Kategoriya:", category],
      ["Sana:", dateStr],
    ];
    if (note) rows.push(["Izoh:", note]);
    return `${typeIcon} *Saqlandi!*\n\n${buildTable(rows)}\n\n_/undo — bekor qilish_`;
  } else if (lang === "ru") {
    const typeLabel = type === "INCOME" ? "Доход" : "Расход";
    const typeIcon = type === "INCOME" ? "💚" : "🔴";
    const rows: [string, string][] = [
      ["Тип:", typeLabel],
      ["Сумма:", amountStr],
      ["Категория:", category],
      ["Дата:", dateStr],
    ];
    if (note) rows.push(["Примечание:", note]);
    return `${typeIcon} *Записано!*\n\n${buildTable(rows)}\n\n_/undo — отменить_`;
  } else {
    const typeLabel = type === "INCOME" ? "Income" : "Expense";
    const typeIcon = type === "INCOME" ? "💚" : "🔴";
    const rows: [string, string][] = [
      ["Type:", typeLabel],
      ["Amount:", amountStr],
      ["Category:", category],
      ["Date:", dateStr],
    ];
    if (note) rows.push(["Note:", note]);
    return `${typeIcon} *Recorded!*\n\n${buildTable(rows)}\n\n_/undo to remove_`;
  }
}

export function clarificationMessage(lang: Lang, question: string): string {
  return question;
}

export function unknownMessage(lang: Lang): string {
  if (lang === "uz") return "🤔 Kechirasiz, tushunmadim. /help orqali buyruqlarni ko'rishingiz mumkin.";
  if (lang === "ru") return "🤔 Извините, не понял. Смотрите /help для списка команд.";
  return "🤔 Sorry, I didn't understand. See /help for available commands.";
}

export function notLinkedMessage(lang: Lang): string {
  if (lang === "uz") return "❌ Siz hali kompaniyaga bog'lanmagansiz. Iltimos, /start buyrug'ini yuboring.";
  if (lang === "ru") return "❌ Вы не привязаны к компании. Пожалуйста, отправьте /start.";
  return "❌ You're not linked to a company. Please send /start.";
}

export function startMessage(lang: Lang, firstName: string): string {
  if (lang === "uz") {
    return `👋 Salom, ${firstName}!\n\n*BizFlow*ga xush kelibsiz — biznesingiz uchun moliya menejeri.\n\nKompaniyaga qo'shilish uchun taklif kodini yuboring:\n*INVITE_CODE*`;
  } else if (lang === "ru") {
    return `👋 Привет, ${firstName}!\n\nДобро пожаловать в *BizFlow* — финансовый менеджер для бизнеса.\n\nОтправьте код приглашения для подключения:\n*INVITE_CODE*`;
  } else {
    return `👋 Hello, ${firstName}!\n\nWelcome to *BizFlow* — your business finance manager.\n\nSend your invite code to link to your company:\n*INVITE_CODE*`;
  }
}

export function inviteSuccessMessage(lang: Lang, companyName: string): string {
  if (lang === "uz") return `✅ *${companyName}* kompaniyasiga muvaffaqiyatli qo'shildingiz!\n\nEndi ovozli yoki matn xabar orqali daromad va xarajatlaringizni yozing.`;
  if (lang === "ru") return `✅ Вы успешно подключены к *${companyName}*!\n\nТеперь записывайте доходы и расходы голосом или текстом.`;
  return `✅ Successfully linked to *${companyName}*!\n\nNow send voice or text messages to log income and expenses.`;
}

export function invalidInviteMessage(lang: Lang): string {
  if (lang === "uz") return "❌ Noto'g'ri kod. Iltimos, dashboarddan to'g'ri kodni oling.";
  if (lang === "ru") return "❌ Неверный код. Пожалуйста, получите правильный код в дашборде.";
  return "❌ Invalid invite code. Please get the correct code from the dashboard.";
}

export function undoSuccessMessage(lang: Lang): string {
  if (lang === "uz") return "🗑️ Oxirgi tranzaksiya o'chirildi.";
  if (lang === "ru") return "🗑️ Последняя транзакция удалена.";
  return "🗑️ Last transaction deleted.";
}

export function noTransactionToUndoMessage(lang: Lang): string {
  if (lang === "uz") return "ℹ️ O'chirish uchun tranzaksiya topilmadi.";
  if (lang === "ru") return "ℹ️ Нет транзакции для отмены.";
  return "ℹ️ No transaction to undo.";
}

export function helpMessage(lang: Lang): string {
  if (lang === "uz") {
    return `📖 *BizFlow Bot Yordam*\n\n*Buyruqlar:*\n/report — Joriy oy xisoboti\n/week — Shu hafta xisoboti\n/today — Bugungi tranzaksiyalar\n/undo — Oxirgi tranzaksiyani o'chirish\n/categories — Kategoriyalar ro'yxati\n/addcategory [nom] [income|expense] — Yangi kategoriya\n/language [uz|ru|en] — Tilni o'zgartirish\n/help — Yordam\n\n*Qanday yozish kerak:*\n"50 ming so'm tushum, mijoz to'lovi"\n"Logistikaga 200 ming so'm xarajat"\n"Bu hafta qancha topdik?"`;
  } else if (lang === "ru") {
    return `📖 *Помощь BizFlow Bot*\n\n*Команды:*\n/report — Отчёт за текущий месяц\n/week — Отчёт за текущую неделю\n/today — Транзакции за сегодня\n/undo — Удалить последнюю транзакцию\n/categories — Список категорий\n/addcategory [имя] [income|expense] — Новая категория\n/language [uz|ru|en] — Изменить язык\n/help — Помощь\n\n*Как писать:*\n"Доход 50 000 сум, оплата клиента"\n"Расход 200 000 на логистику"\n"Сколько заработали на этой неделе?"`;
  } else {
    return `📖 *BizFlow Bot Help*\n\n*Commands:*\n/report — Current month summary\n/week — This week summary\n/today — Today's transactions\n/undo — Delete last transaction\n/categories — List categories\n/addcategory [name] [income|expense] — New category\n/language [uz|ru|en] — Change language\n/help — Help\n\n*How to log:*\n"50,000 income from client payment"\n"200,000 expense on logistics"\n"How much did we earn this week?"`;
  }
}

export function languageChangedMessage(lang: Lang): string {
  if (lang === "uz") return "✅ Til o'zgartirildi: O'zbek tili";
  if (lang === "ru") return "✅ Язык изменён: Русский";
  return "✅ Language changed: English";
}

export function reportMessage(
  lang: Lang,
  period: string,
  income: number,
  expense: number,
  txCount: number
): string {
  const net = income - expense;
  const netSign = net >= 0 ? "+" : "";

  if (lang === "uz") {
    return `📊 *${period}*\n\n💚 Daromad: ${fmtAmount(income)} UZS\n🔴 Xarajat: ${fmtAmount(expense)} UZS\n💰 Sof foyda: ${netSign}${fmtAmount(net)} UZS\n📋 Tranzaksiyalar: ${txCount} ta`;
  } else if (lang === "ru") {
    return `📊 *${period}*\n\n💚 Доход: ${fmtAmount(income)} UZS\n🔴 Расход: ${fmtAmount(expense)} UZS\n💰 Чистая прибыль: ${netSign}${fmtAmount(net)} UZS\n📋 Транзакций: ${txCount}`;
  } else {
    return `📊 *${period}*\n\n💚 Income: ${fmtAmount(income)} UZS\n🔴 Expense: ${fmtAmount(expense)} UZS\n💰 Net Profit: ${netSign}${fmtAmount(net)} UZS\n📋 Transactions: ${txCount}`;
  }
}

export function categoriesMessage(lang: Lang, income: string[], expense: string[]): string {
  const incomeList = income.map((n, i) => `${i + 1}. ${n}`).join("\n");
  const expenseList = expense.map((n, i) => `${i + 1}. ${n}`).join("\n");

  if (lang === "uz") {
    return `📂 *Kategoriyalar*\n\n💚 *Daromad:*\n${incomeList}\n\n🔴 *Xarajat:*\n${expenseList}`;
  } else if (lang === "ru") {
    return `📂 *Категории*\n\n💚 *Доход:*\n${incomeList}\n\n🔴 *Расход:*\n${expenseList}`;
  } else {
    return `📂 *Categories*\n\n💚 *Income:*\n${incomeList}\n\n🔴 *Expense:*\n${expenseList}`;
  }
}

export function categoryCreatedMessage(lang: Lang, name: string, type: string): string {
  if (lang === "uz") return `✅ Yangi kategoriya yaratildi: *${name}* (${type === "INCOME" ? "daromad" : "xarajat"})`;
  if (lang === "ru") return `✅ Создана новая категория: *${name}* (${type === "INCOME" ? "доход" : "расход"})`;
  return `✅ Category created: *${name}* (${type === "INCOME" ? "income" : "expense"})`;
}

export function transcribingMessage(lang: Lang): string {
  if (lang === "uz") return "🎙️ Ovozni qayta ishlamoqdaman...";
  if (lang === "ru") return "🎙️ Обрабатываю голосовое сообщение...";
  return "🎙️ Transcribing voice message...";
}

export function processingMessage(lang: Lang): string {
  if (lang === "uz") return "⏳ Qayta ishlamoqdaman...";
  if (lang === "ru") return "⏳ Обрабатываю...";
  return "⏳ Processing...";
}
