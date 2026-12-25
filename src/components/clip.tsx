import { clipPath } from "@/lib/paths";
import { Icon } from "./icons";

/** A video in a log. Nothing is downloaded until you press play. */
export const Clip = ({ src, label }: { src: string; label: string }) => (
  <video className="photo !bg-black !object-contain" controls playsInline preload="none" poster={src} src={clipPath(src)} aria-label={label} />
);

/** Marks a still picture as a video, in the places where it doesn't play. */
export const PlayBadge = ({ seconds }: { seconds?: number | null }) => seconds ? (
  <span className="pointer-events-none absolute bottom-1 left-1 flex items-center gap-1 rounded-small bg-black/75 px-1.5 text-sm font-semibold leading-6 text-white"><Icon name="play" size={12} />{seconds}s<span className="sr-only"> video</span></span>
) : null;
