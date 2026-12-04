# Planeree — Library prototype

A clickable prototype of the Planeree LMS Library for independent language teachers.
It validates navigation, the learner context switch, and lesson personalization:
**one shared library, and an independent version of a lesson for each learner who uses it.**

The interface is in Russian; code and docs are in English. There is no backend —
all data lives in the browser's `localStorage`.

- Design: [Planeree UI kit v1.4](https://planeree-ui-kit.jija123123.chatgpt.site) (light theme) and
  [brand guidelines](https://planeree-brand-guidelines.jija123123.chatgpt.site)
- Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Zustand, Vitest

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # domain rules and helpers
npm run lint
npm run build
```

Requires Node 20.9+ (developed on Node 24).

> This Next.js version differs from older ones. Before changing framework-level code,
> read the bundled docs in `node_modules/next/dist/docs/` (see `AGENTS.md`).

## The core rule

Every lesson has a **global version** in the library. A learner gets **their own version**
only when the teacher does one of three things with that learner:

1. starts the lesson (`startLesson`),
2. adapts it (`updateLearnerLessonContent`),
3. assigns homework from it (`assignHomework`).

Browsing never creates one (`resolveLesson` is read-only). Once created, a learner's version
is independent: later global edits don't reach it, and there is no sync or reset.
The UI never says "copy" — it says «Общий материал» and «Версия для Анны».

## A learner's textbooks

In a learner context, textbooks used with the learner come first in the library, most recently used first.
Their cards and the textbook page show progress: finished lessons out of all (`textbookProgress`).
An unfinished lesson shows how far it got: blocks reached out of all (`lessonProgress`), recorded by the live
lesson as the furthest block reached. Cards and lesson rows show it as a filling ring in place of the
«В процессе» icon; the history, the lesson header and the hint on «Продолжить урок» say «В процессе · 2 из 4».
There are no learning paths: nothing is suggested as the next lesson. The learner page only leads back
to a lesson — «Продолжить урок» while one is in progress, otherwise «Последний урок».

## Metadata

Textbooks and standalone lessons share one set of fields: Предмет · Возрастная группа · Уровень (`MaterialMeta`).
«Уровень» takes one or more values, so a textbook can span levels; the library filter finds it by any of them,
and it reads «A2, B1» or, for three or more in a row, «A1–B1» (`levelsLabel`). A textbook needs every field;
a lesson needs only its title.

A lesson has metadata of its own only while it is standalone (`materialMeta`). Inside a textbook the textbook's
applies and the lesson has none, so a textbook never inherits anything from its lessons:

- «Переместить в учебник» drops the lesson's own metadata;
- «Убрать из учебника» and «Сохранить себе» on a textbook lesson give it a copy of the textbook's;
- «Создать копию» keeps whatever the original has.

A collection of lessons at different levels is a folder, not a textbook: lessons in a folder keep their own.
A lesson's page has the same ⋯ menu as its card. For a standalone lesson it starts with «Настройки урока» (title and
metadata), as a textbook's starts with «Настройки учебника»; a lesson inside a textbook has «Переименовать» instead.

## The catalog

The catalog is the «Готовые материалы» half of the library's «Мои материалы / Готовые материалы» switch:
Planeree's textbooks, the same for every teacher, under the library's own search and filters (`/catalog`
only redirects there). «Добавить в библиотеку» gives the teacher an independent copy at the library root
(`addTextbookFromCatalog`): the author stays, and later catalog changes never reach it.
The catalog ignores the learner context. A teacher who opens a catalog textbook from a learner's library
gets `?from=` — a breadcrumb back to the learner and «Открыть для Анны» after adding — and nothing else changes.
Materials by someone else show their author; the library's «Источник» filter appears once there are any.

## Sharing

«Поделиться» shares one folder, textbook or lesson per link. A save link is created on demand
(«Создать ссылку») with a random token (`/shared/s/<token>`) and a save limit — 1 by default, any number,
or «Без ограничений». The share dialog shows how many saved and who; there is no revoke or expiry.
Anything with someone else's material inside has no «Поделиться» at all.

## Deleting

Deleting a textbook, section or lesson is allowed after a warning: learners keep their copies,
history and homework under the title they knew. Deleting a folder never deletes materials:
its contents move to the library root.

## Lessons

A lesson is a list of blocks, and each block holds one thing: a piece of material or one exercise.
Every block shares a frame: an instruction for the learner (optional, shown large), a teacher's note
(collapsed, never shown to the learner) and «Скрыть от ученика». The type decides what's inside:

- material: Текст (light markup: headings, lists, quotes, bold, italic, highlight), Картинки (up to 10, a carousel),
  Видео (embed links or a file, a carousel), Аудио (files, links or the AI voice, plus a transcript the teacher shows or hides);
- exercises: Множественный выбор, Сопоставление, Пропуски (перетащить / вписать / выбрать), Собери предложение,
  Собери текст, Письменный ответ.

Exercises with right answers have «Проверять ответы»: with it on, the learner sees what was right and the correct
answers once they press «Проверить»; with it off, there is no feedback. Visibility and the transcript can be switched
right on the lesson page; neither counts as an adaptation. There are no block banners.

In the editor, a panel on the left lists every type: a click adds the block after the one being edited (or at the end),
dragging puts it anywhere. Blocks move by their handle (drag, or ↑ ↓ from the keyboard), and «+» between blocks inserts
right there. Narrow screens get the same actions as a menu.

Adding a type: its data and rules in `lib/blocks.ts` (an interface and a `blockTypes` entry), its view and editor in
`components/lesson/blocks/` and a line in `registry.tsx`.

### AI

AI is part of the editor rather than a separate tool. In the prototype it is a set of local heuristics (`lib/ai.ts`)
with the inputs and outputs the real model will have:

- «Создать с ИИ»: blocks from a topic or from a pasted text, previewed before they are added;
- helpers inside blocks: options for gaps and questions, extra words for the word bank, splitting a sentence, voicing a transcript;
- «Адаптировать для Анны» → «Проще» / «Сложнее»: rewrites the exercises in the learner's draft; the teacher reviews and saves,
  and changed blocks are marked «Адаптировано для Анны»;
- «Отзыв ИИ» on a written answer: a suggested mark and comments for the teacher.

## Where things are

```
src/lib/
  types.ts        Data model (spec §13)
  blocks.ts       Lesson blocks: types, the type registry, gaps / scramble parsing, checking
  ai.ts           AI helpers (local heuristics in the prototype): generate, adapt, options, feedback
  domain.ts       All product rules as pure functions (AppData in → AppData out)
  meta.ts         Textbook metadata: subject, age group, level options and library filters
  domain.test.ts  Acceptance scenarios 3–7, deletion rules, demo data integrity
  store.ts        Zustand store persisted to localStorage; thin wrapper over domain.ts
  demo-data.ts    Learners, folders, textbooks, lessons and histories (spec §14)
  catalog.ts      The public catalog: Planeree's textbooks, read-only and not persisted
  context.ts      Learner context from `?learner=`, the catalog's `?from=` and link helpers
  learners.ts     Initials, labels, genitive names («для Анны»)
  format.ts       Russian plurals and dates
src/components/
  ui/             UI kit primitives: Button, Menu, Dialog, Badge, SegmentedControl, …
  library/        The one Library component, shared by global and learner contexts
  catalog/        Catalog grid, read-only textbook and lesson previews, «Добавить в библиотеку»
  textbook/       Textbook: creation form, editable header (cover, metadata), flat or sectioned structure
  learner/        Learner workspace and profile: current or last lesson, lesson history
  lesson/         Lesson page, block editor, «Создать с ИИ», homework dialog
  lesson/blocks/  One view and one editor per block type, and the registry that maps types to them
  shared/         What a shared link opens: view and save screens
  live/           Placeholder for the live lesson (another product area)
src/app/          Routes: /prototype, /library, /catalog, /textbook/[id], /lesson/[id], /shared/…, /live
```

Context is part of the URL — `/library?learner=anna`, `/lesson/les_present_simple?learner=anna` —
so refresh and links keep it. No `learner` means the global library.

## Demo walkthrough

| Scenario | Try this |
|---|---|
| Prototype launcher | `/prototype` → «Демо» or «Новый преподаватель» → «Открыть» |
| Global content | «Библиотека» → the «+» tiles at the start of Папки and Материалы, ⋯ menus; open a textbook to manage sections |
| Textbooks | «Добавить материал» → fill the form → the new textbook opens ready to edit. «Добавить раздел» to split it into sections; drag sections and lessons by their handles (or focus a handle and press ↑ ↓) |
| Filters | Предмет · Возрастная группа · Уровень under the search, in the library and in student and group pages. They search every folder; lessons inside textbooks use the textbook's metadata. Business English is B1 and B2: it shows up under either |
| Lesson metadata | «Добавить материал» → «Урок»: title, then subject, age group and levels if you like. On a standalone lesson's page, ⋯ → «Настройки урока», or the pills under the title |
| Learner navigation | Switch Библиотека → Анна → Максим in the top strip |
| Personalized lesson | Анна → English File Elementary → Present Simple → «Адаптировать урок» → add an exercise → save. Open the same lesson for Максим: it isn't there |
| Global edits don't propagate | Библиотека → Present Simple → «Редактировать» → change a block. Анна keeps hers; Максим sees the change |
| History | София → any lesson → «Начать индивидуальный урок» → «Завершить урок» → it appears in «История уроков» |
| Catalog | Анна → «Готовые материалы» → a textbook → «Добавить в библиотеку» → «Открыть для Анны» |
| Sharing | ⋯ on your own textbook → «Поделиться» → «Создать ссылку» |
| Live lesson (not built) | Анна → «Продолжить урок» opens a «пока строится» page; live lessons belong to another product area |
| Homework | Максим → lesson → «Назначить домашку»; the lesson's card gets a homework status. Change status from the badge in the lesson header |
| Student profile | Click a student's name (e.g. Паша, with a picture avatar) → profile panel: email, schedule, balance, notes |
| Groups | Группа B1 → a lesson → «Начать урок с группой». A student's groups are a line in their profile. Ксения → «История уроков»: her own lessons and Группа B1's, marked with the group |

**Reset demo data:** run `localStorage.removeItem("planeree-library")` in the browser console
and reload. Changing the data shape? Bump `STORAGE_VERSION` in `store.ts`; older saved data is
then replaced by fresh demo data.

## Deploy

Vercel detects Next.js automatically; no extra configuration is needed.
Import the Git repository at [vercel.com/new](https://vercel.com/new) and keep the defaults
(build `npm run build`). The `/` → `/library` redirect lives in `next.config.ts`.
