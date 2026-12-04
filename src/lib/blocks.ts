// Lesson blocks: one block = one exercise or one piece of material (instruction + content).
// Every block shares the same frame (instruction, teacher's note, visibility); the type decides what's inside.
// Pure data and rules only — each type's editor and view live in components/lesson/blocks.

export interface BlockBase {
  id: string;
  /** For the learner, shown larger than the content. Optional. */
  instruction: string;
  /** Only the teacher ever sees it. */
  teacherNote: string;
  /** Hidden from the learner; the teacher still sees it. */
  hidden?: boolean;
  /** Set on blocks added or changed for a specific learner, so the adaptation is visible. */
  adapted?: boolean;
}

/** Interactive blocks: with checking on, the learner gets feedback once they finish. */
interface Checkable {
  check: boolean;
}

export interface MediaItem {
  id: string;
  /** URL, embed link or uploaded file (data URL). */
  src: string;
  name: string;
}

export interface TextBlock extends BlockBase {
  type: "text";
  /** Light markup: # heading, - list, 1. list, > quote, **bold**, *italic*, ~~strike~~, ==highlight==. */
  text: string;
}

export interface ImageBlock extends BlockBase {
  type: "image";
  images: MediaItem[];
}

export interface VideoBlock extends BlockBase {
  type: "video";
  videos: MediaItem[];
}

export interface AudioTrack extends MediaItem {
  /** "voice": read aloud from the transcript by the AI voice instead of a file. */
  kind: "file" | "link" | "voice";
}

export interface AudioBlock extends BlockBase {
  type: "audio";
  tracks: AudioTrack[];
  transcript: string;
  /** The teacher shows or hides the transcript to the learner. */
  transcriptShown: boolean;
}

export interface ChoiceOption {
  id: string;
  text: string;
  correct: boolean;
}
export interface ChoiceQuestion {
  id: string;
  text: string;
  options: ChoiceOption[];
}
export interface ChoiceBlock extends BlockBase, Checkable {
  type: "choice";
  questions: ChoiceQuestion[];
}

export interface MatchingPair {
  id: string;
  /** Text, or an image src when `leftKind` is "image". */
  left: string;
  right: string;
}
export interface MatchingBlock extends BlockBase, Checkable {
  type: "matching";
  leftKind: "text" | "image";
  pairs: MatchingPair[];
}

export type GapMode = "drag" | "input" | "select";
export interface GapsBlock extends BlockBase, Checkable {
  type: "gaps";
  mode: GapMode;
  /**
   * Text with gaps in brackets: «She [lives] in London.» Inside a gap, «|» adds options:
   * the first is the answer; in "input" the rest are also accepted, in "select" they are the other choices.
   * «[goes](go)» shows a hint after the gap — the base form to transform.
   */
  text: string;
  /** "drag": extra words in the bank that fit nowhere. */
  distractors: string[];
}

export interface ScrambleBlock extends BlockBase, Checkable {
  type: "scramble";
  /** Each sentence split into parts with «|». */
  sentences: string[];
}

export interface OrderBlock extends BlockBase, Checkable {
  type: "order";
  /** In the right order; the first one stays first for the learner. */
  parts: string[];
}

export interface EssayBlock extends BlockBase {
  type: "essay";
  /** The task or story to write about. */
  prompt: string;
  minWords: number | null;
}

export type LessonBlock =
  | TextBlock
  | ImageBlock
  | VideoBlock
  | AudioBlock
  | ChoiceBlock
  | MatchingBlock
  | GapsBlock
  | ScrambleBlock
  | OrderBlock
  | EssayBlock;

export type BlockType = LessonBlock["type"];
export type BlockOf<T extends BlockType> = Extract<LessonBlock, { type: T }>;

export function blockId(prefix = "blk"): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

// ───────────────────────── Registry: what each type is ─────────────────────────

export interface BlockTypeInfo<T extends BlockType = BlockType> {
  label: string;
  group: "material" | "exercise";
  /** Has right answers: offers the checking switch. */
  checkable: boolean;
  empty: () => Omit<BlockOf<T>, keyof BlockBase | "type">;
}

/** Adding a type: add its interface above, an entry here, and an editor + view in components/lesson/blocks. */
export const blockTypes: { [T in BlockType]: BlockTypeInfo<T> } = {
  text: { label: "Текст", group: "material", checkable: false, empty: () => ({ text: "" }) },
  image: { label: "Картинки", group: "material", checkable: false, empty: () => ({ images: [] }) },
  video: { label: "Видео", group: "material", checkable: false, empty: () => ({ videos: [] }) },
  audio: {
    label: "Аудио",
    group: "material",
    checkable: false,
    empty: () => ({ tracks: [], transcript: "", transcriptShown: false }),
  },
  choice: {
    label: "Множественный выбор",
    group: "exercise",
    checkable: true,
    empty: () => ({ check: true, questions: [newQuestion()] }),
  },
  matching: {
    label: "Сопоставление",
    group: "exercise",
    checkable: true,
    empty: () => ({ check: true, leftKind: "text", pairs: [newPair(), newPair()] }),
  },
  gaps: {
    label: "Пропуски",
    group: "exercise",
    checkable: true,
    empty: () => ({ check: true, mode: "input", text: "", distractors: [] }),
  },
  scramble: { label: "Собери предложение", group: "exercise", checkable: true, empty: () => ({ check: true, sentences: [""] }) },
  order: { label: "Собери текст", group: "exercise", checkable: true, empty: () => ({ check: true, parts: ["", "", ""] }) },
  essay: { label: "Письменный ответ", group: "exercise", checkable: false, empty: () => ({ prompt: "", minWords: null }) },
};

export const gapModeLabels: Record<GapMode, string> = { drag: "Перетащить", input: "Вписать", select: "Выбрать" };

export function newBlock<T extends BlockType>(type: T, patch: Partial<BlockOf<T>> = {}): BlockOf<T> {
  return { id: blockId(), type, instruction: "", teacherNote: "", ...blockTypes[type].empty(), ...patch } as BlockOf<T>;
}

export function newQuestion(text = ""): ChoiceQuestion {
  return {
    id: blockId("q"),
    text,
    options: [
      { id: blockId("o"), text: "", correct: true },
      { id: blockId("o"), text: "", correct: false },
    ],
  };
}

export function newPair(left = "", right = ""): MatchingPair {
  return { id: blockId("p"), left, right };
}

export const isInteractive = (block: LessonBlock) => blockTypes[block.type].group === "exercise";
export const isChecked = (block: LessonBlock) => "check" in block && block.check;

/** How a block is named in lists (homework, history): its instruction, else its type. */
export function blockTitle(block: LessonBlock): string {
  const first = block.instruction.split("\n")[0].trim();
  return first || blockTypes[block.type].label;
}

/** Whether two blocks differ in anything but the adapted flag. */
export function sameBlock(a: LessonBlock, b: LessonBlock): boolean {
  const strip = (block: LessonBlock) => {
    const copy: Record<string, unknown> = { ...block };
    delete copy.adapted;
    delete copy.hidden;
    delete copy.transcriptShown;
    return copy;
  };
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

// ───────────────────────── Gaps ─────────────────────────

export interface Gap {
  index: number;
  answer: string;
  /** Everything after the answer inside the brackets. */
  others: string[];
  hint: string | null;
}
export type GapPiece = string | Gap;

const GAP = /\[([^\]]+)\](?:\(([^)]+)\))?/g;

/** Splits gap text into plain text and gaps, in order. */
export function parseGaps(text: string): GapPiece[] {
  const pieces: GapPiece[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(GAP)) {
    if (match.index > last) pieces.push(text.slice(last, match.index));
    const [answer, ...others] = match[1].split("|").map((s) => s.trim()).filter(Boolean);
    pieces.push({ index: index++, answer: answer ?? "", others, hint: match[2]?.trim() || null });
    last = match.index + match[0].length;
  }
  if (last < text.length) pieces.push(text.slice(last));
  return pieces;
}

export const gapsOf = (text: string): Gap[] => parseGaps(text).filter((p): p is Gap => typeof p !== "string");

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[’`]/g, "'");

export function gapCorrect(gap: Gap, mode: GapMode, value: string): boolean {
  const accepted = mode === "input" ? [gap.answer, ...gap.others] : [gap.answer];
  return accepted.some((a) => normalize(a) === normalize(value));
}

/** The choices of a "select" gap, shuffled the same way every time. */
export function gapOptions(gap: Gap, seed: string): string[] {
  return shuffle([gap.answer, ...gap.others], `${seed}:${gap.index}`);
}

/** The word bank of a "drag" block. */
export function wordBank(block: GapsBlock): string[] {
  return shuffle([...gapsOf(block.text).map((g) => g.answer), ...block.distractors.filter(Boolean)], block.id);
}

/** Rebuilds the text with new options for one gap (used by the AI helper). */
export function setGapOthers(text: string, index: number, others: string[]): string {
  let i = 0;
  return text.replace(GAP, (whole, inner: string, hint?: string) => {
    if (i++ !== index) return whole;
    const answer = inner.split("|")[0].trim();
    return `[${[answer, ...others].join("|")}]${hint ? `(${hint})` : ""}`;
  });
}

// ───────────────────────── Scramble and order ─────────────────────────

export const scrambleParts = (sentence: string) => sentence.split("|").map((s) => s.trim()).filter(Boolean);
export const scrambleSentence = (sentence: string) => scrambleParts(sentence).join(" ");

/** Parts shuffled so they never come out already in order (when that's possible). */
export function shuffledParts(parts: string[], seed: string): number[] {
  const order = parts.map((_, i) => i);
  if (parts.length < 2 || new Set(parts).size < 2) return order;
  let result = shuffle(order, seed);
  for (let n = 1; result.every((v, i) => parts[v] === parts[i]) && n < 10; n++) result = shuffle(order, `${seed}#${n}`);
  return result;
}

// ───────────────────────── Choice and matching ─────────────────────────

export function choiceCorrect(question: ChoiceQuestion, picked: Set<string>): boolean {
  const right = question.options.filter((o) => o.correct).map((o) => o.id);
  return right.length === picked.size && right.every((id) => picked.has(id));
}

export const multipleAnswers = (question: ChoiceQuestion) => question.options.filter((o) => o.correct).length > 1;

// ───────────────────────── Text ─────────────────────────

export const wordCount = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

// ───────────────────────── Shuffling ─────────────────────────

/** Deterministic shuffle: the same seed gives the same order on the server and in the browser. */
export function shuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const random = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
