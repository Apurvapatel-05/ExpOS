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
  await credentials("incorrect-password");
  await button("Sign in");
  await page.getByText("Email or password is incorrect.").waitFor();
  await credentials(password);
  await button("Sign in");
  await page.getByText("buyer dashboard", { exact: true }).waitFor();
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
