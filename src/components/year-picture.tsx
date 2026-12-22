"use client";
import { useState } from "react";

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** Draws the year as one picture on your own device, ready to post. */
export function YearPicture({ year, sentence, photos }: { year: string; sentence: string; photos: { src: string; name: string }[] }) {
  const [state, setState] = useState("Save as a picture");
  async function save() {
    setState("Drawing");
    try {
      const W = 1080, H = 1350, pad = 64, gap = 16;
      const canvas = document.createElement("canvas");
      canvas.width = W; canvas.height = H;
      const c = canvas.getContext("2d")!;
      const font = (weight: number, size: number) => `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
      await Promise.all([document.fonts.load(font(800, 200)), document.fonts.load(font(500, 44))]);
      c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#17211d"; c.font = font(800, 210); c.letterSpacing = "-10px"; c.fillText(year, pad - 8, 214);
      c.letterSpacing = "0px"; c.font = font(500, 44);
      let line = "", y = 296;
      for (const word of sentence.split(" ")) {
        if (c.measureText(`${line} ${word}`).width > W - pad * 2) { c.fillText(line, pad, y); y += 56; line = word; } else line = line ? `${line} ${word}` : word;
      }
      c.fillText(line, pad, y);
      const top = y + 48, across = photos.length > 2 ? 2 : 1, down = Math.max(1, Math.ceil(photos.length / across));
      const w = (W - pad * 2 - gap * (across - 1)) / across, h = (H - top - 104 - gap * (down - 1)) / down;
      for (const [i, p] of photos.entries()) {
        const img = await load(p.src), wide = across > 1 && photos.length % 2 && i === photos.length - 1 ? W - pad * 2 : w;
        const s = Math.max(wide / img.width, h / img.height), sw = wide / s, sh = h / s;
        c.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, pad + (i % across) * (w + gap), top + Math.floor(i / across) * (h + gap), wide, h);
      }
      c.fillStyle = "#56635d"; c.font = font(500, 32); c.fillText("Kept with Logged", pad, H - 44);
      const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error())), "image/png"));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `logged-${year}.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      setState("Saved. Save it again");
    } catch { setState("Couldn't draw it. Try again"); }
  }
  return <button className="act" disabled={state === "Drawing"} onClick={() => void save()}>{state}</button>;
}
