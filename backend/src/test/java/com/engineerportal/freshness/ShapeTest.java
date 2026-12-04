package com.engineerportal.freshness;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ShapeTest {
    private final Object body = Map.of(
            "total", 3,
            "results", List.of(Map.of("status", "pass", "tags", List.of(Map.of("name", "pci"))),
                    Map.of("status", "fail", "owner", Map.of("team", "core"))));

    @Test
    void fingerprintsNestedPathsWithArrayMarkers() {
        Map<String, String> shape = Shape.of(body);
        assertThat(shape).containsEntry("$", "object")
                .containsEntry("$.total", "number")
                .containsEntry("$.results", "array")
                .containsEntry("$.results[].status", "string")
                .containsEntry("$.results[].tags[].name", "string")
                .containsEntry("$.results[].owner.team", "string");
    }

    @Test
    void encodingRoundTrips() {
        Map<String, String> shape = Shape.of(body);
        assertThat(Shape.decode(Shape.encode(shape))).isEqualTo(shape);
        assertThat(Shape.encode(shape)).allSatisfy(e -> assertThat(e).contains("|"));
    }

    @Test
    void resolvesFieldsThroughObjectsAndArrays() {
        assertThat(Shape.has(body, "results")).isTrue();
        assertThat(Shape.has(body, "results.status")).isTrue();
        assertThat(Shape.has(body, "results[1].owner.team")).isTrue();
        assertThat(Shape.has(body, "results.tags.name")).isTrue();
        assertThat(Shape.has(body, "items")).isFalse();
        assertThat(Shape.has(body, "results.outcome")).isFalse();
        assertThat(Shape.has(body, "")).isTrue();
    }
}
