import type { Json } from "@/integrations/supabase/types";

type Node = { type: string; [k: string]: unknown };

/**
 * Convert plain text or simple markdown into a Tiptap-compatible JSON doc.
 * Markdown support is intentionally light: headings (#, ##, ###),
 * bullet lists (-, *), and ordered lists (1.).
 */
export function textToDoc(text: string, markdown: boolean): Json {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const content: Node[] = [];
  let listBuffer: { ordered: boolean; items: string[] } | null = null;

  const flushList = () => {
    if (!listBuffer) return;
    content.push({
      type: listBuffer.ordered ? "orderedList" : "bulletList",
      content: listBuffer.items.map((item) => ({
        type: "listItem",
        content: [textParagraph(item)],
      })),
    });
    listBuffer = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushList();
      continue;
    }

    if (markdown) {
      const heading = line.match(/^(#{1,3})\s+(.*)$/);
      if (heading) {
        flushList();
        content.push({
          type: "heading",
          attrs: { level: heading[1].length },
          content: [{ type: "text", text: heading[2] }],
        });
        continue;
      }
      const bullet = line.match(/^[-*]\s+(.*)$/);
      if (bullet) {
        if (!listBuffer || listBuffer.ordered) flushList();
        listBuffer = listBuffer ?? { ordered: false, items: [] };
        listBuffer.items.push(bullet[1]);
        continue;
      }
      const ordered = line.match(/^\d+\.\s+(.*)$/);
      if (ordered) {
        if (!listBuffer || !listBuffer.ordered) flushList();
        listBuffer = listBuffer ?? { ordered: true, items: [] };
        listBuffer.items.push(ordered[1]);
        continue;
      }
    }

    flushList();
    content.push(textParagraph(line));
  }
  flushList();

  if (content.length === 0) content.push({ type: "paragraph" });
  return { type: "doc", content } as unknown as Json;
}

function textParagraph(text: string): Node {
  return { type: "paragraph", content: [{ type: "text", text }] };
}

export const EMPTY_DOC: Json = {
  type: "doc",
  content: [{ type: "paragraph" }],
} as unknown as Json;

/** Extract a short plain-text preview from a Tiptap doc. */
export function docPreview(content: Json | null): string {
  if (!content || typeof content !== "object") return "";
  const texts: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { type?: string; text?: string; content?: unknown[] };
    if (n.type === "text" && n.text) texts.push(n.text);
    if (Array.isArray(n.content)) n.content.forEach(walk);
  };
  walk(content);
  return texts.join(" ").slice(0, 160);
}