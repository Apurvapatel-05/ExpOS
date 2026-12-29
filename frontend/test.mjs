import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { setup } from "./fixture.mjs";
const db = new PGlite();
const id = () => crypto.randomUUID();
const [supplier, buyer, other, admin] = Array.from({ length: 4 }, id);
await setup(db);
await db.exec("alter table auth.users add column email text");
await db.exec(
  (await import("node:fs")).readFileSync(
    "../supabase/migrations/202612300001_admin_access.sql",
    "utf8",
  ),
);
const login = (u) => db.exec(`set role authenticated;set test.uid='${u}'`);
const call = async (action, d = {}) =>
  (await db.query("select trade($1,$2) id", [action, JSON.stringify(d)]))
    .rows[0].id;
const rows = async (table) => (await db.query("select * from " + table)).rows;
for (const u of [supplier, buyer, other, admin]) {
  await db.exec(`reset role; insert into auth.users values('${u}',now())`);
  await login(u);
  await assert.rejects(call("join", { role: "admin" }));
  await call("join", {
    role: u === supplier ? "supplier" : "buyer",
    company: "ABC",
    country: "India",
  });
}
await db.exec(
  `reset role;update businesses set role='admin' where id='${admin}'`,
);
await login(supplier);
const path = supplier + "/documents/test";
await call("document", { path });
await db.exec(`insert into storage.objects values('private','${path}')`);
await assert.rejects(call("review", { id: supplier, path, state: "approved" }));
await login(buyer);
const buyerPath = buyer + "/documents/check";
await call("document", { path: buyerPath });
await assert.rejects(call("review", { id: supplier, path, state: "approved" }));
await assert.rejects(
  db.query("select review_document($1,$2,'approved')", [supplier, path]),
);
assert.equal(
  (await db.query("select claim_admin_invite() ok")).rows[0].ok,
  false,
);
await db.exec(
  "reset role;update auth.users set email='person@example.test' where id='" +
    supplier +
    "'; insert into admin_invitations(email) values('person@example.test')",
);
await login(supplier);
assert.equal(
  (await db.query("select claim_admin_invite() ok")).rows[0].ok,
  true,
);
await assert.rejects(
  db.query("select review_document($1,$2,'approved')", [supplier, path]),
);
await db.query("select review_document($1,$2,'rejected')", [buyer, buyerPath]);
assert.equal(
  (await db.query("select role from businesses where id=$1", [supplier]))
    .rows[0].role,
  "supplier",
);
await login(admin);
assert.equal(
  (await rows("businesses")).find((b) => b.id === buyer).verified,
  false,
);
await login(buyer);
await call("document", { path: buyerPath });
await login(admin);
await call("review", { id: buyer, path: buyerPath, state: "approved" });
assert.equal(
  (await rows("businesses")).find((b) => b.id === buyer).verified,
  true,
);
await call("review", { id: supplier, path, state: "approved" });
await login(supplier);
const data = {
  name: "Rice",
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
};
const product = await call("publish", data);
await login(buyer);
assert.equal((await rows("storage.objects")).length, 0);
await assert.rejects(call("publish", data));
await assert.rejects(db.exec("update products set price=1"));
const buy = {
  id: product,
  quantity: 3,
  destination: "UK",
  terms: "FOB",
  token: id(),
  version: 1,
  price: 1,
};
for (const quantity of [-1, 0, 1, 11, 2.5])
  await assert.rejects(call("buy", { ...buy, quantity }));
await call("cart", { id: product, quantity: 3 });
const thread = await call("rfq", {
  id: product,
  quantity: 3,
  destination: "UK",
  specifications: "A",
  delivery: "soon",
});
await call("send", { id: thread, body: "Hello" });
await login(supplier);
await call("read", { id: thread });
const quote = {
  id: (await rows("requests"))[0].id,
  price: 4,
  currency: "USD",
  terms: "CIF",
  validity: "2099-01-01",
  delivery: "2099-02-01",
};
await call("quote", quote);
await call("quote", quote);
await login(buyer);
const accept = {
  id: (await rows("offers")).find((x) => x.state === "open").id,
  token: id(),
};
const order = await call("accept", accept);
await assert.rejects(call("accept", { ...accept, token: id() }));
assert.equal(Number((await rows("orders"))[0].total), 12);
await assert.rejects(call("advance", { id: order, state: "confirmed" }));
await login(other);
for (const table of ["orders", "messages", "offers", "requests", "threads"])
  assert.equal((await rows(table)).length, 0);
await assert.rejects(call("send", { id: thread, body: "No" }));
await login(supplier);
const advance = (state) =>
  call("advance", { id: order, state, provider: "Test", tracking: "X" });
await assert.rejects(advance("shipped"));
await advance("confirmed");
await login(buyer);
await call("pay", { id: order });
await login(supplier);
for (const s of ["processing", "shipped", "delivered"]) await advance(s);
await login(buyer);
await advance("completed");
const fixed = await call("buy", { ...buy, version: 2 });
await assert.rejects(call("buy", { ...buy, version: 3 }));
assert.equal(
  Number((await rows("orders")).find((x) => x.id === fixed).total),
  15,
);
await call("advance", { id: fixed, state: "cancelled" });
assert.equal((await rows("products"))[0].stock, 7);
await db.close();
console.log("Marketplace SQL checks passed");
