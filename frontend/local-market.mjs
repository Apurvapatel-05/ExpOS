// Loopback-only Vite middleware. Production authentication stays on Supabase.
import { PGlite } from "@electric-sql/pglite";
import {
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { setup } from "./postgres-schema.mjs";
const derive = promisify(scrypt);
const tables = new Set(
  "businesses products basket threads requests offers messages orders payments shipments documents".split(
    " ",
  ),
);
const hash = (token) => createHash("sha256").update(token).digest("hex");
const reject = (message) => {
  throw new Error(message);
};
const folder = resolve(
  "..",
  process.env.EXPOS_AUTH_TEST === "1" ? ".expos-auth-test" : ".expos-local",
);
async function open() {
  const db = new PGlite(folder);
  if (
    !(await db.query("select to_regclass('auth.users') as users")).rows[0].users
  ) {
    await db.transaction(async (tx) => {
      await setup(tx);
      await tx.exec(`alter table auth.users add column email text unique, add column password_hash bytea, add column salt bytea;
 create table auth.sessions(token text primary key,account uuid references auth.users,expires timestamptz);
 alter table storage.objects add column mime text, add column bytes bytea, add unique(bucket_id,name);
 create policy view_catalog on storage.objects for select to authenticated using(bucket_id='catalog');`);
    });
  }
  await db.exec(
    "create table if not exists auth.recovery(account uuid primary key references auth.users, token text unique not null, expires timestamptz not null)",
  );
  return db;
}
const attempts = [];
async function accounts(db, action, d, res, host) {
  const now = Date.now();
  while (attempts.length && attempts[0] < now - 60000) attempts.shift();
  if (attempts.length >= 25)
    reject("Too many attempts. Try again in one minute.");
  attempts.push(now);
  if (action === "reset") {
    if (
      typeof d.password !== "string" ||
      d.password.length < 8 ||
      d.password.length > 256
    )
      reject("Use 8 to 256 characters for your password.");
    const salt = randomBytes(16),
      digest = await derive(d.password, salt, 64);
    await db.transaction(async (tx) => {
      const row = (
        await tx.query(
          "delete from auth.recovery where token=$1 and expires>now() returning account",
          [hash(String(d.token))],
        )
      ).rows[0];
      if (!row)
        reject("This reset link is invalid or expired. Request a new one.");
      await tx.query(
        "update auth.users set salt=$1,password_hash=$2 where id=$3",
        [salt, digest, row.account],
      );
      await tx.query("delete from auth.sessions where account=$1", [
        row.account,
      ]);
    });
    return null;
  }
  const email = String(d.email || "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    reject("Enter a valid email address.");
  if (action === "forgot") {
    const code = randomBytes(32).toString("hex");
    const created = await db.query(
      "insert into auth.recovery(account,token,expires) select id,$1,now()+interval '15 minutes' from auth.users where email=$2 on conflict(account) do update set token=excluded.token,expires=excluded.expires returning account",
      [hash(code), email],
    );
    if (created.rows.length)
      console.log(
        "Local ExpOS reset: http://" + host + "/reset-password#token=" + code,
      );
    return null;
  }
  if (
    typeof d.password !== "string" ||
    d.password.length < 8 ||
    d.password.length > 256
  )
    reject("Use 8–256 characters for your password.");
  const existing = (
    await db.query("select * from auth.users where email=$1", [email])
  ).rows[0];
  const salt = existing?.salt || randomBytes(16);
  const digest = await derive(d.password, salt, 64);
  let id = existing?.id;
  if (action === "register") {
    if (existing) reject("This email already has an account. Sign in instead.");
    id = randomUUID();
    // Development accounts skip email delivery.
    await db.query(
      "insert into auth.users(id,email_confirmed_at,email,password_hash,salt) values($1,now(),$2,$3,$4)",
      [id, email, digest, salt],
    );
  } else if (!existing || !timingSafeEqual(digest, existing.password_hash))
    reject("Email or password is incorrect.");
  if (action === "login") {
    const profile = (
      await db.query("select role from public.businesses where id=$1", [id])
    ).rows[0];
    if (
      profile
        ? profile.role !== d.role
        : !["buyer", "supplier"].includes(d.role)
    )
      reject(
        "This account does not have the selected role. Choose your assigned role.",
      );
  }
  const token = randomBytes(32).toString("hex");
  await db.query(
    "insert into auth.sessions values($1,$2,now()+interval '7 days')",
    [hash(token), id],
  );
  res.setHeader(
    "Set-Cookie",
    "expos_session=" +
      token +
      "; HttpOnly; SameSite=Strict; Path=/__market; Max-Age=604800",
  );
  return id;
}
export function localMarket(server) {
  let ready;
  server.middlewares.use("/__market", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "application/json");
    const send = (value) => res.end(JSON.stringify(value));
    try {
      const host = req.headers.host;
      if (
        !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
          req.socket.remoteAddress,
        ) ||
        !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
      )
        reject("Local access only.");
      const route = new URL(req.url, "http://" + host);
      const action = route.pathname.slice(1);
      const image = action === "image" && req.method === "GET";
      if (
        !image &&
        (req.method !== "POST" ||
          req.headers.origin !== "http://" + host ||
          req.headers["x-expos"] !== "1")
      )
        reject("Invalid request.");
      const db = await (ready ??= open());
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (action === "upload" ? 10485760 : 65536))
          reject("File or request too large.");
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks);
      const d =
        action === "upload" || image ? {} : JSON.parse(bytes.toString());
      if (["register", "login", "forgot", "reset"].includes(action))
        return send(await accounts(db, action, d, res, host));
      const token = hash(
        req.headers.cookie?.match(
          /(?:^|; )expos_session=([0-9a-f]{64})/,
        )?.[1] || "",
      );
      const id = (
        await db.query(
          "select account from auth.sessions where token=$1 and expires>now()",
          [token],
        )
      ).rows[0]?.account;
      if (action === "session") return send(id || null);
      if (action === "logout") {
        await db.query("delete from auth.sessions where token=$1", [token]);
        res.setHeader(
          "Set-Cookie",
          "expos_session=; HttpOnly; SameSite=Strict; Path=/__market; Max-Age=0",
        );
        return send(null);
      }
      if (!id) {
        res.statusCode = 401;
        return send({ error: "Sign in again." });
      }
      const result = await db.transaction(async (tx) => {
        await tx.query("select set_config('test.uid',$1,true)", [id]);
        await tx.exec("set local role authenticated");
        if (action === "list" && tables.has(d.table))
          return (
            await tx.query("select * from public." + d.table + " order by id")
          ).rows;
        if (action === "trade")
          return (
            await tx.query("select public.trade($1,$2) as result", [
              d.action,
              JSON.stringify(d.d),
            ])
          ).rows[0].result;
        if (action === "upload") {
          const bucket = route.searchParams.get("bucket"),
            path = route.searchParams.get("path");
          const mime = req.headers["content-type"];
          if (
            !["image/jpeg", "image/png", "image/webp"].includes(mime) &&
            !(bucket === "private" && mime === "application/pdf")
          )
            reject("Choose a JPEG, PNG, WebP or private PDF.");
          if (bucket === "catalog" && size > 5242880)
            reject("Product photos must be under 5 MiB.");
          await tx.query(
            "insert into storage.objects(bucket_id,name,mime,bytes) values($1,$2,$3,$4)",
            [bucket, path, mime, bytes],
          );
          return true;
        }
        if (image || action === "download")
          return (
            await tx.query(
              "select mime,bytes from storage.objects where bucket_id=$1 and name=$2",
              [
                image ? "catalog" : "private",
                image ? route.searchParams.get("path") : d.path,
              ],
            )
          ).rows[0];
        reject("Unknown operation.");
      });
      if (image || action === "download") {
        if (!result) reject("File unavailable.");
        res.setHeader("Content-Type", result.mime);
        return res.end(result.bytes);
      }
      return send(result);
    } catch (err) {
      res.statusCode = 400;
      send({ error: err.message });
    }
  });
}
