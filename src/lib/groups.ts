import type { Size, Status, Tile } from "./types";

const names: [Status, string][] = [["building", "Building"], ["paused", "Paused"], ["idea", "Ideas"], ["done", "Done"]];
const rank: Record<Size, number> = { L: 0, M: 1, S: 2 };

export type Sized = Tile & { size: Size };

/** The four groups, biggest blocks first. Until you choose, the project you touched last is large and the next one medium. */
export function groups(tiles: Tile[]) {
  return names.map(([status, name]) => {
    const own = tiles.filter((t) => t.status === status);
    if (status === "done") own.sort((a, b) => b.last.localeCompare(a.last));
    const chosen = own.some((t) => t.size === "L" || t.size === "M");
    const sized: Sized[] = own.map((t, i) => ({ ...t, size: t.size ?? (status !== "building" || chosen ? "S" : i === 0 ? "L" : i === 1 ? "M" : "S") }));
    return { status, name, tiles: sized.sort((a, b) => rank[a.size] - rank[b.size]) };
  }).filter((g) => g.tiles.length);
}
