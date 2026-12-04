package com.engineerportal.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class TemplatesTest {
    private final Map<String, String> vars = Map.of("env", "prod", "team", "a$b\\c");

    @Test
    void rendersTokensAndBlanksUnknownOnes() {
        assertThat(Templates.render("/v1/{{env}}/{{ team }}?x={{missing}}", vars)).isEqualTo("/v1/prod/a$b\\c?x=");
        assertThat(Templates.render(null, vars)).isNull();
    }

    @Test
    void rendersDeepBodies() {
        Object out = Templates.renderDeep(Map.of("q", List.of("{{env}}", 3), "n", Map.of("t", "{{team}}")), vars);
        assertThat(out).isEqualTo(Map.of("q", List.of("prod", 3), "n", Map.of("t", "a$b\\c")));
    }

    @Test
    void slugsAreUrlSafe() {
        assertThat(Slugs.of("Guardrail Authors & Reviewers")).isEqualTo("guardrail-authors-reviewers");
        assertThat(Slugs.of("Café  déploiement")).isEqualTo("cafe-deploiement");
        assertThat(Slugs.of("  ")).isEqualTo("untitled");
    }
}
