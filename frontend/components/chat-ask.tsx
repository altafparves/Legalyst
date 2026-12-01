"use client";

import { useState } from "react";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/lib/api";
import { MIN_QUESTION_LENGTH, askQuestion, type ChatAnswer } from "@/lib/chat";
import { formatAnswer, groupCitations } from "@/lib/chat-format";

export function ChatAsk() {
  const { profile } = useBusinessProfile();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ChatAnswer | null>(null);
  const tooShort = question.trim().length < MIN_QUESTION_LENGTH;
  const sources = result ? groupCitations(result.citations) : [];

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
    <div className="space-y-xl lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-2xl lg:space-y-0">
      <div className="space-y-xl lg:contents">
      <form onSubmit={submit} className="space-y-lg lg:col-start-1 lg:rounded-lg lg:bg-bg-surface lg:p-xl lg:shadow-sheet">
        <Field label="Pertanyaan Anda" htmlFor="question">
          <Textarea
            id="question"
            value={question}
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Contoh: Apa saja izin untuk usaha keripik pisang rumahan?"
          />
        </Field>
        <Button type="submit" className="w-full lg:w-fit lg:px-2xl" disabled={tooShort} loading={busy}>
          {busy ? "Mencari jawaban..." : "Tanya"}
        </Button>
      </form>

      {error && (
        <p role="alert" className="rounded-md bg-bg-sunken p-lg text-body-2 lg:col-start-1">
          {error}
        </p>
      )}

      {result && (
        <section aria-label="Jawaban" className="space-y-lg lg:contents">
          <div className="space-y-md text-body-1 lg:col-start-1 lg:rounded-lg lg:bg-bg-surface lg:p-xl lg:shadow-sheet">
            {formatAnswer(result.answer).map((block, i) =>
              block.type === "ul" ? (
                <ul key={i} className="list-disc space-y-sm pl-xl">
                  {block.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p key={i}>{block.text}</p>
              ),
            )}
          </div>
          {sources.length > 0 && (
            <div className="space-y-sm lg:col-start-2 lg:row-span-3 lg:row-start-1">
              <h2 className="text-h3">Dasar hukum</h2>
              <ul className="space-y-md">
                {sources.map((g) => (
                  <li key={g.url} className="space-y-xs rounded-lg border border-border-subtle bg-bg-surface p-lg">
                    {g.articles.map((a) => (
                      <p key={a} className="text-body-2">
                        {a}
                      </p>
                    ))}
                    {g.url && (
                      <a href={g.url} target="_blank" rel="noreferrer" className="inline-block text-body-2-semibold underline">
                        Buka sumber resmi<span className="sr-only"> (tab baru)</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-body-2 text-text-secondary lg:col-start-1">{result.disclaimer}</p>
        </section>
      )}

      {!result && (
          <div className="lg:col-start-1">
            <DisclaimerBanner />
          </div>
        )}
      </div>
    </div>
  );
}
