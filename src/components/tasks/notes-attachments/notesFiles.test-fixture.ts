/** Seeded files to attach: sizes around the 10 MB limit and names that need sanitizing. */
import { pick } from "./notesWorld.test-fixture";

type R = () => number;

/** A file of `size` bytes without allocating them. */
function sized(name: string, type: string, size: number): File {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

/** One to three seeded files: images, documents, an oversized one, odd names. */
export function files(r: R): Array<File> {
  const choices = [
    () => sized("צילום מסך.png", "image/png", 2048),
    () => sized("report.final.PDF", "application/pdf", 300_000),
    () => sized("big video.mp4", "video/mp4", 11 * 1024 * 1024),
    () => sized(".env", "", 10),
    () => sized("photo.heic", "", 5000),
    () => sized("", "application/pdf", 10_400_000),
    () => sized(`${"a".repeat(45)}-${"b".repeat(10)}.Docx`, "", 1_048_576),
  ];
  return Array.from({ length: 1 + Math.floor(r() * 3) }, () =>
    pick(r, choices)(),
  );
}
