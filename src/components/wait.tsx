"use client";
import { useLinkStatus } from "next/link";

/** Put inside a link: a thin line grows along it if the next page takes a moment. */
export function Wait() {
  return useLinkStatus().pending && <span className="wait" role="status" aria-label="Opening" />;
}
