package com.engineerportal.agent;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.content.Block;
import com.engineerportal.content.ContentDtos.SharedView;
import com.engineerportal.glossary.Term;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

class AgentSkillTest {
    @Test
    void sharedBlocksAreListedByIdWithTheHtmlThatShowsThem() {
        List<SharedView> shared = List.of(new SharedView("still-stuck", "Still stuck?", new Block("b", "callout", null, "Ask us.", null, null, null), null, List.of()));
        assertThat(AgentSkill.describeShared(shared, true)).contains("`still-stuck`: Still stuck? (a callout)")
                .contains("<div data-portal-shared=\"still-stuck\"></div>");
        assertThat(AgentSkill.describeShared(shared, false)).doesNotContain("<div");
    }

    @Test
    void theGlossaryIsListedWithItsOtherNames() {
        String md = AgentSkill.describeGlossary(List.of(new Term("opa", "OPA", List.of("Open Policy Agent"), "The engine | that decides.", null, null)));
        assertThat(md).isEqualTo("- **OPA** (also: Open Policy Agent): The engine \\| that decides.\n");
    }

    /** The skill promises a feature only where the page frame delivers it, so the two are checked together. */
    @Test
    void theSkillNamesEveryFeatureAPageCanUse() throws Exception {
        String skill = new ClassPathResource("agent/SKILL.md").getContentAsString(StandardCharsets.UTF_8);
        assertThat(skill).contains("{{apis}}", "{{shared}}", "{{glossary}}", "{{tags}}", "{{pages}}");
        assertThat(skill).contains("class=\"language-", "<pre class=\"mermaid\">", "data-portal-shared", "data-no-terms",
                "portal.reference(", "portal.enhance(", "portal.glossary()", "<meta name=\"keywords\"", "<meta name=\"description\"");
    }
}
