import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Setup } from "@/components/setup";
import { must, serverClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your account" };

export default async function Page() {
  if (must(await (await serverClient()).from("profiles").select("id")).length) redirect("/account");
  return (
    <main className="mx-auto max-w-lg px-5 pb-16 pt-10">
      <p className="head text-2xl">Logged</p>
      <h1 className="mt-8 text-[2.125rem]">Set up your account</h1>
      <p className="mt-2 text-soft">All of this is optional, and you can change it later on your account page.</p>
      <Setup />
    </main>
  );
}
