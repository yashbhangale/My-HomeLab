const http = require("http"),
  fs = require("fs"),
  crypto = require("crypto"),
  { Client } = require("ssh2"),
  { WebSocketServer } = require("ws"),
  { build, kinds } = require("./bank");
const origin = "https://cka.yashbhangale.com",
  password = fs.readFileSync("/keys/password", "utf8").trim();
const opts = {
  host: "10.42.0.1",
  port: 2228,
  username: "student",
  privateKey: fs.readFileSync("/keys/key"),
  hostVerifier: (b) =>
    b.toString("base64") === fs.readFileSync("/keys/pin", "utf8").trim(),
  readyTimeout: 12000,
  keepaliveInterval: 15000,
};
if (password.length < 24) throw Error("Missing lab password");
const path = "/state/exam.json",
  sessions = new Map(),
  sockets = new WebSocketServer({ noServer: true, maxPayload: 65536 });
let state = fs.existsSync(path)
    ? JSON.parse(fs.readFileSync(path))
    : { history: [] },
  busy = "",
  failure = "",
  attempts = 0;
function save() {
  fs.writeFileSync(path + ".new", JSON.stringify(state));
  fs.renameSync(path + ".new", path);
}
function auth(req) {
  return (
    sessions.get(req.headers.cookie?.match(/(?:^|; )cka=([a-f0-9]+)/)?.[1]) >
    Date.now()
  );
}
function live() {
  return state.end > Date.now() && !state.score && !busy;
}
function run(cmd, input = "") {
  return new Promise((resolve, reject) => {
    const ssh = new Client();
    let out = "",
      err = "";
    const done = (e) => {
      clearTimeout(timer);
      ssh.destroy();
      e ? reject(e) : resolve(out);
    };
    const timer = setTimeout(
      () => done(Error("Lab operation timed out")),
      150000,
    );
    ssh
      .on("error", done)
      .on("ready", () =>
        ssh.exec(cmd, (e, s) => {
          if (e) return done(e);
          s.on("data", (d) => {
            out += d;
            if (out.length > 12e6) done(Error("Output limit"));
          });
          s.stderr.on("data", (d) => (err = (err + d).slice(-600)));
          s.on("close", (code) =>
            done(code === 0 ? null : Error(err || "SSH command failed")),
          );
          s.end(input);
        }),
      )
      .connect(opts);
  });
}
async function start(i) {
  const { items, ns } = build(i);
  state = { history: state.history };
  save();
  await run(
    "bash -c '" +
      fs.readFileSync("prep.sh", "utf8").replaceAll("'", "'\\''") +
      "' -- " +
      ns,
    JSON.stringify({ kind: "List", apiVersion: "v1", items }),
  );
  state = { ...state, i, end: Date.now() + 7200000 };
  save();
}
async function grade() {
  for (const w of sockets.clients) w.close();
  const { ns, tasks } = build(state.i);
  const data = JSON.parse(
    await run(
      "kubectl get " +
        kinds +
        ",crd -n " +
        ns +
        " -o json --request-timeout=20s",
    ),
  ).items;
  const get = (kind, name) =>
    data.find((x) => x.kind === kind && x.metadata.name === name);
  const pass = tasks.map((t) => {
    try {
      return !!t.check(get, data);
    } catch {
      return false;
    }
  });
  const total = tasks.reduce((a, t, j) => a + (pass[j] ? t.points : 0), 0);
  state.score = { total, pass };
  state.history.unshift({ i: state.i, total, date: Date.now() });
  state.history.length = Math.min(50, state.history.length);
  save();
}
async function work(action) {
  busy = action;
  failure = "";
  try {
    if (action === "grading") await grade();
    else await start(action);
  } catch (e) {
    console.error(e.message);
    failure = "Lab operation failed. Check the practice VM and retry.";
  } finally {
    busy = "";
  }
}
setInterval(() => {
  attempts = 0;
  for (const [k, t] of sessions) if (t < Date.now()) sessions.delete(k);
}, 60000);
setInterval(() => {
  if (busy === "" && state.end <= Date.now() && !state.score && !failure)
    work("grading");
}, 1000);
const assets = {
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
  "/xterm.js": "node_modules/@xterm/xterm/lib/xterm.js",
  "/fit.js": "node_modules/@xterm/addon-fit/lib/addon-fit.js",
  "/xterm.css": "node_modules/@xterm/xterm/css/xterm.css",
};
const server = http.createServer(async (req, res) => {
  const url = req.url;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' wss://cka.yashbhangale.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (o, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(o));
  };
  if (url === "/health") return send(true);
  if (Object.hasOwn(assets, url)) {
    const file = assets[url];
    res.setHeader(
      "Content-Type",
      file.endsWith("js")
        ? "text/javascript"
        : file.endsWith("css")
          ? "text/css"
          : "text/html; charset=utf-8",
    );
    return res.end(fs.readFileSync(file));
  }
  if (req.method !== "POST" || req.headers.origin !== origin)
    return send(false, 403);
  let body = "";
  try {
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 2048) return send(false, 413);
    }
    const b = JSON.parse(body);
    if (url === "/login") {
      if (++attempts > 40) return send(false, 429);
      if (b.password !== password) return send(false, 401);
      const id = crypto.randomBytes(32).toString("hex");
      sessions.set(id, Date.now() + 43200000);
      res.setHeader(
        "Set-Cookie",
        "cka=" +
          id +
          "; Max-Age=43200; HttpOnly; Secure; SameSite=Strict; Path=/",
      );
      return send(true);
    }
    if (!auth(req)) return send(false, 401);
    if (url === "/logout") {
      sessions.delete(req.headers.cookie.match(/cka=([a-f0-9]+)/)[1]);
      for (const w of sockets.clients) w.close();
      return send(true);
    }
    if (
      url === "/start" &&
      busy === "" &&
      (!state.end || state.score) &&
      [0, 1, 2].includes(b.i)
    )
      work(b.i);
    if (url === "/finish" && busy === "" && state.end && !state.score)
      work("grading");
    const exam = state.end ? build(state.i) : {};
    send({
      ...state,
      ns: exam.ns,
      tasks: exam.tasks,
      busy:
        busy === ""
          ? ""
          : busy === "grading"
            ? "Grading your work"
            : "Preparing your cluster",
      failure,
      now: Date.now(),
    });
  } catch (e) {
    send(false, 400);
  }
});
server.on("upgrade", (req, s, head) => {
  if (
    req.url != "/terminal" ||
    req.headers.origin !== origin ||
    !auth(req) ||
    !live()
  )
    return s.destroy();
  sockets.handleUpgrade(req, s, head, (w) => {
    const ssh = new Client();
    const pulse = setInterval(() => {
      if (!live() || !auth(req)) w.close();
      else w.ping();
    }, 15000);
    w.on("error", () => w.close()).on("close", () => {
      clearInterval(pulse);
      ssh.destroy();
    });
    ssh
      .on("error", () => w.close())
      .on("ready", () =>
        ssh.shell({ term: "xterm-256color", cols: 90, rows: 30 }, (err, ch) => {
          if (err) return w.close();
          ch.on("data", (d) => {
            if (w.bufferedAmount > 2e6) w.close();
            else if (w.readyState === 1) w.send(d);
          }).on("close", () => w.close());
          w.on("message", (msg, binary) => {
            if (!live()) return w.close();
            if (binary) ch.write(msg);
            else {
              const [cols, rows] = msg.toString().split(",").map(Number);
              if (cols > 0 && cols < 600 && rows > 0 && rows < 300)
                ch.setWindow(rows, cols, 0, 0);
            }
          });
          w.send("ready");
        }),
      )
      .connect(opts);
  });
});
process.on("SIGTERM", () => process.exit(0));
server.listen(8080);
