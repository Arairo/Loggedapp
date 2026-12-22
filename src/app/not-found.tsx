import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-5 py-24">
      <h1 className="text-3xl">Nothing at this address</h1>
      <p className="mt-3 text-soft">The project was deleted, isn&rsquo;t shared any more, or the link has a mistake in it.</p>
      <Link className="btn mt-6" href="/">Go to Logged</Link>
    </main>
  );
}
