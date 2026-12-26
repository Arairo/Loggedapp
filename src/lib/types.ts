export type Status = "idea" | "building" | "paused" | "done";
export type Size = "S" | "M" | "L";
export type Kind = "update" | "problem" | "fix" | "choice";

export type Project = {
  id: string; owner_id: string; title: string; summary: string; status: Status; next_step: string; plan: string;
  my_part: string; team_part: string; result?: string; lesson?: string; leftovers: string; leftovers_path: string | null;
  cover_media_id: string | null; slug: string | null;
  shared: SharedProject | null; shared_at: string | null; created_at: string; updated_at: string;
};
/** What the home page and the side list need to know about a project. */
export type Tile = Pick<Project, "id" | "title" | "summary" | "status" | "next_step"> & { photo: string | null; last: string; mine: boolean; with: string[]; news: string[] };
export type Entry = {
  id: string; author_id: string | null; project_id: string; kind: Kind; body: string; happened_on: string;
  solves_id: string | null; is_private: boolean; created_at: string;
  /** Only a choice has these: why you picked it, and what else you thought about. */
  why?: string; other?: string;
};
export type Media = { id: string; project_id: string; entry_id: string; path: string; width: number; height: number; position: number; seconds?: number | null };
export type Part = { id: string; project_id: string; name: string; note: string; url: string | null; quantity: number; have: boolean };
export type Link = { id: string; project_id: string; label: string; url: string };
export type Step = { id: string; project_id: string; name: string; done: boolean; claimed_by?: string | null };

/** Someone in a team project. "left" has gone, but their entries stay. */
export type Person = { user_id: string; name: string; role: "owner" | "member" | "left" };
/** Who is looking, and who else is in the project. people is empty when you work alone. */
export type Team = { me: string; mine: boolean; ready: boolean; people: Person[] };

/** A project in Recently deleted. "expired" ones can't come back and are cleared away. */
export type Binned = { id: string; title: string; deleted_at: string; expired: boolean; team: boolean; photo: string | null };

export type LogEntry = Entry & { photos: Media[] };

export type SharedProject = {
  project_id: string; shared_at: string; folder: string; title: string; summary: string; status: Status;
  next_step: string; my_part: string; team_part: string; result?: string; lesson?: string; author: string; course: string; team?: string[]; cover: string | null;
  entries: { id: string; kind: Kind; body: string; why?: string; other?: string; happened_on: string; solves_id: string | null; photos: { id: string; width: number; height: number; seconds?: number | null }[] }[];
  parts: { name: string; url: string | null; quantity: number }[];
  links: { label: string; url: string }[];
};
