const $ = (id) => document.getElementById(id),
  root = $("root");
const logo =
  '<svg width="36" height="38" viewBox="0 0 40 44" aria-hidden="true"><path fill="#2674ef" d="M20 0 39 11V33L20 44 1 33V11Z"/><path stroke="white" fill="none" stroke-width="2.7" d="m10 15 8 7-8 7m10 0h10"/></svg>';
const brand = logo + "<b>CKA Practice</b>";
const docs =
  '<div class="docs">' +
  [
    ["Kubernetes docs", "kubernetes.io/docs/"],
    ["Blog", "kubernetes.io/blog/"],
    ["Helm", "helm.sh/docs/"],
    ["Gateway API", "gateway-api.sigs.k8s.io/"],
  ]
    .map(
      ([label, url]) =>
        '<a target="_blank" rel="noopener noreferrer" href="https://' +
        url +
        '">' +
        label +
        " ↗</a>",
    )
    .join("") +
  "</div>";
const names = ["Harbor", "Summit", "Orbit"];
let s, timer, term, ws, observer, offset, progress, key;
async function api(action = "state", body = {}) {
  try {
    const r = await fetch("/" + action, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (r.status === 401 || action === "logout")
      return login(
        action === "login" ? "Check your password and try again." : "",
      );
    if (r.status === 429) return login("Too many attempts. Wait one minute.");
    if (!r.ok) throw Error();
    if (action === "login") return api();
    s = await r.json();
    offset = s.now - Date.now();
    if (s.busy) {
      root.innerHTML =
        '<div class="status"><h2>' +
        s.busy +
        "…</h2><p>This may take a minute. You can safely refresh.</p></div>";
      setTimeout(() => api(), 1800);
      return;
    }
    if (s.failure) {
      root.innerHTML =
        '<div class="status"><p>' +
        s.failure +
        '</p><button id="retry">Retry</button></div>';
      $("retry").onclick = () => (s.end ? api("finish") : lobby());
      return;
    }
    if (s.end && !s.score) exam();
    else lobby();
  } catch (e) {
    console.error(e);
    root.innerHTML =
      '<div class="status">Connection lost. Reload to resume.</div>';
  }
}
function login(message) {
  root.innerHTML = `<div class="login"><form class="panel">${logo}<div class="eyebrow">Personal exam lab</div><h1>CKA Practice</h1><p>Sign in to your Kubernetes administrator practice environment.</p><label for="password">Lab password</label><input id="password" type="password" required autocomplete="current-password" autofocus><button class="blue full">Sign in →</button><p class="warn" id="error">${message}</p></form></div>`;
  document.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    api("login", { password: $("password").value });
  };
}
function lobby() {
  root.innerHTML = `<header>${brand}<span class="space"></span><button id="logout">Sign out</button></header><div class="wrap">
 ${
   s.score
     ? `<div class="eyebrow">Test ${s.i + 1} · Results</div><h1>${s.score.total} / 100 · ${s.score.total >= 66 ? "Passed" : "Below target"}</h1><p>Practice target 66%. Expand a task to review its requirements. Each task earns full credit or zero.</p>
 ${s.tasks.map((t, j) => `<details class="panelRow review article"><summary><strong class="${s.score.pass[j] ? "pass" : "warn"}">${s.score.pass[j] ? t.points : 0} / ${t.points}</strong>${j + 1}. ${t.title}</summary><p>${t.body}</p></details>`).join("")}<hr>`
     : ""
 }
 <div class="eyebrow">Certified Kubernetes Administrator</div><h1>Choose a practice exam</h1><p>Work in a real, isolated K3s cluster. The clock starts when setup finishes and keeps running if you leave.</p>
 <div class="cards">${names.map((name, i) => `<article><div class="eyebrow">Test 0${i + 1}</div><h2>${name}</h2><p>${["Install a Helm release, tune autoscaling and recover a failed rollout.", "Customize an overlay, constrain placement and repair initialization.", "Configure Gateway API, control a rollout and troubleshoot permissions."][i]}</p><small>16 tasks　·　120 minutes　·　100 points</small><button class="blue start">Start test ${i + 1} →</button></article>`).join("")}</div>
 <article><h3>Before you start</h3><p>One active exam at a time. Starting a test replaces the previous practice namespaces. The VM is offline and has one node. Use the cached images nginx:1.25, nginx:1.28-alpine and busybox:1.37. Your browser can open the references below.</p>${docs}</article>
 ${s.history.length ? "<hr><h2>Attempt history</h2>" + s.history.map((h) => "<p>" + new Date(h.date).toLocaleString() + " · " + names[h.i] + " · " + h.total + "%</p>").join("") : ""}
 <hr><small>Independent practice material. No affiliation with CNCF, the Linux Foundation or PSI.</small></div>`;
  $("logout").onclick = () => api("logout");
  document.querySelectorAll(".start").forEach(
    (b, i) =>
      (b.onclick = () => {
        document.querySelectorAll(".start").forEach((x) => (x.disabled = true));
        api("start", { i });
      }),
  );
}
function exam() {
  key = "exam-" + s.end;
  progress = JSON.parse(
    localStorage.getItem(key) || '{"at":0,"done":[],"flag":[]}',
  );
  root.innerHTML = `<div class="exam"><header>${brand}<span>Test ${s.i + 1} · ${names[s.i]}</span><span class="space"></span><span class="clock" id="clock"></span><button id="finish">End exam</button></header>
 <div class="desk"><aside id="task"></aside><section><div class="bar">▣　Terminal <span id="connection">Connecting…</span><span class="space"></span><button id="paste">Paste</button><button id="minus">A−</button><button id="plus">A+</button><button id="reconnect">Reconnect</button></div><div id="term"></div></section></div>
 <footer><button id="prev">← Previous</button><span class="muted" id="count"></span><span class="space"></span><button id="done">Mark complete</button><button class="blue" id="next">Next →</button></footer></div>
 <dialog id="confirm"><h2>Submit this exam?</h2><p id="summary"></p><p>Wait for rollouts and endpoints to stabilize. Grading checks live resources and closes the terminal.</p><div class="row"><button id="cancel">Keep working</button><button id="submit" class="blue">Submit exam</button></div></dialog>`;
  $("prev").onclick = () => question(progress.at - 1);
  $("next").onclick = () =>
    progress.at === 15 ? confirmEnd() : question(progress.at + 1);
  $("done").onclick = () => toggle("done");
  $("finish").onclick = confirmEnd;
  $("cancel").onclick = () => $("confirm").close();
  $("submit").onclick = finish;
  question(progress.at);
  term = new Terminal({
    fontSize: 15,
    fontFamily: '"DejaVu Sans Mono", monospace',
    cursorBlink: true,
    scrollback: 5000,
    theme: { background: "#111923", foreground: "#e5edf7" },
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.open($("term"));
  observer = new ResizeObserver(() => fit.fit());
  observer.observe($("term"));
  term.onResize(({ cols, rows }) => {
    if (ws?.readyState === 1) ws.send(cols + "," + rows);
  });
  term.onData((d) => {
    if (ws?.readyState === 1) ws.send(new TextEncoder().encode(d));
  });
  term.attachCustomKeyEventHandler((e) => {
    if (e.ctrlKey && e.shiftKey && e.code === "KeyC") {
      if (e.type === "keydown")
        navigator.clipboard.writeText(term.getSelection());
      return false;
    }
    return true;
  });
  $("paste").onclick = async () => {
    try {
      term.paste(await navigator.clipboard.readText());
      term.focus();
    } catch {
      alert("Use Ctrl+Shift+V inside the terminal.");
    }
  };
  $("minus").onclick = () => {
    term.options.fontSize = Math.max(10, term.options.fontSize - 1);
    fit.fit();
  };
  $("plus").onclick = () => {
    term.options.fontSize = Math.min(26, term.options.fontSize + 1);
    fit.fit();
  };
  $("reconnect").onclick = connect;
  connect();
  timer = setInterval(tick, 500);
  tick();
}
function connect() {
  ws?.close();
  const sock = (ws = new WebSocket("wss://" + location.host + "/terminal"));
  sock.binaryType = "arraybuffer";
  $("connection").textContent = "Connecting…";
  sock.onmessage = (e) => {
    if (ws !== sock) return;
    if (e.data === "ready") {
      $("connection").textContent = "Connected";
      sock.send(term.cols + "," + term.rows);
      term.focus();
    } else term.write(new Uint8Array(e.data));
  };
  sock.onclose = () => {
    if (ws === sock && $("connection"))
      $("connection").textContent = "Disconnected";
  };
}
function tick() {
  const n = Math.ceil((s.end - Date.now() - offset) / 1000);
  if (n <= 0) return finish();
  $("clock").textContent = [
    Math.floor(n / 3600),
    Math.floor(n / 60) % 60,
    n % 60,
  ]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
  if (n < 600) $("clock").style.color = "#ffbba6";
}
function confirmEnd() {
  $("summary").textContent =
    progress.done.length +
    " of 16 marked complete · " +
    progress.flag.length +
    " flagged for review.";
  $("confirm").showModal();
}
function finish() {
  clearInterval(timer);
  observer.disconnect();
  ws.close();
  term.dispose();
  root.innerHTML = "";
  api("finish");
}
function toggle(k) {
  const a = progress[k],
    j = progress.at;
  a.includes(j) ? a.splice(a.indexOf(j), 1) : a.push(j);
  question(j);
}
function question(j) {
  progress.at = j;
  localStorage.setItem(key, JSON.stringify(progress));
  const t = s.tasks[j],
    flag = progress.flag.includes(j),
    done = progress.done.includes(j);
  $("task").innerHTML =
    `<div class="row"><select id="select" aria-label="Question">${s.tasks.map((_, i) => `<option ${i === j ? "selected" : ""}>Question ${i + 1} of 16</option>`).join("")}</select><button id="flag" class="${flag ? "flag" : ""}">⚑ ${flag ? "Flagged" : "Flag"}</button></div><hr>
 <div class="eyebrow">Weight ${t.points}%</div><h2>${t.title}</h2><p>Use namespace <code>${s.ns}</code> on <code>controlplane</code>.</p>
 <div class="hint"><button id="copy">Copy</button>kubectl -n ${s.ns}</div><h3>Task</h3><p>${t.body}</p><hr><h3>References</h3>${docs}<details><summary>Lab information</summary><p>Already signed in as student. Use sudo -i for root. Alias k is available in Bash. Use Ctrl+Shift+C/V to copy and paste. The cluster is offline.</p><code>nginx:1.25<br>nginx:1.28-alpine<br>busybox:1.37</code></details><hr>
 <label>Question navigator</label><div class="grid">${s.tasks.map((_, i) => `<button class="${i === j ? "current" : ""} ${progress.flag.includes(i) ? "flag" : progress.done.includes(i) ? "done" : ""}">${i + 1}${progress.flag.includes(i) ? " ⚑" : progress.done.includes(i) ? " ✓" : ""}</button>`).join("")}</div>`;
  $("task").scrollTop = 0;
  $("copy").onclick = async () => {
    await navigator.clipboard.writeText("kubectl -n " + s.ns + " ");
    $("copy").textContent = "Copied";
  };
  $("select").onchange = (e) => question(e.target.selectedIndex);
  $("flag").onclick = () => toggle("flag");
  document
    .querySelectorAll(".grid button")
    .forEach((b, i) => (b.onclick = () => question(i)));
  $("prev").disabled = j === 0;
  $("next").textContent = j === 15 ? "Review →" : "Next →";
  $("done").textContent = done ? "✓ Completed" : "Mark complete";
  $("done").className = done ? "done" : "";
  $("count").textContent = progress.done.length + " / 16 complete";
}
api();
