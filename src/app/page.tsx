import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Dock, Header } from "@/components/header";
import { Library } from "@/components/library";
import { FirstSteps } from "@/components/first-steps";
import { ClearExpired } from "@/components/recently-deleted";
import { getBin, getFirstSteps, getLibrary } from "@/lib/data";
import { dayOf } from "@/lib/dates";
import { must, serverClient } from "@/lib/supabase/server";

export default async function Home() {
  const [tiles, jar, db, bin] = await Promise.all([getLibrary(), cookies(), serverClient(), getBin()]);
  const waiting = bin && bin.filter((p) => !p.expired).length;
  const clear = bin?.some((p) => p.expired) && <ClearExpired />;
  // Nobody has a profile until they finish or skip the setup page.
  if (!must(await db.from("profiles").select("id")).length) redirect("/welcome");
  if (!tiles.length) return <><FirstTime deleted={!!waiting} />{clear}</>;
  const first = await getFirstSteps(tiles, jar.get("first-steps")?.value === "hidden");
  return (
    <>
      <Header />
      <main className="page pb-32 lg:pb-16">
        <h1 className="sr-only">Your projects</h1>
        {first && <FirstSteps {...first} />}
        <Library tiles={tiles} startAsList={jar.get("view")?.value === "list"} year={dayOf(new Date()).slice(0, 4)} bin={waiting} />
        {clear}
      </main>
      <Dock at="projects" />
    </>
  );
}

function FirstTime({ deleted }: { deleted: boolean }) {
  return (
    <>
      <Header bare />
      <main className="mx-auto max-w-lg px-5 pb-16 pt-4">
        <p className="planned flex aspect-[4/3] items-center justify-center p-8 text-center text-soft">Your first project goes here. It turns solid once you start building.</p>
        <form action="/projects/new" className="mt-8">
          <h1 className="text-[1.875rem]"><label htmlFor="title">What are you building?</label></h1>
          <input id="title" name="title" className="field mt-4" maxLength={120} required placeholder="Garden rover" autoComplete="off" />
          <button className="btn btn-main btn-big mt-3.5">Start this project</button>
        </form>
        <section className="mt-7 border-t border-line pt-5">
          <h2 className="!text-lg">Already finished something?</h2>
          <p className="text-soft">Pick its photos and Logged sorts them into a log by date.</p>
          <Link href="/projects/new?as=done" className="act">Add a finished project</Link>
        </section>
        {deleted && (
          <section className="mt-5 border-t border-line pt-5">
            <h2 className="!text-lg">Deleted something by mistake?</h2>
            <p className="text-soft">It waits 30 days before it goes for good.</p>
            <Link href="/deleted" className="act">Recently deleted</Link>
          </section>
        )}
        <section className="mt-5 border-t border-line pt-5">
          <h2 className="!text-lg">New to this?</h2>
          <p className="text-soft">Logged shows you the first few steps as you go. You can also read how everything works.</p>
          <Link href="/guide" className="act">How Logged works</Link>
        </section>
      </main>
    </>
  );
}
