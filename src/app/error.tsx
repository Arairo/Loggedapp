"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-5 py-24">
      <h1 className="text-3xl">This page didn&rsquo;t load</h1>
      <p className="mt-3 text-soft">The connection or the database failed. Nothing was deleted.</p>
      <button className="btn btn-main mt-6" onClick={reset}>Try again</button>
    </main>
  );
}
