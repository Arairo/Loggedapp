"use client";
import { useState } from "react";
import { deleteAccount } from "@/app/projects/actions";
import { Doomed, TypeToDelete } from "./delete-projects";

/** Your own projects always go. What you added to a teammate's project is your choice. */
export function DeleteAccount({ joined, binned, own }: { joined: boolean; binned: boolean; own: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className="act !text-fault" onClick={() => setOpen(true)}>Delete account</button>
      {open && (
        <TypeToDelete title="Delete your account?" words="I want to delete my account" label="Delete my account" keep="Keep my account" action={() => deleteAccount(team)} onClose={close}>
          <p className="mt-1">Your account goes, with {own.length ? <><b>{own.length === 1 ? "your project" : `all ${own.length} of your projects`}</b> and every photo in {own.length === 1 ? "it" : "them"}</> : "everything in it"}{binned && ". Anything in Recently deleted goes too"}. Shared links stop working. Nobody can bring it back, not even us.</p>
          {own.length > 0 && <><Doomed projects={own.map((p) => ({ ...p, team: false }))} /><p className="small mt-2">Want to keep a copy? Close this and press Download everything first.</p></>}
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
        </TypeToDelete>
      )}
    </>
  );
}
