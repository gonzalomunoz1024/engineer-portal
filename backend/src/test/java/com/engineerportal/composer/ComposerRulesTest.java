package com.engineerportal.composer;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.content.Block;
import com.engineerportal.content.PageContent;
import com.engineerportal.content.QuerySpec;
import com.engineerportal.content.Variable;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ComposerRulesTest {
    @Test
    void sanitizeDropsUnknownViewsAndPinsTheConnection() {
        QuerySpec q = new QuerySpec(null, "GET", "/x", null, null, null, null);
        PageContent pc = new PageContent(null, null, List.of(new Variable(null, null, null)),
                List.of(new Block("same", "status", "S", null, q, "items", Map.of()),
                        new Block("same", "hologram", "?", null, null, null, null)));
        PageContent out = ComposerService.sanitize(pc, "demo");
        assertThat(out.title()).isEqualTo("Untitled page");
        assertThat(out.variables()).isEmpty();
        assertThat(out.blocks()).hasSize(1);
        assertThat(out.blocks().get(0).query().connectionId()).isEqualTo("demo");
        assertThat(out.blocks().get(0).id()).isNotEqualTo("same");
    }

    @Test
    void localDrafterPicksAStatusGridForNamedStatuses() {
        ComposeRequest req = new ComposeRequest("Show platform health", "s1", "demo", "GET", "/platform/health", null);
        Object sample = Map.of("components", List.of(Map.of("name", "OPA", "status", "healthy")));
        PageContent pc = LocalDrafter.draft(req, sample);
        Block view = pc.blocks().get(pc.blocks().size() - 1);
        assertThat(view.type()).isEqualTo("status");
        assertThat(view.transform()).isEqualTo("components");
        assertThat(view.options()).containsEntry("bind", Map.of("name", "name", "status", "status"));
    }

    @Test
    void localDrafterFallsBackToATable() {
        ComposeRequest req = new ComposeRequest("List releases", "s1", "demo", "GET", "/releases", null);
        Object sample = List.of(Map.of("version", "1.2.0", "notes", "x"));
        Block view = LocalDrafter.draft(req, sample).blocks().get(1);
        assertThat(view.type()).isEqualTo("table");
    }
}
