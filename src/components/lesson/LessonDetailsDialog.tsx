"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { TextField } from "@/components/ui/Field";
import { MetaFields } from "@/components/textbook/MetaFields";
import type { LessonDetails } from "@/lib/domain";
import { emptyMeta } from "@/lib/meta";

interface LessonDetailsDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (details: LessonDetails) => void;
  /** The saved details: «Настройки урока». Without it the dialog creates a new lesson. */
  initial?: LessonDetails;
}

/**
 * A standalone lesson's title and metadata, both when it's created and later. Only the title is required.
 * Lessons inside a textbook use «Новый урок» with the title alone: the textbook's metadata applies to them.
 */
export function LessonDetailsDialog({ open, onClose, onSubmit, initial }: LessonDetailsDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={initial ? "Настройки урока" : "Новый урок"}>
      {/* Remount per open so the form starts from the saved (or empty) details. */}
      {open && <DetailsForm onClose={onClose} onSubmit={onSubmit} initial={initial} />}
    </Dialog>
  );
}

function DetailsForm({ onClose, onSubmit, initial }: Omit<LessonDetailsDialogProps, "open">) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [meta, setMeta] = useState(initial?.meta ?? emptyMeta);
  const valid = title.trim() !== "";

  return (
    <form
      className="mt-2 flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSubmit({ title, meta });
        onClose();
      }}
    >
      <TextField
        label="Название урока"
        required
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        placeholder="Например, Present Perfect"
      />
      <MetaFields meta={meta} onChange={setMeta} required={false} />
      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <Button type="submit" variant="primary" disabled={!valid}>
          {initial ? "Сохранить" : "Создать"}
        </Button>
      </div>
    </form>
  );
}
