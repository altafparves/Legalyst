import type { ChatCitation } from "@/lib/chat";

export type AnswerBlock = { type: "p"; text: string } | { type: "ul"; items: string[] };

const BULLET = /^\s*(?:[-*•]|\d{1,2}[.)])\s+(.*)$/;

function clean(line: string): string {
  return line
    .replace(/^\s*#{1,6}\s+/, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(?<![*\w])\*(?!\s)([^*]+?)\*(?![*\w])/g, "$1")
    .trim();
}

/** Turns an LLM answer that may contain light markdown into paragraphs and bullet lists. */
export function formatAnswer(raw: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    const bullet = line.match(BULLET);
    if (bullet) {
      const item = clean(bullet[1]);
      if (!item) continue;
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(item);
      else blocks.push({ type: "ul", items: [item] });
    } else {
      blocks.push({ type: "p", text: clean(line) });
    }
  }
  return blocks;
}

/** One entry per source URL, listing every article that points to it. */
export function groupCitations(citations: ChatCitation[]): { url: string; articles: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const c of citations) {
    const articles = groups.get(c.source_url) ?? [];
    if (!articles.includes(c.source_article)) articles.push(c.source_article);
    groups.set(c.source_url, articles);
  }
  return [...groups].map(([url, articles]) => ({ url, articles }));
}
