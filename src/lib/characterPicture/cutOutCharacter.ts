import { toast } from "sonner";
import {
  clearFlatBackground,
  type BackgroundResult,
} from "./clearFlatBackground";

/** Longest side of the stored picture: the size of the built-in characters. */
const MAX_SIDE = 1536;

/**
 * The picture to store for a character: a flat background becomes see-through, so the
 * character stands on the app's own surface. Any other background stays, and the user is told.
 */
export async function cutOutCharacter(file: File): Promise<File> {
  try {
    const { canvas, result } = await clearedCanvas(file);
    if (result === "kept") {
      toast.warning(
        "לתמונה יש רקע שאי אפשר להסיר אוטומטית, והיא תוצג איתו. עדיף להעלות PNG עם רקע שקוף",
      );
    }
    return result === "cleared" ? await canvasFile(canvas, file.name) : file;
  } catch (error) {
    // The upload still checks the file itself; only the cut-out is lost.
    console.warn("character picture cut-out failed", error);
    return file;
  }
}

async function clearedCanvas(
  file: File,
): Promise<{ canvas: HTMLCanvasElement; result: BackgroundResult }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("no 2d canvas");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const result = clearFlatBackground(pixels);
  context.putImageData(pixels, 0, 0);
  return { canvas, result };
}

/** WebP keeps the file small; a browser that cannot write it (Safari) gives PNG. */
function canvasFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], name, { type: blob.type }))
          : reject(new Error("canvas gave no picture")),
      "image/webp",
      0.92,
    ),
  );
}
