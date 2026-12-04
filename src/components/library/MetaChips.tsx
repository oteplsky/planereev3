import { metaParts, type MaterialMeta } from "@/lib/meta";

/** Subject, age group and levels as quiet pills; with `onClick` each one opens the material's settings. */
export function MetaChips({ meta, onClick, className = "" }: { meta: MaterialMeta | null | undefined; onClick?: () => void; className?: string }) {
  const parts = meta ? metaParts(meta) : [];
  if (parts.length === 0) return null;
  const chip = "flex h-8 items-center rounded-full bg-light px-3.5 font-semibold text-ink";
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {parts.map((part) => (
        <li key={part}>
          {onClick ? (
            <button type="button" onClick={onClick} className={`${chip} transition-colors duration-[120ms] hover:bg-brand-50`}>
              {part}
            </button>
          ) : (
            <span className={chip}>{part}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
