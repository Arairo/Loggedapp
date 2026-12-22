import type { Metadata } from "next";
import { Header } from "@/components/header";
import { NameForm } from "@/components/name-form";
import { must, serverClient } from "@/lib/supabase/server";
import { signOut } from "../projects/actions";

export const metadata: Metadata = { title: "Account" };

export default async function Page() {
  const db = await serverClient();
  const [{ data }, rows] = await Promise.all([db.auth.getUser(), db.from("profiles").select("display_name").then(must)]);
  return (
    <>
      <Header />
      <main className="mx-auto grid max-w-xl gap-12 px-5 pb-24 pt-10">
        <div>
          <h1 className="text-4xl">Account</h1>
          <p className="mt-2 text-soft">Signed in as {data.user?.email}</p>
        </div>
        <NameForm name={rows[0]?.display_name ?? ""} />
        <section>
          <h2 className="text-xl">Your data</h2>
          <p className="mt-1 text-soft">Everything you&rsquo;ve written, in one file. Photos aren&rsquo;t included yet, so keep your originals.</p>
          <a href="/account/export" className="btn mt-3" download>Download my projects</a>
        </section>
        <form action={signOut}><button className="btn">Sign out</button></form>
      </main>
    </>
  );
}
