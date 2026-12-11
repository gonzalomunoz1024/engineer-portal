package com.engineerportal.imports;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.connections.Connection;
import com.engineerportal.connections.Operation;
import com.engineerportal.connections.Operation.Param;
import com.engineerportal.imports.TableMatcher.Candidate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ImportServiceTest {
    static final Connection API = new Connection("c1", "Platform API", null, "https://api.example", null, null, null, null, "/openapi.json", null);

    @Test
    void onlyReadsThatNeedNothingAreSampled() {
        assertThat(ImportService.plainList(new Operation("GET", "/suites", "List suites", "Guardrails", List.of()))).isTrue();
        assertThat(ImportService.plainList(new Operation("GET", "/requests", "Requests", "Requests", List.of(new Param("team", "query", false, null))))).isTrue();
        assertThat(ImportService.plainList(new Operation("GET", "/requests/{id}", "One request", "Requests", List.of(new Param("id", "path", true, null))))).isFalse();
        assertThat(ImportService.plainList(new Operation("GET", "/evaluations", "Evaluation", "Evaluations", List.of(new Param("resourceId", "query", true, null))))).isFalse();
        assertThat(ImportService.plainList(new Operation("POST", "/requests", "Send a request", "Requests", List.of()))).isFalse();
    }

    @Test
    void theListIsFoundWhetherItIsTheAnswerOrInsideIt() {
        Operation op = new Operation("GET", "/platform/health", "Component health", "Platform", List.of());
        Candidate top = ImportService.candidate(API, op, List.of(Map.of("name", "api", "status", "healthy", "tags", List.of("x"))));
        assertThat(top.listPath()).isEmpty();
        assertThat(top.fields()).containsOnlyKeys("name", "status");

        Candidate nested = ImportService.candidate(API, op, Map.of("checkedAt", "2026-12-01", "components",
                List.of(Map.of("name", "api", "status", "healthy"), Map.of("name", "db", "status", "degraded"))));
        assertThat(nested.listPath()).isEqualTo("components");
        assertThat(nested.fields().get("status")).containsExactly("healthy", "degraded");

        assertThat(ImportService.candidate(API, op, Map.of("total", 3))).isNull();
        assertThat(ImportService.candidate(API, op, "plain text")).isNull();
    }

    @Test
    void onlyThePagesOwnPicturesAreCopied() {
        String html = "<p><img class=\"confluence-embedded-image\" src=\"/wiki/download/attachments/1/a.png?api=v2&amp;version=2\"></p>"
                + "<img src=\"https://acme.atlassian.net/wiki/download/attachments/1/b.jpg\">"
                + "<img class=\"emoticon emoticon-tick\" src=\"/wiki/s/1/_/images/icons/emoticons/check.png\">"
                + "<img src=\"https://elsewhere.example/c.png\"><img src=\"data:image/png;base64,AAAA\"><img src=\"//cdn.example/d.png\">";
        assertThat(ImportService.pictures(html, "https://acme.atlassian.net")).containsExactly(
                "/wiki/download/attachments/1/a.png?api=v2&amp;version=2",
                "https://acme.atlassian.net/wiki/download/attachments/1/b.jpg");
    }
}
