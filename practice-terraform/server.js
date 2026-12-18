const fs = require("fs"),
  http = require("http"),
  crypto = require("crypto"),
  { make } = require("./bank");
const pass = fs.readFileSync("/keys/password", "utf8").trim(),
  file = "/state/log.json",
  sessions = new Map();
if (pass.length < 24) throw Error();
let db = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file))
    : { history: [] },
  tries = 0;
function save() {
  fs.writeFileSync(file + ".tmp", JSON.stringify(db));
  fs.renameSync(file + ".tmp", file);
}
function finish() {
  const a = db.active;
  if (!a) return;
  a.finished = Date.now();
  a.score = a.tasks.filter(
    (t, i) => t.key.join() === a.answers[i].join(),
  ).length;
  db.history.unshift(a);
  db.history = db.history.slice(0, 40);
  delete db.active;
  save();
}
function expire() {
  if (db.active?.end <= Date.now()) finish();
}
setInterval(expire, 1000);
setInterval(() => {
  tries = 0;
  for (const [k, v] of sessions) if (v < Date.now()) sessions.delete(k);
}, 60000);
process.on("SIGTERM", () => process.exit());
http
  .createServer(async (req, res) => {
    const url = req.url;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (x, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(x));
    };
    if (url === "/health") return send(true);
    if (["/", "/app.js", "/style.css"].includes(url)) {
      res.setHeader(
        "Content-Type",
        (url === "/"
          ? "text/html"
          : url === "/app.js"
            ? "text/javascript"
            : "text/css") + "; charset=utf-8",
      );
      return res.end(
        fs.readFileSync(url === "/" ? "index.html" : url.slice(1)),
      );
    }
    if (
      req.method !== "POST" ||
      req.headers.origin !== "https://terraform.yashbhangale.com"
    )
      return send(false, 403);
    try {
      let raw = "";
      for await (const c of req) {
        raw += c;
        if (raw.length > 4096) return send(false, 413);
      }
      const b = JSON.parse(raw);
      if (url === "/login") {
        if (++tries > 50) return send(false, 429);
        if (b.password !== pass) return send(false, 401);
        const token = crypto.randomBytes(32).toString("hex");
        sessions.set(token, Date.now() + 43200000);
        res.setHeader(
          "Set-Cookie",
          "tf=" +
            token +
            "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200",
        );
        return send(true);
      }
      const id = req.headers.cookie?.match(/(?:^|; )tf=([a-f0-9]+)/)?.[1];
      if (!(sessions.get(id) > Date.now())) return send(false, 401);
      if (url === "/logout") {
        sessions.delete(id);
        return send(true);
      }
      expire();
      if (url === "/start" && !db.active && [0, 1, 2, 3, 4].includes(b.i)) {
        db.active = {
          i: b.i,
          id: crypto.randomUUID(),
          end: Date.now() + 3600000,
          tasks: make(b.i),
          answers: Array.from({ length: 55 }, () => []),
          flags: [],
          at: 0,
        };
        save();
      }
      const a = db.active;
      if (a && a.id === b.id) {
        if (url === "/save") {
          if (
            !Number.isInteger(b.at) ||
            !a.tasks[b.at] ||
            !Array.isArray(b.answers) ||
            b.answers.length !== 55 ||
            !b.answers.every(
              (r, i) =>
                Array.isArray(r) &&
                r.length <= a.tasks[i].count &&
                r.every((v) => [0, 1, 2, 3].includes(v)),
            ) ||
            !Array.isArray(b.flags) ||
            !b.flags.every((x) => Number.isInteger(x) && a.tasks[x])
          )
            return send(false, 400);
          a.answers = b.answers.map((r) => [...new Set(r)].sort());
          a.flags = b.flags;
          a.at = b.at;
          save();
          return send(true);
        }
        if (url === "/finish") finish();
      }
      if (url === "/review" && !db.active)
        return send(db.history.find((h) => h.id === b.id) || null);
      send({
        now: Date.now(),
        history: db.history.map(({ i, id, score, finished }) => ({
          i,
          id,
          score,
          finished,
        })),
        active: db.active && {
          ...db.active,
          tasks: db.active.tasks.map(({ key, why, ...t }) => t),
        },
      });
    } catch {
      send(false, 400);
    }
  })
  .listen(8080);
