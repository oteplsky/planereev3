// AI helpers for lessons. In the prototype these are local heuristics standing in for a model:
// same inputs and outputs as the real service will have, so the UI can be built and tested now.

import {
  blockId,
  gapsOf,
  newBlock,
  newPair,
  scrambleParts,
  setGapOthers,
  type BlockType,
  type ChoiceBlock,
  type GapsBlock,
  type LessonBlock,
} from "./blocks";
import { count } from "./format";
import type { Level } from "./meta";

/** How long the fake model "thinks", so the UI shows its working state. */
export const AI_DELAY_MS = 900;

// ───────────────────────── Word forms ─────────────────────────

const GROUPS: string[][] = [
  ["a", "an", "the"],
  ["do", "does", "did", "are", "is"],
  ["don't", "doesn't", "didn't", "isn't", "aren't"],
  ["was", "were", "is", "are"],
  ["has", "have", "had"],
  ["much", "many", "a lot of"],
  ["in", "on", "at"],
  ["who", "which", "where", "whose"],
];

const IRREGULAR: string[][] = [
  ["go", "goes", "went", "gone", "going"],
  ["see", "sees", "saw", "seen", "seeing"],
  ["have", "has", "had", "having"],
  ["take", "takes", "took", "taken", "taking"],
  ["buy", "buys", "bought", "buying"],
  ["eat", "eats", "ate", "eaten", "eating"],
  ["drink", "drinks", "drank", "drunk", "drinking"],
  ["come", "comes", "came", "coming"],
  ["get", "gets", "got", "getting"],
  ["make", "makes", "made", "making"],
  ["write", "writes", "wrote", "written", "writing"],
  ["read", "reads", "reading"],
  ["be", "am", "is", "are", "was", "were", "been"],
];

function regularForms(word: string): string[] {
  let base = word;
  if (/ies$/.test(word)) base = word.replace(/ies$/, "y");
  else if (/(ch|sh|x|ss|o)es$/.test(word)) base = word.replace(/es$/, "");
  else if (/[^s]s$/.test(word)) base = word.slice(0, -1);
  else if (/ied$/.test(word)) base = word.replace(/ied$/, "y");
  else if (/ed$/.test(word)) base = word.replace(/ed$/, "").replace(/([vcz])$/, "$1e");
  else if (/ing$/.test(word)) base = word.replace(/ing$/, "");
  const s = /(ch|sh|x|ss|o)$/.test(base) ? `${base}es` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`;
  const ed = /e$/.test(base) ? `${base}d` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ied` : `${base}ed`;
  const ing = /[^e]e$/.test(base) ? `${base.slice(0, -1)}ing` : `${base}ing`;
  return [base, s, ed, ing];
}

/** Two plausible wrong answers for a gap or a question: other forms of the same word. */
export function suggestOptions(answer: string, count = 2): string[] {
  const clean = answer.trim();
  const lower = clean.toLowerCase();
  const words = lower.split(/\s+/);
  const keepCase = (s: string) => (clean[0] === clean[0]?.toUpperCase() ? s[0].toUpperCase() + s.slice(1) : s);

  let pool: string[];
  if (words.length > 1) {
    // "are playing" → vary the first word: "is playing", "was playing".
    const [head, ...rest] = words;
    const heads = /ing$/.test(rest.at(-1) ?? "") ? ["is", "are", "was", "were", "am"].filter((h) => h !== head) : suggestOptions(head, 3);
    pool = heads.map((h) => [h.toLowerCase(), ...rest].join(" "));
    if (rest.length === 1 && /ing$/.test(rest[0])) pool.push(rest[0].replace(/ing$/, ""));
  } else {
    pool =
      GROUPS.find((g) => g.includes(lower)) ??
      IRREGULAR.find((g) => g.includes(lower)) ??
      (/^[a-z]+$/.test(lower) && lower.length > 2 ? regularForms(lower) : []);
  }
  return [...new Set(pool.filter((w) => w && w !== lower))].slice(0, count).map(keepCase);
}

const GLUE = new Set(["a", "an", "the", "my", "your", "his", "her", "our", "their", "its", "to", "very", "don't", "doesn't", "didn't"]);

/** Splits a sentence into parts, keeping articles and possessives with the word after them. */
export function splitSentence(sentence: string): string {
  const words = sentence.trim().split(/\s+/).filter(Boolean);
  const parts: string[] = [];
  let carry = "";
  for (const w of words) {
    const part = carry ? `${carry} ${w}` : w;
    if (GLUE.has(w.toLowerCase())) carry = part;
    else {
      parts.push(part);
      carry = "";
    }
  }
  if (carry) parts.push(carry);
  return parts.join(" | ");
}

// ───────────────────────── Generating from a text or a topic ─────────────────────────

export type GenerateKind = Extract<BlockType, "text" | "gaps" | "choice" | "scramble" | "order" | "matching" | "essay">;

export interface GenerateRequest {
  topic: string;
  level: Level | null;
  kinds: GenerateKind[];
  /** A text to build exercises from; without one, the topic picks a text. */
  source: string;
}

const TOPIC_TEXTS: { keys: RegExp; text: string; pairs: [string, string][] }[] = [
  {
    keys: /present simple|routine|день|распоряд|привычк/i,
    text: "Kate works in a bank. She gets up at seven every day. She has breakfast with her family. Then she takes the bus to work. She usually finishes at six. In the evening she goes to the gym. She never watches TV on weekdays.",
    pairs: [["get up", "просыпаться"], ["have breakfast", "завтракать"], ["take the bus", "ехать на автобусе"], ["finish work", "заканчивать работу"]],
  },
  {
    keys: /past|прошед|weekend|выходн|travel|путешеств|holiday|отпуск/i,
    text: "Last summer we went to the seaside. We stayed in a small hotel near the beach. Every morning we swam in the sea. One day we visited an old castle. We took a lot of photos. On the last evening we had dinner in a fish restaurant.",
    pairs: [["went", "go"], ["stayed", "stay"], ["swam", "swim"], ["took", "take"], ["had", "have"]],
  },
  {
    keys: /food|еда|кафе|cafe|restaurant|ресторан|кухн/i,
    text: "I love cooking at home. On Sundays I make pancakes for my children. My husband prefers salads with fresh vegetables. We rarely eat fast food. Sometimes we order pizza on Friday night. My favourite dish is my grandmother's soup.",
    pairs: [["pancakes", "блины"], ["fresh vegetables", "свежие овощи"], ["fast food", "фастфуд"], ["dish", "блюдо"]],
  },
  {
    keys: /work|работ|job|office|офис|business|бизнес|career|карьер/i,
    text: "Our team starts the day with a short meeting. Everyone shares their plans for the day. Then I answer emails and call our clients. After lunch I usually work on reports. Sometimes we have a deadline and stay late. On Fridays we finish early.",
    pairs: [["meeting", "совещание"], ["client", "клиент"], ["report", "отчёт"], ["deadline", "срок сдачи"]],
  },
];

const sentencesOf = (text: string) =>
  (text.match(/[^.!?]+[.!?]+/g) ?? [text]).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 3);

const STOP = new Set(["the", "and", "with", "every", "then", "that", "this", "there", "they", "from", "have", "near", "into", "after"]);

/** The word of a sentence worth practising: a verb form if one stands out, else the longest word. */
function keyWord(sentence: string): string | null {
  const words = sentence.replace(/[.,!?;:]/g, "").split(/\s+/);
  const known = words.find((w) => IRREGULAR.some((g) => g.includes(w.toLowerCase())) && !/^(be|am|is|are)$/i.test(w));
  if (known) return known;
  const verb = words.slice(1).find((w) => /^[a-z]+(s|ed)$/.test(w) && w.length > 4 && !STOP.has(w));
  if (verb) return verb;
  return [...words].filter((w) => !STOP.has(w.toLowerCase()) && /^[a-z']+$/i.test(w)).sort((a, b) => b.length - a.length)[0] ?? null;
}

const blank = (sentence: string, word: string, replacement: string) =>
  sentence.replace(new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`), replacement);

const shortLevel = (level: Level | null) => !level || ["a1", "a2"].includes(level);

/** Builds blocks of the requested kinds from a text, or from a text picked by the topic. */
export function generateBlocks({ topic, level, kinds, source }: GenerateRequest): LessonBlock[] {
  const preset = TOPIC_TEXTS.find((t) => t.keys.test(topic)) ?? TOPIC_TEXTS[0];
  const text = source.trim() || preset.text;
  const sentences = sentencesOf(text);
  const easy = shortLevel(level);
  const about = topic.trim() ? ` · ${topic.trim()}` : "";

  return kinds.flatMap((kind): LessonBlock[] => {
    switch (kind) {
      case "text":
        return [newBlock("text", { instruction: `Прочитайте текст${about}`, text: text })];
      case "gaps": {
        const picked = sentences.slice(0, easy ? 4 : 6);
        const answers: string[] = [];
        const body = picked
          .map((s) => {
            const word = keyWord(s);
            if (!word) return s;
            answers.push(word);
            return blank(s, word, easy ? `[${word}]` : `[${word}|${suggestOptions(word, 2).join("|")}]`);
          })
          .join(" ");
        return [
          newBlock("gaps", {
            instruction: easy ? "Перетащите слова в пропуски" : "Выберите правильный вариант",
            mode: easy ? "drag" : "select",
            text: body,
            distractors: easy ? answers.slice(0, 2).flatMap((a) => suggestOptions(a, 1)) : [],
          }),
        ];
      }
      case "choice": {
        const questions = sentences
          .map((s) => ({ s, word: keyWord(s) }))
          .filter((x): x is { s: string; word: string } => !!x.word && suggestOptions(x.word).length === 2)
          .slice(0, 4)
          .map(({ s, word }) => {
            const options = [word, ...suggestOptions(word)];
            const rotate = s.length % options.length;
            return {
              id: blockId("q"),
              text: blank(s, word, "___"),
              options: [...options.slice(rotate), ...options.slice(0, rotate)].map((o) => ({ id: blockId("o"), text: o, correct: o === word })),
            };
          });
        return questions.length ? [newBlock("choice", { instruction: "Выберите правильный вариант", questions })] : [];
      }
      case "scramble": {
        const short = [...sentences].filter((s) => s.split(/\s+/).length <= 9).slice(0, 3);
        return short.length ? [newBlock("scramble", { instruction: "Соберите предложения", sentences: short.map(splitSentence) })] : [];
      }
      case "order":
        return sentences.length >= 3
          ? [newBlock("order", { instruction: "Расставьте предложения по порядку", parts: sentences.slice(0, easy ? 4 : 6) })]
          : [];
      case "matching":
        return [
          newBlock("matching", {
            instruction: source.trim() ? "Соедините слова и значения" : `Соедините пары${about}`,
            pairs: preset.pairs.map(([l, r]) => newPair(l, r)),
          }),
        ];
      case "essay":
        return [
          newBlock("essay", {
            instruction: source.trim() ? "Перескажите текст своими словами" : `Напишите о себе${about}`,
            prompt: source.trim() ? "Используйте не меньше пяти слов из текста." : "Опишите свой опыт: что, где, когда и почему.",
            minWords: easy ? 40 : 80,
          }),
        ];
    }
  });
}

// ───────────────────────── Editor helpers ─────────────────────────

/** Fills in the other options of every gap that has none: choices for "select", accepted variants never. */
export function fillGapOptions(block: GapsBlock): GapsBlock {
  let text = block.text;
  for (const gap of gapsOf(block.text)) {
    if (gap.others.length === 0) text = setGapOthers(text, gap.index, suggestOptions(gap.answer, 2));
  }
  return { ...block, text };
}

/** Extra words for the word bank that fit no gap. */
export function suggestDistractors(block: GapsBlock): string[] {
  const answers = new Set(gapsOf(block.text).map((g) => g.answer.toLowerCase()));
  const extra = gapsOf(block.text)
    .flatMap((g) => suggestOptions(g.answer, 1))
    .filter((w) => !answers.has(w.toLowerCase()));
  return [...new Set([...block.distractors, ...extra])].slice(0, 4);
}

// ───────────────────────── Adapting for a learner ─────────────────────────

export type AdaptDirection = "easier" | "harder";

function mergeParts(parts: string[], max: number): string[] {
  const size = Math.ceil(parts.length / max);
  const out: string[] = [];
  for (let i = 0; i < parts.length; i += size) out.push(parts.slice(i, i + size).join(" "));
  return out;
}

function adaptBlock(block: LessonBlock, direction: AdaptDirection): LessonBlock {
  const easier = direction === "easier";
  switch (block.type) {
    case "gaps": {
      if (easier) {
        if (block.mode === "input") return fillGapOptions({ ...block, mode: "select", text: stripOthers(block.text) });
        if (block.mode === "select") return { ...block, mode: "drag", distractors: [] };
        return { ...block, distractors: [] };
      }
      if (block.mode === "drag") return fillGapOptions({ ...block, mode: "select", text: stripOthers(block.text), distractors: [] });
      if (block.mode === "select") return { ...block, mode: "input", text: stripOthers(block.text) };
      return block;
    }
    case "choice":
      return {
        ...block,
        questions: block.questions.map((q) => {
          if (easier) {
            const right = q.options.filter((o) => o.correct);
            const wrong = q.options.filter((o) => !o.correct).slice(0, 1);
            return { ...q, options: q.options.filter((o) => right.includes(o) || wrong.includes(o)) };
          }
          const answer = q.options.find((o) => o.correct)?.text ?? "";
          const have = new Set(q.options.map((o) => o.text.toLowerCase()));
          const extra = suggestOptions(answer, 4).find((o) => !have.has(o.toLowerCase()));
          return extra ? { ...q, options: [...q.options, { id: blockId("o"), text: extra, correct: false }] } : q;
        }),
      } satisfies ChoiceBlock;
    case "scramble":
      return {
        ...block,
        sentences: block.sentences.map((s) => {
          const parts = scrambleParts(s);
          return easier ? mergeParts(parts, 3).join(" | ") : splitWords(parts).join(" | ");
        }),
      };
    case "order":
      return easier && block.parts.length > 4 ? { ...block, parts: block.parts.slice(0, 4) } : block;
    case "essay": {
      const min = block.minWords ?? 60;
      return { ...block, minWords: easier ? Math.max(20, Math.round(min / 2 / 10) * 10) : Math.round((min * 1.5) / 10) * 10 };
    }
    case "audio":
      return { ...block, transcriptShown: easier };
    default:
      return block;
  }
}

const splitWords = (parts: string[]) => parts.flatMap((p) => p.split(/\s+/));
const stripOthers = (text: string) => text.replace(/\[([^\]|]+)\|[^\]]*\]/g, "[$1]");

/** Makes the exercises of a lesson easier or harder. Material blocks stay as they are. */
export function adaptBlocks(blocks: LessonBlock[], direction: AdaptDirection): LessonBlock[] {
  return blocks.map((b) => adaptBlock(b, direction));
}

// ───────────────────────── Feedback on written answers ─────────────────────────

export interface Feedback {
  /** Suggested mark out of 5; the teacher decides. */
  mark: number;
  points: { kind: "good" | "fix" | "tip"; text: string }[];
}

const AGREEMENT = /\b(he|she|it|my (?:sister|brother|mother|mum|father|dad|friend|wife|husband|son|daughter))\s+(go|like|want|work|live|have|do|play|drink|eat|get|watch|read|come|make)\b/gi;
const LINKERS = /\b(and|but|because|so|then|after that|also|however)\b/i;

export function essayFeedback(text: string, minWords: number | null): Feedback {
  const points: Feedback["points"] = [];
  const words = text.trim().split(/\s+/).filter(Boolean);
  const sentences = sentencesOf(text);
  let mark = 5;

  if (minWords && words.length < minWords) {
    points.push({ kind: "fix", text: `${words.length} слов из ${minWords}: ответ стоит дополнить.` });
    mark -= 1;
  }
  for (const m of text.matchAll(AGREEMENT)) {
    const fixed = suggestOptions(m[2], 4).find((f) => f.endsWith("s")) ?? `${m[2]}s`;
    points.push({ kind: "fix", text: `«${m[0]}» → «${m[1]} ${fixed}»: третье лицо, -s.` });
    mark -= 1;
  }
  if (/(^|[.!?]\s+|\s)i(\s|')/.test(text)) {
    points.push({ kind: "fix", text: "«I» всегда пишется с заглавной." });
    mark -= 0.5;
  }
  if (sentences.some((s) => /^[a-z]/.test(s))) {
    points.push({ kind: "fix", text: "Есть предложения со строчной буквы." });
    mark -= 0.5;
  }
  const counts = new Map<string, number>();
  for (const w of words.map((w) => w.toLowerCase().replace(/[^a-z']/g, "")).filter((w) => w.length > 3 && !STOP.has(w))) {
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const repeated = [...counts].filter(([, n]) => n >= 3).map(([w]) => w);
  if (repeated.length) points.push({ kind: "tip", text: `Повторяется: ${repeated.join(", ")}. Можно заменить синонимами.` });
  if (sentences.length >= 3 && !LINKERS.test(text)) points.push({ kind: "tip", text: "Связки (because, then, but) сделают текст связнее." });
  if (!points.some((p) => p.kind === "fix") && words.length) points.unshift({ kind: "good", text: "Ошибок не нашлось, текст понятный." });
  else if (sentences.length >= 3) points.unshift({ kind: "good", text: `Хороший объём: ${count(sentences.length, ["предложение", "предложения", "предложений"])}.` });

  return { mark: Math.max(1, Math.round(mark)), points };
}
