package com.engineerportal.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class SearchTest {

    private static int score(String q, String title, String summary, String body) {
        return Search.score(Search.terms(q), title, summary, "Kubernetes Primers", body);
    }

    @Test
    void everyWordMustMatchButOrderDoesNotMatter() {
        assertThat(score("deploy service", "Deploy your first service with kubectl", null, null)).isPositive();
        assertThat(score("service deploy", "Deploy your first service with kubectl", null, null)).isPositive();
        assertThat(score("deploy database", "Deploy your first service with kubectl", null, null)).isZero();
    }

    @Test
    void titleBeatsSummaryBeatsBody() {
        int title = score("guardrail", "Guardrails", null, null);
        int summary = score("guardrail", "Request your first resource", "Guardrails check it", null);
        int body = score("guardrail", "Track your requests", null, "a guardrail blocked it");
        assertThat(title).isGreaterThan(summary);
        assertThat(summary).isGreaterThan(body);
        assertThat(body).isPositive();
    }

    @Test
    void oneWrongLetterStillFindsThePage() {
        assertThat(score("kubernets", "Kubernetes", null, null)).isPositive();
        assertThat(score("gaurdrail", "Guardrails", null, null)).isZero(); // two letters swapped is two edits
        assertThat(score("cat", "Car parks", null, null)).isZero(); // short words must match exactly
    }

    @Test
    void snippetShowsTheWordsAroundTheMatch() {
        String body = "## Step 1\n\nRun `kubectl rollout status` and wait for **every** replica. Then call the service.";
        String snippet = Search.snippet(List.of("rollout"), body);
        assertThat(snippet).contains("kubectl rollout status").doesNotContain("`").doesNotContain("**");
        assertThat(Search.snippet(List.of("nothing"), body)).isNull();
    }

    @Test
    void slugsStayUniqueWhenProductsShareAName() {
        assertThat(ContentService.unique("payments", List.of())).isEqualTo("payments");
        assertThat(ContentService.unique("payments", List.of("payments", "payments-2"))).isEqualTo("payments-3");
    }
}
