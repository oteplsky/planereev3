"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { generateBlocks, type GenerateKind } from "@/lib/ai";
import { blockTypes, type LessonBlock } from "@/lib/blocks";
import { levelLabels, type Level } from "@/lib/meta";
import { uiFor } from "./blocks/registry";
import { AiButton, areaClass, inputClass, useAi } from "./blocks/shared";
import { BlockView } from "./LessonBlocks";

const KINDS: GenerateKind[] = ["text", "gaps", "choice", "scramble", "order", "matching", "essay"];
const LEVELS: Level[] = ["a1", "a2", "b1", "b2", "c1"];

/** «Создать с ИИ»: blocks from a topic or from the teacher's own text, previewed before they join the lesson. */
export function AiGenerateDialog({
  open,
  onClose,
  defaultTopic,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  defaultTopic: string;
  onAdd: (blocks: LessonBlock[]) => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Создать с ИИ" wide>
      {open && <GenerateForm defaultTopic={defaultTopic} onClose={onClose} onAdd={onAdd} />}
    </Dialog>
  );
}

function GenerateForm({ defaultTopic, onClose, onAdd }: { defaultTopic: string; onClose: () => void; onAdd: (blocks: LessonBlock[]) => void }) {
  const [from, setFrom] = useState<"topic" | "text">("topic");
  const [topic, setTopic] = useState(defaultTopic);
  const [source, setSource] = useState("");
  const [level, setLevel] = useState<Level>("a2");
  const [kinds, setKinds] = useState<GenerateKind[]>(["gaps", "choice", "scramble"]);
  const [result, setResult] = useState<LessonBlock[] | null>(null);
  const ai = useAi();

  const generate = () =>
    ai.run(() => setResult(generateBlocks({ topic, level, kinds, source: from === "text" ? source : "" })));
  const ready = kinds.length > 0 && (from === "topic" ? topic.trim() : source.trim());

  if (result) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto rounded-md bg-light p-3">
          {result.map((b) => <BlockView key={b.id} block={b} />)}
          {result.length === 0 && <p className="text-ink-secondary">Из этого текста упражнений не получилось.</p>}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" icon={<RotateCcw size={16} strokeWidth={1.75} aria-hidden />} onClick={() => setResult(null)}>
            Изменить запрос
          </Button>
          <Button
            variant="primary"
            disabled={!result.length}
            onClick={() => {
              onAdd(result);
              onClose();
            }}
          >
            Добавить в урок
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) generate();
      }}
    >
      <SegmentedControl
        label="Основа"
        value={from}
        options={[{ value: "topic", label: "По теме" }, { value: "text", label: "Из текста" }]}
        onChange={setFrom}
      />
      {from === "topic" ? (
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Present Simple, распорядок дня" aria-label="Тема" className={inputClass} autoFocus />
      ) : (
        <textarea value={source} onChange={(e) => setSource(e.target.value)} rows={6} placeholder="Вставьте текст: статью, диалог, историю" aria-label="Текст" className={areaClass} autoFocus />
      )}

      <fieldset>
        <legend className="mb-2 text-caption font-semibold text-ink-secondary">Уровень</legend>
        <div className="flex flex-wrap gap-1.5">
          {LEVELS.map((l) => (
            <Chip key={l} on={level === l} onClick={() => setLevel(l)}>
              {levelLabels[l]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-caption font-semibold text-ink-secondary">Блоки</legend>
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => {
            const { Icon } = uiFor(k);
            const on = kinds.includes(k);
            return (
              <Chip key={k} on={on} onClick={() => setKinds(on ? kinds.filter((x) => x !== k) : [...kinds, k])}>
                <Icon size={15} strokeWidth={1.75} aria-hidden />
                {blockTypes[k].label}
              </Chip>
            );
          })}
        </div>
      </fieldset>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <AiButton type="submit" busy={ai.busy} disabled={!ready} className="h-10 px-4">
          Создать
        </AiButton>
      </div>
    </form>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-semibold transition-colors ${
        on ? "border-action bg-selected text-action" : "border-line-strong text-ink hover:border-action"
      }`}
    >
      {children}
    </button>
  );
}
