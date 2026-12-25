import type { Size, Status, Tile } from "./types";

const names: [Status, string][] = [["building", "Building"], ["paused", "Paused"], ["idea", "Ideas"], ["done", "Done"]];

export type Sized = Tile & { size: Size };

/** The four groups. In Building, the project you touched last is large, the next one medium and the rest small. */
export function groups(tiles: Tile[]) {
  return names.map(([status, name]) => {
    const own = tiles.filter((t) => t.status === status);
    if (status === "done") own.sort((a, b) => b.last.localeCompare(a.last));
    return { status, name, tiles: own.map((t, i): Sized => ({ ...t, size: status !== "building" || i > 1 ? "S" : i ? "M" : "L" })) };
  }).filter((g) => g.tiles.length);
}
