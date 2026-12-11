package com.engineerportal.freshness;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.content.Block;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FreshnessRulesTest {
    @Test
    void boundFieldsCollectsBindingsColumnsAndProseTokens() {
        Block b = new Block("b1", "table", "Runs", "Last run {{data.summary.at}} by {{ vars.team }}", null, "results",
                Map.of("bind", Map.of("name", "name", "status", "", "detail", "latencyMs"),
                        "columns", List.of(Map.of("field", "owner.team"), Map.of("label", "no field"))));
        assertThat(FreshnessService.boundFields(b))
                .containsExactlyInAnyOrder("name", "latencyMs", "owner.team", "summary.at");
    }

    @Test
    void topMostReportsARemovedParentOnce() {
        List<String> missing = List.of("$.results", "$.results[].status", "$.results[].owner.team", "$.total");
        assertThat(FreshnessService.topMost(missing)).containsExactly("$.results", "$.total");
    }

    @Test
    void aMissingFieldIsNamedTheWayAPersonWouldSayIt() {
        assertThat(FreshnessService.friendly("$[].status")).isEqualTo("status");
        assertThat(FreshnessService.friendly("$.components[].status")).isEqualTo("status (in components)");
        assertThat(FreshnessService.friendly("$.results")).isEqualTo("results");
        assertThat(FreshnessService.friendly("$")).isEqualTo("the data it used to");
    }

    @Test
    void aViewThatStillWorksAsksNothingOfAnyone() {
        assertThat(FreshnessService.needsNothing(check("OK"))).isTrue();
        assertThat(FreshnessService.needsNothing(check("CHANGED"))).isTrue();
        assertThat(FreshnessService.needsNothing(check("BROKEN"))).isFalse();
        assertThat(FreshnessService.needsNothing(check("ERROR"))).isFalse();
    }

    private static BlockCheck check(String status) {
        return new BlockCheck("p:b", "p", "b", "A view", "table", status, "", List.of(), List.of(), List.of(), List.of(),
                null, null, 200);
    }
}
