const $ = (id) => document.getElementById(id),
  root = $("root");
const topics = [
  "",
  "Infrastructure as code",
  "Terraform fundamentals",
  "Core workflow",
  "Configuration",
  "Modules",
  "State management",
  "Import & troubleshooting",
  "HCP Terraform",
];
const escapeHTML = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const head =
  '<header><span class="logo">{ }</span><b>Terraform Practice</b><span class="space"></span>';
const pct = (n) => Math.round((n * 100) / 55) + "%";
let active,
  offset,
  timer,
  pending = Promise.resolve(),
  revision = 0,
  saved = 0,
  closing = false;
async function api(path = "state", data = {}) {
  const r = await fetch("/" + path, {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (r.status === 401) {
    login(path === "login" ? "Check your password." : "");
    return;
  }
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Too many attempts. Try again in a minute."
        : "Request failed",
    );
  return r.json();
}
function login(error = "") {
  clearInterval(timer);
  root.innerHTML = `<div class="login"><form class="card"><span class="logo">{ }</span><br><br><div class="tag">Associate 004 · Terraform 1.12</div><h1>Terraform Practice</h1><p>Five timed exams with answer explanations and scores by topic.</p><input id="password" type="password" aria-label="Lab password" placeholder="Lab password" autocomplete="current-password" required autofocus><button class="primary">Sign in →</button><p class="error">${error}</p></form></div>`;
  document.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    if (await api("login", { password: $("password").value }))
      show(await api());
  };
}
function show(s) {
  if (!s) return;
  clearInterval(timer);
  closing = false;
  active = s.active;
  revision = saved = 0;
  if (active) {
    offset = s.now - Date.now();
    timer = setInterval(tick, 500);
    question();
    return;
  }
  root.innerHTML =
    head +
    '<button id="logout">Sign out</button></header>' +
    `<div class="wrap"><div class="tag">Terraform Associate (004) · 1.12</div><h1>Practice exams</h1><p>55 questions per exam · 60 minutes · One point per question. Select every correct answer for multi-select items. The timer keeps running if you leave.</p>
 <div class="list">${Array.from({ length: 5 }, (_, i) => {
   const h = s.history.filter((a) => a.i === i);
   return `<article class="row"><span class="num">0${i + 1}</span><div><b>Practice test ${i + 1}</b><br><small>${h.length ? "Best " + pct(Math.max(...h.map((x) => x.score))) + " · Last " + pct(h[0].score) : "All eight objectives · No attempts yet"}</small></div><span class="space"></span><button class="primary start">${h.length ? "Retake" : "Start"} test →</button></article>`;
 }).join("")}</div>
 ${s.history.length ? '<h2>Attempt history</h2><div class="list">' + s.history.map((h) => `<article class="row"><b>Test ${h.i + 1} · ${h.score}/55 (${pct(h.score)})</b><small>${new Date(h.finished).toLocaleString()}</small><span class="space"></span><button data-review="${h.id}">Review answers</button></article>`).join("") + "</div>" : ""}
 <small>Original, independent mock exams. Some questions use variations of the same scenario. The 80% study target is unofficial. <a href="https://developer.hashicorp.com/certifications/terraform-associate" target="_blank" rel="noopener">Official exam objectives ↗</a></small></div>`;
  $("logout").onclick = async () => {
    await api("logout");
    login();
  };
  document.querySelectorAll(".start").forEach(
    (b, i) =>
      (b.onclick = async () => {
        b.disabled = true;
        show(await api("start", { i }));
      }),
  );
  document
    .querySelectorAll("[data-review]")
    .forEach((b) => (b.onclick = () => review(b.dataset.review)));
}
function save() {
  const rev = ++revision,
    a = active,
    body = structuredClone({
      id: a.id,
      at: a.at,
      flags: a.flags,
      answers: a.answers,
    });
  $("status").textContent = "Saving…";
  pending = pending.then(async () => {
    try {
      if ((await api("save", body)) === true) saved = rev;
    } catch {}
    if ($("status") && rev === revision)
      $("status").textContent = saved === rev ? "Saved" : "Save failed · retry";
  });
}
function tick() {
  const left = Math.max(
    0,
    Math.ceil((active.end - Date.now() - offset) / 1000),
  );
  $("clock").textContent = [Math.floor(left / 60), left % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
  if (!left && !closing) submit(true);
}
function promptText(t) {
  return (
    "<h2>" +
    escapeHTML(t.q) +
    "</h2>" +
    (t.code ? "<pre>" + escapeHTML(t.code) + "</pre>" : "")
  );
}
function question() {
  const a = active,
    i = a.at,
    t = a.tasks[i],
    ans = a.answers[i],
    flag = a.flags.includes(i),
    done = a.answers.filter((r) => r.length).length;
  root.innerHTML =
    head +
    `<span id="status" class="small">${revision === saved ? "Saved" : "Saving…"}</span><span id="clock" class="clock"></span><button id="end">End exam</button></header><div class="wrap desk"><article><div class="row"><b>Test ${a.i + 1}　/　Question ${i + 1} of 55</b><span class="space"></span><button id="flag" class="${flag ? "flag" : ""}">⚑ ${flag ? "Flagged" : "Flag"}</button></div><hr>${promptText(t)}<p>${t.count === 2 ? "Choose two answers." : "Choose one answer."}</p>
 ${t.options.map((x, j) => `<label><input name="answer" value="${j}" type="${t.count === 2 ? "checkbox" : "radio"}" ${ans.includes(j) ? "checked" : ""}><b>${"ABCD"[j]}</b>${escapeHTML(x)}</label>`).join("")}
 <hr><div class="row"><button id="prev" ${i ? "" : "disabled"}>← Previous</button><button id="clear">Clear</button><span class="space"></span><button class="primary" id="next">${i === 54 ? "Review" : "Next →"}</button></div></article>
 <aside><b>${done} / 55 answered</b><progress value="${done}" max="55"></progress><p>${a.flags.length} flagged · ${55 - done} unanswered</p><div class="grid">${a.tasks.map((_, j) => `<button class="${j === i ? "primary" : a.flags.includes(j) ? "flag" : a.answers[j].length ? "answered" : ""}">${j + 1}${a.flags.includes(j) ? "⚑" : ""}</button>`).join("")}</div><hr><button id="skip">Next unanswered</button></aside></div>
 <dialog id="confirm"><h2>Submit your exam?</h2><p>${55 - done} unanswered · ${a.flags.length} flagged · ${a.tasks.filter((x, j) => x.count === 2 && a.answers[j].length === 1).length} incomplete selections</p><div class="row"><button id="back">Keep working</button><button id="submit" class="primary">Submit exam</button></div></dialog>`;
  tick();
  const update = () => {
    question();
    save();
  };
  const go = (j) => {
    a.at = j;
    update();
    window.scrollTo(0, 0);
  };
  $("status").onclick = save;
  document.querySelectorAll("input").forEach(
    (b, j) =>
      (b.onchange = () => {
        if (t.count === 1) a.answers[i] = [j];
        else if (ans.includes(j)) ans.splice(ans.indexOf(j), 1);
        else if (ans.length < 2) ans.push(j);
        else {
          b.checked = false;
          alert("Deselect one answer first.");
          return;
        }
        update();
      }),
  );
  $("flag").onclick = () => {
    if (flag) a.flags.splice(a.flags.indexOf(i), 1);
    else a.flags.push(i);
    update();
  };
  $("clear").onclick = () => {
    a.answers[i] = [];
    update();
  };
  $("prev").onclick = () => go(i - 1);
  $("end").onclick = () => $("confirm").showModal();
  $("next").onclick = () => (i === 54 ? $("end").click() : go(i + 1));
  $("skip").onclick = () => {
    for (let j = 1; j <= 55; j++) {
      let k = (i + j) % 55;
      if (a.answers[k].length < a.tasks[k].count) return go(k);
    }
    $("end").click();
  };
  document
    .querySelectorAll(".grid button")
    .forEach((b, j) => (b.onclick = () => go(j)));
  $("back").onclick = () => $("confirm").close();
  $("submit").onclick = () => submit(false);
}
async function submit(expired) {
  if (closing) return;
  closing = true;
  try {
    if (!expired) save();
    await pending;
    if (!expired && saved !== revision) throw Error();
    const s = await api("finish", { id: active.id });
    if (!s) return;
    clearInterval(timer);
    active = null;
    if (s.history.length) await review(s.history[0].id);
    else show(s);
  } catch {
    closing = false;
    alert(
      "Could not submit. Check the connection and reload to see saved answers.",
    );
  }
}
async function review(id) {
  const h = await api("review", { id });
  if (!h) return;
  const correct = (j) => h.tasks[j].key.join() === h.answers[j].join();
  const values = (t, v) =>
    v.map((j) => escapeHTML(t.options[j])).join(" • ") || "Unanswered";
  root.innerHTML =
    head +
    '<button id="home">All tests</button></header>' +
    `<div class="wrap"><div class="tag">Test ${h.i + 1} · Results</div><h1>${pct(h.score)} · ${h.score} / 55</h1><p>${h.score >= 44 ? "Study target reached" : "Below the 80% study target"} · Practice score only</p><article class="stats">${topics
      .slice(1)
      .map((x, i) => {
        const a = h.tasks.flatMap((t, j) => (t.d === i + 1 ? [j] : []));
        return (
          "<div>" +
          x +
          "　<b>" +
          a.filter(correct).length +
          "/" +
          a.length +
          "</b></div>"
        );
      })
      .join(
        "",
      )}</article><hr><div class="row"><h2>Answer review</h2><span class="space"></span><button id="filter">Missed only</button></div>
 ${h.tasks.map((t, j) => `<article class="review ${correct(j) ? "right" : ""}"><div class="tag ${correct(j) ? "good" : "error"}">${j + 1} · ${correct(j) ? "Correct" : "Missed"} · ${topics[t.d]}</div>${promptText(t)}<p>Your answer — ${values(t, h.answers[j])}</p><p class="good">Correct — ${values(t, t.key)}</p><hr>${escapeHTML(t.why)}</article>`).join("")}</div>`;
  $("home").onclick = async () => {
    show(await api());
    window.scrollTo(0, 0);
  };
  $("filter").onclick = () => {
    const hide = $("filter").textContent === "Missed only";
    document.querySelectorAll(".right").forEach((x) => (x.hidden = hide));
    $("filter").textContent = hide ? "Show all" : "Missed only";
  };
  window.scrollTo(0, 0);
}
window.onunhandledrejection = () =>
  alert("Unable to connect. Please reload to resume.");
api().then(show);
