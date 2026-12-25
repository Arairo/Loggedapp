import type { Metadata } from "next";
import { Dock, Header } from "@/components/header";
import { ClearExpired, RecentlyDeleted } from "@/components/recently-deleted";
import { getBin } from "@/lib/data";
import { dayOf, showShort } from "@/lib/dates";
import type { Binned } from "@/lib/types";

export const metadata: Metadata = { title: "Recently deleted" };

const DAY = 86_400_000;
const when = (p: Binned) => {
  const left = Math.max(1, Math.ceil(30 - (Date.now() - Date.parse(p.deleted_at)) / DAY));
  return `Deleted ${showShort(dayOf(p.deleted_at))}. ${left === 1 ? "Last day to bring it back" : `${left} days left`}${p.team ? ". The team gets it back too" : ""}`;
};

export default async function Page() {
  const bin = (await getBin()) ?? [];
  return (
    <>
      <Header />
      <main className="mx-auto max-w-lg px-5 pb-32 pt-3 lg:pb-16">
        <h1 className="text-[2.125rem]">Recently deleted</h1>
        <p className="mt-2 text-soft">Only you see these. Each one waits 30 days, then goes for good. It comes back private, so share it again if you want to.</p>
        <RecentlyDeleted projects={bin.filter((p) => !p.expired).map((p) => ({ ...p, when: when(p) }))} />
        {bin.some((p) => p.expired) && <ClearExpired />}
      </main>
      <Dock />
    </>
  );
}
