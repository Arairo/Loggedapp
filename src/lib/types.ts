export type Status = "idea" | "building" | "done";
export type Kind = "update" | "problem" | "fix";

export const statusName: Record<Status, string> = { idea: "Idea", building: "Building", done: "Done" };

export type Project = {
  id: string; title: string; summary: string; status: Status; next_step: string; plan: string;
  my_part: string; team_part: string; cover_media_id: string | null; slug: string | null;
  shared: SharedProject | null; shared_at: string | null; created_at: string; updated_at: string;
};
export type Entry = {
  id: string; project_id: string; kind: Kind; body: string; happened_on: string;
  solves_id: string | null; is_private: boolean; created_at: string;
};
export type Media = { id: string; project_id: string; entry_id: string; path: string; width: number; height: number; position: number };
export type Part = { id: string; project_id: string; name: string; note: string; url: string | null };
export type Link = { id: string; project_id: string; label: string; url: string };

export type Photo = { id: string; url: string; small: string; width: number; height: number };
export type LogEntry = Entry & { photos: Photo[] };

export type SharedProject = {
  project_id: string; shared_at: string; folder: string; title: string; summary: string; status: Status;
  plan: string; next_step: string; my_part: string; team_part: string; author: string; cover: string | null;
  entries: { id: string; kind: Kind; body: string; happened_on: string; solves_id: string | null; photos: { id: string; width: number; height: number }[] }[];
  parts: { name: string; url: string | null }[];
  links: { label: string; url: string }[];
};
