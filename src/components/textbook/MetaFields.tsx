"use client";

import { SelectField, TextField } from "@/components/ui/Field";
import {
  AGE_GROUPS,
  ageGroupLabels,
  customSubjectLabel,
  levelLabels,
  levelsFor,
  normalizeMeta,
  SUBJECTS,
  subjectLabels,
  type Level,
  type MaterialMeta,
} from "@/lib/meta";

interface MetaFieldsProps {
  meta: MaterialMeta;
  onChange: (meta: MaterialMeta) => void;
  /** Mark empty required fields. Off when creating, where «Создать» stays disabled instead. */
  showErrors?: boolean;
  /** Textbooks need every field; a lesson's metadata is optional. */
  required?: boolean;
  className?: string;
}

/**
 * «Предмет» → «Возрастная группа» → «Уровень», in that order: the level list depends on the
 * first two, and a change that drops a chosen level clears it (normalizeMeta). Several levels can be chosen.
 */
export function MetaFields({ meta, onChange, showErrors = false, required = true, className = "flex flex-col gap-4" }: MetaFieldsProps) {
  const set = (patch: Partial<MaterialMeta>) => onChange(normalizeMeta({ ...meta, ...patch }));
  const levels = levelsFor(meta.subject, meta.ageGroup);
  const missing = (empty: boolean) => required && showErrors && empty && "Обязательное поле";

  return (
    <div className={className}>
      <SelectField
        label="Предмет"
        hint="Иностранный язык (кроме английского) для школы — выберите „Другой предмет“: там уровни по классам"
        required={required}
        value={meta.subject}
        options={SUBJECTS.map((s) => ({ value: s, label: subjectLabels[s] }))}
        onChange={(subject) => set({ subject })}
        error={missing(!meta.subject)}
      />
      {meta.subject && customSubjectLabel[meta.subject] && (
        <TextField
          label={customSubjectLabel[meta.subject]!}
          required={required}
          value={meta.customSubject}
          onChange={(e) => set({ customSubject: e.target.value })}
          maxLength={80}
          placeholder={meta.subject === "other_language" ? "Например, немецкий" : "Например, физика"}
          error={missing(!meta.customSubject.trim())}
        />
      )}
      <SelectField
        label="Возрастная группа"
        required={required}
        value={meta.ageGroup}
        options={AGE_GROUPS.map((a) => ({ value: a, label: ageGroupLabels[a] }))}
        onChange={(ageGroup) => set({ ageGroup })}
        error={missing(!meta.ageGroup)}
      />
      {levels.length > 0 && (
        <LevelChips
          levels={levels}
          value={meta.levels}
          required={required}
          onChange={(next) => set({ levels: next })}
          error={missing(meta.levels.length === 0) && "Выберите уровень"}
        />
      )}
    </div>
  );
}

/** «Уровень» as toggle pills: one or more, in the scale's order. Appears once subject and age group are chosen. */
function LevelChips({
  levels,
  value,
  required,
  onChange,
  error,
}: {
  levels: Level[];
  value: Level[];
  required: boolean;
  onChange: (levels: Level[]) => void;
  error?: string | false;
}) {
  const toggle = (level: Level) => onChange(value.includes(level) ? value.filter((l) => l !== level) : [...value, level]);
  return (
    <fieldset>
      <legend className="mb-1.5 text-body font-semibold text-ink">
        Уровень
        {required && (
          <span className="text-danger-hover" aria-hidden>
            {" "}*
          </span>
        )}
      </legend>
      <div className="flex flex-wrap gap-2">
        {levels.map((level) => {
          const selected = value.includes(level);
          return (
            <button
              key={level}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(level)}
              className={`flex h-8 items-center rounded-full px-3.5 font-semibold transition-colors duration-[120ms] ${
                selected ? "bg-action text-white" : "bg-light text-ink hover:bg-brand-50"
              }`}
            >
              {levelLabels[level]}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-caption text-danger-hover">{error}</p>}
    </fieldset>
  );
}
