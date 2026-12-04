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
}
