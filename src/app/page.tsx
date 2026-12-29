import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Dock, Header } from "@/components/header";
import { EmptyHome } from "@/components/empty-home";
import { Intro } from "@/components/intro";
import { Library } from "@/components/library";
import { FirstSteps } from "@/components/first-steps";
import { ClearExpired } from "@/components/recently-deleted";
import { getBin, getFirstSteps, getLibrary } from "@/lib/data";
import { dayOf } from "@/lib/dates";
import { must, serverClient } from "@/lib/supabase/server";

export default async function Home({ searchParams }: { searchParams: Promise<{ intro?: string }> }) {
  const [tiles, jar, db, bin, q] = await Promise.all([getLibrary(), cookies(), serverClient(), getBin(), searchParams]);
  const waiting = bin && bin.filter((p) => !p.expired).length;
  const clear = bin?.some((p) => p.expired) && <ClearExpired />;
  // Nobody has a profile until they finish or skip the setup page.
  if (!must(await db.from("profiles").select("id")).length) redirect("/welcome");
  const intro = (q.intro === "1" || (!tiles.length && jar.get("intro")?.value !== "seen")) && <Intro fresh={!tiles.length} />;
  const first = tiles.length > 0 && await getFirstSteps(tiles, jar.get("first-steps")?.value === "hidden");
  return (
    <>
      <Header />
      <main className="page pb-32 lg:pb-16">
        {tiles.length > 0 ? (
          <>
            <h1 className="sr-only">Your projects</h1>
            {first && <FirstSteps {...first} />}
            <Library tiles={tiles} startAsList={jar.get("view")?.value === "list"} year={dayOf(new Date()).slice(0, 4)} bin={waiting} />
          </>
        ) : <EmptyHome deleted={!!waiting} />}
        {clear}
      </main>
      <Dock at="projects" />
      {intro}
    </>
  );
}
