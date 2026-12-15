/** A seeded document, recipients and starting fields for the field placer's characterization test. */
import { useCallback, useState } from "react";
import {
  type DocumentField,
  SIGNATURE_FIELD_OPTIONS,
} from "../signatureFieldTypes";
import type { SignatureMediaKind } from "../signatureDocumentMedia";
import { viewer } from "./placerStubs.test-fixture";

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

export type World = {
  fileUrl: string;
  mediaKind?: SignatureMediaKind | null;
  forcePdf?: boolean;
  fullScreen?: boolean;
  recipients: Array<{ index: number; name: string; color: string }>;
  fields: Array<DocumentField>;
  frozen: boolean;
  stable: boolean;
};

const TYPES = SIGNATURE_FIELD_OPTIONS.map((o) => o.type);

/** One starting field, sometimes on a missing or out-of-range page. */
function seededField(r: () => number, i: number): DocumentField {
  const width = 2 + Math.floor(r() * 40);
  const height = 1 + Math.floor(r() * 15);
  const page = pick(r, [undefined, 1, 1, 2, 3, 5]);
  return {
    id: `seed-${i}`,
    type: pick(r, TYPES),
    label: pick(r, ["", "שם", "L"]),
    position: {
      x: Math.floor(r() * (100 - width)),
      y: Math.floor(r() * (100 - height)),
      width,
      height,
      page: page as number,
    },
    required: pick(r, [true, false, undefined]),
    autofill: pick(r, ["none", "full_name", "company_name", undefined]),
    recipient_index: pick(r, [0, 1, 2, 4, undefined]),
  };
}

/** The seeded world for one run; also sets the stub viewer's page count. */
export function seededWorld(r: () => number): World {
  viewer.pages = pick(r, [1, 2, 3, 4]);
  viewer.height = pick(r, [0, 300, 900]);
  const recipientIndexes = pick(r, [[], [0], [0, 1], [0, 1, 2], [0, 2, 5]]);
  return {
    fileUrl: pick(r, ["doc.pdf", "scan.png", "signed?token=1", ""]),
    mediaKind: pick(r, [undefined, null, "pdf", "image", "other"] as const),
    forcePdf: pick(r, [undefined, true, false]),
    fullScreen: pick(r, [undefined, true, false]),
    recipients: recipientIndexes.map((index) => ({
      index,
      name: `חותם ${index}`,
      color: pick(r, ["#111111", "#222222", "#333333"]),
    })),
    fields: Array.from({ length: Math.floor(r() * 5) }, (_, i) =>
      seededField(r, i),
    ),
    frozen: r() < 0.1,
    stable: r() < 0.7,
  };
}

type PlacerProps = {
  fileUrl: string;
  mediaKind?: SignatureMediaKind | null;
  forcePdf?: boolean;
  recipients: World["recipients"];
  fields: Array<DocumentField>;
  onFieldsChange: (fields: Array<DocumentField>) => void;
  fullScreen?: boolean;
};

/** Holds the fields like the dialogs do, and logs every change the placer asks for. */
export function Harness(props: {
  world: World;
  log: Array<string>;
  Placer: (p: PlacerProps) => JSX.Element;
}) {
  const { world, log, Placer } = props;
  const [fields, setFields] = useState(world.fields);
  const record = (next: Array<DocumentField>) => {
    log.push(JSON.stringify(next));
    if (!world.frozen) {
      setFields(next);
    }
  };
  const stableRecord = useCallback(record, [world, log]);
  return (
    <Placer
      fileUrl={world.fileUrl}
      mediaKind={world.mediaKind}
      forcePdf={world.forcePdf}
      fullScreen={world.fullScreen}
      recipients={world.recipients}
      fields={fields}
      onFieldsChange={world.stable ? stableRecord : record}
    />
  );
}
