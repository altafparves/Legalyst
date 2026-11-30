import { ApiError, apiFetch } from "@/lib/api";

export type ChatCitation = { obligation_id: string; source_article: string; source_url: string };
export type ChatAnswer = { answer: string; citations: ChatCitation[]; disclaimer: string };

export const MIN_QUESTION_LENGTH = 5;

export function chatBody(question: string, kbliCode?: string) {
  return { question: question.trim(), ...(kbliCode ? { kbli_code: kbliCode } : {}) };
}

export async function askQuestion(question: string, kbliCode?: string): Promise<ChatAnswer> {
  if (!process.env.NEXT_PUBLIC_API_BASE_URL) throw new ApiError(0, "Tanya jawab butuh koneksi ke server.");
  return apiFetch<ChatAnswer>("/api/v1/chat/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(chatBody(question, kbliCode)),
  });
}
