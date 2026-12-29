import Compressor from "compressorjs";
import exifr from "exifr";
import { guessDay, toDay } from "./dates";

export type ReadyPhoto = { id: string; day: string | null; /** The day came from the file, not from the camera. */ guess?: boolean; big: Blob; small: Blob; width: number; height: number; preview: string; clip?: Blob; seconds?: number; cut?: boolean };

async function readDay(file: File) {
  try {
    const tags = await exifr.parse(file, ["DateTimeOriginal", "CreateDate"]);
    const taken = tags?.DateTimeOriginal ?? tags?.CreateDate;
    return taken instanceof Date && !Number.isNaN(+taken) && toDay(taken) <= toDay(new Date()) ? toDay(taken) : null;
  } catch {
    return null;
  }
}

const shrink = (file: File, size: number, quality: number) =>
  new Promise<Blob>((success, error) => {
    new Compressor(file, {
      maxWidth: size, maxHeight: size, quality, mimeType: "image/jpeg", convertSize: 0,
      // Always redraw. Otherwise a small photo could be kept as it was, location included.
      strict: false, retainExif: false,
      success, error,
    });
  });

export async function preparePhoto(file: File): Promise<ReadyPhoto> {
  const day = await readDay(file); // before redrawing, which removes it along with the location
  const big = await shrink(file, 1600, 0.82);
  const small = await shrink(file, 560, 0.75);
  const size = await createImageBitmap(big);
  return { id: crypto.randomUUID(), day, big, small, width: size.width, height: size.height, preview: URL.createObjectURL(small) };
}

/** A photo or a video, whichever it is. */
export async function prepareFile(file: File, progress?: (part: number) => void) {
  const ready = await (file.type.startsWith("video/") ? (await import("./videos")).prepareVideo(file, progress) : preparePhoto(file));
  if (ready.day) return ready;
  const day = guessDay(file);
  return day ? { ...ready, day, guess: true } : ready;
}
export const cantOpen = (file: File) => !file.type.startsWith("video/") ? "That photo couldn't be opened. Use JPEG, PNG or WebP."
  : typeof VideoEncoder === "undefined" ? "This browser can't get videos ready. Update it, or use Chrome." : "That video couldn't be opened. Try another one, or put it on YouTube and add the link under Parts and links.";
