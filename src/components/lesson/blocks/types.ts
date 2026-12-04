import type { LessonBlock } from "@/lib/blocks";

/** What a learner (or the teacher trying it) sees. `onChange` is set where the teacher may switch things live. */
export interface ViewProps<B extends LessonBlock> {
  block: B;
  onChange?: (block: B) => void;
}

export interface EditorProps<B extends LessonBlock> {
  block: B;
  onChange: (block: B) => void;
}
