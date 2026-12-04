import { describe, expect, it } from "vitest";
import * as b from "./blocks";
import * as ai from "./ai";

describe("gaps", () => {
  it("parses answers, options and hints", () => {
    const pieces = b.parseGaps("She [lives](live) in [London|Paris].");
    expect(pieces).toEqual([
      "She ",
      { index: 0, answer: "lives", others: [], hint: "live" },
      " in ",
      { index: 1, answer: "London", others: ["Paris"], hint: null },
      ".",
    ]);
  });

  it("accepts alternatives only when typing", () => {
    const [gap] = b.gapsOf("[doesn't work|does not work]");
    expect(b.gapCorrect(gap, "input", " Does not  work ")).toBe(true);
    expect(b.gapCorrect(gap, "select", "does not work")).toBe(false);
  });

  it("rewrites one gap's options and keeps its hint", () => {
    expect(b.setGapOthers("[a] and [goes](go)", 1, ["go", "went"])).toBe("[a] and [goes|go|went](go)");
  });
});

describe("shuffling", () => {
  it("is stable for a seed and never leaves parts in order", () => {
    const parts = ["Do", "you", "like", "coffee?"];
    expect(b.shuffledParts(parts, "x")).toEqual(b.shuffledParts(parts, "x"));
    for (const seed of ["a", "b", "c", "d", "e"]) expect(b.shuffledParts(parts, seed)).not.toEqual([0, 1, 2, 3]);
  });
});

describe("blocks", () => {
  it("are named by their instruction, else their type", () => {
    expect(b.blockTitle(b.newBlock("gaps", { instruction: "Вставьте\nвторая строка" }))).toBe("Вставьте");
    expect(b.blockTitle(b.newBlock("matching"))).toBe("Сопоставление");
  });

  it("visibility and the transcript switch are not edits", () => {
    const block = b.newBlock("audio", { transcript: "Hi" });
    expect(b.sameBlock(block, { ...block, hidden: true, transcriptShown: true })).toBe(true);
    expect(b.sameBlock(block, { ...block, transcript: "Hello" })).toBe(false);
  });
});

describe("AI helpers", () => {
  it("suggests other forms of the same word", () => {
    expect(ai.suggestOptions("goes")).toEqual(["go", "went"]);
    expect(ai.suggestOptions("The")).toEqual(["A", "An"]);
    expect(ai.suggestOptions("lives")).toEqual(["live", "lived"]);
    expect(ai.suggestOptions("are playing")).toContain("is playing");
  });

  it("splits a sentence keeping articles with their word", () => {
    expect(ai.splitSentence("She has a big dog.")).toBe("She | has | a big | dog.");
  });

  it("builds the requested exercises from a text", () => {
    const blocks = ai.generateBlocks({
      topic: "",
      level: "a2",
      kinds: ["gaps", "scramble", "order"],
      source: "Tom gets up early. He drinks a cup of tea. Then he goes to work by bus. He finishes at five.",
    });
    expect(blocks.map((x) => x.type)).toEqual(["gaps", "scramble", "order"]);
    const gaps = blocks[0] as b.GapsBlock;
    expect(gaps.mode).toBe("drag");
    expect(b.gapsOf(gaps.text).map((g) => g.answer)).toContain("drinks");
  });

  it("makes exercises easier or harder without touching material", () => {
    const gaps = b.newBlock("gaps", { mode: "input", text: "She [goes] home." });
    const text = b.newBlock("text", { text: "Rule" });
    const [easier, sameText] = ai.adaptBlocks([gaps, text], "easier");
    expect(easier).toMatchObject({ mode: "select", text: "She [goes|go|went] home." });
    expect(sameText).toBe(text);
    expect(ai.adaptBlocks([gaps], "harder")[0]).toBe(gaps);
  });

  it("points out agreement mistakes in writing", () => {
    const feedback = ai.essayFeedback("My sister live in Kazan. She go to work by car.", 40);
    expect(feedback.points.filter((p) => p.kind === "fix").map((p) => p.text).join(" ")).toContain("She goes");
    expect(feedback.mark).toBeLessThan(5);
  });
});

describe("AI adaptation of gap modes", () => {
  it("drag → select → input when harder", () => {
    const drag = b.newBlock("gaps", { mode: "drag", text: "She [goes] home.", distractors: ["went"] });
    const [select] = ai.adaptBlocks([drag], "harder") as b.GapsBlock[];
    expect(select).toMatchObject({ mode: "select", text: "She [goes|go|went] home.", distractors: [] });
    expect(ai.adaptBlocks([select], "harder")[0]).toMatchObject({ mode: "input", text: "She [goes] home." });
  });
});
