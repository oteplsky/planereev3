"use client";

import { forwardRef, Fragment, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, GripVertical, Plus, Sparkles, StickyNote, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { Switch } from "@/components/ui/Switch";
import { adaptBlocks, type AdaptDirection } from "@/lib/ai";
import { blockTypes, newBlock, type BlockType, type LessonBlock } from "@/lib/blocks";
import { AiGenerateDialog } from "./AiGenerateDialog";
import { uiFor } from "./blocks/registry";
import { AiButton, areaClass, move, useAi } from "./blocks/shared";

// ───────────────────────── Reading and trying a block ─────────────────────────

interface BlockViewProps {
  block: LessonBlock;
  /** e.g. «Адаптировано для Анны»: marks learner-specific blocks. */
  adaptedLabel?: string;
  /** The teacher switches visibility and the transcript right here; without it the block is read-only. */
  onChange?: (block: LessonBlock) => void;
}

export function BlockView({ block, adaptedLabel, onChange }: BlockViewProps) {
  const { Icon, View } = uiFor(block.type);
  const showAdapted = block.adapted && adaptedLabel;
  const TypedView = View as React.ComponentType<{ block: LessonBlock; onChange?: (b: LessonBlock) => void }>;

  return (
    <article
      className={`rounded-lg border bg-surface p-5 ${block.hidden ? "border-dashed border-line-strong" : showAdapted ? "border-brand-200 shadow-[inset_3px_0_0_var(--color-action)]" : "border-line"}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-caption text-ink-secondary">
        <Icon size={16} strokeWidth={1.75} aria-hidden />
        <span className="font-semibold">{blockTypes[block.type].label}</span>
        <span className="ml-auto flex items-center gap-1">
          {showAdapted && (
            <span className="flex items-center gap-1 rounded-full bg-selected px-2 py-0.5 font-semibold text-action">
              <Sparkles size={13} strokeWidth={2} aria-hidden />
              {adaptedLabel}
            </span>
          )}
          {onChange ? (
            <IconButton
              label={block.hidden ? "Показать ученику" : "Скрыть от ученика"}
              size="sm"
              aria-pressed={!!block.hidden}
              onClick={() => onChange({ ...block, hidden: !block.hidden })}
              className={block.hidden ? "text-ink" : ""}
            >
              {block.hidden ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
            </IconButton>
          ) : (
            block.hidden && <EyeOff size={16} strokeWidth={1.75} aria-label="Скрыт от ученика" />
          )}
        </span>
      </div>
      <div className={block.hidden ? "opacity-55" : ""}>
        {block.instruction.trim() && <h3 className="mt-2 mb-3 whitespace-pre-wrap text-h3">{block.instruction}</h3>}
        <div className={block.instruction.trim() ? "" : "mt-3"}>
          <TypedView block={block} onChange={onChange} />
        </div>
      </div>
      <TeacherNote note={block.teacherNote} />
    </article>
  );
}

/** Collapsed by default; only the teacher sees it. Filled and empty notes look different. */
function TeacherNote({ note, onEdit }: { note: string; onEdit?: (note: string) => void }) {
  const [open, setOpen] = useState(false);
  const filled = !!note.trim();
  if (!filled && !onEdit) return null;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center gap-1.5 rounded-sm px-1 text-caption font-semibold ${filled ? "text-yellow-darker" : "text-ink-secondary hover:text-ink"}`}
      >
        <StickyNote size={15} strokeWidth={1.75} fill={filled ? "var(--color-yellow-bg)" : "none"} aria-hidden />
        Заметка для учителя
        {filled && !open && <span className="size-1.5 rounded-full bg-yellow" aria-hidden />}
      </button>
      {open &&
        (onEdit ? (
          <textarea value={note} onChange={(e) => onEdit(e.target.value)} rows={2} autoFocus aria-label="Заметка для учителя" className={`${areaClass} mt-2 bg-yellow-softest`} />
        ) : (
          <p className="mt-2 rounded-sm bg-yellow-softest px-3 py-2 whitespace-pre-wrap">{note}</p>
        ))}
    </div>
  );
}

// ───────────────────────── Editing a lesson ─────────────────────────

interface BlockEditorProps {
  initial: LessonBlock[];
  /** The lesson title, edited together with the blocks. */
  initialTitle: string;
  /** Explains whose material is being edited (spec §11.4). */
  banner: React.ReactNode;
  saveLabel: string;
  /** In a learner context: «для Анны». Turns on AI adaptation for that learner. */
  adaptFor?: string;
  onSave: (blocks: LessonBlock[], title: string) => void;
  onCancel: () => void;
}

/** What is being dragged: a new block from the panel, or a block of the lesson. */
type Drag = { kind: "new"; type: BlockType } | { kind: "move"; id: string };

export function BlockEditor({ initial, initialTitle, banner, saveLabel, adaptFor, onSave, onCancel }: BlockEditorProps) {
  const [draft, setDraft] = useState<LessonBlock[]>(() => structuredClone(initial));
  const [title, setTitle] = useState(initialTitle);
  const [focusId, setFocusId] = useState<string | null>(null);
  /** The block being worked on: a click in the panel adds after it. */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const blockRefs = useRef(new Map<string, HTMLElement>());
  const dirty = title.trim() !== initialTitle || JSON.stringify(draft) !== JSON.stringify(initial);

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const update = (block: LessonBlock) => setDraft((blocks) => blocks.map((b) => (b.id === block.id ? block : b)));

  /** Where a click in the panel puts a block: after the selected one, else at the end. */
  const nextIndex = () => {
    const i = draft.findIndex((b) => b.id === selectedId);
    return i < 0 ? draft.length : i + 1;
  };

  const insert = (blocks: LessonBlock[], index: number) => {
    setDraft((d) => [...d.slice(0, index), ...blocks, ...d.slice(index)]);
    setFocusId(blocks[0]?.id ?? null);
    setSelectedId(blocks.at(-1)?.id ?? null);
  };
  const add = (type: BlockType, index = nextIndex()) => insert([newBlock(type)], index);

  const endDrag = () => {
    setDrag(null);
    setDropIndex(null);
  };

  /** The gap the pointer is closest to: before the first block whose middle is below it. */
  const indexAt = (y: number) => {
    const i = draft.findIndex((b) => {
      const rect = blockRefs.current.get(b.id)?.getBoundingClientRect();
      return rect ? y < rect.top + rect.height / 2 : false;
    });
    return i < 0 ? draft.length : i;
  };

  /** A move that would leave the block where it is shows no drop line. */
  const isNoop = (index: number) => {
    if (drag?.kind !== "move") return false;
    const from = draft.findIndex((b) => b.id === drag.id);
    return index === from || index === from + 1;
  };

  const drop = (index: number) => {
    if (!drag || isNoop(index)) return endDrag();
    if (drag.kind === "new") add(drag.type, index);
    else {
      const from = draft.findIndex((b) => b.id === drag.id);
      setDraft((d) => move(d, from, index > from ? index - 1 : index));
      setSelectedId(drag.id);
    }
    endDrag();
  };

  const save = () => onSave(draft, title.trim() || initialTitle);

  return (
    <div className="flex flex-col gap-4">
      {banner}

      <label className="block">
        <span className="mb-1.5 block text-caption font-semibold text-ink-secondary">Название урока</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="h-12 w-full rounded-sm border border-line-strong bg-surface px-3 text-h3 text-ink outline-none transition-colors focus:border-action"
        />
      </label>

      {adaptFor && <AdaptBar adaptFor={adaptFor} onAdapt={(direction) => setDraft((blocks) => adaptBlocks(blocks, direction))} />}

      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-6">
        <BlockPanel
          onAdd={(type) => add(type)}
          onDragStart={(type) => setDrag({ kind: "new", type })}
          onDragEnd={endDrag}
          onGenerate={() => setGenerating(true)}
        />

        <div
          className="flex min-w-0 flex-col"
          onDragOver={(e) => {
            if (!drag) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = drag.kind === "new" ? "copy" : "move";
            const index = indexAt(e.clientY);
            setDropIndex(isNoop(index) ? null : index);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropIndex(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            drop(indexAt(e.clientY));
          }}
        >
          {draft.map((block, i) => (
            <Fragment key={block.id}>
              <InsertSlot active={dropIndex === i} dragging={!!drag} onAdd={(type) => add(type, i)} />
              <EditableBlock
                ref={(el) => {
                  if (el) blockRefs.current.set(block.id, el);
                  else blockRefs.current.delete(block.id);
                }}
                block={block}
                autoFocus={block.id === focusId}
                selected={block.id === selectedId}
                dragging={drag?.kind === "move" && drag.id === block.id}
                first={i === 0}
                last={i === draft.length - 1}
                onSelect={() => setSelectedId(block.id)}
                onChange={update}
                onMove={(delta) => setDraft((blocks) => move(blocks, i, i + delta))}
                onDragStart={() => setDrag({ kind: "move", id: block.id })}
                onDragEnd={endDrag}
                onRemove={() => {
                  setDraft((blocks) => blocks.filter((b) => b.id !== block.id));
                  if (selectedId === block.id) setSelectedId(draft[i - 1]?.id ?? null);
                }}
              />
            </Fragment>
          ))}
          {draft.length > 0 ? (
            <InsertSlot active={dropIndex === draft.length} dragging={!!drag} onAdd={(type) => add(type, draft.length)} />
          ) : (
            <div
              className={`grid min-h-40 place-items-center rounded-lg border-2 border-dashed text-ink-secondary transition-colors ${
                dropIndex !== null ? "border-action bg-selected text-action" : "border-line-strong"
              }`}
            >
              В уроке пока нет блоков.
            </div>
          )}

          {/* Narrow screens have no panel: the same actions as a menu. */}
          <div className="mt-2 flex flex-wrap gap-2 lg:hidden">
            <Menu
              align="left"
              items={addMenuItems((type) => add(type))}
              trigger={(props) => (
                <Button {...props} icon={<Plus size={18} strokeWidth={1.75} aria-hidden />}>
                  Добавить блок
                </Button>
              )}
            />
            <Button icon={<Sparkles size={18} strokeWidth={1.75} aria-hidden />} className={AI_BUTTON} onClick={() => setGenerating(true)}>
              Создать с ИИ
            </Button>
          </div>
        </div>
      </div>

      <div className="sticky bottom-4 z-10 mt-2 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-line bg-surface p-3 shadow-2">
        <span className="mr-auto pl-2 text-ink-secondary">{dirty ? "Есть несохранённые изменения" : "Изменений пока нет"}</span>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
        <Button variant="primary" onClick={save} disabled={!dirty}>
          {saveLabel}
        </Button>
      </div>

      <AiGenerateDialog open={generating} onClose={() => setGenerating(false)} defaultTopic={title} onAdd={(blocks) => insert(blocks, nextIndex())} />
    </div>
  );
}

const AI_BUTTON = "!bg-violet-softest !text-violet-darker hover:!bg-violet-bg";
const typesIn = (group: "material" | "exercise") => (Object.keys(blockTypes) as BlockType[]).filter((t) => blockTypes[t].group === group);

function addMenuItems(onAdd: (type: BlockType) => void): MenuItem[] {
  return (["material", "exercise"] as const).flatMap((group) =>
    typesIn(group).map((t, i) => {
      const { Icon } = uiFor(t);
      return { label: blockTypes[t].label, icon: <Icon size={18} strokeWidth={1.75} aria-hidden />, onSelect: () => onAdd(t), divider: group === "exercise" && i === 0 };
    }),
  );
}

/** Every block type, always in view: click to add after the selected block, drag to put it anywhere. */
function BlockPanel({
  onAdd,
  onDragStart,
  onDragEnd,
  onGenerate,
}: {
  onAdd: (type: BlockType) => void;
  onDragStart: (type: BlockType) => void;
  onDragEnd: () => void;
  onGenerate: () => void;
}) {
  const group = (label: string, types: BlockType[]) => (
    <div role="group" aria-label={label}>
      <p className="px-2 pt-3 pb-1 text-caption font-semibold text-ink-secondary">{label}</p>
      <ul className="flex flex-col">
        {types.map((t) => {
          const { Icon } = uiFor(t);
          return (
            <li key={t}>
              <button
                type="button"
                draggable
                onClick={() => onAdd(t)}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "copy";
                  e.dataTransfer.setData("text/plain", t);
                  onDragStart(t);
                }}
                onDragEnd={onDragEnd}
                className="group/item flex w-full cursor-grab items-center gap-2.5 rounded-sm px-2 py-1.5 text-left font-medium text-ink transition-colors duration-[120ms] hover:bg-hover active:cursor-grabbing"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-xs bg-light text-ink-secondary transition-colors group-hover/item:bg-selected group-hover/item:text-action">
                  <Icon size={16} strokeWidth={1.75} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 leading-5">{blockTypes[t].label}</span>
                <GripVertical size={14} strokeWidth={1.75} className="shrink-0 text-neutral-300 opacity-0 transition-opacity group-hover/item:opacity-100" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <aside aria-label="Блоки" className="sticky top-20 hidden max-h-[calc(100vh-6rem)] flex-col overflow-y-auto rounded-lg border border-line bg-surface p-2 lg:flex">
      <Button icon={<Sparkles size={18} strokeWidth={1.75} aria-hidden />} className={`w-full ${AI_BUTTON}`} onClick={onGenerate}>
        Создать с ИИ
      </Button>
      {group("Материалы", typesIn("material"))}
      {group("Упражнения", typesIn("exercise"))}
    </aside>
  );
}

/** The space between two blocks: «+» on hover inserts here, and it turns into the drop line while dragging. */
function InsertSlot({ active, dragging, onAdd }: { active: boolean; dragging: boolean; onAdd: (type: BlockType) => void }) {
  return (
    <div className="group/slot relative flex h-6 items-center justify-center">
      <div
        aria-hidden
        className={`absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-full transition-all duration-[120ms] ${
          active ? "h-1 bg-action" : "h-px bg-transparent group-hover/slot:bg-line-strong group-focus-within/slot:bg-line-strong"
        }`}
      />
      {!dragging && (
        <div className="relative opacity-0 transition-opacity duration-[120ms] group-hover/slot:opacity-100 group-focus-within/slot:opacity-100 has-[[aria-expanded=true]]:opacity-100">
          <Menu
            align="left"
            items={addMenuItems(onAdd)}
            trigger={(props) => (
              <button
                {...props}
                type="button"
                aria-label="Вставить блок сюда"
                title="Вставить блок сюда"
                className="grid size-6 place-items-center rounded-full border border-line-strong bg-surface text-ink-secondary shadow-1 transition-colors hover:border-action hover:text-action"
              >
                <Plus size={14} strokeWidth={2} />
              </button>
            )}
          />
        </div>
      )}
    </div>
  );
}

/** AI adaptation for one learner: rewrites the exercises in the draft; the teacher reviews before saving. */
function AdaptBar({ adaptFor, onAdapt }: { adaptFor: string; onAdapt: (direction: AdaptDirection) => void }) {
  const easier = useAi();
  const harder = useAi();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md bg-violet-softest p-3">
      <Sparkles size={18} strokeWidth={1.75} className="text-violet" aria-hidden />
      <span className="mr-auto font-semibold text-violet-darker">Адаптировать {adaptFor}</span>
      <AiButton busy={easier.busy} className="bg-surface" onClick={() => easier.run(() => onAdapt("easier"))}>
        Проще
      </AiButton>
      <AiButton busy={harder.busy} className="bg-surface" onClick={() => harder.run(() => onAdapt("harder"))}>
        Сложнее
      </AiButton>
    </div>
  );
}

interface EditableBlockProps {
  block: LessonBlock;
  autoFocus: boolean;
  selected: boolean;
  dragging: boolean;
  first: boolean;
  last: boolean;
  onSelect: () => void;
  onChange: (block: LessonBlock) => void;
  onMove: (delta: number) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onRemove: () => void;
}

const EditableBlock = forwardRef<HTMLElement, EditableBlockProps>(function EditableBlock(
  { block, autoFocus, selected, dragging, first, last, onSelect, onChange, onMove, onDragStart, onDragEnd, onRemove },
  outerRef,
) {
  const { Icon, Editor } = uiFor(block.type);
  const info = blockTypes[block.type];
  const ref = useRef<HTMLTextAreaElement>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const TypedEditor = Editor as React.ComponentType<{ block: LessonBlock; onChange: (b: LessonBlock) => void }>;

  useEffect(() => {
    if (!autoFocus || !ref.current) return;
    ref.current.focus();
    ref.current.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [autoFocus]);

  return (
    <article
      ref={(el) => {
        articleRef.current = el;
        if (typeof outerRef === "function") outerRef(el);
        else if (outerRef) outerRef.current = el;
      }}
      onFocusCapture={onSelect}
      onPointerDown={onSelect}
      className={`rounded-lg border bg-surface p-5 transition-[opacity,border-color,box-shadow] duration-[120ms] ${
        dragging ? "opacity-40" : ""
      } ${selected ? "border-action shadow-1" : block.hidden ? "border-dashed border-line-strong" : "border-line"}`}
    >
      <div className="flex items-center gap-2 text-caption text-ink-secondary">
        <button
          type="button"
          draggable
          aria-label={`Переместить блок «${info.label}»`}
          title="Перетащите или нажмите ↑ ↓"
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", block.id);
            if (articleRef.current) e.dataTransfer.setDragImage(articleRef.current, 24, 24);
            onDragStart();
          }}
          onDragEnd={onDragEnd}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" && !first) {
              e.preventDefault();
              onMove(-1);
            } else if (e.key === "ArrowDown" && !last) {
              e.preventDefault();
              onMove(1);
            }
          }}
          className="-ml-2 grid size-8 cursor-grab place-items-center rounded-sm text-neutral-400 transition-colors hover:bg-light hover:text-ink active:cursor-grabbing"
        >
          <GripVertical size={18} strokeWidth={1.75} />
        </button>
        <Icon size={16} strokeWidth={1.75} aria-hidden />
        <span className="font-semibold">{info.label}</span>
        <IconButton label={`Удалить блок «${info.label}»`} size="sm" className="ml-auto" onClick={onRemove}>
          <Trash2 size={18} strokeWidth={1.75} />
        </IconButton>
      </div>

      <textarea
        ref={ref}
        value={block.instruction}
        onChange={(e) => onChange({ ...block, instruction: e.target.value })}
        rows={1}
        placeholder="Инструкция для ученика"
        aria-label="Инструкция для ученика"
        className="mt-2 mb-3 field-sizing-content w-full resize-none rounded-sm border border-transparent px-2 py-1 -mx-2 text-h3 text-ink outline-none placeholder:font-normal placeholder:text-neutral-400 hover:border-line focus:border-action"
      />

      <TypedEditor block={block} onChange={onChange} />

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        {"check" in block && (
          <Switch label="Проверять ответы" checked={block.check} onChange={(check) => onChange({ ...block, check })} />
        )}
        <Switch label="Скрыть от ученика" checked={!!block.hidden} onChange={(hidden) => onChange({ ...block, hidden })} />
      </div>
      <TeacherNote note={block.teacherNote} onEdit={(teacherNote) => onChange({ ...block, teacherNote })} />
    </article>
  );
});
