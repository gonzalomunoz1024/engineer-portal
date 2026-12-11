package com.engineerportal.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class TagsTest {
    @Test
    void aTagIsLowerCaseWithNoHashAndSingleSpaces() {
        assertThat(Tags.one("  #How-To ")).isEqualTo("how-to");
        assertThat(Tags.one("Getting   Started")).isEqualTo("getting started");
        assertThat(Tags.one("##")).isNull();
        assertThat(Tags.one(null)).isNull();
        assertThat(Tags.one("x".repeat(50))).hasSize(32);
    }

    @Test
    void aPageKeepsEachTagOnceInTheOrderGivenUpToTen() {
        assertThat(Tags.clean(Arrays.asList("How-to", "#how-to", " ", null, "Guardrails"))).containsExactly("how-to", "guardrails");
        List<String> many = new ArrayList<>();
        for (int i = 0; i < 14; i++) many.add("tag" + i);
        assertThat(Tags.clean(many)).hasSize(10).startsWith("tag0").endsWith("tag9");
        assertThat(Tags.clean(null)).isEmpty();
    }
}
