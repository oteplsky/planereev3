"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, ImagePlus, Link2, Pause, Play, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { blockId, type AudioBlock, type AudioTrack, type ImageBlock, type TextBlock, type VideoBlock } from "@/lib/blocks";
import { RichText, RichTextEditor } from "./RichText";
import { AiButton, areaClass, Carousel, inputClass, move, readFile, readImage, RowControls, UploadButton, useAi } from "./shared";
import type { EditorProps, ViewProps } from "./types";

// ───────────────────────── Text ─────────────────────────

export function TextView({ block }: ViewProps<TextBlock>) {
  return block.text.trim() ? <RichText text={block.text} /> : null;
}

export function TextEditor({ block, onChange }: EditorProps<TextBlock>) {
  return <RichTextEditor value={block.text} onChange={(text) => onChange({ ...block, text })} />;
}

// ───────────────────────── Images ─────────────────────────

export function ImageView({ block }: ViewProps<ImageBlock>) {
  return (
    <Carousel
      items={block.images}
      label="Картинки"
      render={(img) => (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded data URLs and links, not static assets
        <img src={img.src} alt={img.name} className="mx-auto max-h-[420px] w-full rounded-md bg-light object-contain" />
      )}
    />
  );
}

const MAX_IMAGES = 10;

export function ImageEditor({ block, onChange }: EditorProps<ImageBlock>) {
  const [link, setLink] = useState("");
  const add = (items: { src: string; name: string }[]) =>
    onChange({ ...block, images: [...block.images, ...items.map((i) => ({ id: blockId("img"), ...i }))].slice(0, MAX_IMAGES) });

  return (
    <div className="flex flex-col gap-3">
      {block.images.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
          {block.images.map((img, i) => (
            <li key={img.id} className="relative overflow-hidden rounded-sm border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element -- uploaded data URLs and links */}
              <img src={img.src} alt={img.name} className="aspect-[3/2] w-full bg-light object-cover" />
              <div className="absolute top-1 right-1 rounded-sm bg-surface/90">
                <RowControls
                  index={i}
                  count={block.images.length}
                  label={img.name}
                  onRemove={() => onChange({ ...block, images: block.images.filter((x) => x.id !== img.id) })}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {block.images.length < MAX_IMAGES && (
        <div className="flex flex-wrap items-center gap-2">
          <UploadButton
            accept="image/jpeg,image/png,image/gif"
            multiple
            onFiles={async (files) => {
              const read = await Promise.all(files.map(async (f) => ({ src: await readImage(f), name: f.name })));
              add(read.filter((r): r is { src: string; name: string } => !!r.src));
            }}
          >
            <ImagePlus size={16} strokeWidth={1.75} aria-hidden />
            Загрузить
          </UploadButton>
          <LinkInput value={link} onChange={setLink} placeholder="Ссылка на картинку" onSubmit={() => {
            add([{ src: link.trim(), name: link.trim().split("/").pop() || "Картинка" }]);
            setLink("");
          }} />
        </div>
      )}
    </div>
  );
}

function LinkInput({ value, onChange, onSubmit, placeholder }: { value: string; onChange: (v: string) => void; onSubmit: () => void; placeholder: string }) {
  return (
    <form
      className="flex min-w-60 flex-1 gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSubmit();
      }}
    >
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputClass} h-8`} />
      <Button type="submit" size="sm" icon={<Link2 size={16} strokeWidth={1.75} aria-hidden />} disabled={!value.trim()}>
        Добавить
      </Button>
    </form>
  );
}

// ───────────────────────── Video ─────────────────────────

/** Turns a share link into an embeddable one where the service allows it. */
export function embedUrl(src: string): string | null {
  if (src.startsWith("data:video")) return null;
  const yt = src.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vk = src.match(/vk(?:video\.ru|\.com)\/video(-?\d+)_(\d+)/);
  if (vk) return `https://vk.com/video_ext.php?oid=${vk[1]}&id=${vk[2]}`;
  const drive = src.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (drive) return `https://drive.google.com/file/d/${drive[1]}/preview`;
  if (/embed|video_ext|preview|player/.test(src)) return src;
  return null;
}

export function VideoView({ block }: ViewProps<VideoBlock>) {
  return (
    <Carousel
      items={block.videos}
      label="Видео"
      render={(v) => {
        const embed = embedUrl(v.src);
        if (embed) return <iframe src={embed} title={v.name} allowFullScreen className="aspect-video w-full rounded-md bg-neutral-900" />;
        if (v.src.startsWith("data:video")) return <video src={v.src} controls className="aspect-video w-full rounded-md bg-neutral-900" />;
        return (
          <a href={v.src} target="_blank" rel="noreferrer" className="flex aspect-video items-center justify-center gap-2 rounded-md bg-light font-semibold text-action">
            <Play size={20} strokeWidth={2} aria-hidden />
            {v.name}
          </a>
        );
      }}
    />
  );
}

export function VideoEditor({ block, onChange }: EditorProps<VideoBlock>) {
  const [link, setLink] = useState("");
  const add = (src: string, name: string) => onChange({ ...block, videos: [...block.videos, { id: blockId("vid"), src, name }] });
  return (
    <div className="flex flex-col gap-3">
      {block.videos.map((v, i) => (
        <div key={v.id} className="flex items-center gap-2 rounded-sm border border-line px-3 py-1.5">
          <Play size={16} strokeWidth={1.75} className="shrink-0 text-ink-secondary" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{v.name}</span>
          <RowControls
            index={i}
            count={block.videos.length}
            label={v.name}
            onMove={(from, to) => onChange({ ...block, videos: move(block.videos, from, to) })}
            onRemove={() => onChange({ ...block, videos: block.videos.filter((x) => x.id !== v.id) })}
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <LinkInput value={link} onChange={setLink} placeholder="YouTube, VK Видео, Google Drive…" onSubmit={() => {
          add(link.trim(), link.trim());
          setLink("");
        }} />
        <UploadButton
          accept="video/*"
          onFiles={async ([file]) => {
            const src = file && (await readFile(file));
            if (src) add(src, file.name);
          }}
        >
          <Upload size={16} strokeWidth={1.75} aria-hidden />
          Загрузить
        </UploadButton>
      </div>
    </div>
  );
}

// ───────────────────────── Audio ─────────────────────────

/** Reads the transcript aloud with the browser's voice: the AI voice of the prototype. */
function VoicePlayer({ text, name }: { text: string; name: string }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const toggle = () => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (playing) {
      synth.cancel();
      setPlaying(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = /[а-яё]/i.test(text) ? "ru-RU" : "en-GB";
    utterance.rate = 0.92;
    utterance.onend = () => setPlaying(false);
    synth.cancel();
    synth.speak(utterance);
    setPlaying(true);
  };

  return (
    <div className="flex items-center gap-3 rounded-full bg-light py-1.5 pr-4 pl-1.5">
      <button
        type="button"
        onClick={toggle}
        disabled={!text.trim()}
        aria-label={playing ? "Пауза" : "Слушать"}
        className="grid size-9 place-items-center rounded-full bg-action text-white transition-colors hover:bg-action-hover disabled:opacity-40"
      >
        {playing ? <Pause size={16} strokeWidth={2.5} /> : <Play size={16} strokeWidth={2.5} className="translate-x-px" />}
      </button>
      <span className="flex items-center gap-1.5 font-semibold">
        <Sparkles size={14} strokeWidth={2} className="text-violet" aria-hidden />
        {name}
      </span>
      {playing && <span aria-hidden className="ml-auto flex h-4 items-end gap-0.5">{[0, 1, 2, 3].map((n) => <span key={n} className="w-1 animate-pulse rounded-full bg-action" style={{ height: `${40 + ((n * 37) % 60)}%`, animationDelay: `${n * 120}ms` }} />)}</span>}
    </div>
  );
}

function Track({ track, transcript }: { track: AudioTrack; transcript: string }) {
  if (track.kind === "voice") return <VoicePlayer text={transcript} name={track.name} />;
  return (
    <div>
      <p className="mb-1 text-caption text-ink-secondary">{track.name}</p>
      <audio src={track.src} controls className="w-full" />
    </div>
  );
}

export function AudioView({ block, onChange }: ViewProps<AudioBlock>) {
  return (
    <div className="flex flex-col gap-3">
      {block.tracks.map((t) => <Track key={t.id} track={t} transcript={block.transcript} />)}
      {block.transcript.trim() && (
        <div className={`rounded-sm border border-dashed p-3 ${block.transcriptShown ? "border-line bg-surface" : "border-line-strong bg-light"}`}>
          <div className="flex items-center gap-2 text-caption font-semibold text-ink-secondary">
            Транскрипт
            {onChange && (
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                aria-pressed={block.transcriptShown}
                icon={block.transcriptShown ? <Eye size={16} strokeWidth={1.75} aria-hidden /> : <EyeOff size={16} strokeWidth={1.75} aria-hidden />}
                onClick={() => onChange({ ...block, transcriptShown: !block.transcriptShown })}
              >
                {block.transcriptShown ? "Виден ученику" : "Скрыт от ученика"}
              </Button>
            )}
          </div>
          <p className={`mt-1 whitespace-pre-wrap ${block.transcriptShown ? "" : "text-ink-secondary"}`}>{block.transcript}</p>
        </div>
      )}
    </div>
  );
}

export function AudioEditor({ block, onChange }: EditorProps<AudioBlock>) {
  const [link, setLink] = useState("");
  const add = (track: Omit<AudioTrack, "id">) => onChange({ ...block, tracks: [...block.tracks, { id: blockId("trk"), ...track }] });
  const hasVoice = block.tracks.some((t) => t.kind === "voice");
  const ai = useAi();

  return (
    <div className="flex flex-col gap-3">
      {block.tracks.map((t, i) => (
        <div key={t.id} className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><Track track={t} transcript={block.transcript} /></div>
          <RowControls
            index={i}
            count={block.tracks.length}
            label={t.name}
            onMove={(from, to) => onChange({ ...block, tracks: move(block.tracks, from, to) })}
            onRemove={() => onChange({ ...block, tracks: block.tracks.filter((x) => x.id !== t.id) })}
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <UploadButton
          accept="audio/mpeg,audio/mp3,audio/*"
          onFiles={async ([file]) => {
            const src = file && (await readFile(file));
            if (src) add({ kind: "file", src, name: file.name });
          }}
        >
          <Upload size={16} strokeWidth={1.75} aria-hidden />
          MP3
        </UploadButton>
        <LinkInput value={link} onChange={setLink} placeholder="Google Drive, Яндекс Диск…" onSubmit={() => {
          add({ kind: "link", src: link.trim(), name: link.trim() });
          setLink("");
        }} />
      </div>
      <label className="block">
        <span className="mb-1.5 flex items-center gap-2 text-caption font-semibold text-ink-secondary">
          Транскрипт
          {!hasVoice && (
            <AiButton
              busy={ai.busy}
              disabled={!block.transcript.trim()}
              className="ml-auto"
              onClick={(e) => {
                e.preventDefault();
                ai.run(() => add({ kind: "voice", src: "", name: "Озвучка ИИ" }));
              }}
            >
              Озвучить
            </AiButton>
          )}
        </span>
        <textarea
          value={block.transcript}
          onChange={(e) => onChange({ ...block, transcript: e.target.value })}
          rows={3}
          className={areaClass}
        />
      </label>
    </div>
  );
}
