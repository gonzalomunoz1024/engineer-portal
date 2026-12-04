package com.engineerportal.content;

import java.time.Instant;
import java.time.LocalDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A page keeps its working copy ({@code draft}) apart from what readers see ({@code published}).
 * Publishing copies draft to published and records a {@link PageVersion}.
 */
@Document("pages")
public record Page(
        @Id String id,
        String spaceId,
        String slug,
        String section,
        int order,
        String owner,
        LocalDate reviewBy,
        PageContent draft,
        PageContent published,
        int version,
        Instant updatedAt,
        Instant publishedAt,
        long views) {

    public boolean isPublished() {
        return published != null;
    }

    public boolean hasUnpublishedChanges() {
        return published == null || !published.equals(draft);
    }

    public PageContent visible() {
        return published != null ? published : draft;
    }

    public Page withDraft(PageContent d, String section, Integer order, String owner, LocalDate reviewBy, String slug) {
        return new Page(id, spaceId, slug, section, order == null ? this.order : order, owner, reviewBy,
                d, published, version, Instant.now(), publishedAt, views);
    }

    public Page publish() {
        return new Page(id, spaceId, slug, section, order, owner, reviewBy, draft, draft, version + 1,
                Instant.now(), Instant.now(), views);
    }
}
