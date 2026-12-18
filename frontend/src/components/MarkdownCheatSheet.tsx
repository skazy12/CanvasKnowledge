import { Fragment, type ReactNode } from "react";

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-indigo-500/12 px-1.5 py-0.5 font-mono text-[0.82em] text-indigo-500 dark:text-indigo-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-main">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function MarkdownCheatSheet({ content }: { content: string }) {
  const trimmed = content.trim();
  if (!trimmed) {
    return (
      <p className="text-sm italic text-muted-main">
        Sin chuleta aún. Añade un resumen corto con los puntos clave que no quieres olvidar.
      </p>
    );
  }

  const lines = trimmed.split(/\r?\n/);

  return (
    <div className="space-y-2 text-sm leading-relaxed text-main">
      {lines.map((raw, index) => {
        const line = raw.trimEnd();
        if (!line.trim()) {
          return <div key={index} className="h-1" />;
        }
        if (line.startsWith("### ")) {
          return (
            <h4 key={index} className="pt-1 text-xs font-semibold uppercase tracking-wider text-indigo-500">
              {renderInline(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith("## ") || line.startsWith("# ")) {
          const text = line.replace(/^#{1,2}\s+/, "");
          return (
            <h3 key={index} className="pt-1 text-sm font-bold text-main">
              {renderInline(text)}
            </h3>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>{renderInline(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={index}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
