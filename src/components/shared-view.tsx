import { showFull, showLong } from "@/lib/dates";
import type { SharedProject } from "@/lib/types";
import { Clip } from "./clip";
import { Icon } from "./icons";
import { Reasons } from "./reasons";

type Page = Omit<SharedProject, "project_id" | "folder" | "shared_at">;
const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

/** The page other people see. The preview uses it too, with the same data. */
export function SharedView({ page: p, src }: { page: Page; src: (photo: string) => string }) {
  const photos = p.entries.flatMap((e) => e.photos);
  const cover = photos.find((x) => x.id === p.cover) ?? photos.at(-1);
  const fixFor = (id: string) => p.entries.find((e) => e.solves_id === id);
  const problems = p.entries.filter((e) => e.kind === "problem").map((e) => ({ ...e, fix: fixFor(e.id) }));
  const choices = p.entries.filter((e) => e.kind === "choice");
  const first = p.entries[0]?.happened_on;
  const last = p.entries.at(-1)?.happened_on;
  // The same idea as the title block in the corner of an engineering drawing. Empty boxes are left out.
  const small = [["Built by", [p.author, ...(p.team ?? [])].filter(Boolean).join(", ")], ["Course", p.course], ["Started", first && showFull(first)], [p.status === "done" ? "Finished" : "Last worked on", last && showFull(last)]].filter(([, v]) => v);
  const wide = [[p.team?.length && p.author ? `What ${p.author} did` : "What I did", p.my_part], ["Who helped", p.team_part], ["Did it work?", p.result], [p.team?.length ? "What we'd do differently" : "What I'd do differently", p.lesson]].filter(([, v]) => v);
  const h2 = "mt-11 !text-[1.625rem] print:mt-4 print:!text-base";
  return (
    <main className="mx-auto max-w-3xl pb-16 sm:px-5 sm:pt-8 print:max-w-none print:p-0">
      {cover && <img src={src(cover.id)} width={cover.width} height={cover.height} alt={`${p.title}, cover photo`} className="photo max-sm:mx-5 max-sm:mt-5 max-sm:w-[calc(100%-2.5rem)] print:!aspect-auto print:max-h-[75mm] print:!bg-transparent print:!object-contain print:!object-left" />}
      <div className="px-5 pt-6 sm:px-0 print:p-0 print:pt-3">
        <h1 className="break-words text-[3.25rem] sm:text-[4.25rem] print:!text-3xl">{p.title}</h1>
        {p.summary && <p className="mt-3.5 text-[1.3125rem] leading-snug print:mt-1 print:!text-base">{p.summary}</p>}
        {(small.length > 0 || wide.length > 0) && (
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-clip rounded-photo border border-edge bg-edge sm:grid-cols-4 print:mt-3 print:grid-cols-4">
            {small.map(([name, value], i) => <div key={name} className={`bg-page px-3 py-2.5 leading-tight ${small.length % 2 && i === small.length - 1 ? "col-span-2" : ""} ${small.length === 2 ? "sm:col-span-2 print:col-span-2" : ""}`}><dt className="small">{name}</dt><dd className="break-words text-[1.0625rem] font-semibold">{value}</dd></div>)}
            {wide.map(([name, value]) => <div key={name} className="col-span-full bg-page px-3 py-2.5 leading-snug"><dt className="small">{name}</dt><dd className="whitespace-pre-wrap break-words text-[1.0625rem] font-semibold">{value}</dd></div>)}
          </dl>
        )}
        {p.status !== "done" && p.next_step && <p className="next mt-5 px-4 py-3 leading-snug print:mt-3"><b className="block text-mat">Not finished yet. Next:</b>{p.next_step}</p>}

        {choices.length > 0 && (
          <section>
            <h2 className={h2}>Why it&rsquo;s built this way</h2>
            <ul className="mt-4 grid gap-6 print:mt-1 print:gap-2">
              {choices.map((e, i) => <li key={e.id} className={`print:break-inside-avoid ${i > 3 ? "print:hidden" : ""}`}><p className="whitespace-pre-wrap break-words text-[1.1875rem] font-bold leading-snug print:!text-base">{e.body || "See the photo"}</p><Reasons why={e.why} other={e.other} /></li>)}
            </ul>
          </section>
        )}
        {problems.length > 0 && (
          <section>
            <h2 className={h2}>What went wrong, and the fix</h2>
            <ul className="mt-4 grid gap-7 print:mt-1 print:gap-2">
              {problems.map((e, i) => {
                const photo = e.photos[0] ?? e.fix?.photos[0];
                return (
                  <li key={e.id} className={`grid items-start gap-x-6 gap-y-3 print:!block print:break-inside-avoid ${photo ? "sm:grid-cols-[15rem_minmax(0,1fr)]" : ""} ${i > 3 ? "print:hidden" : ""}`}>
                    {photo && <img src={src(photo.id)} alt="" loading="lazy" className="photo print:hidden" />}
                    <div className="grid gap-1.5">
                      <p className="whitespace-pre-wrap break-words"><b className="text-fault">Went wrong:</b> {e.body || "see the photo"}</p>
                      <p className="whitespace-pre-wrap break-words">{e.fix ? <><b className="text-mat">Fixed:</b> {e.fix.body || "see the photos below"}</> : <span className="text-soft">Not fixed yet.</span>}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {p.entries.length > 0 && (
          <section className="print:hidden">
            <h2 className={h2}>How it was built</h2>
            <ol className="mt-4">
              {p.entries.map((e, i) => (
                <li key={e.id} className="grid grid-cols-[1rem_minmax(0,1fr)] gap-4">
                  <span className="relative" aria-hidden="true">
                    <span className={`absolute left-[7px] w-0.5 bg-ink ${i ? "top-0" : "top-3"} ${i === p.entries.length - 1 ? "h-3" : "bottom-0"}`} />
                    <span className={`absolute left-px top-[6px] size-3.5 rounded-full ring-4 ring-page ${e.kind === "problem" ? "bg-fault" : e.kind === "fix" ? "bg-mat" : "bg-ink"}`} />
                  </span>
                  <div className="min-w-0 pb-7">
                    <p className="text-base leading-[1.625rem] text-soft">{showLong(e.happened_on)}{e.kind !== "update" && <b className={`ml-2 ${{ problem: "text-fault", fix: "text-mat", choice: "text-ink" }[e.kind]}`}>{{ problem: "Went wrong", fix: "Fixed", choice: "Made a choice" }[e.kind]}</b>}</p>
                    {e.body && <p className="mt-1 whitespace-pre-wrap break-words">{e.body}</p>}
                    {e.photos.length > 0 && <div className={`mt-2.5 grid gap-1.5 ${e.photos.length > 1 ? "grid-cols-2" : ""}`}>{e.photos.map((x, n) => x.seconds ? <Clip key={x.id} src={src(x.id)} label={`Video from ${showLong(e.happened_on)}, ${x.seconds} seconds`} /> : <img key={x.id} src={src(x.id)} alt={`Photo ${n + 1} from ${showLong(e.happened_on)}`} loading="lazy" className="photo" />)}</div>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {p.parts.length > 0 && (
          <section>
            <h2 className={h2}>Parts</h2>
            <ul className="mt-3 gap-8 sm:columns-2 print:mt-1 print:columns-3">
              {p.parts.map((x, i) => <li key={i} className="break-inside-avoid py-1"><b className="mr-1.5">{x.quantity}</b>{x.url ? <a className="link print:text-ink print:no-underline" href={x.url} rel="noreferrer nofollow">{x.name}</a> : x.name}</li>)}
            </ul>
          </section>
        )}
        {p.links.length > 0 && (
          <section>
            <h2 className={h2}>Links</h2>
            <ul className="rows mt-3 print:mt-1 print:border-0">
              {p.links.map((l, i) => <li key={i} className="print:border-0"><a className="flex min-h-15 items-center justify-between gap-3 py-2 leading-tight hover:underline print:min-h-0 print:py-0.5" href={l.url} rel="noreferrer nofollow"><span className="min-w-0"><span className="block break-words font-semibold print:inline">{l.label}</span><span className="small print:hidden">{host(l.url)}</span><span className="hidden break-all print:inline"> {l.url}</span></span><Icon name="right" size={20} className="text-soft print:hidden" /></a></li>)}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
