package com.engineerportal.content;

import com.engineerportal.common.NotFoundException;
import com.engineerportal.common.Slugs;
import com.engineerportal.content.ContentDtos.CreatePage;
import com.engineerportal.content.ContentDtos.OldLink;
import com.engineerportal.content.ContentDtos.PageSummary;
import com.engineerportal.content.ContentDtos.ReaderPage;
import com.engineerportal.content.ContentDtos.SaveDraft;
import com.engineerportal.content.ContentDtos.SearchHit;
import com.engineerportal.content.ContentDtos.TagCount;
import com.engineerportal.content.ContentDtos.VersionInfo;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.mongodb.core.ReactiveMongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@Service
public class ContentService {

    private static final Comparator<Page> PAGE_ORDER = Comparator
            .comparing((Page p) -> p.section() == null ? "" : p.section())
            .thenComparingInt(Page::order)
            .thenComparing(p -> p.visible().title());

    private final SpaceRepository spaces;
    private final PageRepository pages;
    private final PageVersionRepository versions;
    private final FeedbackRepository feedback;
    private final PageAddressRepository pageAddresses;
    private final SpaceAddressRepository spaceAddresses;
    private final PreviewLinkRepository previews;
    private final SharedBlockRepository shared;
    private final ApplicationEventPublisher events;
    private final ReactiveMongoTemplate mongo;

    public ContentService(SpaceRepository spaces, PageRepository pages, PageVersionRepository versions,
                          FeedbackRepository feedback, PageAddressRepository pageAddresses,
                          SpaceAddressRepository spaceAddresses, PreviewLinkRepository previews,
                          SharedBlockRepository shared, ApplicationEventPublisher events, ReactiveMongoTemplate mongo) {
        this.spaces = spaces;
        this.pages = pages;
        this.versions = versions;
        this.feedback = feedback;
        this.pageAddresses = pageAddresses;
        this.spaceAddresses = spaceAddresses;
        this.previews = previews;
        this.shared = shared;
        this.events = events;
        this.mongo = mongo;
    }

    // ---- spaces ---------------------------------------------------------------------------------

    public Flux<Space> spaces() {
        return spaces.findAll().sort(Comparator.comparingInt(Space::order).thenComparing(Space::name));
    }

    public Mono<Space> space(String slugOrId) {
        return spaces.findBySlug(slugOrId)
                .switchIfEmpty(Mono.defer(() -> spaces.findById(slugOrId)))
                // a product that took a new address still answers at the old one
                .switchIfEmpty(Mono.defer(() -> spaceAddresses.findBySlug(slugOrId).next()
                        .flatMap(a -> spaces.findById(a.spaceId()))))
                .switchIfEmpty(Mono.error(new NotFoundException("Space", slugOrId)));
    }

    public Mono<Space> saveSpace(Space s) {
        if (s.name() == null || s.name().isBlank()) return Mono.error(new IllegalArgumentException("A product needs a name"));
        String wanted = s.slug() == null || s.slug().isBlank() ? Slugs.of(s.name()) : Slugs.of(s.slug());
        // two products may share a name, never an address
        return spaces.findAll().filter(o -> !o.id().equals(s.id())).map(Space::slug).collectList()
                .map(taken -> unique(wanted, taken))
                .flatMap(slug -> rememberSpaceAddress(s.id(), slug).then(spaces.save(new Space(s.id(), slug,
                        s.name().trim(), s.tagline(), s.icon(), s.accent() == null ? "blue" : s.accent(), s.order(),
                        s.landingPageId(), "product", s.owner() == null || s.owner().isBlank() ? null : s.owner().trim()))));
    }

    /** Before a product takes a new address, the old one is kept, so links to it and to its pages go on working. */
    private Mono<Void> rememberSpaceAddress(String id, String slug) {
        if (id == null) return Mono.empty();
        Mono<Void> keep = spaces.findById(id)
                .filter(old -> old.slug() != null && !old.slug().equals(slug))
                .flatMap(old -> spaceAddresses.deleteBySlug(old.slug())
                        .then(spaceAddresses.save(new SpaceAddress(null, old.slug(), id, Instant.now()))))
                .then();
        // an address the product comes back to is simply its own again
        return keep.then(spaceAddresses.findBySlug(slug).filter(a -> id.equals(a.spaceId()))
                .concatMap(spaceAddresses::delete).then());
    }

    public Mono<Void> deleteSpace(String id) {
        return pages.findBySpaceId(id).concatMap(p -> deletePage(p.id()))
                .then(pageAddresses.deleteBySpaceId(id))
                .then(spaceAddresses.deleteBySpaceId(id))
                .then(spaces.deleteById(id));
    }

    // ---- pages ----------------------------------------------------------------------------------

    public Flux<PageSummary> pagesIn(String spaceSlugOrId) {
        return space(spaceSlugOrId).flatMapMany(s -> pages.findBySpaceId(s.id())).sort(PAGE_ORDER).map(PageSummary::of);
    }

    /** @param tag when given, only the pages that carry it */
    public Flux<PageSummary> allPages(String tag) {
        String wanted = Tags.one(tag);
        return pages.findAll().filter(p -> wanted == null || p.tags().contains(wanted)).map(PageSummary::of);
    }

    /** Every tag in use on a published page, the most used first. */
    public Flux<TagCount> tags() {
        return pages.findAll().filter(Page::isPublished).flatMapIterable(Page::tags)
                .collect(Collectors.groupingBy(t -> t, TreeMap::new, Collectors.counting()))
                .flatMapMany(byTag -> Flux.fromIterable(byTag.entrySet()))
                .map(e -> new TagCount(e.getKey(), e.getValue()))
                .sort(Comparator.comparingLong(TagCount::pages).reversed().thenComparing(TagCount::tag));
    }

    public Mono<Page> page(String id) {
        return pages.findById(id).switchIfEmpty(Mono.error(new NotFoundException("Page", id)));
    }

    /**
     * What a reader sees: published content only, and the visit is counted. An address the page used to
     * have opens it too; the answer carries the page's address today, so the reader can move on to it.
     */
    public Mono<ReaderPage> read(String spaceSlug, String pageSlug) {
        return space(spaceSlug).flatMap(s -> pages.findBySpaceIdAndSlug(s.id(), pageSlug)
                .filter(Page::isPublished)
                .switchIfEmpty(Mono.defer(() -> pageAddresses.findBySpaceIdAndSlug(s.id(), pageSlug).next()
                        .flatMap(a -> pages.findById(a.pageId())).filter(Page::isPublished)))
                .switchIfEmpty(Mono.error(new NotFoundException("Page", spaceSlug + "/" + pageSlug)))
                // count the visit with an atomic increment: saving the whole page here could overwrite
                // a draft an author saved a moment ago
                .flatMap(p -> mongo.updateFirst(Query.query(Criteria.where("_id").is(p.id())),
                        new Update().inc("views", 1), Page.class).thenReturn(p))
                .flatMap(p -> readerPage(p, p.published())));
    }

    private Mono<ReaderPage> readerPage(Page p, PageContent content) {
        return spaces.findById(p.spaceId())
                .switchIfEmpty(Mono.error(new NotFoundException("Space", p.spaceId())))
                .flatMap(s -> sharedIn(content).map(blocks -> new ReaderPage(s, PageSummary.of(p), content, blocks)));
    }

    /** The shared blocks a page shows, by id, so a reader gets the whole page in one answer. */
    private Mono<Map<String, Block>> sharedIn(PageContent c) {
        List<String> ids = c.blocks().stream().map(ContentService::sharedId).filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) return Mono.just(Map.of());
        return shared.findAllById(ids).collectMap(SharedBlock::id, SharedBlock::block);
    }

    /** The shared block a block stands for, or null for an ordinary block. */
    static String sharedId(Block b) {
        if (!"shared".equals(b.type()) || b.options() == null) return null;
        Object id = b.options().get("sharedId");
        return id == null ? null : String.valueOf(id);
    }

    public Mono<Page> create(CreatePage req) {
        Mono<PageContent> start = req.fromPageId() == null || req.fromPageId().isBlank()
                ? Mono.just(new PageContent(null, req.summary(), List.of(), List.of(
                        new Block(newId(), "prose", null, "", null, null, null))))
                : page(req.fromPageId()).map(t -> copyOf(t.visible()));
        return start.flatMap(c -> {
            String title = req.title() != null && !req.title().isBlank() ? req.title().trim()
                    : c.title() != null && !c.title().isBlank() ? c.title() : "Untitled page";
            PageContent draft = new PageContent(title, req.summary() != null ? req.summary() : c.summary(), c.variables(), c.blocks());
            return space(req.spaceId()).flatMap(s -> uniqueSlug(s.id(), Slugs.of(title), null).flatMap(slug ->
                    // a new page belongs to the team that owns the product, until someone says otherwise
                    pages.save(new Page(null, s.id(), slug, req.section(), 100, s.owner(), null, draft, null, 0,
                            Instant.now(), null, 0, List.of()))));
        });
    }

    /** Every published page can be a starting point. Capabilities are read from its blocks, never hard coded. */
    public Flux<ContentDtos.Template> templates() {
        return spaces.findAll().collectMap(Space::id).flatMapMany(byId -> pages.findAll()
                .filter(Page::isPublished)
                .sort(PAGE_ORDER)
                .map(p -> {
                    Space s = byId.get(p.spaceId());
                    PageContent c = p.published();
                    return new ContentDtos.Template(p.id(), c.title(), c.summary(), s == null ? "" : s.name(),
                            s == null ? null : s.icon(), capabilities(c), c.blocks().size());
                }));
    }

    static List<String> capabilities(PageContent c) {
        java.util.LinkedHashSet<String> out = new java.util.LinkedHashSet<>();
        for (Block b : c.blocks()) {
            String md = b.markdown() == null ? "" : b.markdown();
            if ("html".equals(b.type())) {
                out.add("Custom HTML");
                if (md.contains("portal.get(")) out.add("Live data");
                continue;
            }
            if (md.contains("![")) out.add("Screenshots");
            if (md.startsWith("## ") || md.contains("\n## ") || md.startsWith("1. ") || md.contains("\n1. ")) out.add("Steps");
            if ("terminal".equals(b.type())) { out.add("Terminal playground"); continue; }
            if ("apicall".equals(b.type())) { out.add("Try-it API calls"); continue; }
            if (b.query() != null) out.add("Live data");
            switch (b.type()) {
                case "status" -> out.add("Status grid");
                case "table" -> out.add("Table");
                case "chart" -> out.add("Chart");
                case "timeline" -> out.add("Timeline");
                case "stat" -> out.add("Numbers");
                case "callout" -> out.add("Callouts");
                case "code" -> out.add("Code");
                case "diagram" -> out.add("Diagrams");
                case "apiref" -> out.add("API reference");
                case "keyvalue" -> out.add("Details");
                default -> { }
            }
        }
        if (!c.variables().isEmpty()) out.add("Reader inputs");
        return List.copyOf(out);
    }

    private static PageContent copyOf(PageContent c) {
        List<Block> blocks = c.blocks().stream()
                .map(b -> new Block(newId(), b.type(), b.title(), b.markdown(), b.query(), b.transform(), b.options()))
                .toList();
        return new PageContent(c.title(), c.summary(), c.variables(), blocks);
    }

    public Mono<Page> saveDraft(String id, SaveDraft req) {
        return page(id).flatMap(p -> {
            PageContent content = normalize(req.content() == null ? p.draft() : req.content());
            String wanted = req.slug() != null && !req.slug().isBlank() ? Slugs.of(req.slug())
                    : followsTitle(p) ? Slugs.of(content.title()) : p.slug();
            return uniqueSlug(p.spaceId(), wanted, p.id()).flatMap(slug -> rememberAddress(p, p.spaceId(), slug)
                    .then(pages.save(p.withDraft(content,
                            req.section() == null ? p.section() : req.section(), req.order(),
                            req.owner() == null ? p.owner() : req.owner(),
                            req.reviewBy() == null ? p.reviewBy() : req.reviewBy(), slug,
                            req.tags() == null ? null : Tags.clean(req.tags())))));
        });
    }

    /**
     * Before a published page takes a new address, the old one is kept: a reader who holds the old link
     * is sent on to the page. An address the page comes back to is simply its own again.
     */
    private Mono<Void> rememberAddress(Page p, String spaceId, String slug) {
        boolean stays = p.spaceId().equals(spaceId) && p.slug().equals(slug);
        Mono<Void> keep = stays || !p.isPublished() ? Mono.empty()
                : pageAddresses.deleteBySpaceIdAndSlug(p.spaceId(), p.slug())
                        .then(pageAddresses.save(new PageAddress(null, p.spaceId(), p.slug(), p.id(), Instant.now())))
                        .then();
        return keep.then(pageAddresses.findBySpaceIdAndSlug(spaceId, slug).filter(a -> p.id().equals(a.pageId()))
                .concatMap(pageAddresses::delete).then());
    }

    /** The addresses that still open a page besides its own, the newest first. */
    public Flux<OldLink> addresses(String pageId) {
        return spaces.findAll().collectMap(Space::id).flatMapMany(byId -> pageAddresses.findByPageId(pageId)
                .filter(a -> byId.containsKey(a.spaceId()))
                .sort(Comparator.comparing(PageAddress::since).reversed())
                .map(a -> new OldLink(byId.get(a.spaceId()).slug(), a.slug(), a.since())));
    }

    /**
     * Moves a page to another product. Its history, owner and tags go with it, and the address it had
     * keeps opening it.
     */
    public Mono<Page> move(String id, String toSpace) {
        if (toSpace == null || toSpace.isBlank())
            return Mono.error(new IllegalArgumentException("Choose the product to move the page to"));
        return page(id).flatMap(p -> space(toSpace).flatMap(target -> {
            if (target.id().equals(p.spaceId())) return Mono.just(p);
            return pages.findBySpaceId(target.id()).collectList().flatMap(there -> {
                String slug = unique(p.slug(), there.stream().map(Page::slug).toList());
                // the section comes along only when the new product has it too
                String section = there.stream().anyMatch(o -> o.section() != null && o.section().equals(p.section()))
                        ? p.section() : null;
                return rememberAddress(p, target.id(), slug)
                        .then(clearLanding(p.id()))
                        .then(pages.save(p.movedTo(target.id(), slug, section)));
            });
        }));
    }

    /**
     * Until a page is first published its address follows its title, so "Untitled page" never ends up
     * in a link. Once readers may have the link, or the author has set the address by hand, it stays.
     */
    static boolean followsTitle(Page p) {
        if (p.isPublished() || p.slug() == null) return false;
        String auto = Slugs.of(p.draft() == null ? null : p.draft().title());
        return p.slug().equals(auto) || p.slug().matches(java.util.regex.Pattern.quote(auto) + "-\\d+");
    }

    public Mono<Page> publish(String id, String note) {
        return page(id).flatMap(p -> pages.save(p.publish()))
                .flatMap(p -> versions.save(new PageVersion(null, p.id(), p.version(), p.published(),
                        note == null || note.isBlank() ? "Published" : note.trim(), p.publishedAt())).thenReturn(p))
                .doOnNext(p -> events.publishEvent(new PagePublished(p.id())));
    }

    /** A page's history, the newest first, without the content of each version. */
    public Flux<VersionInfo> versions(String pageId) {
        return versions.findByPageId(pageId).sort(Comparator.comparingInt(PageVersion::version).reversed())
                .map(VersionInfo::of);
    }

    /** One version as it was published. */
    public Mono<PageVersion> version(String pageId, int version) {
        return versions.findByPageIdAndVersion(pageId, version).next()
                .switchIfEmpty(Mono.error(new NotFoundException("Version " + version + " of page", pageId)));
    }

    /** Puts an earlier version back in the draft. Readers see it only once the author publishes. */
    public Mono<Page> restore(String pageId, int version) {
        return page(pageId).flatMap(p -> version(pageId, version).flatMap(v -> pages.save(
                p.withDraft(v.content(), p.section(), null, p.owner(), p.reviewBy(), p.slug(), null))));
    }

    // ---- preview links --------------------------------------------------------------------------

    private static final SecureRandom RANDOM = new SecureRandom();

    /** The page's preview link. The first ask makes it; later asks return the same one. */
    public Mono<PreviewLink> sharePreview(String pageId) {
        return page(pageId).flatMap(p -> previews.findByPageId(p.id()).next()
                .switchIfEmpty(Mono.defer(() -> previews.save(new PreviewLink(newToken(), p.id(), Instant.now())))));
    }

    /** The page's preview link, if it has one. */
    public Mono<PreviewLink> previewLink(String pageId) {
        return previews.findByPageId(pageId).next();
    }

    public Mono<Void> stopPreview(String pageId) {
        return previews.deleteByPageId(pageId);
    }

    /** What the holder of a preview link sees: the draft as it is right now. The visit is not counted. */
    public Mono<ReaderPage> preview(String token) {
        return previews.findById(token)
                .flatMap(link -> pages.findById(link.pageId()))
                .switchIfEmpty(Mono.error(new NotFoundException("Preview", "the link was switched off")))
                .flatMap(p -> readerPage(p, p.draft()));
    }

    static String newToken() {
        byte[] bytes = new byte[18];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Deletes the page and everything kept about it: versions, feedback, old addresses, its preview link and freshness checks. */
    public Mono<Void> deletePage(String id) {
        return pages.deleteById(id)
                .then(versions.deleteByPageId(id))
                .then(feedback.deleteByPageId(id))
                .then(pageAddresses.deleteByPageId(id))
                .then(previews.deleteByPageId(id))
                .then(clearLanding(id))
                .doOnSuccess(v -> events.publishEvent(new ContentDtos.PageDeleted(id)));
    }

    /** A product whose front page this was goes back to its list of pages. */
    private Mono<Void> clearLanding(String pageId) {
        return spaces.findAll().filter(s -> pageId.equals(s.landingPageId()))
                .concatMap(s -> spaces.save(new Space(s.id(), s.slug(), s.name(), s.tagline(), s.icon(),
                        s.accent(), s.order(), null, s.kind(), s.owner())))
                .then();
    }

    public Mono<Feedback> addFeedback(String pageId, boolean helpful, String comment) {
        return page(pageId).flatMap(p -> feedback.save(new Feedback(null, p.id(), helpful,
                comment == null || comment.isBlank() ? null : comment.trim(), Instant.now())));
    }

    public Flux<Feedback> feedback(String pageId) {
        return feedback.findByPageId(pageId);
    }

    // ---- search ---------------------------------------------------------------------------------

    /** Products and published pages that match every word of the query, best match first. */
    public Flux<SearchHit> search(String q) {
        List<String> terms = Search.terms(q);
        if (terms.isEmpty()) return Flux.empty();
        record Scored(int score, SearchHit hit) {}
        return Mono.zip(spaces.findAll().collectMap(Space::id),
                shared.findAll().collectMap(SharedBlock::id, SharedBlock::block)).flatMapMany(both -> {
            Map<String, Space> byId = both.getT1();
            Map<String, Block> sharedBlocks = both.getT2();
            Flux<Scored> spaceHits = Flux.fromIterable(byId.values())
                    .map(s -> new Scored(Search.score(terms, s.name(), s.tagline(), s.owner(), null),
                            new SearchHit("space", s.id(), s.name(), s.tagline(), s.slug(), null, null)))
                    // a product outranks its own pages when both match equally
                    .map(x -> x.score() > 0 ? new Scored(x.score() + 2, x.hit()) : x);
            Flux<Scored> pageHits = pages.findAll()
                    .filter(Page::isPublished)
                    .filter(p -> byId.containsKey(p.spaceId()))
                    .map(p -> {
                        Space s = byId.get(p.spaceId());
                        PageContent c = p.published();
                        String body = blockText(c, sharedBlocks);
                        String labels = s.name() + " " + (p.section() == null ? "" : p.section()) + " "
                                + (p.owner() == null ? "" : p.owner()) + " " + String.join(" ", p.tags());
                        int score = Search.score(terms, c.title(), c.summary(), labels, body);
                        boolean inHead = Search.score(terms, c.title(), c.summary(), labels, null) > 0;
                        return new Scored(score, new SearchHit("page", p.id(), c.title(),
                                s.name() + (p.section() == null ? "" : " · " + p.section()), s.slug(), p.slug(),
                                score > 0 && !inHead ? Search.snippet(terms, body) : null));
                    });
            return Flux.concat(spaceHits, pageHits)
                    .filter(x -> x.score() > 0)
                    .sort(Comparator.comparingInt(Scored::score).reversed())
                    .take(30)
                    .map(Scored::hit);
        });
    }

    // ---- helpers --------------------------------------------------------------------------------

    /** Every word on the page, for search. A shared block counts on each page that shows it. */
    static String blockText(PageContent c, Map<String, Block> sharedBlocks) {
        StringBuilder sb = new StringBuilder();
        for (Block own : c.blocks()) {
            Block b = sharedId(own) == null ? own : sharedBlocks.get(sharedId(own));
            if (b == null) continue;
            if (b.title() != null) sb.append(b.title()).append(' ');
            if (b.markdown() != null) sb.append("html".equals(b.type()) ? htmlText(b.markdown()) : b.markdown()).append(' ');
            sb.append(typedTable(b));
        }
        return sb.toString();
    }

    /** The words of a table someone typed (a table block with its own rows), so search finds them. */
    static String typedTable(Block b) {
        if (b.query() != null || b.options() == null || !(b.options().get("rows") instanceof List<?> rows)) return "";
        StringBuilder sb = new StringBuilder();
        if (b.options().get("columns") instanceof List<?> cols)
            for (Object c : cols) if (c instanceof Map<?, ?> m && m.get("label") != null) sb.append(m.get("label")).append(' ');
        for (Object row : rows)
            if (row instanceof Map<?, ?> m) m.values().forEach(v -> { if (v != null) sb.append(v).append(' '); });
        return sb.toString();
    }

    /** The words in an HTML block, for search: no scripts, styles or tags, and no text of a drawing. */
    static String htmlText(String html) {
        return html.replaceAll("(?is)<(script|style)[^>]*>.*?</\\1>", " ")
                .replaceAll("(?is)<pre[^>]*\\bmermaid\\b[^>]*>.*?</pre>", " ")
                .replaceAll("(?s)<[^>]+>", " ")
                .replaceAll("\\s+", " ");
    }

    private static PageContent normalize(PageContent c) {
        List<Block> blocks = new ArrayList<>();
        for (Block b : c.blocks()) {
            if (b == null) continue;
            String type = b.type() == null || b.type().isBlank() ? "prose" : b.type().trim();
            blocks.add(new Block(b.id() == null || b.id().isBlank() ? newId() : b.id(), type, b.title(),
                    b.markdown(), b.query(), b.transform(), b.options()));
        }
        String title = c.title() == null || c.title().isBlank() ? "Untitled page" : c.title().trim();
        return new PageContent(title, c.summary(), c.variables(), blocks);
    }

    private Mono<String> uniqueSlug(String spaceId, String base, String selfId) {
        return pages.findBySpaceId(spaceId)
                .filter(p -> !p.id().equals(selfId))
                .map(Page::slug)
                .collectList()
                .map(taken -> unique(base, taken));
    }

    static String unique(String base, List<String> taken) {
        String slug = base;
        for (int i = 2; taken.contains(slug); i++) slug = base + "-" + i;
        return slug;
    }

    static String newId() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
