import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { setup } from "./fixture.mjs";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
const uuid = () => crypto.randomUUID();
const config = { port: 55489, password: uuid(), user: "postgres" };
import { rm } from "node:fs/promises";
const directory = join(tmpdir(), "expos-" + uuid());
const pg = new EmbeddedPostgres({
  ...config,
  databaseDir: directory,
  persistent: true,
  onLog: () => {},
});
const clients = [];
async function connect() {
  const c = new Client({ ...config, host: "127.0.0.1", database: "postgres" });
  await c.connect();
  clients.push(c);
  return c;
}
await pg.initialise();
await pg.start();
try {
  const root = await connect();
  await setup({ exec: (s) => root.query(s) });
  async function account(role) {
    const c = await connect(),
      u = uuid();
    await c.query(
      `insert into auth.users values('${u}',now());set role authenticated;set test.uid='${u}'`,
    );
    const rpc = async (action, d) =>
      (await c.query("select trade($1,$2) id", [action, d])).rows[0].id;
    if (role) await rpc("join", { company: "Test", country: "IN", role });
    return { rpc, c, u };
  }
  const s = await account("supplier"),
    a = await account("buyer"),
    b = await account("buyer");
  const id = await s.rpc("publish", {
    name: "Race",
    category: "Food",
    hs: "100630",
    description: "Long",
    specifications: "A",
    origin: "IN",
    price: 5,
    currency: "USD",
    moq: 2,
    unit: "kg",
    stock: 10,
    capacity: "50",
    lead_days: 3,
    images: [],
  });
  const buy = (c) =>
    c.rpc("buy", {
      id,
      quantity: 7,
      version: 1,
      destination: "Japan",
      terms: "FOB",
      token: uuid(),
    });
  await s.c.query("begin");
  await root.query("begin");
  await root.query("select * from products for update");
  const race = Promise.allSettled([buy(a), buy(b)]);
  await root.query("select pg_sleep(0.15)");
  await root.query("commit");
  await s.c.query("commit");
  assert.equal((await race).filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(
    (await root.query("select stock from products")).rows[0].stock,
    3,
  );
  console.log("Concurrency passed");
  if (process.argv.includes("--browser"))
    await (await import("./browser.mjs")).test(account);
} finally {
  await Promise.all(clients.map((c) => c.end()));
  await pg.stop();
  await rm(directory, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 300,
  });
}
