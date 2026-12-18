const assert = require("node:assert/strict"),
  { build } = require("./bank");
for (let i = 0; i < 3; i++) {
  const { ns, items, tasks } = build(i);
  assert.equal(tasks.length, 16);
  assert.deepEqual(
    [...new Set(tasks.map((t) => t.domain))].map((d) =>
      tasks.filter((t) => t.domain === d).reduce((n, t) => n + t.points, 0),
    ),
    [25, 15, 20, 10, 30],
  );
  assert(items.every((o) => o.metadata.namespace === ns));
  for (const task of tasks) {
    let solved = false;
    try {
      solved = !!task.check(
        (kind, name) =>
          items.find((o) => o.kind === kind && o.metadata.name === name),
        items,
      );
    } catch {}
    assert(!solved, task.title);
  }
}
