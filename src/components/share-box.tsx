"use client";
import { useState, useTransition } from "react";
import { shareProject, stopSharing, type Result } from "@/app/projects/actions";
import { ConfirmButton } from "./confirm-button";

export function ShareBox({ project, slug, outOfDate, named }: { project: string; slug: string | null; outOfDate: boolean; named: boolean }) {
  const [message, setMessage] = useState<Result>(null);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const share = () => start(async () => setMessage(await shareProject(project)));
  const path = `/p/${slug}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + path);
      setCopied(true);
    } catch {
      setMessage("Copying is blocked here. Open the page and copy its address instead.");
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      {slug ? (
        <>
          <p>{outOfDate ? "You've made changes since you shared this. People still see the older version." : "Anyone with the link can see this project."}</p>
          <div className="flex flex-wrap gap-2">
            {outOfDate && <button className="btn btn-main" disabled={busy} onClick={share}>{busy ? "Updating" : "Update shared page"}</button>}
            <button className="btn" onClick={copy}>{copied ? "Link copied" : "Copy link"}</button>
            <a className="btn" href={path} target="_blank" rel="noreferrer">Open shared page</a>
          </div>
          <ConfirmButton label="Stop sharing" question="Stop sharing? The link stops working and the public photos are deleted." action={() => stopSharing(project)} />
        </>
      ) : (
        <>
          <p>Only you can see this project.</p>
          <button className="btn btn-main" disabled={busy} onClick={share}>{busy ? "Sharing" : "Share project"}</button>
          <p className="text-sm text-soft">Check first that it&rsquo;s yours to show. Company or sponsor work may not be.</p>
        </>
      )}
      {!named && <p>Shared pages don&rsquo;t show who made them until you <a className="link" href="/account">add your name</a>.</p>}
      {message && <p role="alert" className="font-medium text-fault">{message}</p>}
    </div>
  );
}
