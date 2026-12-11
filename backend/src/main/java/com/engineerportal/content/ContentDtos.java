package com.engineerportal.content;

import java.util.List;
import java.util.Map;

import java.time.Instant;
import java.time.LocalDate;

/** Request and response shapes for the content API. */
public final class ContentDtos {
    private ContentDtos() {}

    public record PageSummary(
            String id, String spaceId, String slug, String title, String summary, String section, int order,
            boolean published, boolean unpublishedChanges, int version, Instant updatedAt, String owner,
            LocalDate reviewBy, long views, List<String> tags) {

        static PageSummary of(Page p) {
            PageContent c = p.visible();
            return new PageSummary(p.id(), p.spaceId(), p.slug(), c.title(), c.summary(), p.section(), p.order(),
                    p.isPublished(), p.hasUnpublishedChanges(), p.version(), p.updatedAt(), p.owner(), p.reviewBy(),
                    p.views(), p.tags());
        }
    }

    /** @param shared the shared blocks the page shows, by id */
    public record ReaderPage(Space space, PageSummary page, PageContent content, Map<String, Block> shared) {}

    public record CreatePage(String spaceId, String title, String section, String summary, String fromPageId) {}

    /** A page offered as a starting point, with the capabilities it shows off. */
    public record Template(String pageId, String title, String summary, String spaceName, String spaceIcon,
                           List<String> capabilities, int blocks) {}

    /** @param tags the page's tags; left out, they stay as they are */
    public record SaveDraft(
            PageContent content, String section, Integer order, String owner, LocalDate reviewBy, String slug,
            List<String> tags) {

        public SaveDraft(PageContent content, String section, Integer order, String owner, LocalDate reviewBy,
                         String slug) {
            this(content, section, order, owner, reviewBy, slug, null);
        }
    }

    /** One line of a page's history. The content of a version is read on its own, when someone opens it. */
    public record VersionInfo(String id, String pageId, int version, String note, Instant publishedAt) {
        static VersionInfo of(PageVersion v) {
            return new VersionInfo(v.id(), v.pageId(), v.version(), v.note(), v.publishedAt());
        }
    }

    /** An address that still opens the page: {@code /s/<spaceSlug>/<slug>}. */
    public record OldLink(String spaceSlug, String slug, Instant since) {}

    public record Move(String spaceId) {}

    /** The address of a page's draft preview: {@code /preview/<token>}. */
    public record Preview(String token) {}

    /** How many published pages carry a tag. */
    public record TagCount(String tag, long pages) {}

    /** A page that shows a shared block. */
    public record UsedOn(String pageId, String title, String spaceSlug, String slug, boolean published) {}

    /** A shared block with the pages that show it. */
    public record SharedView(String id, String name, Block block, Instant updatedAt, List<UsedOn> usedOn) {}

    public record SaveShared(String name, Block block) {}

    public record Publish(String note) {}

    public record NewFeedback(boolean helpful, String comment) {}

    /** @param snippet the words around the match, when the match was in the page's text rather than its title */
    public record SearchHit(String kind, String id, String title, String subtitle, String spaceSlug, String pageSlug,
                            String snippet) {}

    /** Raised after a page is deleted so other slices can drop what they keep about it. */
    public record PageDeleted(String pageId) {}
}
