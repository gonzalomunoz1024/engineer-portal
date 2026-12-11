package com.engineerportal.content;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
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
        long views,
        List<String> tags) {

    public Page {
        tags = tags == null ? List.of() : List.copyOf(tags);
    }

    @JsonIgnore
    public boolean isPublished() {
        return published != null;
    }

    @JsonIgnore
    public boolean hasUnpublishedChanges() {
        return published == null || !published.equals(draft);
    }

    @JsonIgnore
    public PageContent visible() {
        return published != null ? published : draft;
    }

    public Page withDraft(PageContent d, String section, Integer order, String owner, LocalDate reviewBy, String slug,
                          List<String> tags) {
        return new Page(id, spaceId, slug, section, order == null ? this.order : order, owner, reviewBy,
                d, published, version, Instant.now(), publishedAt, views, tags == null ? this.tags : tags);
    }

    /** The same page in another product. What readers see, its history and its owner all stay. */
    public Page movedTo(String spaceId, String slug, String section) {
        return new Page(id, spaceId, slug, section, 100, owner, reviewBy, draft, published, version,
                Instant.now(), publishedAt, views, tags);
    }

    /** How long a page is trusted before its owner is asked to look at it again. */
    static final int REVIEW_MONTHS = 6;

    public Page publish() {
        // a page with no review date gets one, so nothing is published and then forgotten
        LocalDate review = reviewBy != null ? reviewBy : LocalDate.now().plusMonths(REVIEW_MONTHS);
        return new Page(id, spaceId, slug, section, order, owner, review, draft, draft, version + 1,
                Instant.now(), Instant.now(), views, tags);
    }
}
