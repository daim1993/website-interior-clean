const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "eleve-server-"));
process.env.NODE_ENV = "test";
process.env.SECRET = "test-secret-change-me-please";
process.env.ADMIN_PASSWORD = "test-admin-password";
process.env.DB_FILE = path.join(tmp, "db.json");
process.env.LOG_FILE = path.join(tmp, "events.log");
process.env.PORTAL_DIR = path.join(tmp, "portals");
process.env.BACKUP_DIR = path.join(tmp, "backups");
delete process.env.DATABASE_URL;
delete process.env.RENDER;
delete process.env.STRIPE_SECRET;
delete process.env.STRIPE_PRICE_PRO;
delete process.env.STRIPE_PRICE_ID;
delete process.env.STRIPE_WEBHOOK_SECRET;

fs.writeFileSync(process.env.DB_FILE, '{"__proto__":{"polluted":"yes"},"users":[]}');

const app = require("./server");

let server;
let base;
let adminToken;

async function adminHeaders(){
  if(!adminToken){
    const login = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "owner@example.com", password: "secret123" })
    });
    if(login.status === 200) adminToken = (await login.json()).token;
  }
  if(!adminToken){
    const register = await fetch(base + "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "owner@example.com", password: "secret123" })
    });
    assert.equal(register.status, 200);
    adminToken = (await register.json()).token;
  }
  return { Authorization: "Bearer " + adminToken };
}

test.before(async () => {
  await app.ready;
  server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  await new Promise(resolve => setTimeout(resolve, 300));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("serves public pages but not backend files", async () => {
  const page = await fetch(base + "/index.html");
  assert.equal(page.status, 200);

  for (const url of ["/server/db.json", "/server/server.js", "/server/backups/db-test.json", "/Procfile"]) {
    const res = await fetch(base + url);
    assert.equal(res.status, 404, url);
  }
});

test("strips prototype-pollution keys from stored and incoming JSON", async () => {
  assert.equal({}.polluted, undefined);

  const res = await fetch(base + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"email":"owner@example.com","password":"secret123","__proto__":{"polluted":"yes"}}'
  });
  assert.equal(res.status, 200);
  adminToken = (await res.json()).token;
  assert.equal({}.polluted, undefined);
});

test("reports billing setup instead of silently faking checkout", async () => {
  const res = await fetch(base + "/api/billing/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await adminHeaders()) },
    body: JSON.stringify({ plan: "pro" })
  });
  assert.equal(res.status, 501);
  const body = await res.json();
  assert.deepEqual(body.missing.sort(), ["STRIPE_PRICE_PRO", "STRIPE_SECRET"]);
});

test("creates and lists admin-only compressed backups", async () => {
  const denied = await fetch(base + "/api/admin/backups");
  assert.equal(denied.status, 403);

  const run = await fetch(base + "/api/admin/backups/run", {
    method: "POST",
    headers: await adminHeaders()
  });
  assert.equal(run.status, 200);
  const created = await run.json();
  assert.equal(created.backup.ok, true);
  assert.match(created.backup.name, /^snapshot-.*\.json\.gz$/);

  const list = await fetch(base + "/api/admin/backups", { headers: await adminHeaders() });
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.keep, 30);
  assert.ok(body.backups.some(b => b.name === created.backup.name));
  assert.ok(fs.existsSync(path.join(process.env.BACKUP_DIR, created.backup.name)));
});

test("publishes client portal reviews to the public reviews feed", async () => {
  const create = await fetch(base + "/api/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await adminHeaders()) },
    body: JSON.stringify({ email: "client@example.com", password: "client123", role: "user" })
  });
  assert.equal(create.status, 200);

  const login = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "client@example.com", password: "client123" })
  });
  assert.equal(login.status, 200);
  const token = (await login.json()).token;

  const post = await fetch(base + "/api/portal/review", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ name: "Client A", role: "Homeowner, Dubai", rating: 5, text: "The process felt clear and calm." })
  });
  assert.equal(post.status, 200);
  const saved = await post.json();
  assert.equal(saved.review.text, "The process felt clear and calm.");

  const feed = await fetch(base + "/api/reviews");
  assert.equal(feed.status, 200);
  const body = await feed.json();
  assert.ok(body.reviews.some(r => r.name === "Client A" && r.text === "The process felt clear and calm."));
});

/* ---------- security regressions ---------- */
const J = (path, method, body, token, headers) => fetch(base + path, {
  method: method || "GET",
  headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: "Bearer " + token } : {}), ...headers },
  body: body ? JSON.stringify(body) : undefined
});
const signIn = async (email, password) => (await (await J("/api/auth/login", "POST", { email, password })).json()).token;
async function account(email, role, perms) {
  await adminHeaders();
  const user = (await (await J("/api/admin/users", "POST", { email, password: "password-1", role }, adminToken)).json()).user;
  if (perms) assert.equal((await J("/api/admin/users/" + user.id, "PUT", { perms }, adminToken)).status, 200);
  return { ...user, token: await signIn(email, "password-1") };
}

test("server files stay private whatever the letter case or trailing dots", async () => {
  for (const url of ["/Server/server.js", "/SERVER/server.js", "/server./server.js", "/server%20/server.js", "/server::$DATA/server.js", "/SERVER~1/server.js", "/vendor/../server/server.js", "/server/node_modules/express/index.js", "/.git/config", "/server/.local-secret"])
    assert.equal((await fetch(base + url)).status, 404, url);
});

test("staff with account privileges cannot make or take over an admin", async () => {
  const ed = await account("editor@example.com", "editor", { accounts: { view: true, create: true, edit: true, delete: true } });
  const owner = (await (await J("/api/admin/users", "GET", null, adminToken)).json()).users.find(u => u.email === "owner@example.com");
  assert.equal((await J("/api/admin/users", "POST", { email: "x@example.com", password: "password-1", role: "admin" }, ed.token)).status, 403);
  assert.equal((await J("/api/admin/users/" + ed.id, "PUT", { role: "admin" }, ed.token)).status, 403);
  assert.equal((await J("/api/admin/users/" + owner.id, "PUT", { password: "taken-over-1" }, ed.token)).status, 403);
  assert.equal((await J("/api/admin/users/" + owner.id, "DELETE", null, ed.token)).status, 403);
  assert.equal((await J("/api/admin/users", "POST", { email: "newclient@example.com", password: "password-1", role: "user" }, ed.token)).status, 200);
});

test("other websites cannot read the API, and rebinding a domain to this computer fails", async () => {
  assert.equal((await J("/api/content", "GET", null, null, { Origin: "https://evil.example" })).headers.get("access-control-allow-origin"), null);
  assert.equal((await J("/api/content", "GET", null, null, { Origin: "null" })).headers.get("access-control-allow-origin"), null);
  const status = await new Promise((ok, no) => require("node:http").get({ host: "127.0.0.1", port: new URL(base).port, path: "/api/content", headers: { Host: "evil.example" } }, r => { r.resume(); ok(r.statusCode); }).on("error", no));
  assert.equal(status, 421);
});

test("every page's inline scripts match its policy, and nothing else inline may run", async () => {
  const crypto = require("node:crypto");
  for (const f of fs.readdirSync(path.join(__dirname, "..")).filter(n => n.endsWith(".html"))) {
    const res = await fetch(base + "/" + f), csp = res.headers.get("content-security-policy"), html = (await res.text()).replace(/\r\n?/g, "\n");
    assert.ok(!/script-src[^;]*unsafe-inline/.test(csp), f);
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) if (!/\ssrc\s*=/i.test(m[1]) && m[2])
      assert.ok(csp.includes(crypto.createHash("sha256").update(m[2]).digest("base64")), f + " has an unlisted inline script");
    assert.ok(!/<[^>]+\son(click|load|error|submit|change|input)\s*=/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, "")), f + " has an inline handler");
    assert.ok(!/(src|href)="https?:\/\/[^"]*(cdnjs|jsdelivr|googleapis|gstatic)/.test(html), f + " loads from another site");
  }
});

test("live-stream tickets are short-lived and are not sessions", async () => {
  const c = await account("stream@example.com", "user");
  assert.equal((await fetch(base + "/api/portal/events?t=" + c.token)).status, 401);
  const { ticket } = await (await J("/api/stream-ticket", "POST", null, c.token)).json();
  assert.equal((await J("/api/me", "GET", null, ticket)).status, 401);
  const ctl = new AbortController(), res = await fetch(base + "/api/portal/events?t=" + ticket, { signal: ctl.signal });
  assert.equal(res.status, 200); ctl.abort();
});

test("changing a password signs out other devices", async () => {
  const c = await account("pw@example.com", "user");
  assert.equal((await J("/api/auth/password", "POST", { current: "wrong-one", next: "password-2" }, c.token)).status, 403);
  assert.equal((await J("/api/auth/password", "POST", { current: "password-1", next: "short" }, c.token)).status, 400);
  const j = await (await J("/api/auth/password", "POST", { current: "password-1", next: "password-2" }, c.token)).json();
  assert.equal((await J("/api/me", "GET", null, c.token)).status, 401);
  assert.equal((await J("/api/me", "GET", null, j.token)).status, 200);
});

test("projects are validated, private, conflict-safe and un-shareable", async () => {
  const a = await account("a@example.com", "user"), b = await account("b@example.com", "user");
  const data = { floors: [{ name: "G", rooms: [{ x: 1e999, y: 5, w: 200, h: 200, name: 5, evil: 1 }], items: [{ type: "Sofa", x: 1, y: 2 }, { type: "<img>", x: 1, y: 1 }] }] };
  const p = await (await J("/api/projects", "POST", { name: "P", data }, a.token)).json();
  const got = (await (await J("/api/projects/" + p.id, "GET", null, a.token)).json()).project;
  assert.equal(got.data.floors[0].items.length, 1); assert.equal(got.data.floors[0].rooms[0].evil, undefined); assert.equal(got.data.floors[0].rooms[0].name, "Room");
  assert.equal((await J("/api/projects/" + p.id, "GET", null, b.token)).status, 404);
  assert.equal((await J("/api/projects/" + p.id, "PUT", { data, base: got.updatedAt - 1 }, a.token)).status, 409);
  const { shareId } = await (await J("/api/projects/" + p.id + "/share", "POST", null, a.token)).json();
  assert.equal((await fetch(base + "/api/shared/" + shareId)).status, 200);
  await J("/api/projects/" + p.id + "/share", "DELETE", null, a.token);
  assert.equal((await fetch(base + "/api/shared/" + shareId)).status, 404);
  assert.equal((await J("/api/projects", "POST", { data: { x: "y".repeat(4e6) } }, a.token)).status, 413);
  assert.equal((await J("/api/projects", "POST", { data: { x: "y".repeat(2e6) } })).status, 401);
});

test("a malformed portal section is refused instead of breaking the desk", async () => {
  const c = await account("portal@example.com", "user");
  assert.equal((await J("/api/admin/portal/" + c.id, "PUT", { section: "approvals", data: null }, adminToken)).status, 400);
  assert.equal((await J("/api/admin/portal/clients", "GET", null, adminToken)).status, 200);
  assert.equal((await J("/api/portal/comment", "POST", { refId: "constructor", text: "hi" }, c.token)).status, 400);
});

test("public forms are rate limited and errors never show a stack trace", async () => {
  const codes = []; for (let i = 0; i < 10; i++) codes.push((await J("/api/subscribe", "POST", { email: "s" + i + "@example.com" })).status);
  assert.ok(codes.includes(429));
  const bad = await fetch(base + "/api/content", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken }, body: "{" });
  assert.equal(bad.status, 400); assert.ok(!/at .*server\.js/.test(await bad.text()));
});

test("a damaged database is kept aside and the newest backup restored", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eleve-bad-")); fs.mkdirSync(path.join(dir, "b"));
  fs.writeFileSync(path.join(dir, "db.json"), '{"users":[{"id":"x"'); fs.writeFileSync(path.join(dir, "b", "db-2026.json"), '{"users":[{"id":"kept","role":"user"}]}');
  const env = { ...process.env, DB_FILE: path.join(dir, "db.json"), BACKUP_DIR: path.join(dir, "b"), PORTAL_DIR: path.join(dir, "p"), LOG_FILE: path.join(dir, "l") };
  const run = e => require("node:child_process").spawnSync(process.execPath, ["-e", "require('./server');setTimeout(()=>process.exit(0),200)"], { cwd: __dirname, env: e, encoding: "utf8" });
  const r = run(env); assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /Restored db-2026/); assert.ok(fs.readdirSync(dir).some(n => n.includes("corrupt")));
  assert.equal(run({ ...env, NODE_ENV: "production", ADMIN_PASSWORD: "eleve-admin" }).status, 1);
  fs.rmSync(dir, { recursive: true, force: true });
});
