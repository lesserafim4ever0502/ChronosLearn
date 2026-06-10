import type { ReactNode } from "react";
import { translate } from "../i18n";
import { useSettingsStore } from "../store/useSettingsStore";

interface InlineMarkdownProps {
  text?: string | null;
  className?: string;
  fallback?: string;
}

export default function InlineMarkdown({
  text,
  className,
  fallback,
}: InlineMarkdownProps) {
  const language = useSettingsStore((state) => state.language);
  const normalizedText = normalizeMarkdownPreview(text?.trim() || fallback || translate(language, "common.noSummary"));
  return <span className={className}>{parseInlineMarkdown(normalizedText)}</span>;
}

function normalizeMarkdownPreview(text: string) {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseInlineMarkdown(text: string) {
  const nodes: ReactNode[] = [];
  const matcher = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = matcher.exec(text)) !== null) {
    if (match.index > cursor) {
      nodes.push(text.slice(cursor, match.index));
    }

    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(
        <strong className="font-black text-[#23352d]" key={`${match.index}-strong`}>
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      nodes.push(
        <code
          className="rounded bg-[#eee8dc] px-1 py-0.5 font-mono text-[0.92em] font-bold text-[#435047]"
          key={`${match.index}-code`}
        >
          {token.slice(1, -1)}
        </code>,
      );
    }

    cursor = match.index + token.length;
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes.length ? nodes : text;
}
