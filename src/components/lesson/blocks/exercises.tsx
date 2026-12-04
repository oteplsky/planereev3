"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, CornerDownRight, ImagePlus, Pin, Plus, Square, SquareCheck } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { essayFeedback, fillGapOptions, splitSentence, suggestDistractors, suggestOptions, type Feedback } from "@/lib/ai";
import {
  blockId,
  choiceCorrect,
  gapCorrect,
  gapModeLabels,
  gapOptions,
  gapsOf,
  multipleAnswers,
  newPair,
  newQuestion,
  parseGaps,
  scrambleParts,
  shuffle,
  shuffledParts,
  wordBank,
  wordCount,
  type ChoiceBlock,
  type EssayBlock,
  type GapMode,
  type GapsBlock,
  type MatchingBlock,
  type OrderBlock,
  type ScrambleBlock,
} from "@/lib/blocks";
import { count } from "@/lib/format";
import {
  AiButton,
  areaClass,
  CheckBar,
  Correction,
  inputClass,
  markClass,
  move,
  readImage,
  RowControls,
  Tile,
  UploadButton,
  useAi,
  useCheck,
  type Mark,
} from "./shared";
import type { EditorProps, ViewProps } from "./types";

function without<T>(record: Record<number, T>, key: number): Record<number, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

const mark = (show: boolean, right: boolean): Mark => (show ? (right ? "right" : "wrong") : null);

// ───────────────────────── Multiple choice ─────────────────────────

export function ChoiceView({ block }: ViewProps<ChoiceBlock>) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const { done, finish, reset } = useCheck();
  const show = done && block.check;
  const right = block.questions.filter((q) => choiceCorrect(q, new Set(picked[q.id] ?? []))).length;

  const pick = (qid: string, oid: string, multi: boolean) =>
    setPicked((p) => {
      const cur = p[qid] ?? [];
      return { ...p, [qid]: multi ? (cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid]) : [oid] };
    });

  return (
    <div className="flex flex-col gap-5">
      {block.questions.map((q, qi) => {
        const multi = block.check && multipleAnswers(q);
        const mine = picked[q.id] ?? [];
        return (
          <fieldset key={q.id}>
            <legend className="mb-2 font-semibold text-body-lg">
              {block.questions.length > 1 && <span className="mr-1.5 text-ink-secondary">{qi + 1}.</span>}
              {q.text}
            </legend>
            <div className="flex flex-wrap gap-2">
              {q.options.map((o) => {
                const isPicked = mine.includes(o.id);
                const m: Mark = show ? (isPicked ? (o.correct ? "right" : "wrong") : null) : null;
                const missed = show && !isPicked && o.correct;
                return (
                  <Tile
                    key={o.id}
                    role={multi ? "checkbox" : "radio"}
                    aria-checked={isPicked}
                    selected={isPicked}
                    mark={m}
                    disabled={show}
                    className={missed ? "border-success border-dashed" : ""}
                    onClick={() => pick(q.id, o.id, multi)}
                  >
                    {multi && (isPicked ? <SquareCheck size={16} className="mr-1.5" aria-hidden /> : <Square size={16} className="mr-1.5" aria-hidden />)}
                    {o.text}
                    {missed && <Check size={16} strokeWidth={2.5} className="ml-1.5 text-success" aria-label="правильный ответ" />}
                  </Tile>
                );
              })}
            </div>
          </fieldset>
        );
      })}
      <CheckBar
        block={block}
        done={done}
        score={[right, block.questions.length]}
        ready={Object.values(picked).some((v) => v.length)}
        onCheck={finish}
        onReset={() => {
          reset();
          setPicked({});
        }}
      />
    </div>
  );
}

export function ChoiceEditor({ block, onChange }: EditorProps<ChoiceBlock>) {
  const ai = useAi();
  const setQuestion = (id: string, patch: Partial<ChoiceBlock["questions"][number]>) =>
    onChange({ ...block, questions: block.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) });

  return (
    <div className="flex flex-col gap-4">
      {block.questions.map((q, qi) => (
        <div key={q.id} className="rounded-md bg-light p-3">
          <div className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-right font-semibold text-ink-secondary">{qi + 1}.</span>
            <input
              value={q.text}
              onChange={(e) => setQuestion(q.id, { text: e.target.value })}
              placeholder="Вопрос"
              aria-label={`Вопрос ${qi + 1}`}
              className={`${inputClass} font-semibold`}
            />
            <RowControls
              index={qi}
              count={block.questions.length}
              min={1}
              label={`вопрос ${qi + 1}`}
              onMove={(from, to) => onChange({ ...block, questions: move(block.questions, from, to) })}
              onRemove={() => onChange({ ...block, questions: block.questions.filter((x) => x.id !== q.id) })}
            />
          </div>
          <ul className="mt-2 flex flex-col gap-1.5 pl-7">
            {q.options.map((o, oi) => (
              <li key={o.id} className="flex items-center gap-2">
                {block.check && (
                  <IconButton
                    label={o.correct ? "Правильный ответ" : "Отметить правильным"}
                    size="sm"
                    aria-pressed={o.correct}
                    className={o.correct ? "text-success" : ""}
                    onClick={() => setQuestion(q.id, { options: q.options.map((x) => (x.id === o.id ? { ...x, correct: !x.correct } : x)) })}
                  >
                    {o.correct ? <SquareCheck size={18} strokeWidth={2} /> : <Square size={18} strokeWidth={1.75} />}
                  </IconButton>
                )}
                <input
                  value={o.text}
                  onChange={(e) => setQuestion(q.id, { options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })}
                  placeholder={`Вариант ${oi + 1}`}
                  aria-label={`Вариант ${oi + 1}`}
                  className={`${inputClass} h-9 ${o.correct && block.check ? "border-success" : ""}`}
                />
                <RowControls
                  index={oi}
                  count={q.options.length}
                  min={2}
                  label={`вариант ${oi + 1}`}
                  onRemove={() => setQuestion(q.id, { options: q.options.filter((x) => x.id !== o.id) })}
                />
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2 pl-7">
            {q.options.length < 10 && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Plus size={16} strokeWidth={1.75} aria-hidden />}
                onClick={() => setQuestion(q.id, { options: [...q.options, { id: blockId("o"), text: "", correct: false }] })}
              >
                Вариант
              </Button>
            )}
            <AiButton
              busy={ai.busy}
              disabled={!q.options.find((o) => o.correct)?.text.trim()}
              onClick={() =>
                ai.run(() => {
                  const answer = q.options.find((o) => o.correct)!.text;
                  const have = new Set(q.options.map((o) => o.text.trim().toLowerCase()));
                  const ideas = suggestOptions(answer, 4).filter((s) => !have.has(s.toLowerCase()));
                  const filled = q.options.map((o) => (!o.text.trim() && !o.correct && ideas.length ? { ...o, text: ideas.shift()! } : o));
                  const extra = ideas.slice(0, Math.max(0, 3 - filled.length)).map((text) => ({ id: blockId("o"), text, correct: false }));
                  setQuestion(q.id, { options: [...filled, ...extra] });
                })
              }
            >
              Варианты
            </AiButton>
          </div>
        </div>
      ))}
      <div>
        <Button size="sm" icon={<Plus size={16} strokeWidth={1.75} aria-hidden />} onClick={() => onChange({ ...block, questions: [...block.questions, newQuestion()] })}>
          Вопрос
        </Button>
      </div>
    </div>
  );
}

// ───────────────────────── Matching ─────────────────────────

const PAIR_COLORS = ["bg-blue-bg", "bg-green-bg", "bg-orange-bg", "bg-violet-bg", "bg-pink-bg", "bg-teal-bg", "bg-yellow-bg", "bg-coral-bg"];

export function MatchingView({ block }: ViewProps<MatchingBlock>) {
  const rights = shuffle(block.pairs.map((_, i) => i), block.id);
  const [pairs, setPairs] = useState<Record<number, number>>({});
  const [active, setActive] = useState<number | null>(null);
  const { done, finish, reset } = useCheck();
  const show = done && block.check;
  const leftOf = (r: number) => Number(Object.entries(pairs).find(([, v]) => v === r)?.[0] ?? -1);
  const right = block.pairs.filter((p, i) => pairs[i] !== undefined && block.pairs[pairs[i]].right === p.right).length;

  const connect = (r: number) => {
    if (active === null) return;
    setPairs((p) => {
      const next = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== r)) as Record<number, number>;
      next[active] = r;
      return next;
    });
    setActive(null);
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2">
        <ul className="flex flex-col gap-2">
          {block.pairs.map((p, i) => {
            const paired = pairs[i] !== undefined;
            const ok = paired && block.pairs[pairs[i]].right === p.right;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={show}
                  aria-pressed={active === i}
                  onClick={() => (paired && active !== i ? setPairs((prev) => without(prev, i)) : setActive(active === i ? null : i))}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-sm border px-3 py-2 text-left transition-colors ${
                    show ? markClass(mark(true, ok)) : active === i ? "border-action bg-selected" : "border-line-strong hover:border-action"
                  }`}
                >
                  {paired && !show && <span className={`size-3 shrink-0 rounded-full ${PAIR_COLORS[i % PAIR_COLORS.length]} ring-1 ring-ink/20`} aria-hidden />}
                  {block.leftKind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element -- uploaded data URL
                    <img src={p.left} alt="" className="h-16 w-24 rounded-xs bg-light object-cover" />
                  ) : (
                    <span className="font-semibold">{p.left}</span>
                  )}
                  {show && !ok && <Correction>{p.right}</Correction>}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="flex flex-col gap-2">
          {rights.map((r) => {
            const l = leftOf(r);
            return (
              <li key={block.pairs[r].id}>
                <button
                  type="button"
                  disabled={show || active === null}
                  onClick={() => connect(r)}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-sm border border-line-strong px-3 py-2 text-left transition-colors disabled:cursor-default ${
                    active !== null ? "hover:border-action hover:bg-hover" : ""
                  }`}
                >
                  {l >= 0 && !show && <span className={`size-3 shrink-0 rounded-full ${PAIR_COLORS[l % PAIR_COLORS.length]} ring-1 ring-ink/20`} aria-hidden />}
                  {block.pairs[r].right}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <CheckBar
        block={block}
        done={done}
        score={[right, block.pairs.length]}
        ready={Object.keys(pairs).length > 0}
        onCheck={finish}
        onReset={() => {
          reset();
          setPairs({});
          setActive(null);
        }}
      />
    </div>
  );
}

export function MatchingEditor({ block, onChange }: EditorProps<MatchingBlock>) {
  const setPair = (id: string, patch: Partial<MatchingBlock["pairs"][number]>) =>
    onChange({ ...block, pairs: block.pairs.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        label="Левая колонка"
        value={block.leftKind}
        options={[{ value: "text", label: "Текст" }, { value: "image", label: "Картинка" }]}
        onChange={(leftKind) => onChange({ ...block, leftKind, pairs: block.pairs.map((p) => ({ ...p, left: "" })) })}
      />
      <ul className="flex flex-col gap-2">
        {block.pairs.map((p, i) => (
          <li key={p.id} className="flex items-center gap-2">
            {block.leftKind === "image" ? (
              <div className="flex flex-1 items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- uploaded data URL */}
                {p.left && <img src={p.left} alt="" className="h-10 w-14 rounded-xs object-cover" />}
                <UploadButton accept="image/*" onFiles={async ([f]) => { const src = f && (await readImage(f)); if (src) setPair(p.id, { left: src }); }}>
                  <ImagePlus size={16} strokeWidth={1.75} aria-hidden />
                  {p.left ? "Заменить" : "Картинка"}
                </UploadButton>
              </div>
            ) : (
              <input value={p.left} onChange={(e) => setPair(p.id, { left: e.target.value })} aria-label={`Пара ${i + 1}, слева`} className={`${inputClass} flex-1`} />
            )}
            <CornerDownRight size={16} className="shrink-0 -scale-y-100 text-ink-secondary" aria-hidden />
            <input value={p.right} maxLength={100} onChange={(e) => setPair(p.id, { right: e.target.value })} aria-label={`Пара ${i + 1}, справа`} className={`${inputClass} flex-1`} />
            <RowControls index={i} count={block.pairs.length} min={2} label={`пара ${i + 1}`} onRemove={() => onChange({ ...block, pairs: block.pairs.filter((x) => x.id !== p.id) })} />
          </li>
        ))}
      </ul>
      {block.pairs.length < 20 && (
        <div>
          <Button size="sm" variant="ghost" icon={<Plus size={16} strokeWidth={1.75} aria-hidden />} onClick={() => onChange({ ...block, pairs: [...block.pairs, newPair()] })}>
            Пара
          </Button>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Gaps ─────────────────────────

export function GapsView({ block }: ViewProps<GapsBlock>) {
  const pieces = parseGaps(block.text);
  const gaps = gapsOf(block.text);
  const bank = block.mode === "drag" ? wordBank(block) : [];
  // input/select: the text typed or chosen; drag: the index of the bank word placed.
  const [values, setValues] = useState<Record<number, string>>({});
  const [activeGap, setActiveGap] = useState<number | null>(null);
  const { done, finish, reset } = useCheck();
  const show = done && block.check;

  const valueOf = (i: number) => {
    const v = values[i];
    if (v === undefined) return "";
    return block.mode === "drag" ? bank[Number(v)] : v;
  };
  const used = new Set(block.mode === "drag" ? Object.values(values) : []);
  const right = gaps.filter((g) => gapCorrect(g, block.mode, valueOf(g.index))).length;

  const place = (bankIndex: number, gap?: number) => {
    const target = gap ?? activeGap ?? gaps.find((g) => values[g.index] === undefined)?.index;
    if (target === undefined) return;
    setValues((v) => ({ ...Object.fromEntries(Object.entries(v).filter(([, x]) => x !== String(bankIndex))), [target]: String(bankIndex) }));
    setActiveGap(null);
  };

  return (
    <div>
      {block.mode === "drag" && (
        <div className="mb-4 flex min-h-11 flex-wrap gap-2 rounded-md bg-light p-2" aria-label="Слова">
          {bank.map((word, i) =>
            used.has(String(i)) ? null : (
              <Tile key={i} disabled={show} draggable={!show} onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))} onClick={() => place(i)}>
                {word}
              </Tile>
            ),
          )}
        </div>
      )}
      <p className="text-body-lg leading-[2.6rem]">
        {pieces.map((piece, i) => {
          if (typeof piece === "string") return <span key={i}>{piece}</span>;
          const value = valueOf(piece.index);
          const m = mark(show, gapCorrect(piece, block.mode, value));
          const width = `${Math.max(4, ...[piece.answer, ...piece.others].map((s) => s.length)) + 3}ch`;
          return (
            <span key={i} className="mx-0.5 inline-flex items-baseline">
              {block.mode === "input" && (
                <input
                  value={value}
                  disabled={show}
                  aria-label={`Пропуск ${piece.index + 1}`}
                  onChange={(e) => setValues((v) => ({ ...v, [piece.index]: e.target.value }))}
                  style={{ width }}
                  className={`h-9 rounded-sm border-b-2 bg-light px-2 text-center font-semibold outline-none focus:border-action ${m ? markClass(m) + " border" : "border-line-strong"}`}
                />
              )}
              {block.mode === "select" && (
                <select
                  value={value}
                  disabled={show}
                  aria-label={`Пропуск ${piece.index + 1}`}
                  onChange={(e) => setValues((v) => ({ ...v, [piece.index]: e.target.value }))}
                  style={{ minWidth: width }}
                  className={`h-9 rounded-sm border px-2 font-semibold outline-none focus:border-action ${m ? markClass(m) : "border-line-strong bg-light"}`}
                >
                  <option value="" disabled>
                    …
                  </option>
                  {gapOptions(piece, block.id).map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              )}
              {block.mode === "drag" && (
                <button
                  type="button"
                  disabled={show}
                  aria-label={`Пропуск ${piece.index + 1}${value ? `: ${value}` : ""}`}
                  aria-pressed={activeGap === piece.index}
                  onClick={() =>
                    values[piece.index] !== undefined
                      ? setValues((prev) => without(prev, piece.index))
                      : setActiveGap(activeGap === piece.index ? null : piece.index)
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    place(Number(e.dataTransfer.getData("text/plain")), piece.index);
                  }}
                  style={{ minWidth: width }}
                  className={`inline-flex h-9 items-center justify-center rounded-sm border-2 px-2 align-baseline font-semibold transition-colors ${
                    m ? markClass(m) : value ? "border-action bg-selected text-action" : activeGap === piece.index ? "border-action border-dashed bg-selected" : "border-dashed border-line-strong bg-surface"
                  }`}
                >
                  {value}
                </button>
              )}
              {piece.hint && <span className="ml-1 text-ink-secondary">({piece.hint})</span>}
              {m === "wrong" && <Correction>{piece.answer}</Correction>}
            </span>
          );
        })}
      </p>
      <CheckBar
        block={block}
        done={done}
        score={[right, gaps.length]}
        ready={Object.values(values).some((v) => v !== "")}
        onCheck={finish}
        onReset={() => {
          reset();
          setValues({});
        }}
      />
    </div>
  );
}

const GAP_PLACEHOLDER: Record<GapMode, string> = {
  input: "She [lives](live) in London. He [doesn't work|does not work] on Sundays.",
  select: "Yesterday I [went|go|gone] to the cinema.",
  drag: "I saw [a] cat. [The] cat was black.",
};

export function GapsEditor({ block, onChange }: EditorProps<GapsBlock>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const ai = useAi();
  const gaps = gapsOf(block.text);

  const makeGap = () => {
    const el = ref.current;
    if (!el || el.selectionStart === el.selectionEnd) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const word = block.text.slice(a, b).trim();
    onChange({ ...block, text: `${block.text.slice(0, a)}[${word}]${block.text.slice(b)}` });
  };

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        label="Как заполнять"
        value={block.mode}
        options={(Object.keys(gapModeLabels) as GapMode[]).map((value) => ({ value, label: gapModeLabels[value] }))}
        onChange={(mode) => onChange({ ...block, mode })}
      />
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onMouseDown={(e) => e.preventDefault()} onClick={makeGap}>
            [ ] Сделать пропуском
          </Button>
          {block.mode === "select" && (
            <AiButton busy={ai.busy} disabled={!gaps.some((g) => !g.others.length)} onClick={() => ai.run(() => onChange(fillGapOptions(block)))}>
              Варианты
            </AiButton>
          )}
          {block.mode === "drag" && (
            <AiButton busy={ai.busy} disabled={!gaps.length} onClick={() => ai.run(() => onChange({ ...block, distractors: suggestDistractors(block) }))}>
              Лишние слова
            </AiButton>
          )}
          <span className="ml-auto text-caption text-ink-secondary">{count(gaps.length, ["пропуск", "пропуска", "пропусков"])}</span>
        </div>
        <textarea
          ref={ref}
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
          rows={4}
          placeholder={GAP_PLACEHOLDER[block.mode]}
          aria-label="Текст с пропусками"
          className={`${areaClass} font-mono text-body`}
        />
      </div>
      {gaps.length > 0 && (
        <ol className="flex flex-wrap gap-1.5 text-caption">
          {gaps.map((g) => (
            <li key={g.index} className="rounded-xs bg-light px-2 py-1">
              <span className="font-semibold text-success">{g.answer}</span>
              {block.mode !== "drag" && g.others.length > 0 && (
                <span className={block.mode === "input" ? "text-success" : "text-ink-secondary"}> · {g.others.join(" · ")}</span>
              )}
              {g.hint && <span className="text-ink-secondary"> ({g.hint})</span>}
            </li>
          ))}
        </ol>
      )}
      {block.mode === "drag" && (
        <label className="block">
          <span className="mb-1.5 block text-caption font-semibold text-ink-secondary">Лишние слова</span>
          <input
            value={block.distractors.join(", ")}
            onChange={(e) => onChange({ ...block, distractors: e.target.value.split(",").map((s) => s.trimStart()) })}
            onBlur={() => onChange({ ...block, distractors: block.distractors.map((s) => s.trim()).filter(Boolean) })}
            placeholder="plays, cooked"
            className={inputClass}
          />
        </label>
      )}
    </div>
  );
}

// ───────────────────────── Sentence scramble ─────────────────────────

export function ScrambleView({ block }: ViewProps<ScrambleBlock>) {
  const sentences = block.sentences.map(scrambleParts).filter((p) => p.length);
  const [placed, setPlaced] = useState<number[][]>(() => sentences.map(() => []));
  const { done, finish, reset } = useCheck();
  const show = done && block.check;
  const isRight = (si: number) => (placed[si] ?? []).map((p) => sentences[si][p]).join(" ") === sentences[si].join(" ");
  const right = sentences.filter((_, si) => isRight(si)).length;

  return (
    <div className="flex flex-col gap-5">
      {sentences.map((parts, si) => {
        const mine = placed[si] ?? [];
        const order = shuffledParts(parts, `${block.id}:${si}`);
        const setMine = (next: number[]) => setPlaced((p) => p.map((x, i) => (i === si ? next : x)));
        const m = mark(show, isRight(si));
        return (
          <div key={si}>
            <div className={`flex min-h-12 flex-wrap items-center gap-2 rounded-sm border-b-2 px-1 py-1.5 ${m ? markClass(m) + " border-2" : "border-line-strong"}`}>
              {sentences.length > 1 && <span className="mr-1 text-ink-secondary">{si + 1}.</span>}
              {mine.map((p) => (
                <Tile key={p} disabled={show} selected onClick={() => setMine(mine.filter((x) => x !== p))}>
                  {parts[p]}
                </Tile>
              ))}
            </div>
            {m === "wrong" && <p className="mt-1"><Correction>{parts.join(" ")}</Correction></p>}
            {!show && (
              <div className="mt-2 flex flex-wrap gap-2">
                {order.filter((p) => !mine.includes(p)).map((p) => (
                  <Tile key={p} onClick={() => setMine([...mine, p])}>
                    {parts[p]}
                  </Tile>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <CheckBar
        block={block}
        done={done}
        score={[right, sentences.length]}
        ready={placed.some((p) => p.length)}
        onCheck={finish}
        onReset={() => {
          reset();
          setPlaced(sentences.map(() => []));
        }}
      />
    </div>
  );
}

export function ScrambleEditor({ block, onChange }: EditorProps<ScrambleBlock>) {
  const ai = useAi();
  const set = (sentences: string[]) => onChange({ ...block, sentences });
  return (
    <div className="flex flex-col gap-2">
      {block.sentences.map((s, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            value={s}
            onChange={(e) => set(block.sentences.map((x, j) => (j === i ? e.target.value : x)))}
            placeholder="What time | does | she | get up?"
            aria-label={`Предложение ${i + 1}`}
            className={`${inputClass} font-mono text-body`}
          />
          <RowControls index={i} count={block.sentences.length} min={1} label={`предложение ${i + 1}`} onRemove={() => set(block.sentences.filter((_, j) => j !== i))} />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" icon={<Plus size={16} strokeWidth={1.75} aria-hidden />} onClick={() => set([...block.sentences, ""])}>
          Предложение
        </Button>
        <AiButton
          busy={ai.busy}
          disabled={!block.sentences.some((s) => s.trim() && !s.includes("|"))}
          onClick={() => ai.run(() => set(block.sentences.map((s) => (s.trim() && !s.includes("|") ? splitSentence(s) : s))))}
        >
          Разбить на части
        </AiButton>
      </div>
    </div>
  );
}

// ───────────────────────── Text ordering ─────────────────────────

export function OrderView({ block }: ViewProps<OrderBlock>) {
  const parts = block.parts.filter((p) => p.trim());
  const initial = () => [0, ...shuffledParts(parts.slice(1), block.id).map((i) => i + 1)];
  const [order, setOrder] = useState<number[]>(initial);
  const [touched, setTouched] = useState(false);
  const { done, finish, reset } = useCheck();
  const show = done && block.check;
  const right = order.filter((p, i) => parts[p] === parts[i]).length;

  return (
    <div>
      <ol className="flex flex-col gap-2">
        {order.map((p, i) => {
          const m = i === 0 ? null : mark(show, parts[p] === parts[i]);
          return (
            <li key={p} className={`flex items-center gap-3 rounded-sm border px-3 py-2 ${m ? markClass(m) : i === 0 ? "border-line bg-light" : "border-line-strong"}`}>
              <span className="w-5 shrink-0 text-right font-semibold text-ink-secondary">{i + 1}</span>
              <span className="min-w-0 flex-1">{parts[p]}</span>
              {i === 0 ? (
                <Pin size={16} strokeWidth={1.75} className="text-ink-secondary" aria-label="Первая часть" />
              ) : (
                !show && (
                  <RowControlsMoveOnly
                    index={i}
                    count={order.length}
                    label={parts[p]}
                    onMove={(from, to) => {
                      if (to === 0) return;
                      setOrder(move(order, from, to));
                      setTouched(true);
                    }}
                  />
                )
              )}
            </li>
          );
        })}
      </ol>
      <CheckBar
        block={block}
        done={done}
        score={[right - 1, parts.length - 1]}
        ready={touched}
        onCheck={finish}
        onReset={() => {
          reset();
          setOrder(initial());
          setTouched(false);
        }}
      />
    </div>
  );
}

function RowControlsMoveOnly({ index, count, label, onMove }: { index: number; count: number; label: string; onMove: (from: number, to: number) => void }) {
  return (
    <div className="flex shrink-0">
      <IconButton label={`Выше: ${label}`} size="sm" disabled={index <= 1} onClick={() => onMove(index, index - 1)} className="disabled:opacity-30">
        <ArrowUp size={16} strokeWidth={1.75} />
      </IconButton>
      <IconButton label={`Ниже: ${label}`} size="sm" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} className="disabled:opacity-30">
        <ArrowDown size={16} strokeWidth={1.75} />
      </IconButton>
    </div>
  );
}

export function OrderEditor({ block, onChange }: EditorProps<OrderBlock>) {
  const set = (parts: string[]) => onChange({ ...block, parts });
  return (
    <div className="flex flex-col gap-2">
      {block.parts.map((part, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-5 shrink-0 text-right font-semibold text-ink-secondary">{i === 0 ? <Pin size={14} className="ml-auto" aria-label="Первая" /> : i + 1}</span>
          <input
            value={part}
            onChange={(e) => set(block.parts.map((x, j) => (j === i ? e.target.value : x)))}
            aria-label={`Часть ${i + 1}`}
            className={inputClass}
          />
          <RowControls index={i} count={block.parts.length} min={2} label={`часть ${i + 1}`} onMove={(a, b) => set(move(block.parts, a, b))} onRemove={() => set(block.parts.filter((_, j) => j !== i))} />
        </div>
      ))}
      <div>
        <Button size="sm" variant="ghost" icon={<Plus size={16} strokeWidth={1.75} aria-hidden />} onClick={() => set([...block.parts, ""])}>
          Часть
        </Button>
      </div>
    </div>
  );
}

// ───────────────────────── Essay ─────────────────────────

export function EssayView({ block }: ViewProps<EssayBlock>) {
  const [text, setText] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const ai = useAi();
  const words = wordCount(text);

  return (
    <div className="flex flex-col gap-3">
      {block.prompt.trim() && <p className="whitespace-pre-wrap text-body-lg">{block.prompt}</p>}
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setFeedback(null);
        }}
        rows={5}
        aria-label="Ответ"
        className={areaClass}
      />
      <div className="flex flex-wrap items-center gap-3">
        <span className={`text-caption ${block.minWords && words < block.minWords ? "text-ink-secondary" : "font-semibold text-success"}`}>
          {block.minWords ? `${words} / ${block.minWords} слов` : count(words, ["слово", "слова", "слов"])}
        </span>
        <AiButton busy={ai.busy} disabled={!words} className="ml-auto" onClick={() => ai.run(() => setFeedback(essayFeedback(text, block.minWords)))}>
          Отзыв ИИ
        </AiButton>
      </div>
      {feedback && <FeedbackPanel feedback={feedback} />}
    </div>
  );
}

function FeedbackPanel({ feedback }: { feedback: Feedback }) {
  const tone = { good: "text-success", fix: "text-danger", tip: "text-violet-darker" } as const;
  const sign = { good: "✓", fix: "✗", tip: "→" } as const;
  return (
    <div role="status" className="rounded-md border border-violet-bg bg-violet-softest p-4">
      <div className="flex items-center gap-2">
        <span className="font-semibold">Отзыв ИИ</span>
        <span className="ml-auto rounded-full bg-surface px-3 py-0.5 font-semibold">{feedback.mark} / 5</span>
      </div>
      <ul className="mt-2 flex flex-col gap-1">
        {feedback.points.map((p, i) => (
          <li key={i} className="flex gap-2">
            <span className={`w-4 shrink-0 font-bold ${tone[p.kind]}`} aria-hidden>{sign[p.kind]}</span>
            {p.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function EssayEditor({ block, onChange }: EditorProps<EssayBlock>) {
  return (
    <div className="flex flex-col gap-3">
      <textarea
        value={block.prompt}
        onChange={(e) => onChange({ ...block, prompt: e.target.value })}
        rows={3}
        placeholder="Задание или фабула"
        aria-label="Задание"
        className={areaClass}
      />
      <label className="flex items-center gap-2">
        <span className="text-caption font-semibold text-ink-secondary">Минимум слов</span>
        <input
          type="number"
          min={0}
          step={10}
          value={block.minWords ?? ""}
          onChange={(e) => onChange({ ...block, minWords: e.target.value ? Number(e.target.value) : null })}
          className={`${inputClass} h-9 w-24`}
        />
      </label>
    </div>
  );
}
