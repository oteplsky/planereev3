"use client";

import { Fragment, useRef, type ReactNode } from "react";
import { Bold, Heading, Highlighter, Italic, List, ListOrdered, Quote, Strikethrough, Underline } from "lucide-react";
import { IconButton } from "@/components/ui/Button";
import { fieldClass } from "@/components/ui/Field";

// Light markup for text blocks: lines starting with # (heading), - (list), 1. (numbered), > (quote);
// inline **bold**, *italic*, ~~strike~~, __underline__, ==highlight==.

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|__[^_]+__|==[^=]+==)/g;

function inline(text: string): ReactNode {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("~~")) return <s key={i}>{part.slice(2, -2)}</s>;
    if (part.startsWith("__")) return <u key={i} className="decoration-action decoration-2 underline-offset-4">{part.slice(2, -2)}</u>;
    if (part.startsWith("==")) return <mark key={i} className="rounded-xs bg-yellow-bg px-0.5 text-ink">{part.slice(2, -2)}</mark>;
    if (part.startsWith("*") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

type Line = { kind: "h" | "p" | "ul" | "ol" | "quote"; text: string };

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const lines: Line[] = text.split("\n").map((raw) => {
    if (/^#+\s/.test(raw)) return { kind: "h", text: raw.replace(/^#+\s/, "") };
    if (/^[-•]\s/.test(raw)) return { kind: "ul", text: raw.slice(2) };
    if (/^\d+\.\s/.test(raw)) return { kind: "ol", text: raw.replace(/^\d+\.\s/, "") };
    if (/^>\s?/.test(raw)) return { kind: "quote", text: raw.replace(/^>\s?/, "") };
    return { kind: "p", text: raw };
  });

  // Group consecutive list and quote lines.
  const groups: Line[][] = [];
  for (const line of lines) {
    const last = groups.at(-1);
    if (last && line.kind !== "p" && line.kind !== "h" && last[0].kind === line.kind) last.push(line);
    else groups.push([line]);
  }

  return (
    <div className={`flex flex-col gap-2 text-body-lg text-ink ${className}`}>
      {groups.map((group, i) => {
        const kind = group[0].kind;
        if (kind === "h") return <h4 key={i} className="mt-1 text-h3">{inline(group[0].text)}</h4>;
        if (kind === "ul" || kind === "ol") {
          const Tag = kind;
          return (
            <Tag key={i} className={`flex flex-col gap-1 pl-6 ${kind === "ul" ? "list-disc" : "list-decimal"}`}>
              {group.map((l, j) => <li key={j}>{inline(l.text)}</li>)}
            </Tag>
          );
        }
        if (kind === "quote")
          return (
            <blockquote key={i} className="border-l-4 border-brand-200 bg-light py-2 pr-3 pl-4 rounded-r-sm">
              {group.map((l, j) => <p key={j}>{inline(l.text)}</p>)}
            </blockquote>
          );
        return group[0].text.trim() ? <p key={i}>{inline(group[0].text)}</p> : null;
      })}
    </div>
  );
}

const TOOLS = [
  { label: "Жирный", Icon: Bold, wrap: "**" },
  { label: "Курсив", Icon: Italic, wrap: "*" },
  { label: "Подчеркнуть", Icon: Underline, wrap: "__" },
  { label: "Зачеркнуть", Icon: Strikethrough, wrap: "~~" },
  { label: "Выделить цветом", Icon: Highlighter, wrap: "==" },
  { label: "Заголовок", Icon: Heading, prefix: "# " },
  { label: "Список", Icon: List, prefix: "- " },
  { label: "Нумерованный список", Icon: ListOrdered, prefix: "1. " },
  { label: "Цитата", Icon: Quote, prefix: "> " },
] as const;

export function RichTextEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const apply = (tool: (typeof TOOLS)[number]) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    let next: string;
    let cursor: [number, number];
    if ("wrap" in tool) {
      const w = tool.wrap;
      next = value.slice(0, a) + w + value.slice(a, b) + w + value.slice(b);
      cursor = [a + w.length, b + w.length];
    } else {
      const lineStart = value.lastIndexOf("\n", a - 1) + 1;
      next = value.slice(0, lineStart) + tool.prefix + value.slice(lineStart);
      cursor = [a + tool.prefix.length, b + tool.prefix.length];
    }
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(...cursor);
    });
  };

  return (
    <div className="rounded-sm border border-line-strong focus-within:border-action">
      <div role="toolbar" aria-label="Форматирование" className="flex flex-wrap gap-0.5 border-b border-line p-1">
        {TOOLS.map((tool) => (
          <IconButton key={tool.label} label={tool.label} size="sm" onClick={() => apply(tool)}>
            <tool.Icon size={16} strokeWidth={2} />
          </IconButton>
        ))}
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        aria-label="Текст"
        className={`${fieldClass} block resize-y rounded-none border-0 py-2 font-mono text-body focus:ring-0`}
      />
    </div>
  );
}
