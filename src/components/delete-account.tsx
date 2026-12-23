"use client";
import { useState, useTransition } from "react";
import { deleteAccount, type Result } from "@/app/projects/actions";
import { Sheet } from "./sheet";

/** Your own projects always go. What you added to a teammate's project is your choice. */
export function DeleteAccount({ joined }: { joined: boolean }) {
  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  return (
    <>
      <button type="button" className="act !text-fault" onClick={() => setOpen(true)}>Delete account</button>
      {open && (
        <Sheet title="Delete your account?" onClose={() => setOpen(false)}>
          <p className="mt-1">This deletes your account, every project you own, and every photo in them. Shared links stop working. It can&rsquo;t be undone.</p>
          {joined && (
            <fieldset className="mt-4">
              <legend className="font-semibold">What you added to other people&rsquo;s projects</legend>
              <div className="rows mt-2">
                {([[false, "Leave it with the team", "Your name comes off it"], [true, "Delete that too", "Your entries and photos leave their logs"]] as const).map(([value, name, hint]) => (
                  <label key={name} className="flex items-center justify-between gap-4 py-3 leading-tight"><span><span className="block font-semibold">{name}</span><span className="small">{hint}</span></span><input type="radio" name="team" className="size-6 flex-none accent-mat" checked={team === value} onChange={() => setTeam(value)} /></label>
                ))}
              </div>
              <p className="small mt-2">Pages a team already shared keep a copy until the owner updates them.</p>
            </fieldset>
          )}
          <div className="mt-5 grid gap-2.5">
            <button className="btn btn-big !border-fault !bg-fault !text-on" disabled={busy} onClick={() => start(async () => setError((await deleteAccount(team)) ?? null))}>{busy ? "Deleting" : "Delete everything"}</button>
            <button className="btn" onClick={() => setOpen(false)}>Keep my account</button>
          </div>
          {error && <p role="alert" className="mt-3 font-semibold text-fault">{error}</p>}
        </Sheet>
      )}
    </>
  );
}
