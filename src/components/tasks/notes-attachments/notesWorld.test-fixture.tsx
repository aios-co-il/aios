/** A seeded tenant, task, layout and storage answers for the notes-with-attachments characterization test. */
import { useState } from "react";
import type { TaskAttachment } from "../NotesWithAttachments";

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** Everything the fakes saw, and the seeded answers they give. */
export const out = { log: [] as Array<string>, r: (() => 0) as () => number };

/** The tenant the fake useCurrentTenant returns. */
export const who = { tenantId: "tenant-1" as string | null };

const SEED_FILES: Array<TaskAttachment> = [
  { name: "תמונה.png", path: "tenant-1/task-1/1_a.png", type: "image/png" },
  {
    name: "חוזה.pdf",
    path: "tenant-1/task-1/2_b.pdf",
    type: "application/pdf",
    size: 2_400_000,
  },
  { name: "x.jpg", path: "", type: "image/jpeg", size: 500 },
  { name: "notes.txt", path: "tenant-1/task-1/3_c.txt", type: "", size: 0 },
];

export type NotesProps = Record<string, unknown>;

/** The seeded props for one run (besides value and attachments). */
export function seededProps(r: () => number): NotesProps {
  who.tenantId = r() < 0.1 ? null : "tenant-1";
  return {
    taskId: pick(r, [undefined, "task-1", "task-1"]),
    variant: pick(r, [undefined, "stacked", "cubes", "notes", "files"]),
    placeholder: pick(r, [undefined, "כתבו כאן"]),
    rows: pick(r, [undefined, 3]),
    notesTitle: pick(r, [undefined, "סיכום"]),
    notesFooter: r() < 0.4 ? <span>עדכונים</span> : undefined,
    thumbSize: pick(r, [undefined, "sm", "lg"]),
    notesWrapperClassName: pick(r, [undefined, "extra"]),
    fillHeight: pick(r, [undefined, true, false]),
    notesLayout: pick(r, [undefined, "notes-first", "updates-first"]),
  };
}

/** The seeded starting attachments. */
export function seededAttachments(r: () => number): Array<TaskAttachment> {
  return SEED_FILES.filter(() => r() < 0.4);
}

/** The fake storage bucket: logs each call and answers from the seeded stream. */
export function fakeBucket(bucket: string) {
  return {
    async upload(path: string, file: File, options: unknown) {
      out.log.push(
        `upload ${bucket} ${path} ${file.name} ${JSON.stringify(options)}`,
      );
      return { error: out.r() < 0.15 ? { message: "denied" } : null };
    },
    async remove(paths: Array<string>) {
      out.log.push(`remove ${bucket} ${JSON.stringify(paths)}`);
      return { error: null };
    },
    async createSignedUrl(path: string, ttl: number) {
      out.log.push(`sign ${bucket} ${path} ${ttl}`);
      return {
        data: out.r() < 0.2 ? null : { signedUrl: `https://signed/${path}` },
      };
    },
  };
}

/** Holds notes and attachments like the task form does, logging every change. */
export function Harness(props: {
  initial: Array<TaskAttachment>;
  rest: NotesProps;
  Notes: (p: Record<string, unknown>) => JSX.Element;
}) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState(props.initial);
  const { Notes } = props;
  return (
    <Notes
      {...props.rest}
      value={value}
      onChange={(v: string) => {
        out.log.push(`notes ${v}`);
        setValue(v);
      }}
      attachments={attachments}
      onAttachmentsChange={(a: Array<TaskAttachment>) => {
        out.log.push(`attachments ${JSON.stringify(a)}`);
        setAttachments(a);
      }}
    />
  );
}
