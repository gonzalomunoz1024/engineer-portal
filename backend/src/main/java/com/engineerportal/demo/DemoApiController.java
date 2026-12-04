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
        return Map.of("checkedAt", "2026-12-04T18:00:00Z", "components", List.of(
                component("Studio", "healthy", 42, 99.98),
                component("Orchestrator", "healthy", 118, 99.95),
                component("Guardrails orchestrator", "degraded", 640, 99.71),
                component("Registry", "healthy", 37, 99.99),
                component("OPA", "healthy", 9, 99.99),
                component("MongoDB", "healthy", 4, 99.995)));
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

    @GetMapping("/openapi.json")
    public Map<String, Object> openapi() {
        return Map.of(
                "openapi", "3.0.3",
                "info", Map.of("title", "Platform demo API", "version", "1.0.0"),
                "paths", Map.of(
                        "/suites", Map.of("get", op("Guardrails", "List guardrail suites")),
                        "/evaluations", Map.of("get", op("Evaluations", "Latest evaluation of a resource against a suite",
                                param("resourceId", true), param("suite", false))),
                        "/evaluations/stats", Map.of("get", op("Evaluations", "Platform-wide evaluation statistics")),
                        "/exemptions", Map.of("get", op("Exemptions", "List exemptions", param("team", false))),
                        "/platform/health", Map.of("get", op("Platform", "Component health")),
                        "/releases", Map.of("get", op("Platform", "Roadmap and releases")),
                        "/workflows/{name}/contract", Map.of("get", op("Workflows", "Workflow contract",
                                Map.of("name", "name", "in", "path", "required", true))),
                        "/policies/{guardrail}", Map.of("get", op("Guardrails", "Rego source of a guardrail",
                                Map.of("name", "guardrail", "in", "path", "required", true)))));
    }

    // ---- helpers --------------------------------------------------------------------------------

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

    private static Map<String, Object> param(String name, boolean required) {
        return Map.of("name", name, "in", "query", "required", required);
    }
}
