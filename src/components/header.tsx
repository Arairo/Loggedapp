import Link from "next/link";
import { Icon } from "./icons";

/** The top of the home page, and of every page on a laptop. */
export function Header({ bare = false, wide = false, search = true, add = "/add" }: { bare?: boolean; search?: boolean; wide?: boolean; add?: string | null }) {
  return (
    <header className={`page h-19 items-center justify-between gap-4 ${wide ? "hidden lg:flex" : "flex"}`}>
      <Link href="/" className="text-[1.625rem] font-extrabold tracking-tight">Logged</Link>
      <nav className="-mr-3 flex items-center lg:gap-3" aria-label="Main">
        {!bare && (
          <>
            {search && <form action="/search" role="search" className="hidden lg:block">
              <input type="search" name="q" className="field !min-h-12 !w-72 !py-2" placeholder="Search projects and parts" aria-label="Search projects and parts" />
            </form>}
            <Link href="/projects/new" className="act px-2.5">New project</Link>
            {add && <Link href={add} className="btn btn-main !hidden !min-h-12 lg:!inline-flex">Add to log</Link>}
            <Link href="/search" className="icon lg:!hidden" aria-label="Search"><Icon name="search" /></Link>
          </>
        )}
        <Link href="/account" className="icon" aria-label="Your account"><Icon name="person" /></Link>
      </nav>
    </header>
  );
}

export function BackBar({ href = "/", label = "Projects", children }: { href?: string; label?: string; children?: React.ReactNode }) {
  return (
    <div className="page flex h-17 items-center justify-between gap-4">
      <Link href={href} className="act -ml-2 gap-1 pr-3 !text-ink"><Icon name="back" />{label}</Link>
      <div className="flex items-center gap-5">{children}</div>
    </div>
  );
}

export function BottomLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <div className="bar lg:hidden"><Link href={href} className="btn btn-main btn-big">{children}</Link></div>;
}
