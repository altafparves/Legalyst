"use client";

import { useState } from "react";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api";
import { MIN_QUESTION_LENGTH, askQuestion, type ChatAnswer } from "@/lib/chat";

export function ChatAsk() {
  const { profile } = useBusinessProfile();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ChatAnswer | null>(null);
  const tooShort = question.trim().length < MIN_QUESTION_LENGTH;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tooShort || busy) return;
    setBusy(true);
    setError("");
    try {
      setResult(await askQuestion(question, profile?.kbli.code));
    } catch (err) {
      setResult(null);
      setError(apiErrorMessage(err, "mengirim pertanyaan"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-xl">
      <form onSubmit={submit} className="space-y-lg">
        <Field label="Pertanyaan Anda" htmlFor="question">
          <Textarea
            id="question"
            value={question}
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Contoh: Apa saja izin untuk usaha keripik pisang rumahan?"
          />
        </Field>
        <Button type="submit" className="w-full" disabled={tooShort || busy}>
          {busy ? "Mencari jawaban..." : "Tanya"}
        </Button>
      </form>

      {error && (
        <p role="alert" className="rounded-md bg-bg-sunken p-lg text-body-2">
          {error}
        </p>
      )}

      {result && (
        <section aria-label="Jawaban" className="space-y-lg">
          <p className="whitespace-pre-line text-body-1">{result.answer}</p>
          {result.citations.length > 0 && (
            <div className="space-y-sm">
              <h2 className="text-h3">Dasar hukum</h2>
              <ul className="divide-y divide-border-subtle">
                {result.citations.map((c) => (
                  <li key={c.obligation_id} className="space-y-xs py-md">
                    <p className="text-body-2">{c.source_article}</p>
                    {c.source_url && (
                      <a href={c.source_url} target="_blank" rel="noreferrer" className="text-body-2-semibold underline">
                        Buka sumber resmi<span className="sr-only"> (tab baru)</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-body-2 text-text-secondary">{result.disclaimer}</p>
        </section>
      )}

      {!result && <DisclaimerBanner />}
    </div>
  );
}
