import { useState, useEffect } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import {
  Eye,
  EyeOff,
  ShoppingBag,
  Factory,
  ShieldCheck,
  Package,
  MessagesSquare,
  Store,
} from "lucide-react";
import {
  Logo,
  ThemeToggle,
  Layout,
  PageHeader,
  StatCard,
  Dashboard,
  Markets,
  Landing,
} from "./App";
import TradeAtlas from "./TradeAtlas";
import "./Workspace.css";
import { createClient } from "@supabase/supabase-js";
import { local, request, account as localAccount } from "./local";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const callback = new URLSearchParams(location.hash.slice(1));
const recovery = callback.get("type") === "recovery";
const expired =
  callback.has("error") ||
  new URLSearchParams(location.search).has("error_code");
const localToken =
  local && location.pathname === "/reset-password"
    ? callback.get("token")
    : null;
if (localToken) history.replaceState(history.state, "", location.pathname);
const db = url && key ? createClient(url, key) : null;
const tables =
  "businesses products basket threads requests offers messages orders payments shipments documents".split(
    " ",
  );
const rpc = async (action, d = {}) =>
  local
    ? request("trade", { action, d })
    : checked(await db.rpc("trade", { action, d }));
function checked({ data, error }) {
  if (error) throw error;
  return data;
}
async function list(table) {
  if (local) return request("list", { table });
  const rows = [];
  for (;;) {
    const page = checked(
      await db
        .from(table)
        .select("*")
        .order("id")
        .range(rows.length, rows.length + 499),
    );
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}
const labels = {
  hs: "HS code",
  moq: "Minimum order quantity",
  capacity: "Production capacity",
  lead_days: "Delivery lead time (days)",
  origin: "Country of origin",
  price: "Unit price",
  terms: "Shipping terms",
  validity: "Valid through",
  bio: "Business description",
  delivery_date: "Delivery date",
};
function PasswordField({ attrs, register }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const action = visible ? "Hide password" : "Show password";
  return (
    <div className="password-field">
      <label htmlFor="account-password">Password</label>
      <div className="password-input">
        <input
          {...attrs}
          id="account-password"
          type={visible ? "text" : "password"}
          minLength={8}
          autoComplete={register ? "new-password" : "current-password"}
        />
        <button
          type="button"
          aria-label={action}
          title={action}
          aria-controls="account-password"
          onClick={() => setVisible((v) => !v)}
        >
          <Icon size={19} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
function Form({ fields = "", values = {}, submit, title, children }) {
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  return (
    <form
      className="deal"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (busy) return;
        set(true);
        fail("");
        try {
          const d = Object.fromEntries(
            [...new FormData(form)]
              .filter(([, v]) => typeof v === "string" && v.trim())
              .map(([k, v]) => [k, k === "password" ? v : v.trim()]),
          );
          await submit(d, form);
          form.reset();
        } catch (err) {
          fail(err.message);
        } finally {
          set(false);
        }
      }}
    >
      {fields
        .split(" ")
        .filter(Boolean)
        .map((field) => {
          const name = field.replace("?", ""),
            attrs = {
              name,
              required: !field.includes("?"),
              defaultValue:
                values[name] ?? (name === "currency" ? "USD" : undefined),
            };
          if (name === "password")
            return (
              <PasswordField
                key={field}
                attrs={attrs}
                register={title !== "Sign in"}
              />
            );
          return (
            <label key={field}>
              {labels[name] || name.replaceAll("_", " ")}
              {name === "role" || name === "terms" ? (
                <select {...attrs}>
                  {(name === "role"
                    ? ["buyer", "supplier"]
                    : ["FOB", "CIF", "EXW"]
                  ).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : ["description", "bio", "specifications", "body"].includes(
                  name,
                ) ? (
                <textarea {...attrs} rows="3" />
              ) : (
                <input
                  {...attrs}
                  type={
                    ["quantity", "price", "stock", "moq", "lead_days"].includes(
                      name,
                    )
                      ? "number"
                      : name === "email"
                        ? name
                        : ["validity", "delivery_date"].includes(name)
                          ? "date"
                          : "text"
                  }
                  min={
                    name === "price"
                      ? 0.0001
                      : ["stock", "lead_days"].includes(name)
                        ? 0
                        : 1
                  }
                  step={name === "price" ? 0.0001 : 1}
                  pattern={
                    name === "currency"
                      ? "[A-Z]{3}"
                      : name === "hs"
                        ? "[0-9]{6,10}"
                        : undefined
                  }
                  autoComplete={name === "email" ? "email" : undefined}
                />
              )}
            </label>
          );
        })}
      {children}
      {error && <p role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>
        {busy ? "Working…" : title}
      </button>
    </form>
  );
}
const signInRoles = [
  ["buyer", "Buyer", ShoppingBag],
  ["supplier", "Supplier", Factory],
  ["admin", "Admin", ShieldCheck],
];

async function signIn(credentials, role) {
  if (local) return localAccount("login", { ...credentials, role });
  // Keep a candidate session out of the workspace until the stored role matches.
  const candidate = createClient(url, key, {
    auth: {
      storageKey: "expos-role-check",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  const { user, session } = checked(
    await candidate.auth.signInWithPassword(credentials),
  );
  try {
    const profile = checked(
      await candidate
        .from("businesses")
        .select("role")
        .eq("id", user.id)
        .maybeSingle(),
    );
    if (role === "admin") {
      if (!checked(await candidate.rpc("claim_admin_invite")))
        throw Error(
          "This account does not have admin access. Ask the site owner for an invitation or select your business role.",
        );
    } else if (profile && profile.role !== role)
      throw Error(
        "This account does not have the selected role. Choose your assigned role.",
      );
    checked(
      await db.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      }),
    );
  } catch (error) {
    await candidate.auth.signOut({ scope: "local" });
    throw error;
  }
}
function Auth({
  initialRole = "buyer",
  onSignIn,
  register,
  forgot = false,
  reset = false,
  valid = false,
}) {
  const [role, chooseRole] = useState(initialRole);
  const adminSignup = register && role === "admin";
  const signingIn = !register && !forgot && !reset;
  const [done, finish] = useState(false);
  const heading = forgot
    ? "Forgot password?"
    : reset
      ? "Reset password"
      : register
        ? adminSignup
          ? "Create admin account"
          : "Create account"
        : "Welcome back";
  const [notice, set] = useState("");
  return (
    <div className="auth-page">
      <div className="auth-brand">
        <Link to="/">
          <Logo />
        </Link>
        <h2>
          Global trade,
          <br />
          made intelligent.
        </h2>
        <TradeAtlas />
      </div>
      <div className="auth-form-wrap">
        <section className="auth-form">
          <ThemeToggle />
          <Link className="auth-back" to="/">
            ← Back to ExpOS
          </Link>
          <h1>{heading}</h1>
          {adminSignup && (
            <p>
              Use the email and invitation code from the site owner. If you
              already have an ExpOS account, sign in as Admin with your existing
              password to accept your invitation.
            </p>
          )}
          {signingIn && (
            <>
              <fieldset className="role-select">
                <legend>Sign in as</legend>
                <div>
                  {signInRoles.map(([value, label, Icon]) => (
                    <label key={value}>
                      <input
                        type="radio"
                        name="sign-in-role"
                        value={value}
                        checked={role === value}
                        onChange={() => chooseRole(value)}
                      />
                      <span>
                        <Icon size={18} aria-hidden="true" />
                        {label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {role === "admin" && (
                <p className="role-note">
                  Use your existing password if the site owner has authorized
                  your email.
                </p>
              )}
            </>
          )}
          {!db && !local ? (
            <p>Account services are unavailable. Please try again later.</p>
          ) : forgot ? (
            <>
              <p>Enter your account email to request a password reset link.</p>
              <Form
                fields="email"
                title="Send reset link"
                submit={async ({ email }) => {
                  if (local) await request("forgot", { email });
                  else
                    checked(
                      await db.auth.resetPasswordForEmail(email, {
                        redirectTo: location.origin + "/app",
                      }),
                    );
                  set(
                    local
                      ? "If an account exists, open the link in the local Vite terminal within 15 minutes."
                      : "If an account exists, check your inbox for a password reset link.",
                  );
                }}
              />
            </>
          ) : reset ? (
            done ? (
              <p role="status">
                Password updated. Sign in with your new password.
              </p>
            ) : !valid ? (
              <p role="alert">
                This link is invalid or expired. Request another reset link.
              </p>
            ) : (
              <>
                <p>Choose a new password with at least 8 characters.</p>
                <Form
                  fields="password"
                  title="Update password"
                  submit={async ({ password }) => {
                    if (local)
                      await localAccount("reset", {
                        password,
                        token: localToken,
                      });
                    else {
                      checked(await db.auth.updateUser({ password }));
                      checked(await db.auth.signOut());
                    }
                    finish(true);
                  }}
                />
              </>
            )
          ) : (
            <Form
              key={role}
              fields={
                adminSignup
                  ? "email invitation_code password"
                  : "email password"
              }
              title={register ? "Register" : "Sign in"}
              submit={async (d) => {
                if (!register) return onSignIn(d, role);
                if (adminSignup) {
                  if (local)
                    throw Error(
                      "Use the hosted ExpOS site to accept admin invitations.",
                    );
                  if (
                    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(
                      d.invitation_code,
                    ) ||
                    !checked(
                      await db.rpc("check_admin_invite", {
                        address: d.email,
                        invitation: d.invitation_code,
                      }),
                    )
                  )
                    throw Error(
                      "Check your invited email and code. Invitations expire after 24 hours.",
                    );
                }
                if (local) return localAccount("register", d);
                checked(
                  await db.auth.signUp({
                    email: d.email,
                    password: d.password,
                    options: { emailRedirectTo: location.origin + "/app" },
                  }),
                );
                set(
                  adminSignup
                    ? "Verify your email and accept the invitation, or sign in as Admin if your account already exists."
                    : "Check your inbox to verify your email, then complete your business profile.",
                );
              }}
            />
          )}
          <p role="status">{notice}</p>
          <div className="auth-switch">
            {forgot || reset ? (
              <>
                {reset && !done && (
                  <>
                    <Link to="/forgot-password">Request another link</Link>
                    <br />
                  </>
                )}
                <Link reloadDocument to="/login">
                  Back to sign in
                </Link>
              </>
            ) : (
              <>
                {!register && (
                  <>
                    <Link to="/forgot-password">Forgot password?</Link>
                    <br />
                  </>
                )}
                {role === "admin" ? (
                  <Link
                    to={register ? "/login?role=admin" : "/register?role=admin"}
                  >
                    {register ? "Sign in as Admin" : "Create admin account"}
                  </Link>
                ) : (
                  <>
                    {register ? "Already have an account? " : "New to ExpOS? "}
                    <Link to={register ? "/login" : "/register"}>
                      {register ? "Sign in" : "Create account"}
                    </Link>
                  </>
                )}
              </>
            )}{" "}
          </div>
          {local && (
            <p className="local-note">
              Local accounts stay on this computer. Email verification is off.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
export default function App() {
  const { pathname: path, search } = useLocation();
  const [selectedRole, selectRole] = useState("buyer");
  const [recovering, recover] = useState(recovery);
  const [user, set] = useState(db || local ? undefined : null);
  useEffect(() => {
    if (local) {
      const change = (e) => set(e.detail);
      window.addEventListener("account", change);
      request("session")
        .then(set)
        .catch(() => set(null));
      return () => window.removeEventListener("account", change);
    }
    if (db) {
      const { data } = db.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") recover(true);
        set(session?.user.id || null);
      });
      return () => data.subscription.unsubscribe();
    }
  }, []);
  if (path === "/forgot-password") return <Auth key="forgot" forgot />;
  if (
    path === "/reset-password" ||
    ((recovering || expired) && ["/app", "/"].includes(path))
  ) {
    if (user === undefined) return <p>Checking reset link...</p>;
    return (
      <Auth
        key="reset"
        reset
        valid={local ? !!localToken : !!user && recovering && !expired}
      />
    );
  }
  if (["/", "/about"].includes(path)) return <Landing />;
  if (user === undefined) return <p>Loading account…</p>;
  if (!user && path === "/admin")
    return <Navigate replace to="/login?role=admin" />;
  if (!user)
    return (
      <Auth
        initialRole={
          signInRoles.find(
            ([v]) => v === new URLSearchParams(search).get("role"),
          )?.[0] || "buyer"
        }
        onSignIn={async (d, role) => {
          selectRole(role);
          await signIn(d, role);
        }}
        key={path + search}
        register={path === "/register"}
      />
    );
  if (["/login", "/register"].includes(path))
    return (
      <Navigate replace to={selectedRole === "admin" ? "/admin" : "/app"} />
    );
  return <Workspace key={user} user={user} selectedRole={selectedRole} />;
}
async function upload(file, folder, bucket = "private") {
  const path = folder + "/" + crypto.randomUUID();
  if (local)
    await request("upload?" + new URLSearchParams({ path, bucket }), {}, file);
  else checked(await db.storage.from(bucket).upload(path, file));
  return path;
}
async function download(path) {
  const blob = local
    ? await request("download", { path })
    : checked(await db.storage.from("private").download(path));
  save(
    blob,
    "ExpOS-" + path.split("/").pop() + "." + (blob.type.split("/")[1] || "bin"),
  );
}
function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const imageSrc = (path) =>
  local
    ? "/__market/image?path=" + encodeURIComponent(path)
    : db.storage.from("catalog").getPublicUrl(path).data.publicUrl;
function Workspace({ user, selectedRole }) {
  const [data, set] = useState(null),
    [error, fail] = useState(""),
    [offline, warn] = useState(false);
  const [revision, refresh] = useState(0);
  const reload = () => refresh((i) => i + 1);
  const nav = useNavigate(),
    { pathname } = useLocation();
  const [, page, id] = pathname.split("/");
  const businessProfile = data?.businesses.find((b) => b.id === user);
  const canReview = businessProfile?.role === "admin" || data?.reviewer;
  const me =
    businessProfile ||
    (canReview
      ? { id: user, role: "admin", company: "ExpOS", country: "Administration" }
      : null);
  const unread =
    data?.messages.filter((m) => m.sender !== user && !m.read_at) || [];
  const pending = unread.filter((m) => m.thread === id).length;
  useEffect(() => {
    let active = true;
    Promise.all([
      ...tables.map(async (t) => [t, await list(t)]),
      ...(local
        ? []
        : [
            db
              .rpc("is_reviewer")
              .then((result) => ["reviewer", checked(result)]),
          ]),
    ])
      .then((entries) => {
        if (active) set({ ...Object.fromEntries(entries), now: Date.now() });
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  useEffect(() => {
    let timer;
    if (local) {
      const interval = setInterval(() => {
        if (!document.hidden) reload();
      }, 4000);
      return () => clearInterval(interval);
    }
    const channel = db.channel("workspace");
    for (const table of tables)
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        (change) => {
          if (table === "businesses" && change.eventType === "UPDATE") {
            set(
              (old) =>
                old && {
                  ...old,
                  now: Date.now(),
                  businesses: old.businesses.map((b) =>
                    b.id === change.new.id ? change.new : b,
                  ),
                },
            );
            return;
          }
          if (!timer)
            timer = setTimeout(() => {
              timer = null;
              reload();
            }, 180);
        },
      );
    channel.subscribe((status) => {
      warn(status !== "SUBSCRIBED");
      if (status === "SUBSCRIBED") reload();
    });
    const fallback = setInterval(reload, 60000);
    document.addEventListener("visibilitychange", reload);
    return () => {
      clearTimeout(timer);
      clearInterval(fallback);
      document.removeEventListener("visibilitychange", reload);
      db.removeChannel(channel);
    };
  }, []);
  useEffect(() => {
    if (!businessProfile?.id) return;
    const beat = () => {
      if (!document.hidden) rpc("online").catch((e) => fail(e.message));
    };
    beat();
    const interval = setInterval(beat, 45000);
    return () => clearInterval(interval);
  }, [businessProfile?.id]);
  useEffect(() => {
    if (pending && page === "messages" && !document.hidden)
      rpc("read", { id })
        .then(reload)
        .catch((e) => fail(e.message));
  }, [pending, page, id, data?.now]);
  async function run(action, d, path) {
    const result =
      action === "review" && !local
        ? checked(
            await db.rpc("review_document", {
              subject: d.id,
              file_path: d.path,
              decision: d.state,
            }),
          )
        : await rpc(action, d);
    reload();
    if (path) nav(path + result);
    return result;
  }
  async function act(fn) {
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
      window.scrollTo(0, 0);
    }
  }
  const logout = () =>
    act(async () => {
      if (local) await localAccount("logout");
      else checked(await db.auth.signOut({ scope: "local" }));
      nav("/login");
    });
  const notice = (
    <>
      {error && (
        <div role="alert">
          {error}{" "}
          <button
            className="btn ghost"
            onClick={() => {
              fail("");
              reload();
            }}
          >
            Retry
          </button>
        </div>
      )}
      {offline && <p>Live updates disconnected. Refreshing every minute.</p>}
    </>
  );
  if (data && page === "admin" && !canReview)
    return (
      <section className="panel desk">
        <Logo />
        <h2>Administrator access required</h2>
        <p>
          This account cannot approve businesses. Sign in with your assigned
          administrator account.
        </p>
        <div className="row">
          <Link className="btn primary" to="/app">
            My workspace
          </Link>
          <button className="btn ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </section>
    );
  if (!me)
    return (
      <div className="panel desk">
        <Logo />
        {notice}
        {data ? (
          <>
            <h2>Complete your business profile</h2>
            {!local && (
              <div>
                Invited as an administrator?{" "}
                <button
                  className="btn ghost"
                  onClick={() =>
                    act(async () => {
                      if (!checked(await db.rpc("claim_admin_invite")))
                        throw Error(
                          "No active invitation for this verified account.",
                        );
                      reload();
                      nav("/admin");
                    })
                  }
                >
                  Accept admin invitation
                </button>
              </div>
            )}
            <Form
              values={{
                role: selectedRole === "supplier" ? "supplier" : "buyer",
              }}
              fields="company country role"
              title="Create profile"
              submit={(d) => run("join", d)}
            />
            <p>
              After creating your profile, submit your business document under
              Profile for admin review. Your role is permanent.
            </p>
          </>
        ) : (
          <p>Loading workspace…</p>
        )}
        <button className="btn ghost" onClick={logout}>
          Sign out
        </button>
      </div>
    );
  const { businesses, products, orders, basket, documents } = data;
  const business = (k) => businesses.find((b) => b.id === k);
  const buyer = me.role === "buyer",
    supplier = me.role === "supplier";
  const btn = (label, fn) => (
    <button className="btn ghost" onClick={() => act(fn)}>
      {label}
    </button>
  );
  const link = (to, label) => (
    <Link className="btn ghost" to={to}>
      {label}
    </Link>
  );
  const own = products.filter((p) => p.supplier === user);
  const doc = documents.find((x) => x.id === user);
  const p = products.find((x) => x.id === id);
  const account = business(id);
  const title = {
    app: me.role + " dashboard",
    profile: "Business profile",
    marketplace: "Marketplace",
    products: "My products",
    cart: "Cart & saved products",
    orders: "Order history",
    messages: "Messages",
    rfqs: "Requests for quotation",
    edit: id ? "Edit product" : "Add product",
    suppliers: "Supplier directory",
    buyers: "Buyer directory",
    admin: "Buyer and supplier approvals",
    product: p?.name,
    company: account?.company,
  };
  const directory = businesses.filter(
    (x) => x.role === (page === "buyers" ? "buyer" : "supplier"),
  );
  function view() {
    switch (page) {
      case "app":
        if (me.role === "admin") return <Navigate replace to="/admin" />;
        return (
          <>
            <div className="stats-grid">
              <StatCard
                label="Orders"
                value={orders.length}
                icon={Package}
                change="All statuses"
              />
              <StatCard
                label="Unread"
                value={unread.length}
                icon={MessagesSquare}
                change="Incoming messages"
              />
              <StatCard
                label={supplier ? "My listings" : "Published listings"}
                value={
                  supplier
                    ? own.length
                    : products.filter((x) => x.published).length
                }
                icon={Store}
                change="Marketplace"
              />
            </div>
            <section className="panel">
              <h2>{me.company}</h2>
              <p>
                {me.verified
                  ? "Verified business"
                  : doc?.state === "pending"
                    ? "Document submitted. Awaiting admin review."
                    : doc?.state === "rejected"
                      ? "Document rejected. Upload a replacement in Profile."
                      : "Submit a business document in Profile for verification."}
              </p>
              <div className="row">
                {link("/profile", "Manage profile")}
                {supplier
                  ? link("/edit", "Add product")
                  : buyer
                    ? link("/marketplace", "Find products")
                    : link("/admin", "Review documents")}
                {link("/orders", "Orders")}
                {link("/messages", "Inbox")}
              </div>
            </section>
            <Dashboard />
          </>
        );
      case "markets":
        return (
          <>
            <Indicators />
            <Markets />
          </>
        );
      case "profile":
        return (
          <>
            <section className="panel">
              <Form
                fields="company country bio?"
                values={me}
                submit={(d) => run("profile", d)}
                title="Save & reset verification"
              />
            </section>
            <section className="panel">
              <h3>Business document · {doc?.state || "Not submitted"}</h3>
              <Form
                title="Submit for review"
                submit={async (_, form) =>
                  run("document", {
                    path: await upload(form.file.files[0], user + "/documents"),
                  })
                }
              >
                <input
                  required
                  type="file"
                  name="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                />
              </Form>
            </section>
          </>
        );
      case "admin":
        return canReview ? (
          <Approvals
            businesses={businesses.filter((b) => b.id !== user)}
            documents={documents}
            run={run}
            btn={btn}
          />
        ) : null;
      case "edit":
        if (supplier && (!id || p?.supplier === user))
          return (
            <Editor key={id} product={p} user={user} run={run} nav={nav} />
          );
        break;
      case "buyers":
      case "suppliers":
        return directory.length
          ? directory.map((b) => (
              <section className="panel" key={b.id}>
                {link("/company/" + b.id, b.company)} · {b.country}{" "}
                {b.verified && "✓ Verified"}
              </section>
            ))
          : "No businesses yet.";
      case "company":
        if (!account) break;
        return (
          <>
            <section className="panel">
              <h3>
                {account.country} ·{" "}
                {account.verified ? "Verified" : "Unverified"}
              </h3>
              <p>{account.bio}</p>
            </section>
            {account.role === "supplier" && (
              <Catalog
                {...{
                  products: products.filter(
                    (x) => x.supplier === id && x.published,
                  ),
                  business,
                  link,
                }}
              />
            )}
          </>
        );
      case "marketplace":
      case "products":
      case "cart":
        return (
          <>
            {page === "products" && supplier && link("/edit", "Add product")}
            <Catalog
              key={page}
              {...{
                products:
                  page === "products"
                    ? own
                    : products.filter((x) => x.published),
                business,
                link,
                basket,
                cart: page === "cart",
              }}
            />
          </>
        );
      case "product":
        if (p)
          return (
            <Detail
              key={id}
              {...{
                p,
                me,
                run,
                link,
                btn,
                nav,
                company: business(p.supplier),
                item: basket.find((x) => x.product === id),
              }}
            />
          );
        break;
      case "messages":
      case "rfqs":
        return (
          <Inbox
            key={id}
            {...{
              data,
              business,
              link,
              btn,
              run,
              id,
              user,
              unread,
              buyer,
              page,
            }}
          />
        );
      case "orders":
        return orders.length
          ? [...orders]
              .sort(newest)
              .map((o) => (
                <Order key={o.id} {...{ o, data, buyer, run, btn, business }} />
              ))
          : "No orders yet.";
    }
    return "Page unavailable.";
  }
  return (
    <Layout
      canReview={canReview}
      profile={me}
      logout={logout}
      unread={unread.length}
    >
      <div className="desk">
        {notice}
        {title[page] && (
          <PageHeader
            title={title[page]}
            subtitle={me.company + " · " + me.country}
          />
        )}
        {view()}
      </div>
    </Layout>
  );
}

function Editor({ product, user, run, nav }) {
  const [original] = useState(product);
  return (
    <section className="panel">
      <Form
        fields="name category hs origin description specifications price currency moq unit stock capacity certifications? lead_days"
        values={original}
        title="Publish product"
        submit={async (d, form) => {
          const files = Array.from(form.photos.files);
          if (files.length > 8) throw Error("Choose up to eight images");
          const images = files.length
            ? await Promise.all(
                files.map((file) => upload(file, user, "catalog")),
              )
            : original?.images || [];
          const id = await run("publish", {
            ...d,
            images,
            id: original?.id,
            version: original?.version,
          });
          nav("/product/" + id);
        }}
      >
        <label>
          Product images · replaces existing photos
          <input
            type="file"
            multiple
            name="photos"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
      </Form>
    </section>
  );
}
function Catalog({ products, business, link, basket, cart }) {
  const [f, set] = useState({});
  const props = (k) => ({
    value: f[k] || "",
    onChange: (e) => set({ ...f, [k]: e.target.value }),
  });
  const item = (p) => basket?.find((x) => x.product === p.id);
  const rows = products.filter(
    (p) =>
      (!cart || item(p)?.saved || item(p)?.quantity) &&
      [p.name, p.description, p.hs, business(p.supplier)?.company]
        .join(" ")
        .toLowerCase()
        .includes((f.search || "").toLowerCase()) &&
      ["category", "origin", "currency"].every((k) => !f[k] || p[k] === f[k]) &&
      (!f.min || p.price >= +f.min) &&
      (!f.max || p.price <= +f.max) &&
      (!f.verified || business(p.supplier)?.verified),
  );
  return (
    <>
      <div className="deal panel">
        <input placeholder="Search products or HS code" {...props("search")} />
        {["category", "origin", "currency"].map((k) => (
          <select key={k} aria-label={k} {...props(k)}>
            <option value="">All · {k}</option>
            {[...new Set(products.map((p) => p[k]))].sort().map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ))}
        {["min", "max"].map((k) => (
          <input
            key={k}
            type="number"
            min="0"
            placeholder={k + " price"}
            {...props(k)}
          />
        ))}
        <label>
          <input
            type="checkbox"
            onChange={(e) => set({ ...f, verified: e.target.checked })}
          />
          Verified suppliers only
        </label>
      </div>
      <div className="tiles">
        {!rows.length && "No matching products."}
        {rows.map((p) => (
          <article className="panel" key={p.id}>
            {p.images[0] && (
              <img loading="lazy" src={imageSrc(p.images[0])} alt={p.name} />
            )}
            <small>
              {p.category} · {p.origin}
            </small>
            <h2>{p.name}</h2>
            <p>
              {business(p.supplier)?.company}{" "}
              {business(p.supplier)?.verified && "✓ Verified"}
            </p>
            <strong>
              {p.currency} {p.price} / {p.unit}
            </strong>
            <p>
              Minimum {p.moq} · {p.stock} available
            </p>
            {!p.published && "Archived "}
            {item(p)?.saved && "Saved · "}
            {!!item(p)?.quantity && "Cart × " + item(p).quantity + " "}
            {link("/product/" + p.id, "View product")}
          </article>
        ))}
      </div>
    </>
  );
}
function Detail({ p, me, run, link, btn, nav, company, item }) {
  const id = p.id;
  const [token] = useState(() => crypto.randomUUID());
  return (
    <>
      <section className="panel">
        <div className="tiles">
          {p.images.map((path) => (
            <img key={path} src={imageSrc(path)} alt={p.name} />
          ))}
        </div>
        <h2>
          {p.currency} {p.price} / {p.unit}
        </h2>
        {link(
          "/company/" + p.supplier,
          company?.company + (company?.verified ? " ✓ Verified" : ""),
        )}
        <p>{p.description}</p>
        <div className="tiles">
          {[
            "category",
            "origin",
            "hs",
            "specifications",
            "moq",
            "stock",
            "capacity",
            "certifications",
            "lead_days",
          ].map((k) => (
            <div key={k}>
              <small>{labels[k] || k}</small>
              <p>{p[k] || String(p[k] ?? "—")}</p>
            </div>
          ))}
        </div>
        {me.id === p.supplier && (
          <div className="row">
            {link("/edit/" + id, "Edit & publish")}
            {p.published &&
              btn("Archive", async () => {
                await run("archive", { id });
                nav("/products");
              })}
          </div>
        )}
      </section>
      {me.role === "buyer" && (
        <>
          <section className="panel">
            <div className="row">
              {btn("Contact supplier", () =>
                run("contact", { id }, "/messages/"),
              )}
              {btn(item?.saved ? "Unsave" : "Save product", () =>
                run("save", { id }),
              )}
              {!!item?.quantity &&
                btn("Remove from cart", () => run("cart", { id, quantity: 0 }))}
            </div>
            <Form
              values={{ quantity: item?.quantity || p.moq }}
              fields="quantity"
              title={item?.quantity ? "Update cart" : "Add to cart"}
              submit={(d) => run("cart", { id, ...d })}
            />
          </section>
          <details className="panel">
            <summary>Request quotation</summary>
            <Form
              fields="quantity destination specifications delivery"
              values={{ quantity: p.moq }}
              title="Send request"
              submit={(d) => run("rfq", { id, ...d }, "/messages/")}
            />
          </details>
          <details className="panel">
            <summary>Place order</summary>
            <Form
              key={p.version}
              fields="quantity destination terms"
              values={{ quantity: item?.quantity || p.moq }}
              title={
                "Order at " + p.currency + " " + p.price + " per " + p.unit
              }
              submit={async (d) => {
                await run("buy", { ...d, id, token, version: p.version });
                nav("/orders");
              }}
            />
          </details>
        </>
      )}
    </>
  );
}
const newest = (a, b) => b.created.localeCompare(a.created);
const date = (v) => new Date(v).toLocaleString();
function Inbox({
  data,
  business,
  link,
  btn,
  run,
  id,
  user,
  unread,
  buyer,
  page,
}) {
  const nav = useNavigate();
  const { threads, products, messages, requests, offers } = data;
  const thread = threads.find((t) => t.id === id);
  const peer = (t) => business(buyer ? t.supplier : t.buyer);
  const list = threads.filter(
    (t) => page !== "rfqs" || requests.some((r) => r.thread === t.id),
  );
  return (
    <>
      <div className="row">
        {list.map((t) => (
          <div key={t.id}>
            {link(
              "/messages/" + t.id,
              peer(t)?.company +
                " · " +
                (products.find((p) => p.id === t.product)?.name || "Archived") +
                " (" +
                unread.filter((m) => m.thread === t.id).length +
                " unread)",
            )}
          </div>
        ))}
        {!list.length
          ? "No conversations here yet."
          : !thread && "Choose a conversation."}
      </div>
      {thread && (
        <>
          <section className="panel">
            <h2>{peer(thread)?.company}</h2>
            <small>
              {data.now - Date.parse(peer(thread)?.seen) < 90000
                ? "Online recently"
                : "Away"}
            </small>
            {messages
              .filter((m) => m.thread === id)
              .sort(newest)
              .reverse()
              .map((m) => (
                <article
                  key={m.id}
                  className={"bubble " + (m.sender === user ? "mine" : "")}
                >
                  <small>
                    {business(m.sender)?.company} · {date(m.created)}{" "}
                    {m.sender === user &&
                      (m.read_at ? "· Read " + date(m.read_at) : "· Sent")}
                  </small>
                  <p>{m.body}</p>
                  {m.attachment &&
                    btn("Download attachment", () => download(m.attachment))}
                </article>
              ))}
            <Form
              fields="body?"
              title="Send"
              submit={async (d, form) => {
                const file = form.file.files[0];
                if (!file && !d.body)
                  throw Error("Write a message or attach a file");
                await run("send", {
                  id,
                  ...d,
                  path: file ? await upload(file, user + "/" + id) : undefined,
                });
              }}
            >
              <label>
                Image or PDF
                <input
                  name="file"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                />
              </label>
            </Form>
          </section>
          {requests
            .filter((r) => r.thread === id)
            .sort(newest)
            .map((r) => (
              <section key={r.id} className="panel">
                <h3>
                  RFQ · {r.quantity} to {r.destination} · {r.state}
                </h3>
                <p>
                  {r.specifications} · {r.delivery} · {date(r.created)}
                </p>
                {offers
                  .filter((q) => q.request === r.id)
                  .sort(newest)
                  .map((q) => (
                    <article className="bubble" key={q.id}>
                      <strong>
                        {q.currency} {q.price} per unit · {q.terms} · {q.state}
                      </strong>
                      <p>
                        Delivery {q.delivery} · Valid through {q.validity}
                      </p>
                      {buyer && q.state === "open" && (
                        <div className="row">
                          {btn("Accept & order", async () => {
                            await run("accept", { id: q.id, token: q.id });
                            nav("/orders");
                          })}
                          {btn("Reject", () => run("reject", { id: q.id }))}
                        </div>
                      )}
                    </article>
                  ))}
                {!buyer && r.state === "open" && (
                  <Form
                    fields="price currency terms delivery_date validity"
                    title="Send or revise quote"
                    submit={(d) =>
                      run("quote", {
                        ...d,
                        delivery: d.delivery_date,
                        id: r.id,
                      })
                    }
                  />
                )}
              </section>
            ))}
        </>
      )}
    </>
  );
}
function Order({ o, data, buyer, run, btn, business }) {
  const id = o.id,
    s = o.status;
  const ship = data.shipments.find((x) => x.id === id),
    pay = data.payments.find((x) => x.id === id);
  const next = buyer
    ? { pending: ["cancelled"], delivered: ["completed"] }
    : {
        pending: ["confirmed", "cancelled"],
        confirmed: ["processing"],
        shipped: ["delivered"],
      };
  return (
    <section className="panel">
      <small>
        {id} · {date(o.created)}
      </small>
      <h2>
        {o.snapshot.product.name} × {o.quantity} · {s}
      </h2>
      <strong>
        {o.currency} {o.total} · {o.snapshot.terms} · {o.snapshot.destination}
      </strong>
      <p>{business(buyer ? o.supplier : o.buyer)?.company}</p>
      {ship && (
        <p>
          Supplier tracking · {ship.provider} · {ship.tracking}
        </p>
      )}
      {pay && (
        <p>
          Sandbox simulation recorded {date(pay.created)} · No money transferred
        </p>
      )}
      <div className="row">
        {btn("Download summary", () =>
          save(
            new Blob(
              [JSON.stringify({ ...o, shipment: ship, payment: pay }, null, 2)],
              { type: "application/json" },
            ),
            "ExpOS-" + id + ".json",
          ),
        )}
        {next[s]?.map((state) => (
          <span key={state}>
            {btn(
              state === "cancelled"
                ? buyer
                  ? "Cancel"
                  : "Reject"
                : state === "confirmed"
                  ? "Accept order"
                  : "Mark " + state,
              () => run("advance", { id, state }),
            )}
          </span>
        ))}
        {buyer &&
          !pay &&
          ["confirmed", "processing", "shipped", "delivered"].includes(s) &&
          btn("Simulate sandbox payment · no charge", () => run("pay", { id }))}
      </div>
      {!buyer && s === "processing" && (
        <Form
          fields="provider tracking"
          title="Mark shipped"
          submit={(d) => run("advance", { ...d, id, state: "shipped" })}
        />
      )}
    </section>
  );
}
function Indicators() {
  const [country, set] = useState("IND"),
    [rows, load] = useState(null);
  useEffect(() => {
    let active = true;

    Promise.all(
      ["NE.EXP.GNFS.CD", "NE.IMP.GNFS.CD"].map(async (code) => {
        const res = await fetch(
          "https://api.worldbank.org/v2/country/" +
            country +
            "/indicator/" +
            code +
            "?format=json&per_page=12",
        );
        const row = (await res.json())[1].find((x) => x.value != null);
        return row.date + " · USD " + Number(row.value).toLocaleString();
      }),
    )
      .then((x) => {
        if (active) load(x);
      })
      .catch(() => {
        if (active) load([]);
      });
    return () => {
      active = false;
    };
  }, [country]);
  return (
    <section className="panel">
      <h2>World Bank · Goods and services</h2>
      <select
        value={country}
        onChange={(e) => {
          load(null);
          set(e.target.value);
        }}
      >
        {"IND USA CHN ARE DEU GBR JPN AUS CAN SGP VNM SAU BGD FRA KOR"
          .split(" ")
          .map((c) => (
            <option key={c}>{c}</option>
          ))}
      </select>
      {rows === null ? (
        " Loading indicators…"
      ) : rows.length ? (
        <>
          <p>Exports · {rows[0]}</p>
          <p>Imports · {rows[1]}</p>
        </>
      ) : (
        " Indicators unavailable."
      )}
    </section>
  );
}

function Approvals({ businesses, documents, run, btn }) {
  const [role, choose] = useState("");
  const [status, filter] = useState("");
  const labels = {
    pending: "Pending review",
    approved: "Approved",
    rejected: "Rejected",
    outdated: "Replacement needed",
    missing: "Awaiting document",
  };
  const docs = new Map(documents.map((d) => [d.id, d]));
  const rows = businesses
    .filter((b) => b.role !== "admin")
    .map((b) => ({
      ...b,
      doc: docs.get(b.id),
      state: docs.get(b.id)?.state || "missing",
    }));
  const visible = rows
    .filter(
      (b) => (!role || b.role === role) && (!status || b.state === status),
    )
    .sort(
      (a, b) =>
        Number(b.state === "pending") - Number(a.state === "pending") ||
        a.company.localeCompare(b.company),
    );
  return (
    <>
      <section className="panel">
        <h2>
          {rows.filter((b) => b.state === "pending").length} pending review
        </h2>
        <p>
          Check the business details against the uploaded document before
          approving. Rejected applicants can submit a replacement.
        </p>
        <div className="deal">
          <label>
            Business role
            <select value={role} onChange={(e) => choose(e.target.value)}>
              <option value="">All businesses</option>
              <option value="buyer">Buyers</option>
              <option value="supplier">Suppliers</option>
            </select>
          </label>
          <label>
            Verification status
            <select value={status} onChange={(e) => filter(e.target.value)}>
              <option value="">All statuses</option>
              {Object.entries(labels).map(([v, text]) => (
                <option key={v} value={v}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      {!visible.length && <p>No matching businesses.</p>}
      {visible.map((b) => (
        <section className="panel" key={b.id}>
          <small>
            {b.role} / {labels[b.state]}
          </small>
          <h2>{b.company}</h2>
          <p>{b.country}</p>
          {b.bio && <p>{b.bio}</p>}
          {b.doc && (
            <div className="row">
              {btn("Download document", () => download(b.doc.path))}
              {b.state === "pending" &&
                ["approved", "rejected"].map((state) => (
                  <span key={state}>
                    {btn(state === "approved" ? "Approve" : "Reject", () =>
                      run("review", { id: b.id, path: b.doc.path, state }),
                    )}
                  </span>
                ))}
            </div>
          )}
        </section>
      ))}
    </>
  );
}
