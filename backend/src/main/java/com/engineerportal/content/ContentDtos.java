package com.engineerportal.content;

import java.time.Instant;
import java.time.LocalDate;

/** Request and response shapes for the content API. */
public final class ContentDtos {
    private ContentDtos() {}

    public record PageSummary(
            String id, String spaceId, String slug, String title, String summary, String section, int order,
            boolean published, boolean unpublishedChanges, int version, Instant updatedAt, String owner,
            LocalDate reviewBy, long views) {

        static PageSummary of(Page p) {
            PageContent c = p.visible();
            return new PageSummary(p.id(), p.spaceId(), p.slug(), c.title(), c.summary(), p.section(), p.order(),
                    p.isPublished(), p.hasUnpublishedChanges(), p.version(), p.updatedAt(), p.owner(), p.reviewBy(),
                    p.views());
        }
    }

    public record ReaderPage(Space space, PageSummary page, PageContent content) {}

    public record CreatePage(String spaceId, String title, String section, String summary) {}

    public record SaveDraft(
            PageContent content, String section, Integer order, String owner, LocalDate reviewBy, String slug) {}

    public record Publish(String note) {}

    public record NewFeedback(boolean helpful, String comment) {}

    public record SearchHit(String kind, String id, String title, String subtitle, String spaceSlug, String pageSlug) {}
}
