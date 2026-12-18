const fs = require("fs"),
  { randomInt } = require("crypto");
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const bank = Array.from({ length: 5 }, () => []);
function add(i, d, q, a, b, c, e, why, code = "") {
  if (!why || new Set([a, b, c, e]).size !== 4) throw Error(q);
  bank[i].push({
    d,
    q,
    options: [a, b, c, e],
    why,
    code,
    count: /two /i.test(q) && /^which two|^what two/i.test(q) ? 2 : 1,
  });
}
let d,
  n = 0;
for (const line of fs
  .readFileSync("questions.txt", "utf8")
  .trim()
  .split("\n")) {
  if (line.startsWith("#")) {
    d = +line.slice(1);
    continue;
  }
  add(n++ % 5, d, ...line.split("|"));
}
n = 0;
for (const line of fs
  .readFileSync("expressions.txt", "utf8")
  .trim()
  .split("\n")) {
  const [code, ...rest] = line.split("|");
  add(n++ % 5, 4, "What value does this expression return?", ...rest, code);
}
for (let i = 0; i < 5; i++) {
  const k = i + 2,
    env = ["dev", "qa", "prod", "stage", "demo"][i],
    name = ["web", "api", "worker", "cache", "proxy"][i],
    addr = "aws_instance." + name,
    ver = "~> " + k + ".2.1";
  add(
    i,
    2,
    "Which available provider release satisfies this constraint?",
    k + ".2.8",
    k + ".3.0",
    k + ".2.0",
    k + 1 + ".0.0",
    "A three-part pessimistic constraint permits patch upgrades below the next minor version.",
    ver,
  );
  add(
    i,
    2,
    "A clean initialization sees the releases below. Which is the newest allowed selection?",
    k + ".9.0",
    k + ".3.1",
    k + 1 + ".0.0",
    k + ".1.0",
    "A two-part pessimistic constraint permits minor releases within the same major version.",
    'version = "~> ' + k + '.2"',
  );
  add(
    i,
    4,
    "Which expression returns the ID of the last instance?",
    addr + "[" + (k - 1) + "].id",
    addr + "[" + k + "].id",
    addr + ".id",
    addr + '["last"].id',
    "Count indexes begin at zero and end one below count.",
    'resource "aws_instance" "' +
      name +
      '" {\n  count = ' +
      k +
      "\n  # other settings omitted\n}",
  );
  add(
    i,
    4,
    "How many instances are declared by this repetition rule?",
    String(k),
    String(k + 1),
    String(k - 1),
    "0",
    "The set removes repeated names before Terraform determines instance keys.",
    "for_each = toset(" +
      JSON.stringify([
        ...Array.from({ length: k }, (_, j) => name + j),
        name + "0",
      ]) +
      ")",
  );
  add(
    i,
    5,
    "A module call uses count. Which expression reads the first instance’s output named " +
      name +
      "?",
    "module." + env + "[0]." + name,
    "module." + env + "." + name + "[0]",
    "module." + env + "[1]." + name,
    "module." + env + ".outputs." + name,
    "Index the repeated module before accessing its output.",
    'module "' + env + '" {\n  source = "./service"\n  count  = ' + k + "\n}",
  );
  add(
    i,
    7,
    "Which state address identifies the instance with key " +
      env +
      " inside the child module?",
    "module.stack." + addr + '["' + env + '"]',
    addr + '["' + env + '"]',
    "module.stack." + addr + "[0]",
    "stack." + addr + "." + env,
    "A module path prefixes the managed address and for_each keys use quoted strings.",
    "Module call: stack\nResource: " + addr + "\nfor_each = var.environments",
  );
  add(
    i,
    6,
    "A refactor moves this root resource into module fleet. Which destination preserves the same local resource name and type in a moved block?",
    "module.fleet." + addr,
    "fleet." + addr,
    addr + ".fleet",
    "module.fleet." + name,
    "The destination includes the module path, type and unchanged resource name.",
    "from = " + addr,
  );
  add(
    i,
    3,
    "How many existing objects will be destroyed, including replacements?",
    String(k + 1),
    String(k),
    "1",
    String(k + 2),
    "Each replacement destroys an old object. Add the standalone deletion.",
    k + " replacements (-/+)\n1 deletion (-)\n2 in-place updates (~)",
  );
  add(
    i,
    3,
    "Which value reaches the root input replicas in a local CLI run?",
    String(k + 3),
    String(k + 2),
    String(k + 1),
    String(k),
    "Variable files passed on the command line are processed in order. The last assignment wins.",
    "TF_VAR_replicas=" +
      k +
      "\nterraform.tfvars: replicas = " +
      (k + 1) +
      "\nbase.tfvars: replicas = " +
      (k + 2) +
      "\n" +
      env +
      ".tfvars: replicas = " +
      (k + 3) +
      "\nterraform plan -var-file=base.tfvars -var-file=" +
      env +
      ".tfvars",
  );
  add(
    i,
    4,
    "Which two inputs satisfy this validation?",
    String(k),
    String(k + 1),
    String(k - 1),
    String(k + 2),
    "The lower bound is inclusive and the upper bound is exclusive.",
    "condition = var.nodes >= " + k + " && var.nodes < " + (k + 2),
  );
  add(
    i,
    8,
    "A remote HCP workspace needs a Terraform variable to set this input. Which name belongs in the Terraform variable category?",
    name + "_size",
    "TF_VAR_" + name + "_size",
    "var." + name + "_size",
    "local." + name + "_size",
    "Use the declared variable name in the Terraform category. TF_VAR_ is the environment variable convention.",
    'variable "' + name + '_size" { type = number }',
  );
}
if (bank.some((exam) => exam.length !== 55)) throw Error("Invalid length");
function make(i) {
  return shuffle(
    bank[i].map((t) => {
      const order = shuffle([0, 1, 2, 3]);
      return {
        ...t,
        options: order.map((j) => t.options[j]),
        key: order.flatMap((j, k) => (j < t.count ? [k] : [])),
      };
    }),
  );
}
module.exports = { bank, make };
