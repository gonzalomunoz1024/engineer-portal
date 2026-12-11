package com.engineerportal.content;

import com.engineerportal.common.NotFoundException;
import com.engineerportal.common.Slugs;
import com.engineerportal.content.ContentDtos.CreatePage;
import com.engineerportal.content.ContentDtos.PageSummary;
import com.engineerportal.content.ContentDtos.ReaderPage;
import com.engineerportal.content.ContentDtos.SaveDraft;
import com.engineerportal.content.ContentDtos.SearchHit;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
    private final ApplicationEventPublisher events;
    private final ReactiveMongoTemplate mongo;

    public ContentService(SpaceRepository spaces, PageRepository pages, PageVersionRepository versions,
                          FeedbackRepository feedback, ApplicationEventPublisher events, ReactiveMongoTemplate mongo) {
        this.spaces = spaces;
        this.pages = pages;
        this.versions = versions;
        this.feedback = feedback;
        this.events = events;
        this.mongo = mongo;
    }

    // ---- spaces ---------------------------------------------------------------------------------

    public Flux<Space> spaces() {
        return spaces.findAll().sort(Comparator.comparingInt(Space::order).thenComparing(Space::name));
    }

    public Mono<Space> space(String slugOrId) {
        return spaces.findBySlug(slugOrId)
                .switchIfEmpty(spaces.findById(slugOrId))
                .switchIfEmpty(Mono.error(new NotFoundException("Space", slugOrId)));
    }

    public Mono<Space> saveSpace(Space s) {
        if (s.name() == null || s.name().isBlank()) return Mono.error(new IllegalArgumentException("A product needs a name"));
        String wanted = s.slug() == null || s.slug().isBlank() ? Slugs.of(s.name()) : Slugs.of(s.slug());
        // two products may share a name, never an address
        return spaces.findAll().filter(o -> !o.id().equals(s.id())).map(Space::slug).collectList()
                .map(taken -> unique(wanted, taken))
                .flatMap(slug -> spaces.save(new Space(s.id(), slug, s.name().trim(), s.tagline(), s.icon(),
                        s.accent() == null ? "blue" : s.accent(), s.order(), s.landingPageId(),
                        "product", s.owner() == null || s.owner().isBlank() ? null : s.owner().trim())));
    }

    public Mono<Void> deleteSpace(String id) {
        return pages.findBySpaceId(id).concatMap(p -> deletePage(p.id())).then(spaces.deleteById(id));
    }

    // ---- pages ----------------------------------------------------------------------------------

    public Flux<PageSummary> pagesIn(String spaceSlugOrId) {
        return space(spaceSlugOrId).flatMapMany(s -> pages.findBySpaceId(s.id())).sort(PAGE_ORDER).map(PageSummary::of);
    }

    public Flux<PageSummary> allPages() {
        return pages.findAll().map(PageSummary::of);
    }

    public Mono<Page> page(String id) {
        return pages.findById(id).switchIfEmpty(Mono.error(new NotFoundException("Page", id)));
    }

    /** What a reader sees: published content only, and the visit is counted. */
    public Mono<ReaderPage> read(String spaceSlug, String pageSlug) {
        return space(spaceSlug).flatMap(s -> pages.findBySpaceIdAndSlug(s.id(), pageSlug)
                .filter(Page::isPublished)
                .switchIfEmpty(Mono.error(new NotFoundException("Page", spaceSlug + "/" + pageSlug)))
                // count the visit with an atomic increment: saving the whole page here could overwrite
                // a draft an author saved a moment ago
                .flatMap(p -> mongo.updateFirst(Query.query(Criteria.where("_id").is(p.id())),
                        new Update().inc("views", 1), Page.class).thenReturn(p))
                .map(p -> new ReaderPage(s, PageSummary.of(p), p.published())));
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
                            Instant.now(), null, 0))));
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
            return uniqueSlug(p.spaceId(), wanted, p.id()).flatMap(slug -> pages.save(p.withDraft(content,
                    req.section() == null ? p.section() : req.section(), req.order(),
                    req.owner() == null ? p.owner() : req.owner(),
                    req.reviewBy() == null ? p.reviewBy() : req.reviewBy(), slug)));
        });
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

    public Flux<PageVersion> versions(String pageId) {
        return versions.findByPageId(pageId).sort(Comparator.comparingInt(PageVersion::version).reversed());
    }

    /** Deletes the page and everything kept about it: versions, feedback and freshness checks. */
    public Mono<Void> deletePage(String id) {
        return pages.deleteById(id)
                .then(versions.deleteByPageId(id))
                .then(feedback.deleteByPageId(id))
                .then(spaces.findAll().filter(s -> id.equals(s.landingPageId()))
                        .concatMap(s -> spaces.save(new Space(s.id(), s.slug(), s.name(), s.tagline(), s.icon(),
                                s.accent(), s.order(), null, s.kind(), s.owner())))
                        .then())
                .doOnSuccess(v -> events.publishEvent(new ContentDtos.PageDeleted(id)));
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
        return spaces.findAll().collectMap(Space::id).flatMapMany(byId -> {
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
                        String body = blockText(c);
                        String labels = s.name() + " " + (p.section() == null ? "" : p.section()) + " "
                                + (p.owner() == null ? "" : p.owner());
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

    private static String blockText(PageContent c) {
        StringBuilder sb = new StringBuilder();
        for (Block b : c.blocks()) {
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

    /** The words in an HTML block, for search: no scripts, styles or tags. */
    static String htmlText(String html) {
        return html.replaceAll("(?is)<(script|style)[^>]*>.*?</\\1>", " ")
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
