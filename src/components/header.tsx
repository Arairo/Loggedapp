import Link from "next/link";
import { Icon } from "./icons";
import { ThemeButton } from "./theme";
import { Wait } from "./wait";

/** The top of the home page, and of every page on a laptop. */
export function Header({ bare = false, wide = false, search = true, add = "/add", left }: { bare?: boolean; search?: boolean; wide?: boolean; add?: string; left?: React.ReactNode }) {
  return (
    <header className={`page h-16 items-center gap-4 lg:h-19 ${wide ? "hidden lg:flex" : "flex"}`}>
      {left}
      <Link href="/" className="head relative flex min-h-12 items-center text-2xl">Logged<Wait /></Link>
      <nav className="-mr-3 ml-auto flex items-center lg:gap-2" aria-label="Main">
        {!bare && (
          <>
            {search && <form action="/search" role="search" className="relative mr-2 hidden lg:block">
              <Icon name="search" size={20} className="pointer-events-none absolute left-3.5 top-3.5 text-soft" />
              <input type="search" name="q" className="field !min-h-12 !w-72 !py-2 !pl-10.5" placeholder="Search projects and parts" aria-label="Search projects and parts" />
            </form>}
            <Link href="/projects/new" className="act relative px-2.5">New project<Wait /></Link>
            <Link href={add} className="btn btn-main relative !hidden !min-h-12 overflow-hidden lg:!inline-flex">Add to log<Wait /></Link>
          </>
        )}
        <span className="hidden lg:block"><ThemeButton /></span>
        <Link href="/account" className="icon relative" aria-label="Your account"><Icon name="person" /><Wait /></Link>
      </nav>
    </header>
  );
}

export function BackBar({ href = "/", label = "Projects", children }: { href?: string; label?: string; children?: React.ReactNode }) {
  return (
    <div className="page flex h-16 items-center justify-between gap-4">
      <Link href={href} className="act relative -ml-2 gap-1 pr-3 !text-ink"><Icon name="back" />{label}<Wait /></Link>
      <div className="flex items-center gap-5">{children}</div>
    </div>
  );
}

/** The bottom of the screen on a phone. The big spot in the middle, where a thumb lands, is always the way home. */
export function Dock({ at, project, sketch = false }: { at?: "projects" | "search"; project?: string; sketch?: boolean }) {
  return (
    <nav className="bar dock lg:hidden" aria-label="Go to">
      <Link href={project ? `/add?project=${project}${sketch ? "&sketch=1" : ""}` : "/add"} className="dock-item relative !text-mat"><Icon name="add" />{sketch ? "Add sketch" : "Add to log"}<Wait /></Link>
      <Link href="/" className="dock-home relative overflow-hidden" aria-current={at === "projects" ? "page" : undefined}><Icon name="home" />Projects<Wait /></Link>
      <Link href="/search" className="dock-item relative" aria-current={at === "search" ? "page" : undefined}><Icon name="search" />Search<Wait /></Link>
    </nav>
  );
}
