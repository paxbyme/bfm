import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export type Intent =
  | "LOG_INCOME"
  | "LOG_EXPENSE"
  | "REQUEST_REPORT"
  | "QUERY_DATA"
  | "CORRECT_TRANSACTION"
  | "DELETE_TRANSACTION"
  | "LIST_CATEGORIES"
  | "CREATE_CATEGORY"
  | "UNKNOWN";

export interface ParsedIntent {
  intent: Intent;
  amount: number | null;
  type: "INCOME" | "EXPENSE" | null;
  category_guess: string | null;
  category_confidence: "HIGH" | "LOW" | null;
  date: string | null; // ISO date or null = today
  note: string | null;
  needs_clarification: boolean;
  clarification_question: string | null;
  query_type: "WEEKLY_SUMMARY" | "MONTHLY_SUMMARY" | "CATEGORY_BREAKDOWN" | "TODAY_SUMMARY" | null;
}

const SYSTEM_PROMPT = `You are a financial assistant for a small business. Extract structured data from the user message.
Always respond with a valid JSON object — never plain text.

JSON schema:
{
  "intent": "LOG_INCOME | LOG_EXPENSE | REQUEST_REPORT | QUERY_DATA | CORRECT_TRANSACTION | DELETE_TRANSACTION | LIST_CATEGORIES | CREATE_CATEGORY | UNKNOWN",
  "amount": number or null,
  "type": "INCOME | EXPENSE | null",
  "category_guess": "string or null — best guess at category name in English",
  "category_confidence": "HIGH | LOW | null",
  "date": "ISO date string or null (null means today)",
  "note": "string or null",
  "needs_clarification": boolean,
  "clarification_question": "string or null — in the user's language",
  "query_type": "WEEKLY_SUMMARY | MONTHLY_SUMMARY | CATEGORY_BREAKDOWN | TODAY_SUMMARY | null"
}

Rules:
- Amounts may be in different formats: "50 ming", "50k", "50,000", "50 000" — all mean 50000 UZS
- "ming" = thousand in Uzbek, "million" = 1,000,000
- If amount and type are clear but category is ambiguous, make best guess with LOW confidence — set needs_clarification=false, but set clarification_question to ask the user to confirm the guessed category
- If amount or type is unclear, set needs_clarification=true with a clarifying question in the user's language
- For report requests, set query_type appropriately
- "bu hafta" = this week, "bu oy" = this month, "bugun" = today (Uzbek)
- "эта неделя" = this week, "этот месяц" = this month, "сегодня" = today (Russian)
- Recognize categories: Sotuv/Sales, Xizmatlar/Services, Logistika/Logistics, Ish haqi/Salaries, Ijara/Rent, Marketing, etc.`;

export async function parseIntent(
  text: string,
  language: string = "uz"
): Promise<ParsedIntent> {
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 512,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `User language: ${language}\nUser message: ${text}`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") {
    throw new Error("Unexpected response type from Claude");
  }

  try {
    // Extract JSON from the response
    const jsonMatch = content.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in response");
    return JSON.parse(jsonMatch[0]) as ParsedIntent;
  } catch {
    // Fallback for malformed JSON
    return {
      intent: "UNKNOWN",
      amount: null,
      type: null,
      category_guess: null,
      category_confidence: null,
      date: null,
      note: null,
      needs_clarification: true,
      clarification_question:
        language === "uz"
          ? "Kechirasiz, tushunmadim. Iltimos, qayta yozing."
          : language === "ru"
          ? "Извините, не понял. Пожалуйста, повторите."
          : "Sorry, I didn't understand. Please try again.",
      query_type: null,
    };
  }
}

export async function generateQueryAnswer(
  query: string,
  data: unknown,
  language: string = "uz"
): Promise<string> {
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 512,
    system: `You are a financial assistant for a small Uzbek business.
Answer questions about financial data in a natural, warm, business-professional tone.
Respond in language: ${language} (uz=Uzbek, ru=Russian, en=English).
Use emojis sparingly. Format numbers with spaces: 1 234 567 UZS.
Keep answers concise — under 200 words.`,
    messages: [
      {
        role: "user",
        content: `User query: ${query}\n\nFinancial data: ${JSON.stringify(data, null, 2)}`,
      },
    ],
  });

  const content = message.content[0];
  return content.type === "text" ? content.text : "Data retrieved.";
}
