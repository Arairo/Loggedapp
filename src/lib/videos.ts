import { ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, Output, Quality } from "mediabunny";
import { toDay } from "./dates";
import type { ReadyPhoto } from "./photos";

export const MAX_SECONDS = 30;

const still = async (sink: CanvasSink, at: number, quality: number) => {
  const canvas = (await sink.getCanvas(at))?.canvas as HTMLCanvasElement | undefined;
  if (!canvas) throw new Error("No picture");
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
  if (!blob) throw new Error("No picture");
  return { blob, width: canvas.width, height: canvas.height };
};

/**
 * Makes a phone video small enough to keep, on the phone itself: the first 30 seconds, 720p, about 6 MB.
 * It is always made again from its pictures and sound, so the location a phone hides in it never leaves the phone.
 */
export async function prepareVideo(file: File, progress?: (part: number) => void): Promise<ReadyPhoto> {
  if (typeof VideoEncoder === "undefined") throw new Error("old browser");
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error("unreadable");
    const start = Math.max(0, await track.getFirstTimestamp());
    const length = (await track.computeDuration()) - start;
    const kept = Math.min(length, MAX_SECONDS);
    if (!(kept > 0)) throw new Error("empty");

    const { displayWidth: w, displayHeight: h } = track;
    const fit = (short: number) => { const s = Math.min(1, short / Math.min(w, h)); return { width: 2 * Math.round((w * s) / 2), height: 2 * Math.round((h * s) / 2), fit: "fill" as const }; };
    const rate = (await track.computePacketStats(60)).averagePacketRate;

    const target = new BufferTarget();
    const work = await Conversion.init({
      input, output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }), tracks: "primary", trim: { start, end: start + kept }, showWarnings: false,
      video: { ...fit(720), codec: "avc", quality: new Quality({ bitrate: 1_400_000 }), forceTranscode: true, allowTransformationMetadata: false, ...(rate > 31 ? { frameRate: 30 } : {}) },
      tags: {}, // nothing hidden is carried over
    });
    if (!work.isValid || !work.utilizedTracks.some((t) => t.type === "video")) throw new Error("unreadable");
    work.onProgress = (part) => progress?.(part);
    await work.execute();

    // The still picture is taken a moment in, because the first one is often a blur.
    const at = start + Math.min(1, kept / 2);
    const big = await still(new CanvasSink(track, fit(960)), at, 0.82);
    const small = await still(new CanvasSink(track, fit(420)), at, 0.75);
    const made = (await input.getMetadataTags()).creationTime;
    const day = made && made.getFullYear() > 2000 && +made < Date.now() + 864e5 ? toDay(made) : null;
    return {
      id: crypto.randomUUID(), day, big: big.blob, small: small.blob, width: big.width, height: big.height, preview: URL.createObjectURL(small.blob),
      clip: new Blob([target.buffer!], { type: "video/mp4" }), seconds: Math.max(1, Math.round(kept)), cut: length > MAX_SECONDS + 0.5,
    };
  } finally { input.dispose(); }
}
