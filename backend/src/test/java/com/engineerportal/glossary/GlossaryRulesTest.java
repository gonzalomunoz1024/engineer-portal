package com.engineerportal.glossary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class GlossaryRulesTest {
    private static final List<Term> ALL = List.of(new Term("opa", "OPA", List.of("Open Policy Agent"), "The engine that decides.", null, null));

    @Test
    void aTermIsTidiedAndItsAliasesKeptOnce() {
        Term t = GlossaryService.checked(null, new Term(null, "  Guardrail ", Arrays.asList("guardrails", "Guardrails", " ", "guardrail", null),
                " A rule a request must pass. ", " /s/guardrails ", null), ALL);
        assertThat(t.term()).isEqualTo("Guardrail");
        assertThat(t.aliases()).containsExactly("guardrails");
        assertThat(t.meaning()).isEqualTo("A rule a request must pass.");
        assertThat(t.link()).isEqualTo("/s/guardrails");
    }

    @Test
    void aWordCanOnlyBeInTheGlossaryOnce() {
        assertThatThrownBy(() -> GlossaryService.checked(null, new Term(null, "opa", List.of(), "Again.", null, null), ALL))
                .hasMessageContaining("already in the glossary, under OPA");
        assertThatThrownBy(() -> GlossaryService.checked(null, new Term(null, "Policy engine", List.of("open policy agent"), "Again.", null, null), ALL))
                .hasMessageContaining("already in the glossary");
        // changing the term itself is not a clash with itself
        assertThat(GlossaryService.checked("opa", new Term(null, "OPA", List.of(), "Better words.", null, null), ALL).meaning()).isEqualTo("Better words.");
    }

    @Test
    void aTermNeedsAShortMeaningAndARealLink() {
        assertThatThrownBy(() -> GlossaryService.checked(null, new Term(null, " ", List.of(), "x", null, null), ALL)).hasMessageContaining("Type the word");
        assertThatThrownBy(() -> GlossaryService.checked(null, new Term(null, "Suite", List.of(), " ", null, null), ALL)).hasMessageContaining("Say what Suite means");
        assertThatThrownBy(() -> GlossaryService.checked(null, new Term(null, "Suite", List.of(), "x".repeat(401), null, null), ALL)).hasMessageContaining("sentence or two");
        assertThatThrownBy(() -> GlossaryService.checked(null, new Term(null, "Suite", List.of(), "x", "javascript:alert(1)", null), ALL)).hasMessageContaining("portal address");
        assertThat(GlossaryService.checked(null, new Term(null, "Suite", List.of(), "x", "https://example.com/a", null), ALL).link()).isEqualTo("https://example.com/a");
    }

    @Test
    void searchLooksInTheWordItsAliasesAndItsMeaning() {
        Term opa = ALL.get(0);
        assertThat(GlossaryService.matches(opa, "policy")).isTrue();
        assertThat(GlossaryService.matches(opa, "decides")).isTrue();
        assertThat(GlossaryService.matches(opa, "opa")).isTrue();
        assertThat(GlossaryService.matches(opa, "terraform")).isFalse();
    }
}
