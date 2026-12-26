// Tries to break into a team project from every side. Each "no" must be refused or touch nothing.
import { beforeAll, expect, test } from "vitest";
import { randomUUID as u } from "node:crypto";
import { actAs, openDb } from "../dev/db.mjs";

let db: any, own: string, mem: string, out: string, P: string, e1: string, ownerSecretFile: string, ownerFile: string, token: string;
const as = (who: string | null, sql: string, args: unknown[] = []): Promise<any[]> => actAs(db, who, (t: any) => t.query(sql, args)).then((r: any) => r.rows);
const one = async (who: string | null, sql: string, args: unknown[] = []) => (await as(who, sql, args))[0];
const no = async (who: string | null, sql: string, args: unknown[] = []) => {
  let rows: any[] = [];
  try { rows = await as(who, sql, args); } catch { return; }
  expect(rows, sql).toEqual([]);
};
const file = async (who: string, name = u()) => {
  for (const s of ["", "-s"]) await as(who, "insert into storage.objects (bucket_id, name) values ('project-photos', $1)", [`${P}/${name}${s}.jpg`]);
  return `${P}/${name}.jpg`;
};
const add = async (who: string, body: string, onlyMe = false, photos: string[] = []) =>
  (await one(who, "select add_entry($1,$2,'update','2026-12-01',null,$3,$4) as id", [P, body, JSON.stringify(photos.map((path) => ({ path, width: 1, height: 1 }))), onlyMe])).id;
const invite = async (who = own) => (await one(who, "select create_invite($1) as t", [P])).t as string;
const people = async (who: string) => ((await one(who, "select team_people() as p")).p as any[]).map((x) => `${x.name}:${x.role}`).join();

/** Deletes a project the only way there is: into Recently deleted, then for good. */
const bin = async (who: string, id: string) => { await as(who, "select bin_project($1)", [id]); await as(who, "select delete_binned($1)", [id]); };

beforeAll(async () => {
  db = await openDb();
  [own, mem, out] = (await db.query("insert into auth.users (email) values ('o@x.my'),('m@x.my'),('x@x.my') returning id")).rows.map((r: any) => r.id);
  for (const [id, name] of [[own, "Owner"], [mem, "Member"], [out, "Outsider"]]) await as(id, "insert into profiles (id, display_name) values ($1,$2)", [id, name]);
  P = (await one(own, "insert into projects (title) values ('Car') returning id")).id;
  ownerFile = await file(own);
  ownerSecretFile = await file(own);
  e1 = await add(own, "team note", false, [ownerFile]);
  await add(own, "owner secret", true, [ownerSecretFile]);
});

test("an Only me photo never becomes the cover", async () =>
  expect((await db.query("select m.path from projects p join media m on m.id = p.cover_media_id")).rows[0].path).toBe(ownerFile));

test("a video is exactly as visible as its still picture", async () => {
  const seen = async (who: string | null, path: string) => (await as(who, "select 1 from storage.objects where name = $1", [path.replace(".jpg", ".mp4")]).catch(() => [])).length;
  const clip = async (who: string, onlyMe: boolean) => {
    const path = await file(who);
    await as(who, "insert into storage.objects (bucket_id, name) values ('project-photos', $1)", [path.replace(".jpg", ".mp4")]);
    const e = (await one(who, "select add_entry($1,'clip','update','2026-12-01',null,$2,$3) as id", [P, JSON.stringify([{ path, width: 1, height: 1, seconds: 12 }]), onlyMe])).id;
    expect((await one(who, "select seconds from media where entry_id = $1", [e])).seconds).toBe(12);
    return path;
  };
  const Q = (await one(own, "insert into projects (title) values ('Clips') returning id")).id, keep = P;
  P = Q;
  await as(mem, "select join_project($1)", [await invite()]);
  const open = await clip(own, false), hidden = await clip(own, true), theirs = await clip(mem, true);
  expect([await seen(own, open), await seen(mem, open), await seen(out, open), await seen(null, open)]).toEqual([1, 1, 0, 0]);
  expect([await seen(own, hidden), await seen(mem, hidden), await seen(out, hidden)]).toEqual([1, 0, 0]);
  expect([await seen(own, theirs), await seen(mem, theirs)]).toEqual([0, 1]);
  await no(mem, "delete from storage.objects where name = $1 returning 1", [open.replace(".jpg", ".mp4")]);
  await no(own, "insert into media (project_id, entry_id, path, seconds) select $1, id, $2, 900 from entries where project_id = $1 limit 1 returning 1", [Q, `${Q}/${u()}.jpg`]);
  const page = (await one(own, "select preview_shared_project($1) as p", [Q])).p;
  expect(page.entries.flatMap((x: any) => x.photos.map((y: any) => y.seconds))).toEqual([12]);
  await bin(own, Q);
  P = keep;
});

test("an invite link is long, and only its fingerprint is kept", async () => {
  token = await invite();
  expect(token).toMatch(/^[\w-]{43}$/);
  expect(JSON.stringify((await db.query("select * from private.project_invites")).rows)).not.toContain(token);
});

test("a link alone gives nothing away", async () => {
  await no(null, "select peek_invite($1)", [token]);
  await no(null, "select join_project($1)", [token]);
  await no(mem, "select * from private.project_invites");
  await no(mem, "select * from projects");
  await no(mem, "insert into project_members (project_id, user_id) values ($1,$2) returning 1", [P, mem]);
  expect((await one(mem, "select peek_invite('nope') as p")).p).toBeNull();
  expect((await one(mem, "select peek_invite($1) as p", [token])).p).toEqual({ title: "Car", owner: "Owner", joined: null });
});

test("joining works once, twice is harmless, and the owner stays the owner", async () => {
  await as(mem, "select join_project($1)", [token]);
  await as(mem, "select join_project($1)", [token]);
  await as(own, "select join_project($1)", [token]);
  expect((await as(own, "select user_id from project_members")).map((r) => r.user_id)).toEqual([mem]);
  expect(await people(mem)).toBe("Owner:owner,Member:member");
  expect(await people(out)).toBe("");
});

test("a teammate sees team entries, and nothing marked Only me", async () => {
  expect((await as(mem, "select body from entries")).map((r) => r.body)).toEqual(["team note"]);
  expect((await as(mem, "select path from media")).map((r) => r.path)).toEqual([ownerFile]);
  expect((await as(mem, "select name from storage.objects")).length).toBe(2);
  expect(JSON.stringify(await one(mem, "select preview_shared_project($1)", [P]))).not.toContain("secret");
  await no(mem, "select 1 from profiles where id <> $1", [mem]);
});

test("a hidden photo can't be reached by a side door", async () => {
  await as(mem, "update projects set leftovers_path = $1 where id = $2", [ownerSecretFile, P]);
  await no(mem, "select 1 from storage.objects where name = $1", [ownerSecretFile]);
  await as(own, "update projects set leftovers_path = null where id = $1", [P]);
  await no(mem, "select add_entry($1,'x','update','2026-12-01',null,$2)", [P, JSON.stringify([{ path: ownerSecretFile, width: 1, height: 1 }])]);
});

test("a teammate can work on the project", async () => {
  expect((await as(mem, "update projects set plan = 'x', next_step = 'y' where id = $1 returning 1", [P])).length).toBe(1);
  for (const t of ["parts", "steps"]) await as(mem, `insert into ${t} (project_id, name) values ($1,'x')`, [P]);
  await as(mem, "insert into links (project_id, label, url) values ($1,'x','https://x.my')", [P]);
  for (const t of ["parts", "steps", "links"]) expect((await as(own, `select 1 from ${t}`)).length).toBe(1);
});

test("a teammate can't act as the owner", async () => {
  await no(mem, "update projects set owner_id = $1 where id = $2 returning 1", [mem, P]);
  for (const set of ["title = 'x'", "my_part = 'x'", "size = 'L'"]) await no(mem, `update projects set ${set} where id = $1 returning 1`, [P]);
  await no(mem, "delete from projects where id = $1 returning 1", [P]);
  await no(mem, "select share_project($1,$2)", [P, u()]);
  await no(mem, "select stop_sharing($1)", [P]);
  await no(mem, "insert into storage.objects (bucket_id, name) values ('shared-photos', $1) returning 1", [`${P}/${u()}/a.jpg`]);
  await no(mem, "select create_invite($1)", [P]);
  await no(mem, "select stop_invites($1)", [P]);
  await no(mem, "select remove_member($1,$2)", [P, own]);
  await no(mem, "select hand_over($1,$2)", [P, mem]);
});

test("nobody changes someone else's entry", async () => {
  await no(mem, "update entries set body = 'x' where id = $1 returning 1", [e1]);
  await no(mem, "update entries set is_private = true where id = $1 returning 1", [e1]);
  await no(mem, "delete from entries where id = $1 returning 1", [e1]);
  await no(mem, "delete from media where path = $1 returning 1", [ownerFile]);
  await no(mem, "delete from storage.objects where name = $1 returning 1", [ownerFile]);
  await no(mem, "insert into media (project_id, entry_id, path) values ($1,$2,$3) returning 1", [P, e1, `${P}/${u()}.jpg`]);
  await no(mem, "insert into entries (project_id, author_id, body) values ($1,$2,'x') returning 1", [P, own]);
});

test("nothing can be moved to another project", async () => {
  const mine = (await one(mem, "insert into projects (title) values ('Mine') returning id")).id;
  for (const t of ["entries", "parts", "links", "steps", "media"]) await no(mem, `update ${t} set project_id = $1 returning 1`, [mine]);
  await bin(mem, mine);
});

test("a step takes your own name and no one else's", async () => {
  await no(mem, "update steps set claimed_by = $1 returning 1", [own]);
  expect((await as(mem, "update steps set claimed_by = $1 returning 1", [mem])).length).toBe(1);
  expect((await as(own, "update steps set claimed_by = null returning 1")).length).toBe(1);
  await as(mem, "update steps set claimed_by = $1", [mem]);
});

test("block size is each person's own", async () => {
  await as(mem, "update project_members set size = 'L' where project_id = $1", [P]);
  await no(own, "update project_members set size = 'S' returning 1");
  await no(mem, "update project_members set user_id = $1 returning 1", [out]);
  expect((await one(own, "select size from projects where id = $1", [P])).size).toBeNull();
});

let memberFile: string, memberSecretFile: string, m1: string;
test("the owner can't read a teammate's Only me entry, or a photo they haven't saved yet", async () => {
  [memberFile, memberSecretFile] = [await file(mem), await file(mem)];
  const unsaved = await file(mem);
  await no(own, "select 1 from storage.objects where name = $1", [unsaved]);
  await as(mem, "delete from storage.objects where name like $1", [unsaved.slice(0, -4) + "%"]);
  m1 = await add(mem, "member note", false, [memberFile]);
  await add(mem, "member secret", true, [memberSecretFile]);
  expect((await as(own, "select body from entries")).map((r) => r.body)).not.toContain("member secret");
  await no(own, "select 1 from storage.objects where name like $1", [memberSecretFile.slice(0, -4) + "%"]);
  await as(own, "delete from media where project_id = $1 and path = $2", [P, memberSecretFile]);
  expect((await as(mem, "select 1 from media where path = $1", [memberSecretFile])).length).toBe(1);
  await no(own, "update entries set body = 'x' where id = $1 returning 1", [m1]);
});

test("the shared page has the team's work and names, and no secrets", async () => {
  await as(own, "select share_project($1,$2)", [P, u()]);
  const { slug } = await one(own, "select slug from projects");
  const page = (await one(null, "select get_shared_project($1) as p", [slug])).p;
  expect(page.team).toEqual(["Member"]);
  expect(JSON.stringify(page)).toContain("member note");
  expect(JSON.stringify(page)).not.toContain("secret");
});

test("someone removed is out at once, and their old link is dead", async () => {
  await as(own, "select remove_member($1,$2)", [P, mem]);
  for (const t of ["projects", "parts", "links", "steps", "project_members"]) await no(mem, `select 1 from ${t}`);
  await no(mem, "select 1 from entries where not is_private");
  await no(mem, "select 1 from storage.objects where name = any($1)", [[ownerFile, memberFile]]);
  await no(mem, "select add_entry($1,'x','update','2026-12-01',null,'[]')", [P]);
  await no(mem, "insert into storage.objects (bucket_id, name) values ('project-photos',$1) returning 1", [`${P}/${u()}.jpg`]);
  await no(mem, "select join_project($1)", [token]);
  expect((await as(mem, "select body from entries")).map((r) => r.body)).toEqual(["member secret"]); // still theirs to download
  expect(await people(own)).toBe("Owner:owner,Member:left");
  expect((await as(own, "select 1 from steps where claimed_by is not null")).length).toBe(0);
});

test("stopped and expired links don't work", async () => {
  const stopped = await invite();
  await as(own, "select stop_invites($1)", [P]);
  await no(out, "select join_project($1)", [stopped]);
  const old = await invite();
  await db.query("update private.project_invites set expires_at = now() - interval '1 second'");
  await no(out, "select join_project($1)", [old]);
  expect((await one(out, "select peek_invite($1) as p", [old])).p).toBeNull();
});

test("a choice keeps its reasons, follows the same privacy, and reaches the shared page", async () => {
  const keep = P;
  P = (await one(own, "insert into projects (title) values ('Kiln') returning id")).id;
  await as(mem, "select join_project($1)", [await invite()]);
  const make = (who: string, body: string, secret: boolean) => one(who, "select add_entry($1,$2,'choice','2026-12-01',null,'[]',$3,true,' it is lighter ','wood') as id", [P, body, secret]).then((r) => r.id);
  const id = await make(own, "aluminium", false);
  await make(own, "secret alloy", true);
  await no(out, "select add_entry($1,'x','choice','2026-12-01',null,'[]',false,true,'y','z')", [P]);
  await no(null, "select add_entry($1,'x','choice','2026-12-01',null,'[]',false,true,'y','z')", [P]);
  await no(own, "select add_entry($1,'x','nonsense','2026-12-01',null,'[]')", [P]);
  expect(await as(mem, "select body, why, other from entries where project_id = $1", [P])).toEqual([{ body: "aluminium", why: "it is lighter", other: "wood" }]);
  await no(out, "select why from entries where project_id = $1", [P]);
  for (const who of [mem, out, null]) await no(who, "update entries set why = 'x' where id = $1 returning 1", [id]);
  expect((await as(own, "update entries set why = 'cheaper' where id = $1 returning 1", [id])).length).toBe(1);
  // Anyone in the team can say how it went, nobody else can.
  for (const who of [out, null]) await no(who, "update projects set result = 'x', lesson = 'x' where id = $1 returning 1", [P]);
  expect((await as(mem, "update projects set result = 'held 1200 degrees', lesson = 'thicker walls' where id = $1 returning 1", [P])).length).toBe(1);
  const slug = (await one(own, "select share_project($1,$2) as s", [P, u()])).s;
  const page = (await one(null, "select get_shared_project($1) as p", [slug])).p;
  expect(page).toMatchObject({ result: "held 1200 degrees", lesson: "thicker walls", entries: [{ kind: "choice", body: "aluminium", why: "cheaper", other: "wood" }] });
  expect(JSON.stringify(page)).not.toContain("secret alloy");
  await bin(own, P);
  P = keep;
});

test("a deleted project is hidden from everyone, and only its owner can bring it back", async () => {
  const keep = P;
  P = (await one(own, "insert into projects (title) values ('Boat') returning id")).id;
  await as(mem, "select join_project($1)", [await invite()]);
  const photo = await file(own), theirs = await file(mem), hidden = await file(mem), left = await file(own);
  const mine = await add(own, "hull", false, [photo]);
  await add(mem, "motor", false, [theirs]);
  await add(mem, "their secret", true, [hidden]);
  await as(own, "insert into parts (project_id, name) values ($1,'Pump')", [P]);
  await as(own, "update projects set leftovers_path = $2 where id = $1", [P, left]);
  const slug = (await one(own, "select share_project($1,$2) as s", [P, u()])).s, link = await invite();
  for (const who of [mem, out, null]) await no(who, "select bin_project($1)", [P]);
  await no(own, "delete from projects where id = $1 returning 1", [P]); // never in one step
  await no(own, "update projects set deleted_at = now() where id = $1 returning 1", [P]);
  await no(own, "select delete_binned($1)", [P]); // only from Recently deleted

  await as(own, "select bin_project($1)", [P]);
  for (const who of [own, mem, out]) {
    await no(who, "select 1 from projects where id = $1", [P]);
    for (const t of ["parts", "links", "steps", "project_members"]) await no(who, `select 1 from ${t} where project_id = $1`, [P]);
    await no(who, "select 1 from entries where project_id = $1 and not is_private", [P]);
    await no(who, "select add_entry($1,'x','update','2026-12-01',null,'[]')", [P]);
    await no(who, "update projects set title = 'x' where id = $1 returning 1", [P]);
    await no(who, "update entries set body = 'x' where id = $1 returning 1", [mine]);
    await no(who, "select share_project($1,$2)", [P, u()]);
    await no(who, "select preview_shared_project($1)", [P]);
    await no(who, "select create_invite($1)", [P]);
    await no(who, "select join_project($1)", [link]);
  }
  expect((await one(null, "select get_shared_project($1) as p", [slug])).p).toBeNull();
  // The owner still reaches the files, to clear them. Nobody else does, and a teammate's Only me photo stays out of reach.
  const seen = async (who: string) => (await as(who, "select name from storage.objects where name = any($1) order by 1", [[photo, theirs, hidden, left]])).map((r) => r.name);
  expect(await seen(own)).toEqual([photo, theirs, left].sort());
  expect(await seen(mem)).toEqual([hidden]);
  expect(((await one(own, "select binned_files($1) as f", [P])).f as string[]).sort()).toEqual([photo, theirs, left].sort());
  for (const who of [mem, out]) {
    expect((await one(who, "select binned_projects() as b")).b).toEqual([]);
    expect((await one(who, "select binned_files($1) as f", [P])).f).toEqual([]);
    await no(who, "select restore_project($1)", [P]);
    await no(who, "select delete_binned($1)", [P]);
  }
  expect((await one(own, "select binned_projects() as b")).b).toMatchObject([{ id: P, title: "Boat", expired: false, team: true, photo: theirs }]);

  await as(own, "select restore_project($1)", [P]);
  expect((await as(mem, "select body from entries where project_id = $1 order by body", [P])).map((r) => r.body)).toEqual(["hull", "motor", "their secret"]);
  expect((await one(own, "select shared, deleted_at from projects where id = $1", [P]))).toEqual({ shared: null, deleted_at: null });

  // After 30 days it can only go.
  await as(own, "select bin_project($1)", [P]);
  await db.query("update projects set deleted_at = now() - interval '31 days' where id = $1", [P]);
  await no(own, "select restore_project($1)", [P]);
  expect((await one(own, "select binned_projects() as b")).b).toMatchObject([{ expired: true }]);
  await as(own, "select delete_binned($1)", [P]);
  expect((await db.query("select 1 from entries where project_id = $1", [P])).rows).toEqual([]);
  P = keep;
});

test("a team project you already deleted doesn't stop you deleting your account", async () => {
  const [solo] = (await db.query("insert into auth.users (email) values ('solo@x.my') returning id")).rows.map((r: any) => r.id);
  const keep = P;
  P = (await one(solo, "insert into projects (title) values ('Kite') returning id")).id;
  await as(mem, "select join_project($1)", [await invite(solo)]);
  await no(solo, "select delete_my_account()");
  await as(solo, "select bin_project($1)", [P]);
  await as(solo, "select delete_my_account()");
  expect((await db.query("select 1 from projects where id = $1", [P])).rows).toEqual([]);
  P = keep;
});

test("deleting an account never takes the team's work with it", async () => {
  await as(mem, "select join_project($1)", [await invite()]);
  await no(own, "select delete_my_account()"); // hand it over first
  await as(own, "select hand_over($1,$2)", [P, mem]);
  await no(own, "select share_project($1,$2)", [P, u()]);
  await as(mem, "select share_project($1,$2)", [P, u()]);
  await as(own, "select delete_my_account()");
  const left = (await db.query("select body, author_id from entries")).rows;
  expect(left).toContainEqual({ body: "team note", author_id: null });
  expect(left.map((r: any) => r.body)).not.toContain("owner secret");
  await no(mem, "update entries set body = 'x' where author_id is null returning 1");
  expect((await db.query("select shared -> 'team' as team from projects where id = $1", [P])).rows[0].team).toEqual([]);
});

test("a signed-out visitor can call one function only", async () =>
  expect((await db.query("select proname from pg_proc p join pg_namespace n on n.oid = pronamespace where nspname in ('public','private') and has_function_privilege('anon', p.oid, 'execute')")).rows).toEqual([{ proname: "get_shared_project" }]));
