// A small stand-in for Supabase, for development and tests only.
// It understands only the requests this app makes. Privacy rules run in real Postgres.
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { openDb, actAs } from "./db.mjs";

const SECRET = "local-only-secret";
const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const hmac = (s) => createHmac("sha256", SECRET).update(s).digest("base64url");
const sign = (claims) => { const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`; return `${h}.${hmac(h)}`; };
function read(token) {
  const [h, p, s] = (token ?? "").split(".");
  if (!s || hmac(`${h}.${p}`) !== s) return null;
  const claims = JSON.parse(Buffer.from(p, "base64url").toString());
  return claims.exp > Date.now() / 1000 ? claims : null;
}
const mimeOf = (name) => (name.endsWith(".mp4") ? "video/mp4" : "image/jpeg");
const id = (name) => { if (!/^[a-z_]+$/.test(name)) throw new Error(`Bad name ${name}`); return `"${name}"`; };

export async function startLocalSupabase({ port = 54321, folder } = {}) {
  if (folder) mkdirSync(folder, { recursive: true });
  const db = await openDb(folder ? join(folder, "db") : undefined);
  const files = join(folder ?? join("/tmp", `logged-${randomUUID()}`), "files");
  const fileAt = (bucket, name) => {
    if (name.includes("..")) throw new Error("Bad path");
    return join(files, bucket, name);
  };
  const flags = { failUploads: false, loseReplies: false, google: "google@example.com", closed: false };
  const codes = new Map(); // one-time codes from the pretend Google

  const userJson = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: {}, created_at: u.created_at });
  const session = (u) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    return { access_token: sign({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp }), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: `r.${u.id}`, user: userJson(u) };
  };
  const findUser = async (col, v) => (await db.query(`select * from auth.users where ${col} = $1`, [v])).rows[0];

  async function handle(req, url, raw) {
    const type = req.headers["content-type"] ?? "";
    const json = () => (raw.length ? JSON.parse(raw.toString()) : {});
    const claims = read((req.headers.authorization ?? "").replace(/^Bearer /, ""));
    const uid = claims?.sub ?? null;
    const p = url.pathname;

    if (p.startsWith("/auth/v1/")) {
      const what = p.slice(9);
      if (what === "settings") return [200, { external: { google: !!flags.google, email: true }, disable_signup: flags.closed }];
      if (what === "authorize") {
        // Stands in for Google's own page: signs in as flags.google straight away.
        const back = new URL(url.searchParams.get("redirect_to"));
        const known = await findUser("email", flags.google);
        if (!known && flags.closed) { back.searchParams.set("error", "access_denied"); back.searchParams.set("error_code", "signup_disabled"); return [302, back.href]; }
        await db.query("insert into auth.users (email) values ($1) on conflict do nothing", [flags.google]);
        const code = randomUUID();
        codes.set(code, flags.google);
        back.searchParams.set("code", code);
        return [302, back.href];
      }
      if (what === "otp") {
        const { email } = json();
        await db.query("insert into auth.users (email) values ($1) on conflict do nothing", [email.toLowerCase()]);
        console.log(`Sign-in code for ${email}: 123456`);
        return [200, {}];
      }
      if (what === "verify") {
        const { email, token } = json();
        const u = await findUser("email", (email ?? "").toLowerCase());
        if (!u || token !== "123456") return [403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }];
        return [200, session(u)];
      }
      if (what === "token" && url.searchParams.get("grant_type") === "pkce") {
        const { auth_code } = json(), email = codes.get(auth_code);
        codes.delete(auth_code);
        return email ? [200, session(await findUser("email", email))] : [400, { error_code: "bad_code", msg: "Used or unknown code" }];
      }
      if (what === "token") {
        const u = await findUser("id", json().refresh_token.slice(2));
        return u ? [200, session(u)] : [400, { error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" }];
      }
      if (what === "user") {
        const u = uid && (await findUser("id", uid));
        return u ? [200, userJson(u)] : [401, { msg: "Not signed in" }];
      }
      if (what === "logout") return [204];
      return [404, { msg: `Not supported locally: ${what}` }];
    }

    if (p.startsWith("/rest/v1/rpc/")) {
      const fn = id(p.slice(13));
      const args = Object.entries(json());
      const { rows } = await actAs(db, uid, (tx) =>
        tx.query(`select public.${fn}(${args.map(([k], i) => `${id(k)} => $${i + 1}`).join(", ")}) as r`,
          args.map(([, v]) => (v && typeof v === "object" ? JSON.stringify(v) : v))));
      return [200, rows[0].r === "" ? null : rows[0].r];
    }

    if (p.startsWith("/rest/v1/")) {
      const table = `public.${id(p.slice(9))}`;
      const params = [];
      const put = (v) => `$${params.push(v)}`;
      const where = [];
      let order = "", limit = "";
      for (const [k, v] of url.searchParams) {
        if (k === "select" || k === "columns" || k === "on_conflict") continue;
        if (k === "order") order = " order by " + v.split(",").map((o) => { const [c, dir] = o.split("."); return `${id(c)} ${dir === "desc" ? "desc" : "asc"}`; }).join(", ");
        else if (k === "limit") limit += ` limit ${Number(v)}`;
        else if (k === "offset") limit += ` offset ${Number(v)}`;
        else if (v.startsWith("eq.")) where.push(`${id(k)} = ${put(v.slice(3))}`);
        else if (v.startsWith("in.(")) where.push(`${id(k)}::text in (${v.slice(4, -1).split(",").map((x) => put(x.replaceAll('"', ""))).join(", ") || "null"})`);
        else throw new Error(`Filter not supported locally: ${k}=${v}`);
      }
      const cond = () => (where.length ? ` where ${where.join(" and ")}` : "");
      const select = url.searchParams.get("select");
      const cols = !select || select === "*" ? "*" : select.split(",").map(id).join(", ");
      const back = /return=representation/.test(req.headers.prefer ?? "");
      const ret = back ? ` returning ${cols}` : "";
      let sql;
      if (req.method === "GET") sql = `select ${cols} from ${table}${cond()}${order}${limit}`;
      else if (req.method === "DELETE") sql = `delete from ${table}${cond()}${ret}`;
      else if (req.method === "PATCH") sql = `update ${table} set ${Object.entries(json()).map(([k, v]) => `${id(k)} = ${put(v)}`).join(", ")}${cond()}${ret}`;
      else {
        const body = json();
        const list = Array.isArray(body) ? body : [body];
        const keys = Object.keys(list[0]);
        sql = `insert into ${table} (${keys.map(id).join(", ")}) values ${list.map((r) => `(${keys.map((k) => put(r[k])).join(", ")})`).join(", ")}`;
        if (/merge-duplicates/.test(req.headers.prefer ?? "")) sql += ` on conflict (id) do update set ${keys.map((k) => `${id(k)} = excluded.${id(k)}`).join(", ")}`;
        sql += ret;
      }
      const { rows } = await actAs(db, uid, (tx) => tx.query(sql, params));
      if (req.method !== "GET" && !back) return [204];
      if ((req.headers.accept ?? "").includes("pgrst.object")) {
        return rows.length === 1 ? [200, rows[0]] : [406, { code: "PGRST116", message: "Expected one row", details: `The result contains ${rows.length} rows` }];
      }
      return [200, rows];
    }

    if (p.startsWith("/storage/v1/object")) {
      const rest = decodeURIComponent(p.slice(19));
      const split = (s) => [s.slice(0, s.indexOf("/")), s.slice(s.indexOf("/") + 1)];
      const canSee = async (bucket, name) => (await actAs(db, uid, (tx) => tx.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [bucket, name]))).rows.length > 0;
      const add = (bucket, name) => actAs(db, uid, (tx) => tx.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]));

      if (req.method === "GET") {
        const [mode, tail] = split(rest);
        const [bucket, name] = split(tail);
        if (mode === "public") {
          const { rows } = await db.query("select public from storage.buckets where id = $1", [bucket]);
          if (!rows[0]?.public) return [400, { message: "Bucket not found" }];
        } else if (mode === "sign") {
          if (read(url.searchParams.get("token"))?.url !== `${bucket}/${name}`) return [400, { message: "InvalidSignature" }];
        } else {
          const [own, path] = split(rest); // a signed-in download
          if (!(await canSee(own, path))) return [404, { message: "Object not found" }];
          return [200, readFileSync(fileAt(own, path)), mimeOf(path)];
        }
        const f = fileAt(bucket, name);
        return existsSync(f) ? [200, readFileSync(f), mimeOf(name)] : [404, { message: "Object not found" }];
      }
      if (rest === "copy") {
        const { bucketId, sourceKey, destinationBucket, destinationKey } = json();
        if (!(await canSee(bucketId, sourceKey))) return [404, { message: "Object not found" }];
        await add(destinationBucket ?? bucketId, destinationKey);
        const to = fileAt(destinationBucket ?? bucketId, destinationKey);
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(fileAt(bucketId, sourceKey), to);
        return [200, { Key: destinationKey }];
      }
      if (rest.startsWith("sign/")) {
        const { paths, expiresIn } = json();
        if (!paths) { // one file
          const [bucket, path] = split(rest.slice(5));
          if (!(await canSee(bucket, path))) return [400, { message: "Object not found" }];
          return [200, { signedURL: `/object/sign/${bucket}/${path}?token=${sign({ url: `${bucket}/${path}`, exp: Math.floor(Date.now() / 1000) + expiresIn })}` }];
        }
        const bucket = rest.slice(5);
        const out = [];
        for (const path of paths) {
          const ok = await canSee(bucket, path);
          const token = sign({ url: `${bucket}/${path}`, exp: Math.floor(Date.now() / 1000) + expiresIn });
          out.push({ path, error: ok ? null : "Either the object does not exist or you do not have access to it", signedURL: ok ? `/object/sign/${bucket}/${path}?token=${token}` : null });
        }
        return [200, out];
      }
      if (req.method === "DELETE") {
        const gone = [];
        for (const name of json().prefixes) {
          const { rows } = await actAs(db, uid, (tx) => tx.query("delete from storage.objects where bucket_id = $1 and name = $2 returning name", [rest, name]));
          if (rows.length) { rmSync(fileAt(rest, name), { force: true }); gone.push({ name }); }
        }
        return [200, gone];
      }
      if (flags.failUploads) return [503, { message: "Upload failed" }];
      const [bucket, name] = split(rest);
      const { rows } = await db.query("select * from storage.buckets where id = $1", [bucket]);
      let body = raw, mime = type;
      if (type.includes("multipart")) {
        const form = await new Response(raw, { headers: { "content-type": type } }).formData();
        const file = [...form.values()].find((v) => typeof v !== "string");
        body = Buffer.from(await file.arrayBuffer());
        mime = file.type;
      }
      if (!rows[0]?.allowed_mime_types.includes(mime)) return [415, { message: `mime type ${mime} is not supported` }];
      if (body.length > Number(rows[0].file_size_limit)) return [413, { message: "The object exceeded the maximum allowed size" }];
      if ((await db.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [bucket, name])).rows.length) {
        return [400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" }];
      }
      await add(bucket, name);
      const f = fileAt(bucket, name);
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, body);
      if (flags.loseReplies) return [503, { message: "The reply was lost" }];
      return [200, { Key: `${bucket}/${name}`, Id: randomUUID() }];
    }
    return [404, { message: "Not found" }];
  }

  const server = createServer(async (req, res) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*, authorization", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
    if (req.method === "OPTIONS") {
      return res.writeHead(204, { ...cors, "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,PUT" }).end();
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    let status, body, type;
    try {
      [status, body, type] = await handle(req, new URL(req.url, `http://localhost:${port}`), Buffer.concat(chunks));
    } catch (e) {
      status = e.code === "42501" ? 403 : 400;
      body = { code: e.code, message: e.message };
    }
    if (status === 302) return res.writeHead(302, { location: body }).end();
    res.writeHead(status, { ...cors, "content-type": type ?? "application/json" });
    res.end(status === 204 ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body ?? null));
  });
  await new Promise((r) => server.listen(port, r));
  return { db, files, flags, url: `http://localhost:${port}`, stop: async () => { server.closeAllConnections(); server.close(); await db.close(); } };
}
