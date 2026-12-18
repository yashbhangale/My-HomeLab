// Tests share learning objectives but vary how candidates demonstrate them.
module.exports = function variations(i, tasks) {
  if (!i) return;
  const replace = (n, title, body, check) =>
    Object.assign(tasks[n - 1], { title, body, check });
  const ready = (d) =>
    d?.status?.readyReplicas === 1 &&
    d.status.updatedReplicas === 1 &&
    d.spec.replicas === 1;
  const tpl = (d) => d?.spec.template.spec;

  if (i === 1) {
    replace(
      2,
      "Set resource defaults",
      "Edit LimitRange defaults. Set default container limits to 500m CPU and 256Mi memory. Retain the existing default requests and ensure a new container can request 250m CPU.",
      (g) => {
        const r = g("LimitRange", "defaults")?.spec.limits.find(
          (x) => x.type === "Container",
        );
        return (
          r?.default?.cpu === "500m" &&
          r.default.memory === "256Mi" &&
          r.defaultRequest.cpu === "10m" &&
          r.defaultRequest.memory === "16Mi" &&
          !r.min &&
          !r.max
        );
      },
    );
    replace(
      4,
      "Secure a workload identity",
      "Create ServiceAccount browser with automatic token mounting disabled. Configure Deployment portal to use browser without a token override. Leave both replicas available.",
      (g) => {
        const d = g("Deployment", "portal");
        return (
          g("ServiceAccount", "browser")?.automountServiceAccountToken ===
            false &&
          tpl(d)?.serviceAccountName === "browser" &&
          tpl(d).automountServiceAccountToken !== true &&
          d.status.readyReplicas === 2 &&
          d.status.updatedReplicas === 2
        );
      },
    );
    replace(
      6,
      "Collect node logs",
      "Create DaemonSet tailer. Mount hostPath /var/log read-only at /logs and use busybox:1.37 to run sleep 86400. Confirm one pod is ready.",
      (g) => {
        const d = g("DaemonSet", "tailer"),
          p = tpl(d),
          c = p?.containers[0];
        return (
          d?.status.numberReady === 1 &&
          c.image === "busybox:1.37" &&
          [...(c.command || []), ...(c.args || [])]
            .join(" ")
            .includes("sleep 86400") &&
          p.volumes.some(
            (v) =>
              v.hostPath?.path === "/var/log" &&
              c.volumeMounts.some(
                (m) =>
                  m.name === v.name && m.readOnly && m.mountPath === "/logs",
              ),
          )
        );
      },
    );
    replace(
      8,
      "Default deny with a DNS exception",
      "Create NetworkPolicy dns-only selecting all pods in this namespace. Restrict egress to TCP and UDP 53 only, targeting namespaces labeled kubernetes.io/metadata.name=kube-system. Use a single rule and leave ingress unchanged.",
      (g) => {
        const s = g("NetworkPolicy", "dns-only")?.spec,
          r = s?.egress?.[0],
          f = r?.to?.[0];
        return (
          s?.policyTypes.join() === "Egress" &&
          !Object.keys(s.podSelector.matchLabels || {}).length &&
          !s.podSelector.matchExpressions?.length &&
          s.egress.length === 1 &&
          r.to.length === 1 &&
          !f.podSelector &&
          f.namespaceSelector.matchLabels["kubernetes.io/metadata.name"] ===
            "kube-system" &&
          Object.keys(f.namespaceSelector.matchLabels).length === 1 &&
          !f.namespaceSelector.matchExpressions?.length &&
          r.ports.length === 2 &&
          ["UDP", "TCP"].every((p) =>
            r.ports.some(
              (x) => x.protocol === p && x.port === 53 && !x.endPort,
            ),
          )
        );
      },
    );
    replace(
      10,
      "Provision static storage",
      "Create PersistentVolume summit-data with capacity 1Gi, Retain reclaim policy, hostPath /srv/summit and storageClassName manual. Bind a 512Mi PVC records to this volume. Both resources must use ReadWriteOnce.",
      (g) => {
        const v = g("PersistentVolume", "summit-data")?.spec,
          c = g("PersistentVolumeClaim", "records");
        return (
          v?.capacity.storage === "1Gi" &&
          v.persistentVolumeReclaimPolicy === "Retain" &&
          v.hostPath?.path === "/srv/summit" &&
          v.storageClassName === "manual" &&
          v.accessModes.join() === "ReadWriteOnce" &&
          c?.spec.accessModes.join() === "ReadWriteOnce" &&
          c.spec.resources.requests.storage === "512Mi" &&
          c.spec.volumeName === "summit-data" &&
          c.status.phase === "Bound"
        );
      },
    );
  } else {
    replace(
      1,
      "Allow node inventory",
      "Create ClusterRole node-inventory granting only get and list on all core nodes. Bind it to group support using ClusterRoleBinding node-inventory. Do not grant access to pods.",
      (g) => {
        const r = g("ClusterRole", "node-inventory")?.rules,
          b = g("ClusterRoleBinding", "node-inventory");
        return (
          r?.length === 1 &&
          r[0].apiGroups.length === 1 &&
          r[0].apiGroups[0] === "" &&
          r[0].resources.join() === "nodes" &&
          !r[0].resourceNames?.length &&
          [...r[0].verbs].sort().join() === "get,list" &&
          b?.roleRef.name === "node-inventory" &&
          b.subjects.length === 1 &&
          b.subjects[0].kind === "Group" &&
          b.subjects[0].name === "support"
        );
      },
    );
    replace(
      2,
      "Set workload priority",
      "Create a non-default PriorityClass named orbit-batch with value 10000. Disable preemption and use the class for Deployment search. Wait for both replicas to update.",
      (g) => {
        const p = g("PriorityClass", "orbit-batch"),
          d = g("Deployment", "search");
        return (
          p?.value === 10000 &&
          !p.globalDefault &&
          p.preemptionPolicy === "Never" &&
          tpl(d)?.priorityClassName === "orbit-batch" &&
          d.status.readyReplicas === 2 &&
          d.status.updatedReplicas === 2
        );
      },
    );
    replace(
      6,
      "Parallelize a batch task",
      "Create Job digest with 4 completions, parallelism 2 and backoffLimit 1. Run echo hashed using busybox:1.37 and restartPolicy Never. Leave the completed Job for review.",
      (g) => {
        const j = g("Job", "digest"),
          p = tpl(j),
          c = p?.containers[0];
        return (
          j?.spec.completions === 4 &&
          j.spec.parallelism === 2 &&
          j.spec.backoffLimit === 1 &&
          j.status.succeeded === 4 &&
          p.restartPolicy === "Never" &&
          c.image === "busybox:1.37" &&
          [...(c.command || []), ...(c.args || [])]
            .join(" ")
            .includes("echo hashed")
        );
      },
    );
    replace(
      9,
      "Migrate to Gateway API",
      "Create Gateway edge using class lab with one HTTP listener web on port 80. Attach HTTPRoute front for orbit.example.org. Route PathPrefix /search to Service public port 9000. Only API definitions are required.",
      (g) => {
        const s = g("Gateway", "edge")?.spec,
          r = g("HTTPRoute", "front")?.spec;
        return (
          s?.gatewayClassName === "lab" &&
          s.listeners.length === 1 &&
          s.listeners.some(
            (l) => l.name === "web" && l.port === 80 && l.protocol === "HTTP",
          ) &&
          r?.parentRefs.some(
            (p) =>
              p.name === "edge" &&
              (!p.namespace || p.namespace === "orbit") &&
              (!p.sectionName || p.sectionName === "web"),
          ) &&
          r.hostnames.includes("orbit.example.org") &&
          r.rules.some(
            (x) =>
              x.matches.some(
                (m) =>
                  m.path.type === "PathPrefix" && m.path.value === "/search",
              ) &&
              x.backendRefs.some(
                (b) =>
                  b.name === "public" &&
                  b.port === 9000 &&
                  (!b.namespace || b.namespace === "orbit"),
              ),
          )
        );
      },
    );
    replace(
      10,
      "Define delayed binding",
      "Create a non-default StorageClass orbit-local using rancher.io/local-path, WaitForFirstConsumer and Delete reclaim policy. Request 512Mi using this class in a ReadWriteOnce claim named records.",
      (g) => {
        const s = g("StorageClass", "orbit-local"),
          p = g("PersistentVolumeClaim", "records")?.spec;
        return (
          s?.provisioner === "rancher.io/local-path" &&
          s.volumeBindingMode === "WaitForFirstConsumer" &&
          s.reclaimPolicy === "Delete" &&
          s.metadata.annotations?.[
            "storageclass.kubernetes.io/is-default-class"
          ] !== "true" &&
          p?.storageClassName === "orbit-local" &&
          p.resources.requests.storage === "512Mi" &&
          p.accessModes.join() === "ReadWriteOnce"
        );
      },
    );
    replace(
      11,
      "Split application and scratch data",
      "Mount PVC records at /data and an emptyDir volume with a 64Mi size limit at /scratch in Deployment writer. Verify the claim is Bound and one replica is ready.",
      (g) => {
        const d = g("Deployment", "writer"),
          p = tpl(d),
          mounted = (v, path) =>
            p.containers[0].volumeMounts.some(
              (m) => m.name === v.name && m.mountPath === path && !m.readOnly,
            );
        return (
          ready(d) &&
          g("PersistentVolumeClaim", "records")?.status.phase === "Bound" &&
          p.volumes.some(
            (v) =>
              v.persistentVolumeClaim?.claimName === "records" &&
              mounted(v, "/data"),
          ) &&
          p.volumes.some(
            (v) => v.emptyDir?.sizeLimit === "64Mi" && mounted(v, "/scratch"),
          )
        );
      },
    );
  }
};
