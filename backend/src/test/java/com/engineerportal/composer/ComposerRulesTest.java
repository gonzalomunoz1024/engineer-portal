package com.engineerportal.composer;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.connections.Operation;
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
        PageContent pc = LocalDrafter.draft(req, sample, "Health of every platform component");
        assertThat(pc.blocks()).hasSize(1);
        Block view = pc.blocks().get(0);
        assertThat(view.type()).isEqualTo("status");
        assertThat(view.title()).isEqualTo("Health of every platform component");
        assertThat(pc.title()).isEqualTo("Platform health");
        // the summary never just repeats the title
        assertThat(pc.summary()).isNull();
        assertThat(LocalDrafter.summaryFrom("Show which platform components are healthy right now so on-call can see problems at a glance"))
                .isEqualTo("Which platform components are healthy right now so on-call can see problems at a glance.");
        assertThat(view.transform()).isEqualTo("components");
        assertThat(view.options()).containsEntry("bind", Map.of("name", "name", "status", "status"));
    }

    @Test
    void localDrafterFallsBackToATable() {
        ComposeRequest req = new ComposeRequest("List releases", "s1", "demo", "GET", "/releases", null);
        Object sample = List.of(Map.of("version", "1.2.0", "notes", "x"));
        Block view = LocalDrafter.draft(req, sample, null).blocks().get(0);
        assertThat(view.type()).isEqualTo("table");
    }

    @Test
    void titlesAreCutBetweenWords() {
        String title = LocalDrafter.titleFrom("Show which guardrail suites exist and how many guardrails each of them has today");
        assertThat(title).endsWith("…").doesNotContain("  ");
        assertThat(title.replace("…", "")).isEqualTo(title.replace("…", "").trim());
        assertThat("Show which guardrail suites exist and how many guardrails each of them has today").contains(title.replace("…", "").substring(1));
    }

    @Test
    void aTitleIsTheSubjectNotTheWholeAsk() {
        assertThat(LocalDrafter.titleFrom("Show which platform components are healthy right now so on-call can see problems at a glance"))
                .isEqualTo("Which platform components are healthy right now");
        assertThat(LocalDrafter.titleFrom("A page that lists the guardrail suites and what each one checks"))
                .isEqualTo("Guardrail suites and what each one checks");
        assertThat(LocalDrafter.titleFrom("Release notes")).isEqualTo("Release notes");
    }

    @Test
    void anOperationIsOnlyPickedWhenTheRequestIsAboutIt() {
        List<Operation> ops = List.of(
                new Operation("GET", "/errors", "Error codes and fixes", "Platform", List.of()),
                new Operation("GET", "/platform/health", "Component health", "Platform", List.of()),
                new Operation("GET", "/suites", "List guardrail suites", "Guardrails", List.of()));
        assertThat(LocalHtmlDrafter.pick("Show which platform components are healthy", ops).path()).isEqualTo("/platform/health");
        assertThat(LocalHtmlDrafter.pick("List the guardrail suites", ops).path()).isEqualTo("/suites");
        // "code" appears in one summary, but the request is not about that API
        assertThat(LocalHtmlDrafter.pick("Explain how our team does code review", ops)).isNull();
    }

    @Test
    void withoutAnApiTheRequestStaysOnThePage() {
        ComposeRequest req = new ComposeRequest("Explain how exemptions work", "s1", null, null, null, null);
        PageContent pc = LocalDrafter.draft(req, null, null);
        assertThat(pc.blocks()).hasSize(1);
        assertThat(pc.blocks().get(0).type()).isEqualTo("prose");
    }

    @Test
    void theContractCoversPrimerBlocks() {
        assertThat(ViewCatalog.TYPES).contains("terminal", "apicall");
        assertThat(ViewCatalog.CONTRACT).contains("- terminal:").contains("- apicall:");
    }

    @Test
    void devinV3StatusesMapToTheFourTheComposerKnows() {
        assertThat(DevinApiAdapter.v3Status("running", "working")).isEqualTo("working");
        assertThat(DevinApiAdapter.v3Status("running", "finished")).isEqualTo("finished");
        assertThat(DevinApiAdapter.v3Status("running", "waiting_for_user")).isEqualTo("blocked");
        assertThat(DevinApiAdapter.v3Status("exit", null)).isEqualTo("finished");
        assertThat(DevinApiAdapter.v3Status("error", "error")).isEqualTo("expired");
        assertThat(DevinApiAdapter.v3Status("suspended", "out_of_credits")).isEqualTo("expired");
    }
}
