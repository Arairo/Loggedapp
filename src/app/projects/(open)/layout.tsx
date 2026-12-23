import { cookies } from "next/headers";
import { SidePane } from "@/components/side-pane";
import { getLibrary } from "@/lib/data";

// The log, plan and parts pages share this, so the side list stays put while you move between projects.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const [tiles, jar] = await Promise.all([getLibrary(), cookies()]);
  return <SidePane tiles={tiles} startOpen={jar.get("side")?.value !== "hidden"}>{children}</SidePane>;
}
