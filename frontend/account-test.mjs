import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
process.env.EXPOS_AUTH_TEST = "1";
const server = await createServer({
  server: { host: "127.0.0.1", port: 55222, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
const email = crypto.randomUUID() + "@example.test";
const password = crypto.randomUUID();
const fill = (name, value) => page.locator("[name=" + name + "]").fill(value);
const button = (name) =>
  page.getByRole("button", { name, exact: true }).click();
const credentials = async (pass) => {
  await fill("email", email);
  await fill("password", pass);
  const field = page.locator("[name=password]");
  assert.equal(await field.getAttribute("type"), "password");
  await button("Show password");
  assert.equal(await field.getAttribute("type"), "text");
  assert.ok((await field.inputValue()) === pass);
  await button("Hide password");
  assert.equal(await field.getAttribute("type"), "password");
  assert.ok((await field.inputValue()) === pass);
};
page.setDefaultTimeout(30000);
try {
  await page.goto("http://127.0.0.1:55222/login");
  for (const role of ["Supplier", "Admin"]) {
    await page.getByText(role, { exact: true }).click();
    assert.deepEqual(
      await page
        .locator("form input")
        .evaluateAll((inputs) => inputs.map((i) => i.name)),
      ["email", "password"],
    );
    await page.getByText("Forgot password?", { exact: true }).waitFor();
    await page.getByText("New to ExpOS?", { exact: false }).waitFor();
  }
  await page.getByRole("link", { name: "Create account" }).click();
  await page.getByRole("heading", { name: "Create admin account" }).waitFor();
  assert.deepEqual(
    await page
      .locator("form input")
      .evaluateAll((inputs) => inputs.map((i) => i.name)),
    ["email", "password"],
  );
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  assert.ok(await page.getByRole("radio", { name: "Admin" }).isChecked());
  await page.goto("http://127.0.0.1:55222/register");
  await credentials(password);
  const fonts = await page.evaluate(() =>
    ["body", "h1", "input", "form button"].map(
      (selector) =>
        getComputedStyle(document.querySelector(selector)).fontFamily,
    ),
  );
  console.log(fonts);
  assert.equal(new Set(fonts).size, 1);
  await button("Register");
  await fill("company", "Local test");
  await fill("country", "India");
  await button("Create profile");
  await page.getByText("buyer dashboard", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("buyer dashboard", { exact: true }).waitFor();
  await button("Sign out");
  for (const role of ["Supplier", "Admin"]) {
    await page.getByText(role, { exact: true }).click();
    await credentials(password);
    await button("Sign in");
    await page.getByText(/does not have the selected role/).waitFor();
    assert.ok(page.url().endsWith("/login"));
  }
  await page.getByText("Buyer", { exact: true }).click();
  await credentials("incorrect-password");
  await button("Sign in");
  await page.getByText("Email or password is incorrect.").waitFor();
  await credentials(password);
  await button("Sign in");
  await page.getByText("buyer dashboard", { exact: true }).waitFor();
  await button("Sign out");
  await page.getByText("Forgot password?", { exact: true }).click();
  let link;
  const log = console.log;
  try {
    console.log = (msg, ...args) => {
      if (String(msg).startsWith("Local ExpOS reset: ")) link = msg.slice(19);
      else log(msg, ...args);
    };
    await fill("email", email);
    await button("Send reset link");
    await page.getByText(/local Vite terminal/).waitFor();
  } finally {
    console.log = log;
  }
  assert.ok(link?.startsWith("http://127.0.0.1:55222/reset-password#token="));
  const replacement = crypto.randomUUID();
  await page.goto(link);
  await fill("password", replacement);
  await button("Update password");
  await page.getByText(/Password updated/).waitFor();
  await page.getByText("Back to sign in").click();
  await credentials(password);
  await button("Sign in");
  await page.getByText("Email or password is incorrect.").waitFor();
  await credentials(replacement);
  await button("Sign in");
  await page.getByText("buyer dashboard", { exact: true }).waitFor();
  await button("Sign out");
  await page.waitForURL("**/login");
  await page.goto(link);
  await fill("password", password);
  await button("Update password");
  await page.getByText(/invalid or expired/).waitFor();
  console.log("One-time reset, old password rejection and new login passed");
  console.log(
    "Account creation, session persistence, logout, invalid password and login passed",
  );
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(0, 350));
  throw e;
} finally {
  await browser.close();
  await server.close();
}
