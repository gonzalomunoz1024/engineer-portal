package com.engineerportal.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CapabilitiesTest {
    @Test
    void readsCapabilitiesFromBlocks() {
        QuerySpec q = new QuerySpec("c", "GET", "/x", null, null, null, null);
        PageContent c = new PageContent("T", null, List.of(new Variable("team", "Team", "")), List.of(
                new Block("a", "prose", null, "## 1. Do it\n\n![shot](/docs/ui/x.png)", null, null, null),
                new Block("b", "table", "Rows", null, q, null, Map.of())));
        assertThat(ContentService.capabilities(c))
                .containsExactly("Screenshots", "Steps", "Live data", "Table", "Reader inputs");
    }
}
