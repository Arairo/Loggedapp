import type { SharedProject } from "./types";

// Every photo is stored twice: "abc.jpg" for viewing and "abc-s.jpg" for grids.
export const smallPath = (path: string) => path.replace(/\.jpg$/, "-s.jpg");

export const sharedPath = (project: string, folder: string, photo: string) => `${project}/${folder}/${photo}.jpg`;

export const sharedPaths = (project: string, shared: SharedProject) =>
  shared.entries.flatMap((e) => e.photos.map((p) => sharedPath(project, shared.folder, p.id)));
