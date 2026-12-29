export const local =
  import.meta.env.DEV &&
  !import.meta.env.VITE_SUPABASE_URL &&
  !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export async function request(path, body = {}, file) {
  const res = await fetch("/__market/" + path, {
    method: "POST",
    headers: {
      "X-ExpOS": "1",
      "Content-Type": file?.type || "application/json",
    },
    body: file || JSON.stringify(body),
  });
  if (res.status === 401)
    window.dispatchEvent(new CustomEvent("account", { detail: null }));
  if (!res.ok) throw Error((await res.json()).error);
  return path === "download" ? res.blob() : res.json();
}
export async function account(path, body) {
  const id = await request(path, body);
  window.dispatchEvent(new CustomEvent("account", { detail: id }));
}
