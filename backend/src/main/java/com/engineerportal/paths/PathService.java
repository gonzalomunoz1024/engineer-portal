package com.engineerportal.paths;

import com.engineerportal.common.NotFoundException;
import com.engineerportal.common.Slugs;
import com.engineerportal.content.Block;
import com.engineerportal.content.ContentDtos.PageDeleted;
import com.engineerportal.content.Page;
import com.engineerportal.content.PageContent;
import com.engineerportal.content.PageRepository;
import com.engineerportal.content.Space;
import com.engineerportal.content.SpaceRepository;
import com.engineerportal.paths.LearningPath.Step;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@Service
public class PathService {

    /** A path as a reader meets it: each step with the page's title, where it lives and how long it takes. */
    public record PathView(String id, String slug, String title, String summary, List<StepView> steps, int minutes,
                           Instant updatedAt) {}

    /** @param published false while the page is a draft: readers cannot open the step yet */
    public record StepView(String pageId, String title, String summary, String spaceName, String spaceSlug,
                           String slug, String note, int minutes, boolean published) {}

    public record SavePath(String title, String summary, List<Step> steps) {}

    static final int WORDS_PER_MINUTE = 200;

    private final PathRepository paths;
    private final PageRepository pages;
    private final SpaceRepository spaces;

    public PathService(PathRepository paths, PageRepository pages, SpaceRepository spaces) {
        this.paths = paths;
        this.pages = pages;
        this.spaces = spaces;
    }

    public Flux<PathView> all() {
        return lookups().flatMapMany(l -> paths.findAll()
                .sort(Comparator.comparing((LearningPath p) -> p.title().toLowerCase(Locale.ROOT)))
                .map(p -> view(p, l)));
    }

    public Mono<PathView> get(String slugOrId) {
        return lookups().flatMap(l -> find(slugOrId).map(p -> view(p, l)));
    }

    public Mono<PathView> create(SavePath req) {
        if (req.title() == null || req.title().isBlank())
            return Mono.error(new IllegalArgumentException("Give the path a name, such as \"Your first week\""));
        return paths.findAll().map(LearningPath::slug).collectList().flatMap(taken -> lookups().flatMap(l -> {
            String base = Slugs.of(req.title());
            String slug = base;
            for (int i = 2; taken.contains(slug); i++) slug = base + "-" + i;
            return paths.save(new LearningPath(null, slug, req.title().trim(), clean(req.summary()),
                    steps(req.steps(), l.pages()), Instant.now())).map(p -> view(p, l));
        }));
    }

    public Mono<PathView> update(String id, SavePath req) {
        if (req.title() == null || req.title().isBlank())
            return Mono.error(new IllegalArgumentException("A path needs a name"));
        return lookups().flatMap(l -> find(id).flatMap(old -> paths.save(new LearningPath(old.id(), old.slug(),
                req.title().trim(), clean(req.summary()), steps(req.steps(), l.pages()), Instant.now())))
                .map(p -> view(p, l)));
    }

    public Mono<Void> delete(String id) {
        return paths.deleteById(id);
    }

    /** A deleted page leaves every path it was a step of. */
    @EventListener
    public void onPageDeleted(PageDeleted event) {
        paths.findAll()
                .filter(p -> p.steps().stream().anyMatch(s -> event.pageId().equals(s.pageId())))
                .concatMap(p -> paths.save(new LearningPath(p.id(), p.slug(), p.title(), p.summary(),
                        p.steps().stream().filter(s -> !event.pageId().equals(s.pageId())).toList(), p.updatedAt())))
                .subscribe();
    }

    private Mono<LearningPath> find(String slugOrId) {
        return paths.findBySlug(slugOrId)
                .switchIfEmpty(Mono.defer(() -> paths.findById(slugOrId)))
                .switchIfEmpty(Mono.error(new NotFoundException("Path", slugOrId)));
    }

    private record Lookups(Map<String, Page> pages, Map<String, Space> spaces) {}

    private Mono<Lookups> lookups() {
        return Mono.zip(pages.findAll().collectMap(Page::id), spaces.findAll().collectMap(Space::id))
                .map(t -> new Lookups(t.getT1(), t.getT2()));
    }

    /** The steps as stored: pages that exist, each once, in the order given. */
    static List<Step> steps(List<Step> given, Map<String, Page> pages) {
        List<Step> out = new ArrayList<>();
        if (given == null) return out;
        for (Step s : given) {
            if (s == null || s.pageId() == null || !pages.containsKey(s.pageId())) continue;
            if (out.stream().anyMatch(o -> o.pageId().equals(s.pageId()))) continue;
            out.add(new Step(s.pageId(), clean(s.note())));
        }
        return out;
    }

    private static String clean(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static PathView view(LearningPath p, Lookups l) {
        List<StepView> steps = new ArrayList<>();
        for (Step s : p.steps()) {
            Page page = l.pages().get(s.pageId());
            Space space = page == null ? null : l.spaces().get(page.spaceId());
            if (page == null || space == null) continue;
            PageContent c = page.visible();
            steps.add(new StepView(page.id(), c.title(), c.summary(), space.name(), space.slug(), page.slug(),
                    s.note(), minutes(c), page.isPublished()));
        }
        int total = steps.stream().filter(StepView::published).mapToInt(StepView::minutes).sum();
        return new PathView(p.id(), p.slug(), p.title(), p.summary(), steps, total, p.updatedAt());
    }

    /** Roughly how long a page takes to read: its words at an easy pace, and never less than a minute. */
    static int minutes(PageContent c) {
        int words = 0;
        for (Block b : c.blocks()) {
            if (b.markdown() == null || "html".equals(b.type()) || "diagram".equals(b.type())) continue;
            String text = b.markdown().replaceAll("!\\[[^\\]]*]\\([^)]*\\)", " ").replaceAll("[#>*_`|\\-]+", " ").trim();
            if (!text.isEmpty()) words += text.split("\\s+").length;
        }
        return Math.max(1, Math.round(words / (float) WORDS_PER_MINUTE));
    }
}
