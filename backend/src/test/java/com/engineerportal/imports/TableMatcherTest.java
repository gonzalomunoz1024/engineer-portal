package com.engineerportal.imports;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.imports.TableMatcher.Candidate;
import com.engineerportal.imports.TableMatcher.ColumnMatch;
import com.engineerportal.imports.TableMatcher.Match;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class TableMatcherTest {

    private static Candidate api(String path, Object... fieldThenValues) {
        Map<String, List<String>> fields = new LinkedHashMap<>();
        for (int i = 0; i < fieldThenValues.length; i += 2)
            fields.put((String) fieldThenValues[i], List.of((String[]) fieldThenValues[i + 1]));
        return new Candidate("c1", "Platform API", "GET", path, path, "", fields);
    }

    private static String[] v(String... values) {
        return values;
    }

    static final Candidate SUITES = api("/suites",
            "id", v("baseline", "pci", "data-protection", "network-edge"),
            "name", v("Baseline", "PCI", "Data protection", "Network edge"),
            "scope", v("Every resource, every environment", "Card data environments", "Stores holding customer data", "Anything reachable from outside"),
            "guardrailCount", v("4", "5", "3", "2"),
            "owner", v("guardrail-authors", "guardrail-authors", "guardrail-authors", "guardrail-authors"));
    static final Candidate HEALTH = api("/platform/health",
            "name", v("api-gateway", "workflow-engine", "policy-engine"),
            "status", v("healthy", "degraded", "healthy"),
            "latencyMs", v("42", "310", "55"));
    static final Candidate WORKFLOWS = api("/workflows",
            "name", v("provision-postgres", "provision-bucket", "provision-namespace"),
            "status", v("active", "active", "deprecated"),
            "owner", v("data-platform", "storage", "k8s"));

    @Test
    void aHandKeptCopyOfAnApiListIsRecognisedEvenWhenItsHeadingsDiffer() {
        List<String> headers = List.of("Suite", "Applies to", "Guardrails", "Owner");
        List<List<String>> rows = List.of(
                List.of("Baseline", "Every resource, every environment", "4", "guardrail-authors"),
                List.of("PCI", "Card data environments", "4", "guardrail-authors"),
                List.of("Data protection", "Stores holding customer data", "3", "guardrail-authors"));
        Optional<Match> found = TableMatcher.best(headers, rows, List.of(HEALTH, WORKFLOWS, SUITES));
        assertThat(found).isPresent();
        assertThat(found.get().api().path()).isEqualTo("/suites");
        // the display name, not the id, fills "Suite": it is written the way the table writes it
        assertThat(found.get().columns()).containsExactly(
                new ColumnMatch("Suite", "name"), new ColumnMatch("Applies to", "scope"),
                new ColumnMatch("Guardrails", "guardrailCount"), new ColumnMatch("Owner", "owner"));
        assertThat(found.get().unmatched()).isEmpty();
    }

    @Test
    void headingsAloneProveNothing() {
        // "Name" and "Status" fit three APIs here; with no value in common, none is offered
        List<List<String>> rows = List.of(List.of("Alice", "On leave"), List.of("Bob", "Working"), List.of("Carol", "Working"));
        assertThat(TableMatcher.best(List.of("Name", "Status"), rows, List.of(HEALTH, WORKFLOWS, SUITES))).isEmpty();
    }

    @Test
    void theApiThatHoldsTheSameThingsWinsOverOneThatOnlySharesHeadings() {
        List<List<String>> rows = List.of(List.of("provision-postgres", "active"), List.of("provision-bucket", "active"),
                List.of("provision-namespace", "deprecated"));
        Match m = TableMatcher.best(List.of("Name", "Status"), rows, List.of(HEALTH, WORKFLOWS, SUITES)).orElseThrow();
        assertThat(m.api().path()).isEqualTo("/workflows");
    }

    @Test
    void aColumnTheApiHasNothingForIsNamedSoThePersonKnowsWhatWouldGo() {
        List<List<String>> rows = List.of(List.of("api-gateway", "healthy", "Ask Dana"), List.of("policy-engine", "healthy", "Flaky on Mondays"));
        Match m = TableMatcher.best(List.of("Component", "Status", "Notes"), rows, List.of(HEALTH, WORKFLOWS)).orElseThrow();
        assertThat(m.api().path()).isEqualTo("/platform/health");
        assertThat(m.columns()).extracting(ColumnMatch::field).containsExactly("name", "status");
        assertThat(m.unmatched()).containsExactly("Notes");
    }

    @Test
    void aTableThatIsMostlyItsOwnIsLeftAlone() {
        List<List<String>> rows = List.of(List.of("api-gateway", "Dana", "Tuesday", "Room 4"), List.of("policy-engine", "Lee", "Friday", "Room 2"));
        assertThat(TableMatcher.best(List.of("Name", "Reviewer", "Day", "Where"), rows, List.of(HEALTH, WORKFLOWS))).isEmpty();
    }

    @Test
    void namesAreComparedByTheirWordsAndValuesWithoutTheirFormatting() {
        assertThat(TableMatcher.words("guardrailCount")).containsExactly("guardrail", "count");
        assertThat(TableMatcher.words("Guardrail counts")).containsExactly("guardrail", "count");
        assertThat(TableMatcher.nameScore("Latency ms", "latencyMs")).isEqualTo(1.0);
        assertThat(TableMatcher.nameScore("Guardrails", "guardrailCount")).isEqualTo(0.6);
        assertThat(TableMatcher.nameScore("Owner", "status")).isZero();
        assertThat(TableMatcher.key("**Data protection**")).isEqualTo(TableMatcher.key("data-protection"));
        assertThat(TableMatcher.key("[PCI](https://example.com/pci)")).isEqualTo("pci");
    }
}
