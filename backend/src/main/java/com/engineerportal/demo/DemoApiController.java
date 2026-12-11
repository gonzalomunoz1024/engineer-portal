package com.engineerportal.demo;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * A stand-in for the real platform APIs (guardrails, evaluations, exemptions, registry, health),
 * so the portal can be demoed with nothing else running. It is just another connection to the
 * portal: nothing in the portal knows these endpoints exist.
 *
 * <p>POST /mock/_drift {"enabled": true} renames evaluation result fields, to show the freshness
 * guardian catching an API change.
 */
@RestController
@RequestMapping("/mock")
public class DemoApiController {

    private static final List<String> GUARDRAILS = List.of(
            "encryption-at-rest", "public-ingress-blocked", "tagging-standard", "approved-regions",
            "iam-least-privilege", "backup-retention", "tls-1-2-minimum", "cost-center-required");
    private static final List<String> TEAMS = List.of("payments", "identity", "search", "data-platform", "mobile");

    private final AtomicBoolean drift = new AtomicBoolean(false);

    @PostMapping("/_drift")
    public Map<String, Object> drift(@RequestBody Map<String, Object> body) {
        drift.set(Boolean.TRUE.equals(body.get("enabled")));
        return Map.of("drift", drift.get());
    }

    @GetMapping("/suites")
    public List<Map<String, Object>> suites() {
        return List.of(
                suite("baseline", "Baseline", "Every resource, every environment", 0, 1, 2, 6),
                suite("pci", "PCI", "Card data environments", 0, 1, 4, 5, 6),
                suite("data-protection", "Data protection", "Stores holding customer data", 0, 5, 7),
                suite("network-edge", "Network edge", "Anything reachable from outside", 1, 6));
    }

    @GetMapping("/evaluations")
    public Map<String, Object> evaluation(@RequestParam(defaultValue = "orders-db-prod") String resourceId,
                                          @RequestParam(defaultValue = "baseline") String suite) {
        int seed = Math.abs((resourceId + suite).hashCode());
        List<Map<String, Object>> results = new ArrayList<>();
        int passed = 0, failed = 0, warned = 0;
        for (int i = 0; i < GUARDRAILS.size(); i++) {
            int roll = (seed >> i) % 7;
            String status = roll == 0 ? "fail" : roll == 1 ? "warn" : "pass";
            if (status.equals("pass")) passed++; else if (status.equals("fail")) failed++; else warned++;
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("guardrail", GUARDRAILS.get(i));
            r.put(drift.get() ? "outcome" : "status", status);
            r.put("severity", i % 3 == 0 ? "high" : i % 3 == 1 ? "medium" : "low");
            r.put("message", switch (status) {
                case "fail" -> "Resource violates " + GUARDRAILS.get(i) + "; see the remediation link";
                case "warn" -> "Passes today, but the rule tightens next quarter";
                default -> "Compliant";
            });
            r.put("evaluatedAt", Instant.parse("2026-12-04T15:00:00Z").minus(i * 7L, ChronoUnit.MINUTES).toString());
            results.add(r);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("resourceId", resourceId);
        out.put("suite", suite);
        out.put("evaluatedAt", "2026-12-04T15:00:00Z");
        out.put("summary", Map.of("passed", passed, "failed", failed, "warnings", warned,
                "passRate", Math.round(passed * 1000.0 / GUARDRAILS.size()) / 10.0));
        out.put(drift.get() ? "items" : "results", results);
        return out;
    }

    @GetMapping("/evaluations/stats")
    public Map<String, Object> stats() {
        List<Map<String, Object>> trend = new ArrayList<>();
        LocalDate start = LocalDate.parse("2026-11-21");
        int[] passed = {412, 398, 455, 470, 301, 289, 488, 502, 515, 497, 530, 544, 520, 561};
        int[] failed = {61, 58, 52, 49, 33, 30, 44, 41, 39, 42, 35, 31, 29, 27};
        for (int i = 0; i < passed.length; i++)
            trend.add(Map.of("day", start.plusDays(i).toString(), "passed", passed[i], "failed", failed[i]));
        return Map.of("passRate", 95.1, "evaluationsToday", 588, "openExemptions", 23, "medianLatencyMs", 840,
                "trend", trend);
    }

    @GetMapping("/exemptions")
    public List<Map<String, Object>> exemptions(@RequestParam(required = false) String team) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = 0; i < 9; i++) {
            String t = TEAMS.get(i % TEAMS.size());
            if (team != null && !team.isBlank() && !team.equals(t)) continue;
            Map<String, Object> e = new LinkedHashMap<>();
            e.put("id", "EXM-" + (1040 + i));
            e.put("team", t);
            e.put("guardrail", GUARDRAILS.get((i * 3) % GUARDRAILS.size()));
            e.put("status", i % 4 == 0 ? "pending" : i % 5 == 0 ? "expired" : "approved");
            e.put("requestedAt", LocalDate.parse("2026-10-01").plusDays(i * 6L).toString());
            e.put("expiresAt", LocalDate.parse("2026-12-10").plusDays(i * 11L).toString());
            e.put("reason", "Migration in progress; tracked in the team backlog");
            out.add(e);
        }
        return out;
    }

    @GetMapping("/platform/health")
    public Map<String, Object> health() {
        return Map.of("checkedAt", "2026-12-04T18:00:00Z", "components", java.util.stream.Stream.of(
                component("Studio", "healthy", 42, 99.98),
                component("Orchestrator", "healthy", 118, 99.95),
                component("Guardrails orchestrator", "degraded", 640, 99.71),
                component("Registry", "healthy", 37, 99.99),
                component("OPA", "healthy", 9, 99.99),
                component("MongoDB", "healthy", 4, 99.995)).map(this::drifted).toList());
    }

    @GetMapping("/releases")
    public List<Map<String, Object>> releases() {
        return List.of(
                release("2027-02-15", "2.0", "Exemption self-service with auto-expiry reminders", "planned"),
                release("2027-01-20", "1.9", "Suite inheritance for guardrail authors", "planned"),
                release("2026-12-01", "1.8", "Single-guardrail evaluation endpoint", "shipped"),
                release("2026-11-10", "1.7", "OPA bundle signing", "shipped"),
                release("2026-10-14", "1.6", "Registry v2 workflow contracts", "shipped"));
    }

    @GetMapping("/workflows/{name}/contract")
    public Map<String, Object> contract(@PathVariable String name) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("workflow", name);
        out.put("version", "3.2.0");
        out.put("owner", "platform-workflows");
        out.put("inputSchema", "infra.request/v3");
        out.put("outputSchema", "infra.result/v2");
        out.put("guardrailSuite", "baseline");
        out.put("deprecated", false);
        out.put("timeoutSeconds", 900);
        return out;
    }

    @GetMapping("/policies/{guardrail}")
    public Map<String, Object> policy(@PathVariable String guardrail) {
        return Map.of("guardrail", guardrail, "bundle", "guardrails-core@1.8.2", "source", """
                package guardrails.%s

                default allow := false

                allow if {
                    input.resource.encryption.enabled
                    input.resource.encryption.kms_key != ""
                }

                deny[msg] if {
                    not allow
                    msg := sprintf("%%s must be encrypted with a managed key", [input.resource.id])
                }
                """.formatted(guardrail.replace('-', '_')));
    }

    // ---- infrastructure consumers ---------------------------------------------------------------

    private static final List<String> REQ_STATUS = List.of("succeeded", "provisioning", "failed", "blocked",
            "succeeded", "pending-approval", "succeeded", "failed", "succeeded", "retrying");
    private static final List<String> REQ_TYPES = List.of("postgres-database", "s3-bucket", "k8s-namespace",
            "redis-cache", "kafka-topic");

    @GetMapping("/resource-types")
    public List<Map<String, Object>> resourceTypes() {
        return List.of(
                type("postgres-database", "provision-database", "Managed Postgres with backups and encryption", "data-protection", 18),
                type("s3-bucket", "provision-bucket", "Object storage, private by default", "baseline", 2),
                type("k8s-namespace", "provision-namespace", "Namespace with quotas, network policy and RBAC", "baseline", 4),
                type("redis-cache", "provision-cache", "In-memory cache inside your VPC", "baseline", 9),
                type("kafka-topic", "provision-topic", "Topic with schema registry and retention", "data-protection", 3));
    }

    @GetMapping("/requests")
    public List<Map<String, Object>> requests(@RequestParam(required = false) String team) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            String t = TEAMS.get(i % TEAMS.size());
            if (team != null && !team.isBlank() && !team.equals(t)) continue;
            out.add(drifted(request(i)));
        }
        return out;
    }

    /**
     * What an API team's "small rename" looks like to a page: while drift is on, {@code status}
     * becomes {@code state} in the lists the sample pages bind to. The freshness guardian should notice.
     */
    private Map<String, Object> drifted(Map<String, Object> item) {
        if (!drift.get() || !item.containsKey("status")) return item;
        Map<String, Object> out = new LinkedHashMap<>();
        item.forEach((k, v) -> out.put("status".equals(k) ? "state" : k, v));
        return out;
    }

    /** Requests sent from the portal (the API primer). They move through their steps over about 30 seconds. */
    private final java.util.concurrent.ConcurrentHashMap<String, Map<String, Object>> sent = new java.util.concurrent.ConcurrentHashMap<>();
    private final java.util.concurrent.atomic.AtomicInteger nextId = new java.util.concurrent.atomic.AtomicInteger(3100);

    @PostMapping("/requests")
    public Map<String, Object> submit(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> b = body == null ? Map.of() : body;
        String type = String.valueOf(b.getOrDefault("type", "postgres-database"));
        Map<String, Object> rt = resourceTypes().stream().filter(t -> type.equals(t.get("type"))).findFirst()
                .orElse(resourceTypes().get(0));
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", "REQ-" + nextId.getAndIncrement());
        r.put("resource", String.valueOf(b.getOrDefault("name", "my-" + type)));
        r.put("type", rt.get("type"));
        r.put("team", String.valueOf(b.getOrDefault("team", "payments")));
        r.put("workflow", rt.get("workflow"));
        r.put("suite", rt.get("suite"));
        r.put("environment", String.valueOf(b.getOrDefault("environment", "dev")));
        r.put("submittedAt", Instant.now().toString());
        sent.put((String) r.get("id"), r);
        Map<String, Object> out = new LinkedHashMap<>(r);
        out.put("status", "submitted");
        out.put("next", "GET /requests/" + r.get("id"));
        return out;
    }

    private Map<String, Object> sentDetail(Map<String, Object> r) {
        Instant t0 = Instant.parse((String) r.get("submittedAt"));
        long s = java.time.Duration.between(t0, Instant.now()).getSeconds();
        String status = s < 8 ? "evaluating" : s < 25 ? "provisioning" : "succeeded";
        List<Map<String, Object>> steps = new ArrayList<>();
        steps.add(step(t0, "Submitted", "done", "Request accepted from " + r.get("team")));
        steps.add(step(t0.plusSeconds(8), "Guardrail evaluation", s < 8 ? "running" : "done", "Checking the " + r.get("suite") + " suite"));
        if (s >= 8) steps.add(step(t0.plusSeconds(10), "Provisioning", s < 25 ? "running" : "done", "Running " + r.get("workflow")));
        if (s >= 25) steps.add(step(t0.plusSeconds(25), "Ready", "done", "Connection details sent to the team vault"));
        Map<String, Object> out = new LinkedHashMap<>(r);
        out.put("status", status);
        out.put("steps", steps);
        return out;
    }

    @GetMapping("/clusters")
    public List<Map<String, Object>> clusters() {
        return List.of(
                cluster("dev-eu-1", "eu-west-1", "dev", "1.31", "healthy", 6, 41),
                cluster("staging-eu-1", "eu-west-1", "staging", "1.31", "healthy", 9, 58),
                cluster("prod-eu-1", "eu-west-1", "prod", "1.30", "healthy", 24, 72),
                cluster("prod-us-1", "us-east-1", "prod", "1.30", "degraded", 30, 88));
    }

    private static Map<String, Object> cluster(String name, String region, String env, String version, String status, int nodes, int cpu) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name); m.put("region", region); m.put("environment", env); m.put("version", version);
        m.put("status", status); m.put("nodes", nodes); m.put("cpuUsedPercent", cpu);
        return m;
    }

    @GetMapping("/requests/{id}")
    public Map<String, Object> requestDetail(@PathVariable String id) {
        if (sent.containsKey(id)) return sentDetail(sent.get(id));
        int i = Math.floorMod(id.hashCode(), 20);
        try { i = Integer.parseInt(id.replace("REQ-", "")) - 2400; } catch (NumberFormatException ignored) {}
        if (i < 0 || i >= 20) i = 2;
        Map<String, Object> r = request(i);
        String status = (String) r.get("status");
        Instant t0 = Instant.parse((String) r.get("submittedAt"));
        List<Map<String, Object>> steps = new ArrayList<>();
        steps.add(step(t0, "Submitted", "done", "Request accepted from " + r.get("team")));
        steps.add(step(t0.plusSeconds(20), "Guardrail evaluation", status.equals("blocked") ? "failed" : "done",
                status.equals("blocked") ? "Denied by public-ingress-blocked" : "Passed the " + r.get("suite") + " suite"));
        if (!status.equals("blocked")) {
            steps.add(step(t0.plusSeconds(60), "Workflow started", "done", r.get("workflow") + " " + "v3.2.0"));
            steps.add(step(t0.plusSeconds(300), "Provisioning", status.equals("failed") ? "failed"
                    : status.equals("provisioning") || status.equals("retrying") ? "running" : "done",
                    status.equals("failed") ? "Quota exceeded in eu-west-1" : "Creating cloud resources"));
            if (status.equals("succeeded"))
                steps.add(step(t0.plusSeconds(540), "Ready", "done", "Connection details sent to the team vault"));
        }
        Map<String, Object> out = new LinkedHashMap<>(r);
        out.put("steps", steps);
        if (status.equals("failed"))
            out.put("error", Map.of("code", "QUOTA_EXCEEDED", "message", "Quota exceeded in eu-west-1",
                    "fix", "Retry in another approved region, or ask platform-sre to raise the quota"));
        else if (status.equals("blocked"))
            out.put("error", Map.of("code", "GUARDRAIL_DENIED", "message", "Denied by public-ingress-blocked",
                    "fix", "Remove the public endpoint, or request an exemption"));
        return out;
    }

    @GetMapping("/requests/errors")
    public List<Map<String, Object>> errorCatalog() {
        return List.of(
                err("GUARDRAIL_DENIED", "A guardrail rejected the request before anything was created", "Read the denial message, change the request, or ask for an exemption"),
                err("QUOTA_EXCEEDED", "The cloud account has no room for this resource", "Pick another approved region, or ask platform-sre to raise the quota"),
                err("INVALID_INPUT", "The request does not match the workflow's input schema", "Compare your payload with the workflow contract"),
                err("WORKFLOW_TIMEOUT", "Provisioning took longer than the workflow allows", "Retry; if it repeats, page the workflow's on-call"),
                err("DEPENDENCY_UNAVAILABLE", "A service the workflow calls was down", "Check platform health, then retry"));
    }

    @GetMapping("/findings")
    public List<Map<String, Object>> findings(@RequestParam(required = false) String team) {
        String[][] rows = {
                {"orders-db-prod", "drift", "encryption-at-rest", "KMS key was changed outside the platform", "high", "open", "Re-apply the request, or restore key alias/orders"},
                {"assets-bucket", "compliance", "public-ingress-blocked", "Bucket policy allows public read", "high", "open", "Remove the public statement from the bucket policy"},
                {"search-cache", "drift", "tagging-standard", "cost-center tag removed by hand", "medium", "open", "Add the cost-center tag back, or re-apply"},
                {"identity-ns", "compliance", "iam-least-privilege", "Service account has cluster-admin", "high", "in-progress", "Bind the namespaced role instead"},
                {"events-topic", "compliance", "backup-retention", "Retention set to 1 day, minimum is 7", "medium", "open", "Raise retention.ms to 7 days"},
                {"payments-db-stg", "drift", "approved-regions", "Read replica created in us-west-1", "low", "resolved", "Remove the replica or move it to an approved region"},
                {"mobile-cache", "compliance", "tls-1-2-minimum", "TLS 1.0 still enabled", "medium", "open", "Set minimum TLS version to 1.2"}};
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = 0; i < rows.length; i++) {
            String t = TEAMS.get(i % TEAMS.size());
            if (team != null && !team.isBlank() && !team.equals(t)) continue;
            Map<String, Object> f = new LinkedHashMap<>();
            f.put("resource", rows[i][0]);
            f.put("team", t);
            f.put("kind", rows[i][1]);
            f.put("guardrail", rows[i][2]);
            f.put("finding", rows[i][3]);
            f.put("severity", rows[i][4]);
            f.put("status", rows[i][5]);
            f.put("fix", rows[i][6]);
            f.put("detectedAt", Instant.parse("2026-12-06T09:00:00Z").minus(i * 9L, ChronoUnit.HOURS).toString());
            out.add(f);
        }
        return out;
    }

    @GetMapping("/denials")
    public List<Map<String, Object>> denials(@RequestParam(required = false) String team) {
        List<Map<String, Object>> out = new ArrayList<>();
        String[][] rows = {
                {"public-ingress-blocked", "Load balancer is internet-facing", "Set scheme to internal, or front it with the shared edge"},
                {"approved-regions", "us-west-1 is not an approved region", "Use eu-west-1 or us-east-1"},
                {"encryption-at-rest", "No KMS key given", "Leave kmsKey empty to get the team default key"},
                {"cost-center-required", "Missing cost-center tag", "Add tags.cost-center with your team's code"},
                {"tagging-standard", "Tag owner must be a team, not a person", "Use your team slug in tags.owner"},
                {"iam-least-privilege", "Role requests wildcard actions", "List the actions the service needs"}};
        for (int i = 0; i < rows.length; i++) {
            String t = TEAMS.get((i + 1) % TEAMS.size());
            if (team != null && !team.isBlank() && !team.equals(t)) continue;
            Map<String, Object> d = new LinkedHashMap<>();
            d.put("requestId", "REQ-" + (2480 + i));
            d.put("team", t);
            d.put("guardrail", rows[i][0]);
            d.put("reason", rows[i][1]);
            d.put("fix", rows[i][2]);
            d.put("deniedAt", Instant.parse("2026-12-07T08:00:00Z").minus(i * 5L, ChronoUnit.HOURS).toString());
            out.add(d);
        }
        return out;
    }

    // ---- guardrail authors --------------------------------------------------------------------

    @GetMapping("/bundles")
    public List<Map<String, Object>> bundles() {
        return List.of(
                bundle("guardrails-core", "1.8.2", 8, true, "2026-12-01T10:00:00Z", "active"),
                bundle("guardrails-core", "1.8.1", 8, true, "2026-11-18T10:00:00Z", "superseded"),
                bundle("guardrails-pci", "0.6.0", 5, true, "2026-11-25T14:30:00Z", "active"),
                bundle("guardrails-data", "0.4.3", 3, true, "2026-11-12T09:15:00Z", "active"),
                bundle("guardrails-experimental", "0.1.0-rc.2", 2, false, "2026-12-05T16:40:00Z", "canary"));
    }

    @GetMapping("/configurations")
    public List<Map<String, Object>> configurations(@RequestParam(required = false) String environment) {
        String[][] rows = {
                {"approved-regions", "allowedRegions", "eu-west-1, us-east-1", "prod"},
                {"approved-regions", "allowedRegions", "eu-west-1, us-east-1, us-west-2", "dev"},
                {"backup-retention", "minimumDays", "35", "prod"},
                {"backup-retention", "minimumDays", "7", "dev"},
                {"tls-1-2-minimum", "minimumVersion", "1.2", "prod"},
                {"cost-center-required", "tagKey", "cost-center", "prod"},
                {"iam-least-privilege", "allowWildcards", "false", "prod"},
                {"iam-least-privilege", "allowWildcards", "true", "dev"}};
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = 0; i < rows.length; i++) {
            if (environment != null && !environment.isBlank() && !environment.equals(rows[i][3])) continue;
            Map<String, Object> c = new LinkedHashMap<>();
            c.put("guardrail", rows[i][0]);
            c.put("key", rows[i][1]);
            c.put("value", rows[i][2]);
            c.put("environment", rows[i][3]);
            c.put("updatedAt", LocalDate.parse("2026-11-02").plusDays(i * 4L).toString());
            out.add(c);
        }
        return out;
    }

    @GetMapping("/external-services")
    public List<Map<String, Object>> externalServices() {
        return List.of(
                svc("cmdb", "Looks up the owning team and cost center of a resource", "healthy", 38, 300, 4),
                svc("ip-reputation", "Scores public IPs and CIDR ranges", "healthy", 112, 3600, 1),
                svc("kms-inventory", "Lists managed keys and their rotation state", "degraded", 920, 600, 2),
                svc("data-classification", "Returns the data class of a store", "healthy", 61, 900, 3),
                svc("exemptions", "Checks for an active exemption before denying", "healthy", 24, 60, 8));
    }

    @GetMapping("/policy-tests")
    public Map<String, Object> policyTests(@RequestParam(defaultValue = "encryption-at-rest") String guardrail) {
        int seed = Math.abs(guardrail.hashCode());
        String[] names = {"allows an encrypted resource", "denies a resource without a key", "denies an empty key id",
                "allows an exempted resource", "reports a readable message", "handles missing fields"};
        List<Map<String, Object>> cases = new ArrayList<>();
        int passed = 0;
        for (int i = 0; i < names.length; i++) {
            boolean ok = ((seed >> i) % 5) != 0;
            if (ok) passed++;
            cases.add(Map.of("test", "test_" + names[i].replace(' ', '_'), "description", names[i],
                    "status", ok ? "pass" : "fail", "durationMs", 2 + (seed >> i) % 9));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("guardrail", guardrail);
        out.put("bundle", "guardrails-core@1.8.3-rc.1");
        out.put("passed", passed);
        out.put("failed", names.length - passed);
        out.put("coverage", 70 + seed % 28);
        out.put("cases", cases);
        return out;
    }

    // ---- provider teams -----------------------------------------------------------------------

    @GetMapping("/workflows")
    public List<Map<String, Object>> workflows() {
        return List.of(
                wf("provision-database", "3.2.0", "platform-data", "active", 41, "data-protection"),
                wf("provision-bucket", "2.4.1", "platform-storage", "active", 87, "baseline"),
                wf("provision-namespace", "5.0.0", "platform-k8s", "active", 63, "baseline"),
                wf("provision-cache", "1.9.0", "platform-data", "active", 22, "baseline"),
                wf("provision-topic", "2.1.3", "platform-streaming", "active", 35, "data-protection"),
                wf("provision-vm", "1.12.0", "platform-compute", "deprecated", 6, "baseline"));
    }

    @GetMapping("/workflows/{name}/schema")
    public List<Map<String, Object>> schema(@PathVariable String name) {
        return List.of(
                field("name", "string", true, "Lowercase, 3 to 40 characters; becomes part of the resource id"),
                field("team", "string", true, "Owning team slug; used for cost and on-call routing"),
                field("environment", "enum", true, "dev, staging or prod"),
                field("region", "enum", true, "One of the approved regions for the environment"),
                field("size", "enum", false, "small, medium or large; defaults to small"),
                field("tags", "map", false, "Extra tags; cost-center is added from the team when missing"),
                field("kmsKey", "string", false, "Leave empty to use the team's default key"));
    }

    @GetMapping("/workflows/{name}/versions")
    public List<Map<String, Object>> versions(@PathVariable String name) {
        return List.of(
                ver("4.0.0-beta.1", "2027-01-12", "beta", "Typed outputs; drops the legacy size names"),
                ver("3.2.0", "2026-11-20", "current", "Adds kmsKey input"),
                ver("3.1.4", "2026-09-30", "supported", "Retry on transient quota errors"),
                ver("2.8.0", "2026-03-02", "deprecated", "Sunsets 2027-03-01; move to 3.x"),
                ver("1.6.2", "2025-07-14", "retired", "Requests now fail with VERSION_RETIRED"));
    }

    @GetMapping("/workflows/{name}/guardrails")
    public List<Map<String, Object>> attached(@PathVariable String name) {
        return List.of(
                att("encryption-at-rest", "data-protection", "block", "before provisioning"),
                att("approved-regions", "baseline", "block", "before provisioning"),
                att("tagging-standard", "baseline", "warn", "before provisioning"),
                att("public-ingress-blocked", "baseline", "block", "before provisioning"),
                att("backup-retention", "data-protection", "block", "after provisioning"),
                att("cost-center-required", "data-protection", "warn", "after provisioning"));
    }

    @GetMapping("/sandbox")
    public List<Map<String, Object>> sandbox() {
        return List.of(
                Map.of("name", "sandbox-eu", "status", "healthy", "detail", "Resets nightly at 02:00 UTC"),
                Map.of("name", "sandbox-us", "status", "healthy", "detail", "Resets nightly at 07:00 UTC"),
                Map.of("name", "mock-cloud", "status", "degraded", "detail", "Slow responses from the fake S3 API"));
    }

    @GetMapping("/sandbox/runs")
    public List<Map<String, Object>> sandboxRuns(@RequestParam(required = false) String workflow) {
        List<Map<String, Object>> out = new ArrayList<>();
        String[] st = {"passed", "passed", "failed", "passed", "running", "passed", "failed", "passed"};
        for (int i = 0; i < st.length; i++) {
            String w = workflows().get(i % 5).get("name").toString();
            if (workflow != null && !workflow.isBlank() && !workflow.equals(w)) continue;
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("run", "SBX-" + (910 + i));
            r.put("workflow", w);
            r.put("version", i % 3 == 0 ? "4.0.0-beta.1" : "3.2.0");
            r.put("status", st[i]);
            r.put("durationSeconds", 40 + i * 13);
            r.put("startedAt", Instant.parse("2026-12-07T13:00:00Z").minus(i * 95L, ChronoUnit.MINUTES).toString());
            out.add(r);
        }
        return out;
    }

    @GetMapping("/oncall")
    public List<Map<String, Object>> oncall() {
        return List.of(
                oc("platform-data", "provision-database, provision-cache", "Priya N.", "Marco R.", "#platform-data", "2026-12-09T09:00:00Z"),
                oc("platform-storage", "provision-bucket", "Lena K.", "Tom A.", "#platform-storage", "2026-12-08T09:00:00Z"),
                oc("platform-k8s", "provision-namespace", "Sam O.", "Yuki T.", "#platform-k8s", "2026-12-11T09:00:00Z"),
                oc("platform-streaming", "provision-topic", "Ana M.", "Dev P.", "#platform-streaming", "2026-12-10T09:00:00Z"),
                oc("platform-sre", "Orchestrator, Registry, OPA", "Chris B.", "Noor H.", "#platform-sre", "2026-12-08T17:00:00Z"));
    }

    @GetMapping("/support/tiers")
    public List<Map<String, Object>> supportTiers() {
        return List.of(
                Map.of("severity", "SEV1", "meaning", "Production provisioning is down for many teams", "response", "15 min, paged", "channel", "Page the workflow on-call"),
                Map.of("severity", "SEV2", "meaning", "One workflow fails for one team in production", "response", "1 hour", "channel", "Team Slack channel"),
                Map.of("severity", "SEV3", "meaning", "Non-production failure or a question", "response", "Next working day", "channel", "Support ticket"),
                Map.of("severity", "SEV4", "meaning", "Feature request or docs gap", "response", "Weekly triage", "channel", "Backlog"));
    }

    @GetMapping("/guardrails/{guardrail}")
    public Map<String, Object> guardrail(@PathVariable String guardrail) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("guardrail", guardrail);
        out.put("appliesTo", List.of("postgres-database", "s3-bucket", "redis-cache"));
        out.put("inputSchema", List.of(
                field("resource.id", "string", true, "Name of the resource being requested"),
                field("resource.type", "string", true, "Resource type, such as postgres-database"),
                field("resource.encryption.enabled", "boolean", true, "Whether encryption at rest is on"),
                field("resource.encryption.kms_key", "string", false, "Key alias; empty means the team default key"),
                field("request.environment", "enum", true, "dev, staging or prod"),
                field("request.team", "string", true, "Team that sent the request")));
        out.put("configuration", List.of(
                Map.of("key", "minimumKeyRotationDays", "type", "number", "prod", "90", "dev", "365"),
                Map.of("key", "allowedKeyProviders", "type", "list", "prod", "aws-kms, vault", "dev", "aws-kms, vault, local"),
                Map.of("key", "requireCustomerManagedKey", "type", "boolean", "prod", "true", "dev", "false")));
        out.put("externalCalls", List.of(
                Map.of("service", "kms-inventory", "as", "data.external.kms_key", "lookupBy", "input.resource.encryption.kms_key", "cacheSeconds", 600, "status", "degraded"),
                Map.of("service", "cmdb", "as", "data.external.owner", "lookupBy", "input.resource.id", "cacheSeconds", 300, "status", "healthy")));
        return out;
    }

    @GetMapping("/credentials")
    public List<Map<String, Object>> credentials() {
        return List.of(
                Map.of("name", "data-prod", "provider", "AWS", "owner", "platform-data", "environments", "prod", "status", "connected", "usedBy", "provision-database, provision-cache"),
                Map.of("name", "data-nonprod", "provider", "AWS", "owner", "platform-data", "environments", "dev, staging", "status", "connected", "usedBy", "provision-database, provision-cache"),
                Map.of("name", "storage-all", "provider", "AWS", "owner", "platform-storage", "environments", "dev, staging, prod", "status", "connected", "usedBy", "provision-bucket"),
                Map.of("name", "k8s-clusters", "provider", "Kubernetes", "owner", "platform-k8s", "environments", "dev, staging, prod", "status", "expiring", "usedBy", "provision-namespace"),
                Map.of("name", "confluent-cloud", "provider", "Confluent", "owner", "platform-streaming", "environments", "dev, staging, prod", "status", "connected", "usedBy", "provision-topic"));
    }

    @GetMapping("/openapi.json")
    public Map<String, Object> openapi() {
        Map<String, Object> request = schema("One request for a resource, as the platform tracks it.",
                List.of("id", "resource", "type", "team", "status"),
                prop("id", "string", "The request's id.", "REQ-2403"),
                prop("resource", "string", "The name the resource will have.", "payments-database-4"),
                prop("type", "string", "The resource type that was asked for.", "postgres-database"),
                prop("team", "string", "The team that asked.", "payments"),
                prop("workflow", "string", "The workflow that builds the resource.", "provision-database"),
                prop("suite", "string", "The guardrail suite the request is checked against.", "data-protection"),
                Map.entry("status", Map.of("type", "string", "description", "Where the request stands.",
                        "enum", REQ_STATUS.stream().distinct().toList(), "example", "provisioning")),
                Map.entry("environment", Map.of("type", "string", "enum", List.of("dev", "staging", "prod"), "example", "prod")),
                Map.entry("submittedAt", Map.of("type", "string", "format", "date-time", "description", "When it was sent.",
                        "example", "2026-12-07T09:00:00Z")));
        Map<String, Object> step = schema("One step a request went through.", List.of("at", "step", "status"),
                Map.entry("at", Map.of("type", "string", "format", "date-time", "example", "2026-12-07T09:00:20Z")),
                prop("step", "string", "What happened.", "Guardrail evaluation"),
                Map.entry("status", Map.of("type", "string", "enum", List.of("done", "running", "failed", "waiting"), "example", "done")),
                prop("detail", "string", "One line a person can act on.", "Passed the baseline suite"));
        Map<String, Object> detail = Map.of("allOf", List.of(ref("Request"), Map.of("type", "object", "properties",
                Map.of("steps", Map.of("type", "array", "description", "Every step so far, the oldest first.",
                        "items", ref("RequestStep"))))));
        Map<String, Object> newRequest = schema("What to send to ask for a resource.", List.of("type", "name", "team"),
                prop("type", "string", "A resource type from /resource-types.", "postgres-database"),
                prop("name", "string", "The name the resource will have.", "orders-db"),
                prop("team", "string", "Your team.", "payments"),
                Map.entry("environment", Map.of("type", "string", "enum", List.of("dev", "staging", "prod"),
                        "default", "dev", "description", "Where to build it.")));
        Map<String, Object> suite = schema("A named set of guardrails.", List.of("id", "name"),
                prop("id", "string", "The suite's id.", "baseline"),
                prop("name", "string", "The name people see.", "Baseline"),
                prop("description", "string", "What the suite covers.", "Every resource, every environment"),
                Map.entry("guardrails", Map.of("type", "array", "description", "The guardrails in the suite.",
                        "items", Map.of("type", "string"), "example", List.of("encryption-at-rest", "no-public-ingress"))));

        Map<String, Object> listRequests = detailed("Requests", "Resource requests",
                "Every request the platform knows, the newest first. Give a team to see only its requests.",
                List.of(describe(param("team", false), "Only this team's requests.", "payments")),
                null, Map.of("200", json("The requests.", Map.of("type", "array", "items", ref("Request")))));
        Map<String, Object> sendRequest = detailed("Requests", "Send a resource request",
                "Asks the platform to build a resource. The answer is the request as it was accepted; follow it with GET /requests/{id}.",
                List.of(), Map.of("required", true, "description", "The resource to build.",
                        "content", Map.of("application/json", Map.of("schema", ref("NewRequest")))),
                Map.of("200", json("The request, accepted.", ref("Request"))));
        Map<String, Object> oneRequest = detailed("Requests", "One request with its steps",
                "A request and every step it has been through. Poll it to follow a request you sent.",
                List.of(describe(pathParam("id"), "The request's id.", "REQ-2403")),
                null, Map.of("200", json("The request and its steps.", ref("RequestDetail"))));
        Map<String, Object> suites = detailed("Guardrails", "List guardrail suites",
                "Every suite and the guardrails in it.", List.of(),
                null, Map.of("200", json("The suites.", Map.of("type", "array", "items", ref("Suite")))));

        return Map.of(
                "openapi", "3.0.3",
                "info", Map.of("title", "Platform demo API", "version", "1.0.0", "description",
                        "Requests, guardrails, workflows and platform health. Every call here is a read, except sending a request."),
                "tags", List.of(
                        Map.of("name", "Requests", "description", "Ask for a resource and follow it until it is built."),
                        Map.of("name", "Guardrails", "description", "The policies every request is checked against."),
                        Map.of("name", "Evaluations", "description", "How a resource did against a suite."),
                        Map.of("name", "Exemptions", "description", "Time-boxed exceptions to a guardrail."),
                        Map.of("name", "Workflows", "description", "The registry of workflows that build resources."),
                        Map.of("name", "Platform", "description", "Health, clusters and releases."),
                        Map.of("name", "Support", "description", "Who is on call and how fast they answer.")),
                "components", Map.of("schemas", Map.of("Request", request, "RequestStep", step, "RequestDetail", detail,
                        "NewRequest", newRequest, "Suite", suite)),
                "paths", Map.ofEntries(
                        Map.entry("/suites", Map.of("get", suites)),
                        Map.entry("/evaluations", Map.of("get", op("Evaluations", "Latest evaluation of a resource against a suite",
                                param("resourceId", true), param("suite", false)))),
                        Map.entry("/evaluations/stats", Map.of("get", op("Evaluations", "Platform-wide evaluation statistics"))),
                        Map.entry("/exemptions", Map.of("get", op("Exemptions", "List exemptions", param("team", false)))),
                        Map.entry("/platform/health", Map.of("get", op("Platform", "Component health"))),
                        Map.entry("/releases", Map.of("get", op("Platform", "Roadmap and releases"))),
                        Map.entry("/resource-types", Map.of("get", op("Requests", "Resource types you can request"))),
                        Map.entry("/requests", Map.of("get", listRequests, "post", sendRequest)),
                        Map.entry("/clusters", Map.of("get", op("Platform", "Kubernetes clusters you can deploy to"))),
                        Map.entry("/requests/{id}", Map.of("get", oneRequest)),
                        Map.entry("/requests/errors", Map.of("get", op("Requests", "Error codes and fixes"))),
                        Map.entry("/findings", Map.of("get", op("Requests", "Drift and compliance findings", param("team", false)))),
                        Map.entry("/denials", Map.of("get", op("Requests", "Requests dropped by a guardrail", param("team", false)))),
                        Map.entry("/bundles", Map.of("get", op("Guardrails", "OPA bundles"))),
                        Map.entry("/configurations", Map.of("get", op("Guardrails", "Guardrail configuration", param("environment", false)))),
                        Map.entry("/external-services", Map.of("get", op("Guardrails", "Reusable external services"))),
                        Map.entry("/policy-tests", Map.of("get", op("Guardrails", "Policy test run", param("guardrail", false)))),
                        Map.entry("/policies/{guardrail}", Map.of("get", op("Guardrails", "Rego source of a guardrail", pathParam("guardrail")))),
                        Map.entry("/guardrails/{guardrail}", Map.of("get", op("Guardrails", "A guardrail's input document, configuration and external calls", pathParam("guardrail")))),
                        Map.entry("/credentials", Map.of("get", op("Workflows", "Connected credentials"))),
                        Map.entry("/workflows", Map.of("get", op("Workflows", "Workflow registry"))),
                        Map.entry("/workflows/{name}/contract", Map.of("get", op("Workflows", "Workflow contract", pathParam("name")))),
                        Map.entry("/workflows/{name}/schema", Map.of("get", op("Workflows", "Workflow input schema", pathParam("name")))),
                        Map.entry("/workflows/{name}/versions", Map.of("get", op("Workflows", "Workflow versions", pathParam("name")))),
                        Map.entry("/workflows/{name}/guardrails", Map.of("get", op("Workflows", "Guardrails attached to a workflow", pathParam("name")))),
                        Map.entry("/sandbox", Map.of("get", op("Workflows", "Sandbox environments"))),
                        Map.entry("/sandbox/runs", Map.of("get", op("Workflows", "Sandbox test runs", param("workflow", false)))),
                        Map.entry("/oncall", Map.of("get", op("Support", "On-call rotation"))),
                        Map.entry("/support/tiers", Map.of("get", op("Support", "Severity levels and response times")))));
    }

    // ---- helpers --------------------------------------------------------------------------------

    private Map<String, Object> request(int i) {
        Map<String, Object> r = new LinkedHashMap<>();
        String type = REQ_TYPES.get(i % REQ_TYPES.size());
        String t = TEAMS.get(i % TEAMS.size());
        r.put("id", "REQ-" + (2400 + i));
        r.put("resource", t + "-" + type.split("-")[type.split("-").length - 1] + "-" + (i + 1));
        r.put("type", type);
        r.put("team", t);
        r.put("workflow", resourceTypes().get(i % REQ_TYPES.size()).get("workflow"));
        r.put("suite", resourceTypes().get(i % REQ_TYPES.size()).get("suite"));
        r.put("status", REQ_STATUS.get(((i % 5) * 2 + i / 5) % REQ_STATUS.size()));
        r.put("environment", i % 3 == 0 ? "prod" : i % 3 == 1 ? "staging" : "dev");
        r.put("submittedAt", Instant.parse("2026-12-07T12:00:00Z").minus(i * 3L, ChronoUnit.HOURS).toString());
        return r;
    }

    private static Map<String, Object> type(String type, String workflow, String description, String suite, int minutes) {
        return Map.of("type", type, "workflow", workflow, "description", description, "suite", suite, "typicalMinutes", minutes);
    }

    private static Map<String, Object> step(Instant at, String step, String status, String detail) {
        return Map.of("at", at.toString(), "step", step, "status", status, "detail", detail);
    }

    private static Map<String, Object> err(String code, String meaning, String fix) {
        return Map.of("code", code, "meaning", meaning, "fix", fix);
    }

    private static Map<String, Object> bundle(String name, String version, int guardrails, boolean signed, String at, String status) {
        return Map.of("bundle", name, "version", version, "guardrails", guardrails, "signed", signed, "publishedAt", at, "status", status);
    }

    private static Map<String, Object> svc(String name, String purpose, String status, int latencyMs, int cacheSeconds, int usedBy) {
        return Map.of("name", name, "purpose", purpose, "status", status, "latencyMs", latencyMs,
                "cacheSeconds", cacheSeconds, "usedByGuardrails", usedBy, "call", "external." + name.replace('-', '_') + "(input)");
    }

    private static Map<String, Object> wf(String name, String version, String owner, String status, int consumers, String suite) {
        return Map.of("name", name, "version", version, "owner", owner, "status", status, "consumers", consumers, "suite", suite);
    }

    private static Map<String, Object> field(String name, String type, boolean required, String description) {
        return Map.of("field", name, "type", type, "required", required, "description", description);
    }

    private static Map<String, Object> ver(String version, String date, String status, String notes) {
        return Map.of("version", version, "releasedAt", date, "status", status, "notes", notes);
    }

    private static Map<String, Object> att(String guardrail, String suite, String enforcement, String stage) {
        return Map.of("guardrail", guardrail, "suite", suite, "enforcement", enforcement, "stage", stage);
    }

    private static Map<String, Object> oc(String team, String owns, String primary, String secondary, String channel, String until) {
        return Map.of("team", team, "owns", owns, "primary", primary, "secondary", secondary, "channel", channel, "handoverAt", until);
    }

    private static Map<String, Object> suite(String id, String name, String scope, int... guardrails) {
        List<Map<String, Object>> g = new ArrayList<>();
        for (int i : guardrails) g.add(Map.of("id", GUARDRAILS.get(i), "severity", i % 3 == 0 ? "high" : "medium"));
        return Map.of("id", id, "name", name, "scope", scope, "guardrails", g, "guardrailCount", g.size(),
                "owner", "guardrail-authors");
    }

    private static Map<String, Object> component(String name, String status, int latencyMs, double uptime) {
        return Map.of("name", name, "status", status, "latencyMs", latencyMs, "uptime", uptime);
    }

    private static Map<String, Object> release(String date, String version, String title, String kind) {
        return Map.of("date", date, "version", version, "title", title, "kind", kind);
    }

    @SafeVarargs
    private static Map<String, Object> op(String tag, String summary, Map<String, Object>... params) {
        return Map.of("tags", List.of(tag), "summary", summary, "parameters", List.of(params));
    }

    /** An operation described in full: what it is for, what it takes and what it answers. */
    private static Map<String, Object> detailed(String tag, String summary, String description,
                                                List<Map<String, Object>> params, Map<String, Object> body,
                                                Map<String, Object> responses) {
        Map<String, Object> op = new LinkedHashMap<>();
        op.put("tags", List.of(tag));
        op.put("summary", summary);
        op.put("description", description);
        op.put("parameters", params);
        if (body != null) op.put("requestBody", body);
        op.put("responses", responses);
        return op;
    }

    private static Map<String, Object> describe(Map<String, Object> param, String description, String example) {
        Map<String, Object> p = new LinkedHashMap<>(param);
        p.put("description", description);
        p.put("schema", Map.of("type", "string", "example", example));
        return p;
    }

    private static Map<String, Object> json(String description, Map<String, Object> schema) {
        return Map.of("description", description, "content", Map.of("application/json", Map.of("schema", schema)));
    }

    private static Map<String, Object> ref(String name) {
        return Map.of("$ref", "#/components/schemas/" + name);
    }

    @SafeVarargs
    private static Map<String, Object> schema(String description, List<String> required,
                                              Map.Entry<String, Map<String, Object>>... props) {
        Map<String, Object> properties = new LinkedHashMap<>();
        for (Map.Entry<String, Map<String, Object>> p : props) properties.put(p.getKey(), p.getValue());
        return Map.of("type", "object", "description", description, "required", required, "properties", properties);
    }

    private static Map.Entry<String, Map<String, Object>> prop(String name, String type, String description, String example) {
        return Map.entry(name, Map.of("type", type, "description", description, "example", example));
    }

    private static Map<String, Object> pathParam(String name) {
        return Map.of("name", name, "in", "path", "required", true);
    }

    private static Map<String, Object> param(String name, boolean required) {
        return Map.of("name", name, "in", "query", "required", required);
    }
}
