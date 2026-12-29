import Link from "next/link";
import { Icon } from "./icons";
import { Wait } from "./wait";

/** Home before there is anything on it. It is laid out like the real one, so nothing moves when the first project arrives. */
export function EmptyHome({ deleted }: { deleted: boolean }) {
  return (
    <div className="lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-x-10 lg:border-t lg:border-line lg:pt-7">
      <div className="max-lg:pb-4 max-lg:pt-2">
        <h1 className="text-[1.75rem]">Your projects</h1>
        <p className="small mt-1">Nothing here yet</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-5">
        <Link href="/projects/new" className="planned relative flex min-h-64 flex-col items-center justify-center gap-2 overflow-clip !rounded-box p-6 text-center hover:border-ink active:opacity-70 lg:min-h-96">
          <Icon name="add" size={40} className="text-mat" />
          <span className="head text-[1.5rem]">Start your first project</span>
          <span className="text-soft">It turns solid once you start building.</span><Wait />
        </Link>
        <div className="rows self-start">
          <Option href="/projects/new?as=done" title="Add one you've finished" hint="Pick its old photos and Logged sorts them by day" />
          <Option href="/projects/new?as=idea" title="Write down an idea" hint="Keep it for later" />
          <Option href="/guide" title="How Logged works" hint="Everything it does, in short answers" />
          {deleted && <Option href="/deleted" title="Recently deleted" hint="Deleted something by mistake? It waits 30 days" />}
        </div>
      </div>
    </div>
  );
}

function Option({ href, title, hint }: { href: string; title: string; hint: string }) {
  return (
    <Link href={href} className="relative flex min-h-18 items-center justify-between gap-4 py-3 leading-tight hover:bg-mat-wash active:opacity-75">
      <span><span className="block font-bold">{title}</span><span className="small">{hint}</span></span><Icon name="right" size={20} className="text-soft" /><Wait />
    </Link>
  );
}
