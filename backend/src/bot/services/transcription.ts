import FormData from "form-data";
import fetch from "node-fetch";

const GROQ_API_KEY = process.env.GROQ_API_KEY ?? "";
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/audio/transcriptions";

export async function transcribeAudio(
  audioBuffer: Buffer,
  filename: string = "voice.ogg",
  language?: string
): Promise<string> {
  const form = new FormData();
  form.append("file", audioBuffer, {
    filename,
    contentType: "audio/ogg",
  });
  form.append("model", "whisper-large-v3");
  form.append("response_format", "text");
  if (language) form.append("language", language);

  const response = await fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      ...form.getHeaders(),
    },
    body: form,
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq Whisper error ${response.status}: ${err}`);
  }

  const text = await response.text();
  return text.trim();
}
