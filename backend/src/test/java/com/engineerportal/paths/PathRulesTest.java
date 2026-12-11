package com.engineerportal.paths;

import static org.assertj.core.api.Assertions.assertThat;

import com.engineerportal.content.Block;
import com.engineerportal.content.Page;
import com.engineerportal.content.PageContent;
import com.engineerportal.paths.LearningPath.Step;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class PathRulesTest {
    private static Page page(String id) {
        return new Page(id, "s1", id, null, 0, null, null, new PageContent("T", null, List.of(), List.of()), null, 0, null, null, 0, List.of());
    }

    @Test
    void aPathKeepsEachRealPageOnceInTheOrderGiven() {
        Map<String, Page> pages = Map.of("a", page("a"), "b", page("b"));
        List<Step> steps = PathService.steps(Arrays.asList(new Step("b", "  Start here  "), new Step("gone", null), null, new Step("a", " "), new Step("b", "again")), pages);
        assertThat(steps).extracting(Step::pageId).containsExactly("b", "a");
        assertThat(steps.get(0).note()).isEqualTo("Start here");
        assertThat(steps.get(1).note()).isNull();
        assertThat(PathService.steps(null, pages)).isEmpty();
    }

    @Test
    void readingTimeCountsWordsAndIsNeverZero() {
        Block text = new Block("1", "prose", null, "word ".repeat(600), null, null, null);
        Block html = new Block("2", "html", null, "<p>" + "word ".repeat(2000) + "</p>", null, null, null);
        Block drawing = new Block("3", "diagram", null, "flowchart LR\n A --> B", null, null, null);
        assertThat(PathService.minutes(new PageContent("T", null, List.of(), List.of(text, html, drawing)))).isEqualTo(3);
        assertThat(PathService.minutes(new PageContent("T", null, List.of(), List.of()))).isEqualTo(1);
    }
}
