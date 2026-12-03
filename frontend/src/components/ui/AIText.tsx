import type { ReactNode } from "react";

/**
 * Renders Gemini's light markdown (## headings, **bold**, - bullets) without
 * pulling in a markdown library for three pages.
 */
function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${i}`} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-${i}`}>{part}</span>;
  });
}

export default function AIText({ content }: { content: string }) {
  const lines = content.split("\n");

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-300">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return null;

        if (line.startsWith("### ")) {
          return (
            <h4 key={i} className="pt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith("## ") || line.startsWith("# ")) {
          return (
            <h3 key={i} className="pt-4 text-base font-semibold text-white first:pt-0">
              {line.replace(/^#+\s*/, "")}
            </h3>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          return (
            <p key={i} className="relative pl-4 before:absolute before:left-0 before:text-brand-blue before:content-['•']">
              {inline(line.replace(/^[-*]\s+/, ""), `b${i}`)}
            </p>
          );
        }
        if (/^\d+[.)]\s+/.test(line)) {
          return (
            <p key={i} className="pl-1">
              {inline(line, `n${i}`)}
            </p>
          );
        }
        return <p key={i}>{inline(line, `p${i}`)}</p>;
      })}
    </div>
  );
}
