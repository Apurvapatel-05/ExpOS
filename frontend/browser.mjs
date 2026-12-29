// Local Auth and PostgREST transport doubles. All marketplace writes use the migration.
import { chromium } from "playwright-core";
import { createServer } from "vite";
export async function test(account) {
  const server = await createServer({
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        "http://127.0.0.1:55221",
      ),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test"),
    },
    server: { host: "127.0.0.1", port: 55220, strictPort: true },
  });
  await server.listen();
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const pages = [],
      listeners = new Set();
    async function session(role) {
      const { u, c, rpc } = await account();
      let queue = Promise.resolve();
      function serial(work) {
        const next = queue.then(work);
        queue = next.catch(() => {});
        return next;
      }
      const page = await browser.newPage();
      pages.push(page);
      page.setDefaultTimeout(18000);
      await page.routeWebSocket(/127.0.0.1:55221/, (ws) => {
        let notify;
        ws.onClose(() => listeners.delete(notify));
        ws.onMessage((raw) => {
          const msg = JSON.parse(String(raw)),
            array = Array.isArray(msg);
          const [join, ref, topic, event, payload] = array
            ? msg
            : [msg.join_ref, msg.ref, msg.topic, msg.event, msg.payload];
          const send = (event, payload, r) =>
            ws.send(
              JSON.stringify(
                array
                  ? [join, r, topic, event, payload]
                  : { topic, event, payload, ref: r, join_ref: join },
              ),
            );
          if (event === "phx_join") {
            const changes = payload.config.postgres_changes.map((x, id) => ({
              ...x,
              id: id + 1,
            }));
            send(
              "phx_reply",
              { status: "ok", response: { postgres_changes: changes } },
              ref,
            );
            notify = () =>
              send(
                "postgres_changes",
                {
                  ids: [changes.find((x) => x.table === "messages").id],
                  data: {
                    schema: "public",
                    table: "messages",
                    type: "INSERT",
                    columns: [],
                    record: {},
                    errors: null,
                  },
                },
                null,
              );
            listeners.add(notify);
          } else if (event === "heartbeat")
            send("phx_reply", { status: "ok", response: {} }, ref);
        });
      });
      page.on("pageerror", (err) => console.error(err.message));
      await page.route("http://localhost:8000/**", (route) =>
        route.fulfill({ json: [] }),
      );
      await page.route("http://127.0.0.1:55221/**", async (route) => {
        const req = route.request(),
          path = new URL(req.url()).pathname;
        const json = (x) => route.fulfill({ json: x });
        if (path.startsWith("/auth/"))
          return json({
            user: { id: u, email: role + "@example.org" },
            access_token: "test",
            token_type: "bearer",
            refresh_token: "mock",
            expires_in: 3600,
          });
        try {
          if (path === "/rest/v1/rpc/is_reviewer") return json(false);
          if (path === "/rest/v1/rpc/trade") {
            const { action, d } = req.postDataJSON();
            const result = await serial(() => rpc(action, d));
            if (!["read", "online"].includes(action))
              for (const fn of listeners) fn();
            return json(result);
          }
          const table = path.split("/").pop();
          if (!/^[a-z]+$/.test(table)) throw Error("Unexpected endpoint");
          return json(
            (await serial(() => c.query("select * from " + table))).rows,
          );
        } catch (e) {
          console.error(e.message);
          return route.fulfill({ status: 400, json: { message: e.message } });
        }
      });
      await page.goto("http://127.0.0.1:55220/register");
      await submit(
        page,
        { email: role + "@example.org", password: "test-only-123" },
        "Register",
      );
      await page.locator("select[name=role]").selectOption(role);
      await submit(
        page,
        { company: role + " Co", country: "India" },
        "Create profile",
      );
      await see(page, role + " dashboard");
      return page;
    }
    const click = (p, name) =>
      p.getByText(name, { exact: true }).first().click();
    const see = (p, name) =>
      p.getByText(name, { exact: false }).first().waitFor();
    const submit = async (p, fields, name) => {
      const button = p.getByRole("button", { name, exact: true });
      const form = button.locator("xpath=ancestor::form");
      for (const [key, value] of Object.entries(fields))
        await form.locator("[name=" + key + "]").fill(String(value));
      await button.click();
    };
    const goto = (p, path) => p.goto("http://127.0.0.1:55220/" + path);
    try {
      const s = await session("supplier");
      await click(s, "Add product");
      await submit(
        s,
        {
          name: "Coffee",
          category: "Food",
          hs: "090111",
          origin: "India",
          description: "Arabica",
          specifications: "A",
          price: 10,
          moq: 2,
          unit: "kg",
          stock: 8,
          capacity: "100 kg",
          lead_days: 4,
        },
        "Publish product",
      );
      await see(s, "Archive");
      const b = await session("buyer");
      await click(b, "Find products");
      await b.locator('[placeholder*="Search products"]').fill("Coffee");
      await click(b, "View product");
      await click(b, "Contact supplier");
      await submit(b, { body: "Any discount?" }, "Send");
      await see(b, "Any discount?");
      await goto(s, "messages");
      await s.getByText(/buyer Co · Coffee/).click();
      await see(s, "Any discount?");
      await submit(s, { body: "Please send quantity" }, "Send");
      await see(s, "Please send quantity");

      await see(b, "Please send quantity");
      await goto(b, "marketplace");
      await b.locator('[placeholder*="Search products"]').fill("Coffee");
      await click(b, "View product");
      await click(b, "Request quotation");
      await submit(
        b,
        {
          quantity: 4,
          destination: "London",
          specifications: "A",
          delivery: "June",
        },
        "Send request",
      );
      await see(b, "RFQ · 4");

      await submit(
        s,
        { price: 9, delivery_date: "2099-06-01", validity: "2099-05-01" },
        "Send or revise quote",
      );
      await see(s, "per unit");

      await click(b, "Accept & order");
      await see(b, "USD 36");
      await goto(s, "orders");
      await click(s, "Accept order");
      await click(s, "Mark processing");
      await submit(
        s,
        { provider: "Test Freight", tracking: "TEST01" },
        "Mark shipped",
      );
      await see(s, "TEST01");

      await see(b, "TEST01");
      console.log("Two Edge sessions passed");
    } catch (e) {
      for (const p of pages)
        console.log((await p.locator("body").innerText()).slice(-420));
      throw e;
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}
