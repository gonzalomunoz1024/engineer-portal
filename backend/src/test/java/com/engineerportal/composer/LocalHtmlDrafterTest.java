package com.engineerportal.composer;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.connections.Operation;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class LocalHtmlDrafterTest {

    private final List<Operation> ops = List.of(
            new Operation("GET", "/releases", "Release plan", "leadership", List.of()),
            new Operation("GET", "/platform/health", "Health of every platform component", "sre", List.of()),
            new Operation("GET", "/evaluations", "Latest evaluation", "guardrails",
                    List.of(new Operation.Param("resourceId", "query", true, null))));

    @Test
    void picksTheOperationThatMatchesTheRequest() {
        assertThat(LocalHtmlDrafter.pick("The health of each platform component", ops).path()).isEqualTo("/platform/health");
        assertThat(LocalHtmlDrafter.pick("What is in the next release", ops).path()).isEqualTo("/releases");
        assertThat(LocalHtmlDrafter.pick("zebra", ops)).isNull();
    }

    @Test
    void writesALivePageFromTheResponseShape() {
        Object sample = Map.of("components", List.of(Map.of("name", "OPA", "status", "healthy", "latencyMs", 9)));
        String html = LocalHtmlDrafter.html("Show platform health", "demo", ops.get(1), sample, JsonMapper.builder().build());
        assertThat(html).contains("<title>Platform health</title>", "portal.get(C.connection, C.path)",
                "\"list\":\"components\"", "\"status\":\"status\"", "\"name\":\"name\"");
    }
}
