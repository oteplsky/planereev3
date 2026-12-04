"use client";

import type { ComponentType } from "react";
import {
  AudioLines,
  Blocks,
  Image as ImageIcon,
  ListChecks,
  ListOrdered,
  PenLine,
  Shuffle,
  SquareDashed,
  Type,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { BlockOf, BlockType } from "@/lib/blocks";
import { ChoiceEditor, ChoiceView, EssayEditor, EssayView, GapsEditor, GapsView, MatchingEditor, MatchingView, OrderEditor, OrderView, ScrambleEditor, ScrambleView } from "./exercises";
import { AudioEditor, AudioView, ImageEditor, ImageView, TextEditor, TextView, VideoEditor, VideoView } from "./material";
import type { EditorProps, ViewProps } from "./types";

interface BlockUi<T extends BlockType> {
  Icon: LucideIcon;
  View: ComponentType<ViewProps<BlockOf<T>>>;
  Editor: ComponentType<EditorProps<BlockOf<T>>>;
}

/** The UI half of a block type; the data half is `blockTypes` in lib/blocks. */
export const blockUi: { [T in BlockType]: BlockUi<T> } = {
  text: { Icon: Type, View: TextView, Editor: TextEditor },
  image: { Icon: ImageIcon, View: ImageView, Editor: ImageEditor },
  video: { Icon: Video, View: VideoView, Editor: VideoEditor },
  audio: { Icon: AudioLines, View: AudioView, Editor: AudioEditor },
  choice: { Icon: ListChecks, View: ChoiceView, Editor: ChoiceEditor },
  matching: { Icon: Blocks, View: MatchingView, Editor: MatchingEditor },
  gaps: { Icon: SquareDashed, View: GapsView, Editor: GapsEditor },
  scramble: { Icon: Shuffle, View: ScrambleView, Editor: ScrambleEditor },
  order: { Icon: ListOrdered, View: OrderView, Editor: OrderEditor },
  essay: { Icon: PenLine, View: EssayView, Editor: EssayEditor },
};

/** Looks up a block's components with its own type, so callers don't need a switch. */
export function uiFor<T extends BlockType>(type: T): BlockUi<T> {
  return blockUi[type];
}
