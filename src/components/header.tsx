import Link from "next/link";
export function Header() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        <Link href="/" className="text-xl font-bold tracking-tight">Logged</Link>
        <nav className="flex items-center gap-5">
          <Link href="/account" className="font-medium hover:underline">Account</Link>
          <Link href="/projects/new" className="btn btn-main">New project</Link>
        </nav>
      </div>
    </header>
  );
}
