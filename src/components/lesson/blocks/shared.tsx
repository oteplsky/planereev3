"use client";

import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, LoaderCircle, RotateCcw, Sparkles, Trash2, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { fieldClass } from "@/components/ui/Field";
import { toast } from "@/components/ui/Toast";
import { AI_DELAY_MS } from "@/lib/ai";
import type { LessonBlock } from "@/lib/blocks";

export const inputClass = `${fieldClass} h-10 border-line-strong`;
export const areaClass = `${fieldClass} border-line-strong resize-y py-2`;

export type Mark = "right" | "wrong" | null;

export const markClass = (mark: Mark) =>
  mark === "right"
    ? "border-success bg-success-bg"
    : mark === "wrong"
      ? "border-danger bg-danger-bg"
      : "";

/** Whether the learner has finished and sees the answers. Resetting starts over. */
export function useCheck() {
  const [done, setDone] = useState(false);
  return { done, finish: () => setDone(true), reset: () => setDone(false) };
}

/** Footer of an interactive block with checking on: «Проверить», then the score and «Ещё раз». */
export function CheckBar({
  block,
  done,
  score,
  ready,
  onCheck,
  onReset,
}: {
  block: LessonBlock;
  done: boolean;
  score: [right: number, total: number];
  ready: boolean;
  onCheck: () => void;
  onReset: () => void;
}) {
  if (!("check" in block) || !block.check) {
    return ready ? (
      <div className="mt-4 flex justify-end">
        <Button size="sm" variant="ghost" icon={<RotateCcw size={16} strokeWidth={1.75} aria-hidden />} onClick={onReset}>
          Сбросить
        </Button>
      </div>
    ) : null;
  }
  const [right, total] = score;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {done ? (
        <>
          <span
            role="status"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${right === total ? "bg-success-bg text-success" : "bg-light text-ink"}`}
          >
            {right === total ? <Check size={16} strokeWidth={2.5} aria-hidden /> : null}
            {right} из {total}
          </span>
          <Button size="sm" variant="ghost" icon={<RotateCcw size={16} strokeWidth={1.75} aria-hidden />} onClick={onReset}>
            Ещё раз
          </Button>
        </>
      ) : (
        <Button size="sm" variant="primary" disabled={!ready} onClick={onCheck}>
          Проверить
        </Button>
      )}
    </div>
  );
}

/** A word or phrase tile: in a bank, in a gap, in a sentence being built. */
export function Tile({
  mark = null,
  selected = false,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { mark?: Mark; selected?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-9 items-center rounded-sm border px-3 font-semibold transition-colors duration-[120ms] disabled:cursor-default ${
        mark ? markClass(mark) : selected ? "border-action bg-selected text-action" : "border-line-strong bg-surface hover:border-action"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** The correct answer, shown next to a wrong one after checking. */
export function Correction({ children }: { children: ReactNode }) {
  return <span className="ml-1 text-caption font-semibold text-success">{children}</span>;
}

export function Carousel<T>({ items, label, render }: { items: T[]; label: string; render: (item: T) => ReactNode }) {
  const [index, setIndex] = useState(0);
  const i = Math.min(index, items.length - 1);
  if (items.length === 0) return null;
  return (
    <div role="group" aria-roledescription="карусель" aria-label={label}>
      {render(items[i])}
      {items.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2">
          <IconButton label="Назад" size="sm" onClick={() => setIndex((i - 1 + items.length) % items.length)}>
            <ChevronLeft size={18} strokeWidth={2} />
          </IconButton>
          {items.map((_, n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n + 1} из ${items.length}`}
              aria-current={n === i}
              onClick={() => setIndex(n)}
              className={`size-2.5 rounded-full transition-colors ${n === i ? "bg-action" : "bg-neutral-300 hover:bg-neutral-400"}`}
            />
          ))}
          <IconButton label="Вперёд" size="sm" onClick={() => setIndex((i + 1) % items.length)}>
            <ChevronRight size={18} strokeWidth={2} />
          </IconButton>
        </div>
      )}
    </div>
  );
}

/** Up / down / remove for a row in an editor list. */
export function RowControls({
  index,
  count,
  min = 0,
  onMove,
  onRemove,
  label,
}: {
  index: number;
  count: number;
  min?: number;
  onMove?: (from: number, to: number) => void;
  onRemove: () => void;
  label: string;
}) {
  return (
    <div className="flex shrink-0">
      {onMove && (
        <>
          <IconButton label={`Выше: ${label}`} size="sm" disabled={index === 0} onClick={() => onMove(index, index - 1)} className="disabled:opacity-30">
            <ArrowUp size={16} strokeWidth={1.75} />
          </IconButton>
          <IconButton label={`Ниже: ${label}`} size="sm" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} className="disabled:opacity-30">
            <ArrowDown size={16} strokeWidth={1.75} />
          </IconButton>
        </>
      )}
      <IconButton label={`Удалить: ${label}`} size="sm" disabled={count <= min} onClick={onRemove} className="disabled:opacity-30">
        <X size={16} strokeWidth={1.75} />
      </IconButton>
    </div>
  );
}

export function move<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <IconButton label={label} size="sm" onClick={onClick}>
      <Trash2 size={16} strokeWidth={1.75} />
    </IconButton>
  );
}

/** Runs an AI helper with the model's "thinking" delay; `busy` while it works. */
export function useAi() {
  const [busy, setBusy] = useState(false);
  const run = (fn: () => void) => {
    setBusy(true);
    setTimeout(() => {
      fn();
      setBusy(false);
    }, AI_DELAY_MS);
  };
  return { busy, run };
}

export function AiButton({ busy, children, className = "", disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      type="button"
      disabled={busy || disabled}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm bg-violet-softest px-3 font-semibold text-violet-darker transition-colors duration-[120ms] hover:bg-violet-bg disabled:opacity-60 ${className}`}
      {...props}
    >
      {busy ? <LoaderCircle size={16} strokeWidth={2} className="animate-spin" aria-hidden /> : <Sparkles size={16} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  );
}

const MAX_FILE = 2 * 1024 * 1024;

/** Reads an uploaded file into a data URL; files over 2 MB are refused. */
export function readFile(file: File): Promise<string | null> {
  if (file.size > MAX_FILE) {
    toast(`«${file.name}» больше 2 МБ`);
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/** Reads an image, scaled down to at most 1200 px wide, as a compact data URL. */
export function readImage(file: File): Promise<string | null> {
  if (file.type === "image/gif") return readFile(file);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1200 / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/** A button that opens the file picker. */
export function UploadButton({
  accept,
  multiple = false,
  onFiles,
  children,
}: {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  children: ReactNode;
}) {
  return (
    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-sm bg-light px-3 font-semibold text-ink transition-colors hover:bg-light-hover focus-within:ring-3 focus-within:ring-focus">
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {children}
    </label>
  );
}
