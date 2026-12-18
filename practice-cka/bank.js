const domains = [
  "Cluster architecture",
  "Workloads & scheduling",
  "Services & networking",
  "Storage",
  "Troubleshooting",
];
const points = [7, 6, 6, 6, 8, 7, 7, 7, 6, 5, 5, 6, 6, 6, 6, 6];
const kinds =
  "deployments,services,roles,rolebindings,serviceaccounts,configmaps,secrets,networkpolicies,ingresses,pvc,pods,hpa,pdb,cronjobs,resourcequotas,limitranges,jobs,daemonsets,endpointslices,gateways.gateway.networking.k8s.io,httproutes.gateway.networking.k8s.io,pv,storageclasses,clusterroles,clusterrolebindings,priorityclasses";
const image = "nginx:1.28-alpine",
  old = "nginx:1.25",
  bb = "busybox:1.37";
function build(i) {
  const ns = ["harbor", "summit", "orbit"][i],
    pick = (...a) => a[i],
    items = [],
    tasks = [];
  function task(title, body, check) {
    const n = tasks.length;
    tasks.push({
      title,
      body,
      check,
      points: points[n],
      domain: domains[[4, 6, 9, 11, 16].findIndex((x) => n < x)],
    });
  }
  function put(kind, name, spec, apiVersion = "v1") {
    const o = { apiVersion, kind, metadata: { name, namespace: ns }, spec };
    items.push(o);
    return o;
  }
  function deploy(name, patch = {}, replicas = 1) {
    const labels = { app: name };
    return put(
      "Deployment",
      name,
      {
        replicas,
        selector: { matchLabels: labels },
        template: {
          metadata: { labels },
          spec: { containers: [{ name, image, ...patch }] },
        },
      },
      "apps/v1",
    ).spec.template.spec;
  }
  const cm = (name, data) => Object.assign(put("ConfigMap", name), { data });
  const svc = (name, app, port = 80, targetPort = 80) =>
    put("Service", name, { selector: { app }, ports: [{ port, targetPort }] });
  const ready = (d, n = 1) =>
    d?.spec.replicas === n &&
    d.status?.readyReplicas === n &&
    d.status.updatedReplicas === n;
  const pod = (d) => d?.spec.template.spec;
  const c = (d) => pod(d)?.containers[0];
  const same = (a, b) =>
    a?.length === b.length && b.every((x) => a.includes(x));
  const one = (obj, k, v) => obj?.[k] === v && Object.keys(obj).length === 1;
  const resource = pick("pods", "deployments", "configmaps"),
    group = i === 1 ? "apps" : "",
    user = pick("auditor", "analyst", "inspector");
  task(
    "Delegate read access",
    `Create ServiceAccount ${user}, Role observe and RoleBinding observe. Grant only get, list and watch on all ${resource} in this namespace. Bind only that account.`,
    (g) => {
      const r = g("Role", "observe")?.rules,
        b = g("RoleBinding", "observe"),
        s = b?.subjects;
      return (
        g("ServiceAccount", user) &&
        r?.length === 1 &&
        same(r[0].verbs, ["get", "list", "watch"]) &&
        same(r[0].resources, [resource]) &&
        same(r[0].apiGroups, [group]) &&
        !r[0].resourceNames?.length &&
        b?.roleRef.kind === "Role" &&
        b.roleRef.name === "observe" &&
        s?.length === 1 &&
        s[0].kind === "ServiceAccount" &&
        s[0].name === user &&
        (!s[0].namespace || s[0].namespace === ns)
      );
    },
  );
  const count = pick(12, 14, 16);
  task(
    "Enforce tenant limits",
    `Apply ResourceQuota budget. Allow up to ${count} pods, 2 CPUs of aggregate requests and 4Gi of memory requests. Do not set other quotas.`,
    (g) => {
      const h = g("ResourceQuota", "budget")?.spec.hard;
      return (
        h?.pods == count &&
        h["requests.cpu"] === "2" &&
        h["requests.memory"] === "4Gi" &&
        Object.keys(h).length === 3
      );
    },
  );
  // Default requests keep quota from blocking unrelated workloads.
  put("LimitRange", "defaults", {
    limits: [
      { type: "Container", defaultRequest: { cpu: "10m", memory: "16Mi" } },
    ],
  });
  if (i === 0)
    task(
      "Package a release",
      "Use Helm to install release beacon from ~/chart. Set replicas to 2 and color to blue. Keep the release installed.",
      (g) =>
        g("Secret", "sh.helm.release.v1.beacon.v1") &&
        ready(g("Deployment", "beacon"), 2) &&
        g("ConfigMap", "beacon")?.data.color === "blue",
    );
  if (i === 1)
    task(
      "Deploy an overlay",
      "Use Kustomize with ~/base. Apply an overlay adding the prefix west- to both resources. Change the replica count to 2 and set the ConfigMap key region to west.",
      (g) =>
        ready(g("Deployment", "west-edge"), 2) &&
        g("ConfigMap", "west-settings")?.data.region === "west" &&
        !g("Deployment", "edge"),
    );
  if (i === 2)
    task(
      "Inspect installed APIs",
      "Find the CRDs whose names end in .k3s.cattle.io. Store their full names, sorted ascending and separated by newlines, in key names of ConfigMap inventory. Omit headers.",
      (g, all) => {
        const names = all
          .filter(
            (o) =>
              o.kind === "CustomResourceDefinition" &&
              o.metadata.name.endsWith(".k3s.cattle.io"),
          )
          .map((o) => o.metadata.name)
          .sort();
        return (
          names.length &&
          g("ConfigMap", "inventory")?.data.names.trim() === names.join("\n")
        );
      },
    );
  const app = pick("ledger", "portal", "search");
  deploy(app, {}, 2);
  task(
    "Protect voluntary disruptions",
    `Keep at least one ${app} replica available during maintenance. Create PodDisruptionBudget guard selecting only app=${app}. Set minAvailable to 1.`,
    (g) => {
      const p = g("PodDisruptionBudget", "guard")?.spec;
      return (
        p?.minAvailable === 1 &&
        one(p.selector.matchLabels, "app", app) &&
        !p.selector.matchExpressions?.length
      );
    },
  );
  if (i === 0)
    task(
      "Scale on demand",
      `Set CPU requests of ${app} to 100m. Configure HPA elastic for this Deployment with 2–5 replicas and 65% average CPU utilization. Set scale-down stabilization to 120 seconds.`,
      (g) => {
        const h = g("HorizontalPodAutoscaler", "elastic")?.spec;
        return (
          c(g("Deployment", app))?.resources.requests?.cpu === "100m" &&
          h?.scaleTargetRef.name === app &&
          h.scaleTargetRef.kind === "Deployment" &&
          h.minReplicas === 2 &&
          h.maxReplicas === 5 &&
          h.metrics.some(
            (m) =>
              m.resource?.name === "cpu" &&
              m.resource.target.averageUtilization === 65,
          ) &&
          h.behavior?.scaleDown?.stabilizationWindowSeconds === 120
        );
      },
    );
  if (i === 1)
    task(
      "Constrain placement",
      `Use required node affinity to restrict ${app} to kubernetes.io/os In linux. Add a toleration for dedicated=web:NoSchedule. Keep two replicas ready.`,
      (g) => {
        const d = g("Deployment", app),
          p = pod(d);
        return (
          ready(d, 2) &&
          p.affinity?.nodeAffinity?.requiredDuringSchedulingIgnoredDuringExecution?.nodeSelectorTerms.every(
            (t) =>
              t.matchExpressions.some(
                (e) =>
                  e.key === "kubernetes.io/os" &&
                  e.operator === "In" &&
                  same(e.values, ["linux"]),
              ),
          ) &&
          p.tolerations?.some(
            (t) =>
              t.key === "dedicated" &&
              t.value === "web" &&
              t.effect === "NoSchedule",
          )
        );
      },
    );
  if (i === 2)
    task(
      "Control a rollout",
      `Update ${app} to nginx:1.25 with RollingUpdate, maxUnavailable 0 and maxSurge 1. Require an HTTP readiness check on / port 80 every 5 seconds. Keep two replicas ready.`,
      (g) => {
        const d = g("Deployment", app),
          r = d?.spec.strategy.rollingUpdate,
          p = c(d)?.readinessProbe;
        return (
          ready(d, 2) &&
          c(d).image === old &&
          r?.maxUnavailable === 0 &&
          r.maxSurge === 1 &&
          p?.httpGet.path === "/" &&
          p.httpGet.port === 80 &&
          p.periodSeconds === 5
        );
      },
    );
  const minute = pick(10, 15, 20);
  task(
    "Schedule an integrity check",
    `Create CronJob audit using busybox:1.37. Run echo verified every ${minute} minutes using */${minute} in the minute field. Forbid concurrent jobs, retain one successful job and never restart failed containers.`,
    (g) => {
      const j = g("CronJob", "audit")?.spec,
        p = j?.jobTemplate.spec.template.spec;
      return (
        j?.schedule === "*/" + minute + " * * * *" &&
        !j.suspend &&
        j.concurrencyPolicy === "Forbid" &&
        j.successfulJobsHistoryLimit === 1 &&
        p.restartPolicy === "Never" &&
        p.containers[0].image === bb &&
        [...(p.containers[0].command || []), ...(p.containers[0].args || [])]
          .join(" ")
          .includes("echo verified")
      );
    },
  );
  const port = pick(8080, 8888, 9000);
  task(
    "Publish the application",
    `Expose ${app} as ClusterIP Service public on TCP ${port} targeting port 80. Select app=${app}. Verify ready endpoints.`,
    (g, a) => {
      const s = g("Service", "public")?.spec;
      return (
        s?.type === "ClusterIP" &&
        s.clusterIP !== "None" &&
        one(s.selector, "app", app) &&
        s.ports.some(
          (p) => p.port === port && p.targetPort === 80 && p.protocol === "TCP",
        ) &&
        a.some(
          (e) =>
            e.kind === "EndpointSlice" &&
            e.metadata.labels["kubernetes.io/service-name"] === "public" &&
            e.endpoints.some((x) => x.conditions.ready),
        )
      );
    },
  );
  const client = pick("api", "gateway", "proxy");
  task(
    "Isolate incoming traffic",
    `Create NetworkPolicy perimeter for app=${app}. Permit ingress only on TCP 80 from pods labeled role=${client} in this namespace. Leave egress unrestricted.`,
    (g) => {
      const p = g("NetworkPolicy", "perimeter")?.spec,
        r = p?.ingress?.[0],
        f = r?.from?.[0];
      return (
        one(p?.podSelector.matchLabels, "app", app) &&
        !p.podSelector.matchExpressions?.length &&
        same(p.policyTypes, ["Ingress"]) &&
        p.ingress.length === 1 &&
        r.from.length === 1 &&
        !f.namespaceSelector &&
        one(f.podSelector?.matchLabels, "role", client) &&
        !f.podSelector.matchExpressions?.length &&
        r.ports?.length === 1 &&
        r.ports[0].port === 80 &&
        !r.ports[0].endPort &&
        r.ports[0].protocol === "TCP"
      );
    },
  );
  task(
    "Route external requests",
    `Define Ingress front with ingressClassName nginx for ${ns}.example.org. Route Prefix /${app} to public:${port}. Only the API object is required. No controller is installed.`,
    (g) => {
      const s = g("Ingress", "front")?.spec;
      return (
        s?.ingressClassName === "nginx" &&
        s.rules.some(
          (r) =>
            r.host === ns + ".example.org" &&
            r.http.paths.some(
              (p) =>
                p.path === "/" + app &&
                p.pathType === "Prefix" &&
                p.backend.service.name === "public" &&
                p.backend.service.port.number === port,
            ),
        )
      );
    },
  );
  const size = pick("128Mi", "256Mi", "512Mi");
  task(
    "Request persistent storage",
    `Create PVC records requesting exactly ${size} using local-path with ReadWriteOnce and Filesystem mode. Binding can wait for a consumer.`,
    (g) => {
      const s = g("PersistentVolumeClaim", "records")?.spec;
      return (
        s?.storageClassName === "local-path" &&
        same(s.accessModes, ["ReadWriteOnce"]) &&
        s.volumeMode === "Filesystem" &&
        s.resources.requests.storage === size
      );
    },
  );
  deploy("writer");
  task(
    "Persist application data",
    `Mount records read-write at /data/${ns} in Deployment writer. Use Recreate strategy to avoid simultaneous writers. Restore one ready replica.`,
    (g) => {
      const d = g("Deployment", "writer");
      return (
        ready(d) &&
        d.spec.strategy.type === "Recreate" &&
        pod(d).volumes?.some(
          (v) =>
            v.persistentVolumeClaim?.claimName === "records" &&
            !v.persistentVolumeClaim.readOnly &&
            c(d).volumeMounts?.some(
              (m) =>
                m.name === v.name &&
                !m.readOnly &&
                m.mountPath === "/data/" + ns,
            ),
        )
      );
    },
  );
  const fix = (name, title, text, test) =>
    task(
      title,
      `${text} Restore one ready replica of Deployment ${name}.`,
      (g) => {
        const d = g("Deployment", name);
        return ready(d) && test(d, g);
      },
    );
  if (i === 0) {
    deploy("billing", { image: "nginx:missing" });
    fix(
      "billing",
      "Recover a stalled rollout",
      "Billing stopped after a release. Diagnose the failure and use the cached nginx:1.25 build.",
      (d) => c(d).image === old,
    );
    deploy("agent").nodeSelector = { pool: "absent" };
    fix(
      "agent",
      "Resolve a scheduling failure",
      "Agent pods remain Pending. Replace the invalid selector with a nodeSelector for kubernetes.io/hostname=controlplane.",
      (d) => one(pod(d).nodeSelector, "kubernetes.io/hostname", "controlplane"),
    );
    deploy("logs", {
      image: bb,
      command: ["sh", "-c", "echo startup-error; exit 1"],
    });
    fix(
      "logs",
      "Investigate repeated exits",
      "Inspect the logs container. Keep busybox:1.37 and change its startup command to sleep 3600.",
      (d) =>
        c(d).image === bb &&
        [...(c(d).command || []), ...(c(d).args || [])]
          .join(" ")
          .includes("sleep 3600"),
    );
  } else if (i === 1) {
    deploy("relay").serviceAccountName = "sender";
    fix(
      "relay",
      "Investigate missing pods",
      "The relay ReplicaSet cannot create pods. Restore the required sender identity without changing the template.",
      (d, g) =>
        pod(d).serviceAccountName === "sender" && g("ServiceAccount", "sender"),
    );
    deploy("index", { resources: { requests: { cpu: "40" } } });
    fix(
      "index",
      "Right-size a workload",
      "Index cannot schedule. Set requests to 50m CPU and 32Mi memory with limits of 200m and 128Mi.",
      (d) => {
        const r = c(d).resources;
        return (
          r.requests.cpu === "50m" &&
          r.requests.memory === "32Mi" &&
          r.limits.cpu === "200m" &&
          r.limits.memory === "128Mi"
        );
      },
    );
    deploy("cache").initContainers = [
      { name: "warm", image: bb, command: ["sh", "-c", "exit 2"] },
    ];
    fix(
      "cache",
      "Recover initialization",
      "The cache never starts. Preserve init container warm and make it run echo ready successfully.",
      (d) =>
        pod(d).initContainers?.some(
          (x) =>
            x.name === "warm" &&
            [...(x.command || []), ...(x.args || [])]
              .join(" ")
              .includes("echo ready"),
        ),
    );
  } else {
    deploy("vault", {
      env: [
        {
          name: "TOKEN",
          valueFrom: { secretKeyRef: { name: "access", key: "token" } },
        },
      ],
    });
    fix(
      "vault",
      "Restore credentials",
      "Vault is missing its access Secret. Provide token=lab-2026 via its existing environment reference.",
      (d, g) =>
        g("Secret", "access")?.data.token ===
          Buffer.from("lab-2026").toString("base64") &&
        c(d).env.some(
          (e) =>
            e.name === "TOKEN" && e.valueFrom?.secretKeyRef.name === "access",
        ),
    );
    deploy("collector").schedulerName = "absent";
    fix(
      "collector",
      "Diagnose scheduler selection",
      "Collector has no scheduling events. Return it to the default scheduler.",
      (d) => pod(d).schedulerName === "default-scheduler",
    );
    deploy("report", { securityContext: { runAsNonRoot: true } });
    fix(
      "report",
      "Repair startup permissions",
      "Report cannot start. Keep runAsNonRoot true. Use busybox:1.37 with UID 1001 and command sleep 3600.",
      (d) =>
        c(d).securityContext.runAsNonRoot &&
        c(d).securityContext.runAsUser === 1001 &&
        c(d).image === bb &&
        [...(c(d).command || []), ...(c(d).args || [])]
          .join(" ")
          .includes("sleep 3600"),
    );
  }
  const name = pick("backend", "orders", "catalog");
  deploy(name, {
    readinessProbe: {
      httpGet: { path: i === 1 ? "/missing" : "/", port: i === 1 ? 80 : 81 },
      periodSeconds: 3,
    },
  });
  svc("internal", i === 1 ? name : "wrong", 443, i === 0 ? 80 : 443);
  task(
    "Trace a failed connection",
    `Clients cannot reach internal:443. Check endpoints and readiness of ${name}. Keep HTTP readiness on / port 80. Correct the Service selector and numeric target port. Preserve TCP 443 and restore a ready endpoint.`,
    (g, a) => {
      const d = g("Deployment", name),
        p = c(d)?.readinessProbe?.httpGet,
        s = g("Service", "internal")?.spec;
      return (
        ready(d) &&
        p?.path === "/" &&
        p.port === 80 &&
        s?.selector.app === name &&
        s.ports.some(
          (x) => x.port === 443 && x.targetPort === 80 && x.protocol === "TCP",
        ) &&
        a.some(
          (e) =>
            e.kind === "EndpointSlice" &&
            e.metadata.labels["kubernetes.io/service-name"] === "internal" &&
            e.endpoints.some((x) => x.conditions.ready),
        )
      );
    },
  );
  const mode = pick("prod", "staging", "canary");
  cm("runtime", { MODE: mode });
  deploy("worker", {
    env: [
      {
        name: "MODE",
        valueFrom: {
          configMapKeyRef: {
            name: i === 1 ? "wrong" : "runtime",
            key: i === 1 ? "MODE" : "mode",
          },
        },
      },
    ],
  });
  fix(
    "worker",
    "Recover runtime configuration",
    `Worker is failing before startup. Source MODE from key MODE in ConfigMap runtime. Preserve its value ${mode} and do not hard-code the environment variable.`,
    (d, g) =>
      g("ConfigMap", "runtime")?.data.MODE === mode &&
      c(d).env.some(
        (e) =>
          e.name === "MODE" &&
          e.valueFrom?.configMapKeyRef?.name === "runtime" &&
          e.valueFrom.configMapKeyRef.key === "MODE",
      ),
  );
  require("./variations")(i, tasks, items);
  return { ns, items, tasks };
}
module.exports = { build, kinds };
