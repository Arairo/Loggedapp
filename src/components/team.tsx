"use client";
import { useState, useTransition } from "react";
import { createInvite, handOver, leaveProject, removeMember, stopInvites, type Result } from "@/app/projects/actions";
import type { Person, Team } from "@/lib/types";
import { ConfirmButton } from "./confirm-button";
import { tried } from "./saved";
import { Sheet } from "./sheet";

/** Invite means build it together. Share, beside it, means show it. */
export function TeamButton({ project, title, team }: { project: string; title: string; team: Team }) {
  const [open, setOpen] = useState(false);
  const here = team.people.filter((p) => p.role !== "left");
  if (!team.ready || (!team.mine && !here.length)) return null;
  return (
    <>
      <button className="act px-1" onClick={() => setOpen(true)}>{here.length > 1 ? "Team" : "Invite"}</button>
      {open && <TeamSheet project={project} title={title} team={team} here={here} onClose={() => setOpen(false)} />}
    </>
  );
}

function TeamSheet({ project, title, team, here, onClose }: { project: string; title: string; team: Team; here: Person[]; onClose: () => void }) {
  const [managing, setManaging] = useState<string | null>(null);
  const alone = here.length < 2;
  const name = (p: Person) => p.name || "No name yet";
  return (
    <Sheet title={alone ? "Build it together" : "Team"} onClose={onClose}>
      {alone && <p className="mt-1">It&rsquo;s just you so far. Invite the people you&rsquo;re building with. They can add photos and notes, tick off steps, and change the plan and parts.</p>}
      {!alone && (
        <ul className="rows mt-3">
          {here.map((p) => (
            <li key={p.user_id} className="py-1.5">
              <div className="flex min-h-12 items-center justify-between gap-3">
                <span className="min-w-0 leading-tight"><span className="block break-words font-semibold">{name(p)}{p.user_id === team.me && " (you)"}</span>{p.role === "owner" && <span className="small">Owner</span>}</span>
                {team.mine && p.user_id !== team.me && <button className="act" aria-expanded={managing === p.user_id} onClick={() => setManaging(managing === p.user_id ? null : p.user_id)}>Change<span className="sr-only"> {name(p)}</span></button>}
              </div>
              {managing === p.user_id && (
                <div className="flex flex-wrap items-start justify-between gap-x-4 pb-1">
                  <ConfirmButton plain label="Make owner" question={`Make ${name(p)} the owner? They decide who joins and what is shared, and they can delete it. Only they can hand it back. You stay in the team.`} action={() => handOver(project, p.user_id)} />
                  <ConfirmButton label="Remove" question={`Remove ${name(p)}? Their entries stay. Any invite links stop working too.`} action={() => removeMember(project, p.user_id)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {team.mine ? <Invite project={project} title={title} /> : (
        <div className="mt-4">
          <p className="small">Only the owner can invite people, or share this project with a public link.</p>
          <ConfirmButton label="Leave this project" question="Leave? What you added stays with the team, with your name on it. You can delete your entries first if you'd rather." action={() => leaveProject(project)} />
        </div>
      )}
    </Sheet>
  );
}

function Invite({ project, title }: { project: string; title: string }) {
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();

  const send = () => start(async () => {
    setError(null); setMessage("");
    let url = link;
    if (!url) {
      const problem = await tried(async () => {
        const made = await createInvite(project);
        if ("error" in made) return made.error;
        url = `${location.origin}/join/${made.token}`;
      }, "The link wasn't made. Check your connection and try again.");
      if (problem) return setError(problem);
      setLink(url);
    }
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ text: `Join ${title} on Logged, so we all keep it in one place:`, url });
      await navigator.clipboard.writeText(url);
      setMessage("Link copied. Paste it in your group chat.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage("Your link is ready. Copy it from here.");
    }
  });
  return (
    <div className="mt-4 grid gap-2.5">
      <button className="btn btn-main btn-big" disabled={busy} onClick={send}>{busy ? "Working" : "Send an invite link"}</button>
      {link && <input readOnly className="field !min-h-12 !py-2 text-base" aria-label="Invite link" value={link} onFocus={(e) => e.target.select()} />}
      {message && <p role="status" className="font-semibold text-mat">{message}</p>}
      {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
      <p className="small">Works for 7 days. Anyone who has the link can join, so send it only to your team. Only want to show it? Use Share.</p>
      <ConfirmButton plain label="Stop all invite links" question="Stop every invite link for this project? People already in the team stay." action={async () => { const e = await stopInvites(project); if (!e) { setLink(""); setMessage("Invite links stopped."); } return e; }} />
    </div>
  );
}
