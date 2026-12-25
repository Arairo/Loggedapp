"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { shareProject, stopSharing, type Result } from "@/app/projects/actions";
import { ConfirmButton } from "./confirm-button";
import { tried } from "./saved";
import { Sheet } from "./sheet";

type Props = { project: string; title: string; slug: string | null; outOfDate: boolean; hidden: number; name: string };

export function ShareButton({ project, title, slug, outOfDate, hidden, name }: Props) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<Result>(null);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const share = () => start(async () => { setCopied(false); setMessage(await tried(() => shareProject(project), "Not shared yet. Check your connection and try again.")); });
  const path = `/p/${slug}`;
  const close = () => { setOpen(false); setCopied(false); setMessage(null); };

  async function send() {
    const url = location.origin + path;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage("Copying is blocked here. Open the page and copy its address instead.");
    }
  }

  return (
    <>
      <button className="act" onClick={() => setOpen(true)}>Share</button>
      {open && (
        <Sheet title={slug ? "This project is shared" : `Share ${title}`} onClose={close}>
          <p className="mt-1 text-[1.0625rem]">{!slug
            ? "Anyone with the link can read it, no account needed. Only this project shows, never the others."
            : outOfDate ? "You changed something since you shared it. People still see the older version." : "Anyone with the link can read it. Later changes stay private until you update it."}</p>
          <div className="rows mt-3">
            <Row title={slug ? "What people see now" : "See it as they will"} hint={slug ? "Opens the shared page" : "Check it before you send it"}>
              {slug ? <a className="act" href={path} target="_blank" rel="noreferrer">Open</a> : <Link className="act" href={`/projects/${project}/preview`}>Look</Link>}
            </Row>
            {hidden > 0 && <Row title={`${hidden} ${hidden === 1 ? "entry stays" : "entries stay"} hidden`} hint="Marked Only me" />}
            <Row title={name ? "Your name on the page" : "No name on the page yet"} hint={name || "People won't know who built it"}><Link className="act" href="/account">{name ? "Change" : "Add"}</Link></Row>
          </div>
          <div className="mt-5 grid gap-2.5">
            {(!slug || outOfDate) && <button className="btn btn-main btn-big" disabled={busy} onClick={share}>{busy ? "Working" : slug ? "Update the shared page" : "Make the link"}</button>}
            {slug && <button className={outOfDate ? "btn" : "btn btn-main btn-big"} onClick={send}>{copied ? "Link copied" : "Send the link"}</button>}
          </div>
          {message && <p role="alert" className="mt-3 font-semibold text-fault">{message}</p>}
          {slug
            ? <div className="mt-2"><ConfirmButton label="Stop sharing" question="Stop sharing? The link stops working and the public photos are deleted." action={() => stopSharing(project)} /></div>
            : <p className="small mt-3.5 text-center">You can stop sharing at any time. Check first that it&rsquo;s yours to show.</p>}
        </Sheet>
      )}
    </>
  );
}

function Row({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) {
  return <div className="flex min-h-16 items-center justify-between gap-3 py-1.5"><span className="leading-tight"><span className="block font-semibold">{title}</span><span className="small">{hint}</span></span>{children}</div>;
}
