"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addEntry } from "@/app/projects/actions";
import { showLong, toDay } from "@/lib/dates";
import { photoUrl, smallPath } from "@/lib/paths";
import type { ReadyPhoto } from "@/lib/photos";
import type { Status } from "@/lib/types";
import { PlayBadge } from "./clip";
import { Icon } from "./icons";
import { Sheet } from "./sheet";

const LIMIT = 15;
/** Each project keeps its own unfinished note on this device. */
const draft = {
  key: (project: string) => `logged-draft-${project}`,
  read: (project: string) => { try { return localStorage.getItem(draft.key(project)) ?? ""; } catch { return ""; } }, // storage is off
  write: (project: string, value: string) => { try { if (value) localStorage.setItem(draft.key(project), value); else localStorage.removeItem(draft.key(project)); } catch { /* storage is off */ } },
};
/** Photos picked but not saved, by project, so pressing the phone's Back by accident doesn't lose them. Gone once the app is closed. */
const picked = new Map<string, { photos: ReadyPhoto[]; sent: Set<string> }>();
const statusWord: Record<Status, string> = { building: "Building", paused: "Paused", idea: "Idea", done: "Done" };
type Choice = { id: string; title: string; status: Status; path: string | null };

export function AddForm({ start, projects, fixing, sketch, videos }: { videos: boolean; start: string; projects: Choice[]; fixing: { id: string; body: string } | null; sketch: boolean }) {
  const router = useRouter();
  const [project, setProject] = useState(projects.find((p) => p.id === start)!);
  const [choosing, setChoosing] = useState(false);
  const [body, setBody] = useState("");
  const [photos, showPhotos] = useState<ReadyPhoto[]>(() => picked.get(start)?.photos ?? []);
  const [day, setDay] = useState("");
  const [dayTouched, setDayTouched] = useState(false);
  const [split, setSplit] = useState(true);
  const [problem, setProblem] = useState(false);
  const [onlyMe, setOnlyMe] = useState(false);
  const [state, setState] = useState<"" | "reading" | "saving">("");
  const [progress, setProgress] = useState(0);
  const [part, setPart] = useState(-1); // how far along a video is
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const sent = useRef(picked.get(start)?.sent ?? new Set<string>());
  const savedIds = useRef<string[]>([]);

  useEffect(() => {
    setDay(picked.get(start)?.photos[0]?.day ?? toDay(new Date()));
    try { // from when there was one note for every project
      const old = localStorage.getItem("logged-draft");
      if (old && !draft.read(start)) draft.write(start, old);
      localStorage.removeItem("logged-draft");
    } catch { /* storage is off */ }
    setBody(draft.read(start));
  }, [start]);
  const write = (value: string) => { setBody(value); draft.write(project.id, value); };
  const setPhotos = (next: ReadyPhoto[], of = project.id) => {
    showPhotos(next);
    if (next.length) picked.set(of, { photos: next, sent: sent.current }); else picked.delete(of);
  };
  // What you've written and picked goes with you. Anything already waiting in the other project is added to it.
  const move = (to: Choice) => {
    const both = [body, draft.read(to.id)].filter((x) => x.trim()).join("\n\n");
    draft.write(project.id, ""); draft.write(to.id, both); setBody(both);
    const waiting = picked.get(to.id)?.photos ?? [];
    picked.get(to.id)?.sent.forEach((x) => sent.current.add(x));
    picked.delete(project.id); setPhotos([...photos, ...waiting].slice(0, LIMIT), to.id);
    setProject(to); setChoosing(false);
  };

  const days = [...new Set(photos.map((p) => p.day).filter((d) => d !== null))].sort();
  const canSplit = days.length > 1 && !fixing && !problem;
  const splitting = canSplit && split;
  const empty = !body.trim() && !photos.length;
  const back = `/projects/${start}`;

  async function pick(files: File[]) {
    const images = files.filter((f) => f.type.startsWith("image/") || (videos && f.type.startsWith("video/")));
    const room = LIMIT - photos.length;
    if (!images.length) return;
    setError(images.length > room ? `Up to ${LIMIT} at a time. The rest were left out.` : "");
    setState("reading");
    const { prepareFile, cantOpen } = await import("@/lib/photos");
    const ready: ReadyPhoto[] = [];
    const unread: string[] = [];
    for (const file of images.slice(0, room)) {
      try { ready.push(await prepareFile(file, setPart)); } catch { unread.push(cantOpen(file)); }
      setPart(-1);
    }
    const all = [...photos, ...ready].sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999"));
    setPhotos(all);
    if (!dayTouched && all[0]?.day) setDay(all[0].day);
    if (unread.length) setError([...(unread.length > 1 ? [`${unread.length} couldn't be opened.`] : []), ...new Set(unread)].join(" "));
    setState("");
  }

  async function save() {
    setState("saving"); setError(""); setProgress(0);
    const fail = (why: string) => { setState(""); setError(`Not saved yet. ${why} Your note and pictures are still here, so you can try again.`); };
    try {
      const { uploadPhotos } = await import("@/lib/upload");
      if (!(await uploadPhotos(project.id, photos, sent.current, setProgress))) return fail("Something didn't upload.");
      const groups = splitting
        ? [...days, null].map((d) => ({ day: d ?? day, photos: photos.filter((p) => p.day === d) })).filter((g) => g.photos.length)
        : [{ day, photos }];
      let left = photos;
      for (const [i, g] of groups.entries()) {
        const result = await addEntry(project.id, {
          body: i === 0 ? body : "", day: g.day, kind: fixing ? "fix" : problem ? "problem" : "update", solves: fixing?.id ?? null, onlyMe, start: !sketch,
          photos: g.photos.map((p) => ({ path: `${project.id}/${p.id}.jpg`, width: p.width, height: p.height, seconds: p.seconds })),
        });
        if ("error" in result) return fail(result.error + ".");
        savedIds.current.push(result.id);
        // Forget what is saved, so trying again never adds it twice.
        left = left.filter((p) => !g.photos.includes(p));
        setPhotos(left);
        if (i === 0) write("");
      }
    } catch {
      return fail("Check your connection.");
    }
    for (const p of photos) URL.revokeObjectURL(p.preview);
    router.replace(`/projects/${project.id}?saved=${savedIds.current.join(",")}`);
  }

  const picker = (label: React.ReactNode, camera: "" | "photo" | "video", className: string) => (
    <label className={`${className} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-mat`}>
      {label}
      <input type="file" className="sr-only" accept={camera === "video" ? "video/*" : `image/jpeg,image/png,image/webp${videos && !camera ? ",video/*" : ""}`} multiple={!camera} capture={camera ? "environment" : undefined} disabled={state !== ""}
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void pick(files); }} />
    </label>
  );
  const chip = (on: boolean, name: string, set: (v: boolean) => void, color: string) => (
    <button type="button" aria-pressed={on} className={`btn text-[1.0625rem] ${on ? color : ""}`} onClick={() => set(!on)}>{on && <Icon name="check" size={18} width={3} />}{name}</button>
  );

  return (
    <form className="mx-auto max-w-lg" onSubmit={(e) => { e.preventDefault(); if (!empty) void save(); }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void pick([...e.dataTransfer.files]); }}>
      <header className="flex h-17 items-center gap-1 px-2">
        <button type="button" className="icon" aria-label="Close without saving" onClick={() => (photos.length ? setLeaving(true) : router.push(back))}><Icon name="close" /></button>
        <h1 className="!text-[1.375rem] !font-bold !tracking-normal">{fixing ? "How did you fix it?" : sketch ? "Add to the idea" : "Add to log"}</h1>
      </header>
      <main className="px-5 pb-40">
        <div className="flex items-center gap-3.5 pb-4">
          {project.path ? <img src={photoUrl(smallPath(project.path))} alt="" className="photo thumb !w-16 flex-none" /> : <span className="planned thumb h-12 w-16 flex-none" aria-hidden="true" />}
          <span className="min-w-0 flex-1 truncate text-xl font-bold">{project.title}</span>
          {!fixing && !sketch && projects.length > 1 && <button type="button" className="act" disabled={sent.current.size > 0} onClick={() => setChoosing(true)}>Change<span className="sr-only"> project</span></button>}
        </div>
        {fixing && <p className="mb-4 rounded-photo bg-fault-wash px-4 py-3 leading-snug"><b className="text-fault">Went wrong:</b> {fixing.body || "a problem with no note"}</p>}

        {photos.length ? (
          <ul className="grid grid-cols-3 gap-1.5">
            {photos.map((p) => (
              <li key={p.id} className="relative">
                <img src={p.preview} alt={p.day ? `Photo from ${showLong(p.day)}` : "Photo with no date"} className="photo !aspect-square" />
                <PlayBadge seconds={p.seconds} />
                <button type="button" className="absolute right-0 top-0 flex size-12 items-start justify-end p-1.5" aria-label={p.seconds ? "Remove video" : "Remove photo"} disabled={state !== ""} onClick={() => setPhotos(photos.filter((x) => x !== p))}><span className="rounded-full bg-ink p-1 text-page"><Icon name="close" size={16} width={3} /></span></button>
              </li>
            ))}
            {photos.length < LIMIT && <li>{picker(<>Add<br />more</>, "", "planned flex aspect-square items-center justify-center text-center text-base font-semibold leading-tight text-mat")}</li>}
          </ul>
        ) : (
          <div className={`grid gap-3 font-bold text-mat-deep ${videos ? "grid-cols-3 text-center text-base leading-tight" : "grid-cols-2"}`}>
            {picker(<><Icon name="camera" size={34} />Take a photo</>, "photo", "flex h-37 flex-col items-center justify-center gap-2.5 rounded-button bg-mat-wash active:opacity-70")}
            {videos && picker(<><Icon name="video" size={34} />Take a video</>, "video", "flex h-37 flex-col items-center justify-center gap-2.5 rounded-button bg-mat-wash active:opacity-70")}
            {picker(<><Icon name="pictures" size={34} />{videos ? "Choose photos or videos" : "Choose photos"}</>, "", "flex h-37 flex-col items-center justify-center gap-2.5 rounded-button bg-mat-wash active:opacity-70")}
          </div>
        )}
        {state === "reading" && <p role="status" className="small mt-2">{part < 0 ? "Getting it ready" : `Making the video smaller, ${Math.round(part * 100)}%. Keep this page open.`}</p>}
        {photos.some((p) => p.cut) && <p className="small mt-2">Videos keep the first 30 seconds. For a longer one, put it on YouTube and add the link under Parts and links.</p>}

        <label className="mt-6 block font-bold">{fixing ? "What did you do?" : problem ? "What went wrong?" : "What happened?"}
          <textarea className="field mt-2 font-normal" rows={4} maxLength={5000} placeholder="A few words is plenty" value={body} onChange={(e) => write(e.target.value)} />
        </label>
        {!sketch && <div className="mt-4 flex flex-wrap gap-2.5">{!fixing && chip(problem, "Something went wrong", setProblem, "!border-fault !bg-fault !text-on")}{chip(onlyMe, "Only me", setOnlyMe, "!border-mat !bg-mat !text-on")}</div>}

        {canSplit && (
          <label className="mt-5 flex items-start justify-between gap-4 border-t border-line pt-4 leading-snug">
            <span><span className="font-semibold">Make one entry per day</span><span className="small block">These photos are from {days.length} days.{body.trim() && split ? " Your note goes on the first one." : ""}</span></span>
            <input type="checkbox" className="size-6 flex-none accent-mat" checked={split} onChange={(e) => setSplit(e.target.checked)} />
          </label>
        )}
        {!splitting && (photos.length > 0 || body.trim() !== "") && (
          <label className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
            <span className="leading-tight"><span className="font-semibold">Date</span>{!dayTouched && photos[0]?.day && <span className="small block">Taken from the photos</span>}</span>
            <input type="date" className="field !min-h-12 !w-auto !py-2" required max={toDay(new Date())} value={day} onChange={(e) => { setDay(e.target.value); setDayTouched(true); }} />
          </label>
        )}
        {empty && <p className="mt-5 text-soft">A photo or a few words is enough. You don&rsquo;t need both.</p>}
        {error && <p role="alert" className="mt-4 font-semibold text-fault">{error}</p>}
      </main>
      <div className="bar"><div className="mx-auto max-w-lg sm:px-5">
        <button className="btn btn-main btn-big" disabled={empty || state !== ""}>{state === "saving" ? (photos.length > 1 ? `Saving ${Math.min(progress + 1, photos.length)} of ${photos.length}` : "Saving") : "Save"}</button>
      </div></div>

      {choosing && (
        <Sheet title="Which project?" onClose={() => setChoosing(false)}>
          <div className="rows mt-2">
            {projects.map((p) => (
              <button key={p.id} type="button" className="flex w-full items-center gap-3.5 py-3" onClick={() => p.id === project.id ? setChoosing(false) : move(p)}>
                {p.path ? <img src={photoUrl(smallPath(p.path))} alt="" loading="lazy" className="photo thumb !w-16 flex-none" /> : <span className="planned thumb h-12 w-16 flex-none" aria-hidden="true" />}
                <span className="min-w-0 flex-1 leading-tight"><span className="block break-words font-bold">{p.title}</span><span className="small">{statusWord[p.status]}</span></span>
                {p.id === project.id && <Icon name="check" width={3} className="text-mat" />}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {leaving && (
        <Sheet title="Leave without saving?" onClose={() => setLeaving(false)}>
          <p className="mt-1">The photos you picked won&rsquo;t be added. Your note stays here for next time.</p>
          <div className="mt-4 grid gap-2.5"><button type="button" className="btn btn-main btn-big" onClick={() => setLeaving(false)}>Keep going</button><button type="button" className="btn" onClick={() => { setPhotos([]); router.push(back); }}>Leave</button></div>
        </Sheet>
      )}
    </form>
  );
}
