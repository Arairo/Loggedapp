import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "How Logged works", description: "How to start a project, keep a log, work as a team and share a page." };

const parts: [heading: string, items: [question: string, answer: string[]][]][] = [
  ["The basics", [
    ["Start a project", ["Press New project and give it a name. Say if it's just an idea, being built or already finished. That's all it needs.", "An idea has a dashed outline. It turns solid once you start building."]],
    ["Add to the log", ["Press Add to log, then add photos, a note, or both. The date comes from the photos. Under When was this? you can pick any older day."]],
    ["Add days you missed", ["Open the project and press Add past days. Pick all the photos you took and Logged sorts them into days. Add a line to the ones you remember, then save them together.", "There's a button for days without photos too. This is also the quick way to add a project you've already finished."]],
    ["Add a video", ["Short videos go in the same place as photos. Logged keeps the first 30 seconds and makes it smaller on your phone, so keep the page open while it works.", "For a longer one, put it on YouTube and add the link under Parts and links."]],
    ["Change photos", ["Press Change cover on a project's photo to pick another one or add a new one.", "To replace, remove or add photos in an entry, press the three dots beside it, then Photos."]],
    ["Know where you left off", ["After you save an entry, Logged asks what's next. Your answer sits at the top of the project and on its block on the home page. Tick it when it's done."]],
    ["When something goes wrong", ["Press Something went wrong when you add it. Once it's sorted, press I fixed it and say how. The two stay linked, so you can find the answer next time."]],
    ["When you choose something", ["Press I made a choice when you add it. Say what you picked, why, and what else you thought about. People ask about this in interviews and presentations, and it's the first thing you forget."]],
    ["When you finish", ["Change Stage to Done and Logged asks two things: did it work, and what would you do differently. You can answer later from the project's page."]],
  ]],
  ["Inside a project", [
    ["Plan", ["Write what it should do, list the steps and keep any notes. Your next step is always one of these steps."]],
    ["Parts and links", ["Keep what you used, how many, and where you bought it. Add links to your code, CAD files or videos."]],
    ["Leftovers", ["One photo and one line saying where you put the spare pieces, such as \"Blue box under the desk\"."]],
    ["Keep an entry to yourself", ["Press Only me when you add it and nobody else can see that entry, not even your team."]],
  ]],
  ["Your home page", [
    ["Building, Paused, Ideas and Done", ["Open a project and press Stage to move it to another group."]],
    ["The biggest project", ["The one you worked on last is always the biggest. You can also show everything as a plain list."]],
    ["Find something", ["Search looks through names, logs, plans, parts, leftovers and links."]],
    ["My year", ["Open Done and press My year to see what you finished and fixed. You can save it as a picture."]],
  ]],
  ["With other people", [
    ["Build as a team", ["Open a project, press Invite, then Send an invite link. It lasts 7 days. Everyone who joins can add to the log and change the plan and parts.", "They see that one project and nothing else of yours."]],
    ["Share a page", ["Press Share to make a link anyone can open, such as a lecturer or a company. You see the exact page first.", "It's a copy. What you add later stays private until you update it, and you can stop sharing at any time."]],
  ]],
  ["Looking after it", [
    ["Put Logged on your phone", ["On Android, open Logged in Chrome, press the three dots, then Add to Home screen. On an iPhone, open it in Safari, press Share, then Add to Home Screen.", "On Android, press and hold the Logged icon to go straight to Add to log."]],
    ["Delete a project", ["On the home page, press Select, tap the projects, then press Delete. You type a short sentence first. Only the owner can delete a team's project.", "Changed your mind? Press Recently deleted at the bottom of the home page, then Bring it back. You have 30 days."]],
    ["Keep your own copy", ["Your account page has Download everything, photos included."]],
  ]],
];

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl px-5 pb-20 pt-4">
      <Link href="/" className="act -ml-2 gap-1 !text-ink"><Icon name="back" />Logged</Link>
      <h1 className="mt-3 text-[2.25rem] lg:text-[2.75rem]">How Logged works</h1>
      <p className="mt-2 text-soft">You don&rsquo;t need to read this to start. Open the bit you want.</p>
      {parts.map(([heading, items]) => (
        <section key={heading} className="mt-9">
          <h2 className="mb-3 !text-[1.375rem]">{heading}</h2>
          <div className="rows">
            {items.map(([question, answer]) => (
              <details key={question} name="guide" className="group">
                <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-2 font-semibold leading-tight [&::-webkit-details-marker]:hidden">{question}<Icon name="down" size={20} className="text-soft transition-transform group-open:rotate-180" /></summary>
                <div className="grid gap-2 pb-4">{answer.map((a) => <p key={a}>{a}</p>)}</div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
