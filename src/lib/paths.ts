import type { SharedProject } from "./types";

// Every photo is stored twice: "abc.jpg" for viewing and "abc-s.jpg" for grids.
export const smallPath = (path: string) => path.replace(/\.jpg$/, "-s.jpg");

/** Everything stored for one photo, for deleting it. */
export const photoFiles = (path: string) => [path, smallPath(path)];

// Your own photos come through this app, which checks it's you. The address never changes, so phones keep a copy.
export const photoUrl = (path: string) => `/photo/${path}`;
export const photoSizes = (path: string) => ({
  src: photoUrl(smallPath(path)), srcSet: `${photoUrl(smallPath(path))} 560w, ${photoUrl(path)} 1600w`,
});

export const sharedPath = (project: string, folder: string, photo: string) => `${project}/${folder}/${photo}.jpg`;

export const sharedPaths = (project: string, shared: SharedProject) =>
  shared.entries.flatMap((e) => e.photos.map((p) => sharedPath(project, shared.folder, p.id)));
