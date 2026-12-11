package com.engineerportal.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class PageRulesTest {

    private static Page page(String slug, String title, boolean published, LocalDate reviewBy) {
        PageContent c = new PageContent(title, null, List.of(), List.of());
        return new Page("p1", "s1", slug, null, 100, "Payments team", reviewBy, c, published ? c : null,
                published ? 1 : 0, Instant.now(), published ? Instant.now() : null, 0, List.of());
    }

    @Test
    void theAddressFollowsTheTitleUntilThePageIsPublished() {
        assertThat(ContentService.followsTitle(page("untitled-page", "Untitled page", false, null))).isTrue();
        // a second "Untitled page" in the same product got a number; it still follows
        assertThat(ContentService.followsTitle(page("untitled-page-2", "Untitled page", false, null))).isTrue();
    }

    @Test
    void anAddressReadersMayHaveNeverMoves() {
        assertThat(ContentService.followsTitle(page("refunds", "Refunds", true, null))).isFalse();
    }

    @Test
    void anAddressSetByHandIsKept() {
        assertThat(ContentService.followsTitle(page("money-back", "Refund a payment", false, null))).isFalse();
    }

    @Test
    void publishingSetsAReviewDateWhenThereIsNone() {
        Page first = page("refunds", "Refunds", false, null).publish();
        assertThat(first.reviewBy()).isEqualTo(LocalDate.now().plusMonths(Page.REVIEW_MONTHS));
        LocalDate chosen = LocalDate.of(2027, 3, 1);
        assertThat(page("refunds", "Refunds", false, chosen).publish().reviewBy()).isEqualTo(chosen);
    }
}
