"use client";

import { useParams, useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { BookOpen, ClipboardPlus, Ellipsis, FileX, FolderOutput, Info, Pencil, Play, Settings2, Sparkles } from "lucide-react";
import { ContextBadge } from "@/components/ContextBadge";
import { HomeworkStatusMenu } from "@/components/learner/LearnerCards";
import { actionItems, type CardActions } from "@/components/library/Cards";
import { LibraryDialogs, requestDelete, type DialogState } from "@/components/library/LibraryDialogs";
import { MetaChips } from "@/components/library/MetaChips";
import { shareAction } from "@/components/library/ShareDialog";
import { lessonStatusLabel } from "@/components/ui/Badge";
import { Breadcrumbs, type Crumb } from "@/components/ui/Breadcrumbs";
import { Button, IconButton } from "@/components/ui/Button";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { EmptyState } from "@/components/ui/EmptyState";
import { toast } from "@/components/ui/Toast";
import { contextHref, useActiveLearner } from "@/lib/context";
import { folderPath, lessonProgress, markAdapted, resolveLesson } from "@/lib/domain";
import { forLearner, genitive } from "@/lib/learners";
import { useStore } from "@/lib/store";
import type { AppData, Learner, Lesson, LessonBlock, LessonSession } from "@/lib/types";
import { AssignHomeworkDialog } from "./AssignHomeworkDialog";
import { LessonDetailsDialog } from "./LessonDetailsDialog";
import { BlockEditor, BlockView } from "./LessonBlocks";

/**
 * Lesson workspace (spec §12). The same page serves both contexts:
 * globally it edits the shared lesson; for a learner it shows and adapts their version.
 */
export function LessonScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const learner = useActiveLearner();
  const data = useStore((s) => s.data);
  const updateLessonDetails = useStore((s) => s.updateLessonDetails);
  const updateGlobalContent = useStore((s) => s.updateGlobalLessonContent);
  const updateLearnerContent = useStore((s) => s.updateLearnerLessonContent);
  const duplicateMaterial = useStore((s) => s.duplicateMaterial);
  const removeLessonFromTextbook = useStore((s) => s.removeLessonFromTextbook);
  const store = { duplicateMaterial, removeLessonFromTextbook };
  const [editing, setEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [libDialog, setLibDialog] = useState<DialogState>(null);

  const learnerId = learner?.id ?? null;
  const resolved = resolveLesson(data, id, learnerId);

  if (!resolved) {
    return (
      <EmptyState
        icon={<FileX size={28} strokeWidth={1.5} aria-hidden />}
        title="Урок не найден"
        description="Возможно, его удалили. Вернитесь в библиотеку."
        action={<Button onClick={() => router.push(contextHref("/library", learnerId))}>В библиотеку</Button>}
      />
    );
  }

  const { lesson, content, learnerLesson } = resolved;
  const session = learnerLesson ? latestSession(data, learnerLesson.id) : null;
  const homework = learnerLesson ? data.homework.filter((h) => h.learnerLessonId === learnerLesson.id) : [];
  // Only a standalone lesson has metadata of its own; inside a textbook the textbook's applies and is shown there.
  const ownSettings = !learner && lesson.textbookId === null;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5">
        <Breadcrumbs items={crumbs(data, lesson, learner)} current={lesson.title} />

        <div>
          <div className="flex items-start gap-3">
            <h1 className="min-w-0 flex-1 text-h1">{lesson.title}</h1>
            {!learner && (
              <Menu
                items={globalActions(data, lesson, { setLibDialog, openSettings: () => setSettingsOpen(true), store })}
                trigger={(props) => (
                  <IconButton {...props} label={`Действия: ${lesson.title}`} className="mt-1">
                    <Ellipsis size={20} strokeWidth={1.75} />
                  </IconButton>
                )}
              />
            )}
          </div>
          {/* One quiet line, like the profile history: whose version, then where the lesson stands. */}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-secondary">
            <ContextBadge learner={learner} />
            {session && (
              <>
                <span aria-hidden>·</span>
                {lessonStatusLabel(session.status, lessonProgress(data, session))}
              </>
            )}
            {homework.map((hw) => (
              <Fragment key={hw.id}>
                <span aria-hidden>·</span>
                <HomeworkStatusMenu homework={hw} />
              </Fragment>
            ))}
          </div>
          {ownSettings && <MetaChips meta={lesson.meta} onClick={() => setSettingsOpen(true)} className="mt-3" />}
        </div>

        {!editing &&
          (learner ? (
            <LearnerActions learner={learner} lesson={lesson} blocks={content.blocks} session={session} onAdapt={() => setEditing(true)} />
          ) : (
            <div>
              <Button icon={<Pencil size={18} strokeWidth={1.75} aria-hidden />} onClick={() => setEditing(true)}>
                Редактировать
              </Button>
            </div>
          ))}
      </header>

      <section aria-label="Пространство урока" className="rounded-xl border border-line p-4 sm:p-6">
        {editing ? (
          <LessonEditor learner={learner} lesson={lesson} blocks={content.blocks} onDone={() => setEditing(false)} />
        ) : (
          <div className="flex flex-col gap-4">
            {content.blocks.map((block) => (
              <BlockView
                key={block.id}
                block={block}
                adaptedLabel={learner ? `Адаптировано ${forLearner(learner)}` : undefined}
                onChange={(next) => {
                  const blocks = content.blocks.map((b) => (b.id === next.id ? next : b));
                  if (learner) updateLearnerContent(learner.id, lesson.id, { blocks: markAdapted(content.blocks, blocks) });
                  else updateGlobalContent(lesson.id, { blocks });
                }}
              />
            ))}
            {content.blocks.length === 0 && <p className="text-ink-secondary">В уроке пока нет блоков.</p>}
          </div>
        )}
      </section>

      <LessonDetailsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        initial={{ title: lesson.title, meta: lesson.meta }}
        onSubmit={(details) => {
          updateLessonDetails(lesson.id, details);
          toast("Настройки сохранены");
        }}
      />
      {!learner && (
        <LibraryDialogs
          state={libDialog}
          onClose={() => setLibDialog(null)}
          folderId={lesson.folderId}
          onDeleted={() => router.push(parentHref(data, lesson))}
        />
      )}
    </div>
  );
}

/**
 * The lesson's ⋯ menu in the global context: the same actions as on its card, plus «Настройки урока» for a
 * standalone lesson (title and metadata), as «Настройки учебника» sits in the textbook's menu.
 * A lesson inside a textbook has no metadata of its own, so it gets «Переименовать» instead.
 */
function globalActions(
  data: AppData,
  lesson: Lesson,
  { setLibDialog, openSettings, store }: { setLibDialog: (state: DialogState) => void; openSettings: () => void; store: LessonStore },
): MenuItem[] {
  const target = { kind: "lesson" as const, id: lesson.id, title: lesson.title };
  const standalone = lesson.textbookId === null;
  const settings: MenuItem[] = standalone
    ? [{ label: "Настройки урока", icon: <Settings2 size={18} strokeWidth={1.75} aria-hidden />, onSelect: openSettings }]
    : [];
  const actions: CardActions = {
    ...(standalone ? {} : { onRename: () => setLibDialog({ type: "rename", target }) }),
    ...shareAction(data, "lesson", lesson.id, () => setLibDialog({ type: "share", target })),
    onDuplicate: () => {
      store.duplicateMaterial("lesson", lesson.id);
      toast("Копия урока создана");
    },
    ...(standalone ? { onMove: () => setLibDialog({ type: "move", target }) } : {}),
    extra: [
      {
        label: "Переместить в учебник",
        icon: <BookOpen size={18} strokeWidth={1.75} aria-hidden />,
        onSelect: () => setLibDialog({ type: "moveToTextbook", target }),
      },
      ...(standalone
        ? []
        : [
            {
              label: "Убрать из учебника",
              icon: <FolderOutput size={18} strokeWidth={1.75} aria-hidden />,
              onSelect: () => {
                store.removeLessonFromTextbook(lesson.id);
                toast("Урок перенесён в корень библиотеки");
              },
            },
          ]),
    ],
    onDelete: () => setLibDialog(requestDelete(data, target)),
  };
  return [...settings, ...actionItems(actions)];
}

type LessonStore = Pick<ReturnType<typeof useStore.getState>, "duplicateMaterial" | "removeLessonFromTextbook">;

/** Where to go once the lesson is deleted: its textbook, else its folder, else the library. */
function parentHref(data: AppData, lesson: Lesson): string {
  if (lesson.textbookId && data.textbooks.some((t) => t.id === lesson.textbookId)) return `/textbook/${lesson.textbookId}`;
  return contextHref("/library", null, lesson.folderId ? { folder: lesson.folderId } : undefined);
}

function latestSession(data: AppData, learnerLessonId: string): LessonSession | null {
  return (
    data.sessions
      .filter((s) => s.learnerLessonId === learnerLessonId)
      .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))[0] ?? null
  );
}

function crumbs(data: AppData, lesson: Lesson, learner: Learner | null): Crumb[] {
  const learnerId = learner?.id ?? null;
  const textbook = data.textbooks.find((t) => t.id === lesson.textbookId);
  const folderId = textbook ? textbook.folderId : lesson.folderId;
  return [
    { label: learner ? learner.name : "Библиотека", href: contextHref("/library", learnerId) },
    ...folderPath(data, folderId).map((f) => ({ label: f.name, href: contextHref("/library", learnerId, { folder: f.id }) })),
    ...(textbook ? [{ label: textbook.title, href: contextHref(`/textbook/${textbook.id}`, learnerId) }] : []),
  ];
}

function LearnerActions({
  learner,
  lesson,
  blocks,
  session,
  onAdapt,
}: {
  learner: Learner;
  lesson: Lesson;
  blocks: LessonBlock[];
  session: LessonSession | null;
  onAdapt: () => void;
}) {
  const startLesson = useStore((s) => s.startLesson);
  const completeSession = useStore((s) => s.completeSession);
  const assignHomework = useStore((s) => s.assignHomework);
  const [assigning, setAssigning] = useState(false);
  const inProgress = session?.status === "in_progress";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {inProgress ? (
        <Button
          variant="primary"
          size="lg"
          icon={<span className="size-3 rounded-full bg-lime" aria-hidden />}
          onClick={() => {
            completeSession(session.id);
            toast("Урок завершён и сохранён в истории");
          }}
        >
          Завершить урок
        </Button>
      ) : (
        <Button
          variant="primary"
          size="lg"
          icon={<Play size={18} strokeWidth={2} aria-hidden />}
          onClick={() => {
            startLesson(learner.id, lesson.id);
            toast("Урок начат");
          }}
        >
          {learner.type === "group" ? "Начать урок с группой" : "Начать индивидуальный урок"}
        </Button>
      )}
      <Button size="lg" icon={<Sparkles size={18} strokeWidth={1.75} aria-hidden />} onClick={onAdapt}>
        Адаптировать урок
      </Button>
      <Button size="lg" icon={<ClipboardPlus size={18} strokeWidth={1.75} aria-hidden />} onClick={() => setAssigning(true)}>
        Назначить домашку
      </Button>

      <AssignHomeworkDialog
        open={assigning}
        learnerGenitive={genitive(learner)}
        blocks={blocks}
        onClose={() => setAssigning(false)}
        onAssign={(target) => {
          assignHomework(learner.id, lesson.id, target);
          toast("Домашнее задание назначено");
        }}
      />
    </div>
  );
}

function LessonEditor({
  learner,
  lesson,
  blocks,
  onDone,
}: {
  learner: Learner | null;
  lesson: Lesson;
  blocks: LessonBlock[];
  onDone: () => void;
}) {
  const updateGlobal = useStore((s) => s.updateGlobalLessonContent);
  const updateLearner = useStore((s) => s.updateLearnerLessonContent);

  const banner = learner ? (
    <Banner tone="learner" title={`Изменения сохранятся только ${forLearner(learner)}`}>
      Общий урок и версии других учеников не изменятся.
    </Banner>
  ) : (
    <Banner tone="global" title="Редактирование общего материала">
      Изменения увидят ученики, которые ещё не работали с этим уроком. У тех, кто уже занимался по нему, останется
      их версия.
    </Banner>
  );

  return (
    <BlockEditor
      initial={blocks}
      initialTitle={lesson.title}
      banner={banner}
      saveLabel={learner ? `Сохранить ${forLearner(learner)}` : "Сохранить для всех"}
      adaptFor={learner ? forLearner(learner) : undefined}
      onCancel={onDone}
      onSave={(next, title) => {
        if (learner) {
          updateLearner(learner.id, lesson.id, { blocks: markAdapted(blocks, next) }, title);
          toast(`Сохранено только ${forLearner(learner)}`);
        } else {
          updateGlobal(lesson.id, { blocks: next }, title);
          toast("Общий материал обновлён");
        }
        onDone();
      }}
    />
  );
}

function Banner({ tone, title, children }: { tone: "learner" | "global"; title: string; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={`flex gap-3 rounded-lg border-l-4 p-4 ${tone === "learner" ? "border-action bg-selected" : "border-warning bg-yellow-softest"}`}
    >
      <Info size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
      <div>
        <p className="font-bold">{title}</p>
        <p className="mt-0.5 text-ink-secondary">{children}</p>
      </div>
    </div>
  );
}
