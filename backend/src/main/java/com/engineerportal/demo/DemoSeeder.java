package com.engineerportal.demo;

import com.engineerportal.content.PageRepository;
import com.engineerportal.content.SharedBlock;
import com.engineerportal.content.SharedBlockRepository;
import com.engineerportal.glossary.GlossaryService;
import com.engineerportal.glossary.Term;
import com.engineerportal.paths.LearningPath;
import com.engineerportal.paths.PathService;
import com.engineerportal.config.PortalProperties;
import com.engineerportal.connections.Connection;
import com.engineerportal.connections.ConnectionRepository;
import com.engineerportal.content.ContentDtos.CreatePage;
import com.engineerportal.content.ContentDtos.SaveDraft;
import com.engineerportal.content.ContentService;
import com.engineerportal.content.PageContent;
import com.engineerportal.content.Space;
import com.engineerportal.content.SpaceRepository;
import java.io.InputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

/**
 * Loads sample content (resources/seed/demo-content.json) into an empty database when
 * portal.seed.demo=true. The sample is ordinary data: once loaded, every space and page is
 * edited or deleted in the UI like any other.
 */
@Component
public class DemoSeeder {

    private static final Logger log = LoggerFactory.getLogger(DemoSeeder.class);

    private final PortalProperties props;
    private final SpaceRepository spaces;
    private final ConnectionRepository connections;
    private final ContentService content;
    private final PageRepository pages;
    private final SharedBlockRepository shared;
    private final GlossaryService glossary;
    private final PathService paths;
    private final JsonMapper json;

    public DemoSeeder(PortalProperties props, SpaceRepository spaces, ConnectionRepository connections,
                      ContentService content, PageRepository pages, SharedBlockRepository shared,
                      GlossaryService glossary, PathService paths, JsonMapper json) {
        this.props = props;
        this.spaces = spaces;
        this.connections = connections;
        this.content = content;
        this.pages = pages;
        this.shared = shared;
        this.glossary = glossary;
        this.paths = paths;
        this.json = json;
    }

    record SeedPage(String slug, Boolean landing, String section, Integer order, String owner, LocalDate reviewBy,
                    List<String> tags, PageContent content) {}

    /** @param page the step's page as product/page, the way its address reads */
    record SeedStep(String page, String note) {}

    record SeedPath(String title, String summary, List<SeedStep> steps) {}

    record SeedSpace(String slug, String name, String tagline, String icon, String accent, Integer order,
                     String kind, String owner, List<SeedPage> pages) {}

    record Seed(List<Connection> connections, List<SharedBlock> shared, List<SeedSpace> spaces, List<Term> glossary,
                List<SeedPath> paths) {}

    @EventListener(ApplicationReadyEvent.class)
    public void seed() {
        if (props.seed() == null || !props.seed().demo()) return;
        spaces.count().flatMap(n -> n > 0 ? Mono.<Long>empty() : load()).subscribe(
                n -> log.info("Loaded demo content: {} spaces", n),
                e -> log.error("Demo seed failed", e));
    }

    private Mono<Long> load() {
        Seed seed;
        try (InputStream in = new ClassPathResource("seed/demo-content.json").getInputStream()) {
            seed = json.readValue(in, Seed.class);
        } catch (Exception e) {
            return Mono.error(e);
        }
        String self = props.publicUrl().replaceAll("/+$", "");
        Flux<Connection> conns = Flux.fromIterable(seed.connections()).flatMap(c -> connections.save(new Connection(
                c.id(), c.name(), c.description(), c.baseUrl().replace("{{self}}", self), c.headers(), c.secretEnv(),
                c.authHeader(), c.authScheme(), c.openApiPath(), Instant.now())));
        // shared blocks first: the sample pages point at them by id
        Flux<SharedBlock> blocks = Flux.fromIterable(orEmpty(seed.shared()))
                .concatMap(b -> shared.save(new SharedBlock(b.id(), b.name(), b.block(), Instant.now())));
        Flux<Term> terms = Flux.fromIterable(orEmpty(seed.glossary())).concatMap(t -> glossary.save(null, t));
        Flux<PathService.PathView> journeys = Flux.fromIterable(orEmpty(seed.paths())).concatMap(this::loadPath);
        return conns.then(blocks.then())
                .then(Flux.fromIterable(seed.spaces()).concatMap(this::loadSpace).count())
                .flatMap(n -> terms.then(journeys.then()).thenReturn(n));
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }

    private Mono<PathService.PathView> loadPath(SeedPath p) {
        return Flux.fromIterable(orEmpty(p.steps()))
                .concatMap(step -> {
                    String[] at = step.page().split("/", 2);
                    return spaces.findBySlug(at[0]).flatMap(s -> pages.findBySpaceIdAndSlug(s.id(), at[1]))
                            .map(page -> new LearningPath.Step(page.id(), step.note()));
                })
                .collectList()
                .flatMap(steps -> paths.create(new PathService.SavePath(p.title(), p.summary(), steps)));
    }

    private Mono<Space> loadSpace(SeedSpace s) {
        return content.saveSpace(new Space(null, s.slug(), s.name(), s.tagline(), s.icon(), s.accent(), s.order() == null ? 99 : s.order(), null, s.kind(), s.owner()))
                .flatMap(space -> Flux.fromIterable(s.pages() == null ? List.<SeedPage>of() : s.pages())
                        .concatMap(p -> content.create(new CreatePage(space.id(), p.content().title(), p.section(), null, null))
                                .flatMap(created -> content.saveDraft(created.id(), new SaveDraft(p.content(),
                                        p.section(), p.order(), p.owner(), p.reviewBy(), p.slug(), p.tags())))
                                .flatMap(saved -> content.publish(saved.id(), "Sample content"))
                                .map(published -> Map.entry(Boolean.TRUE.equals(p.landing()), published.id())))
                        .collectList()
                        .flatMap(all -> Mono.justOrEmpty(all.stream().filter(Map.Entry::getKey).findFirst()))
                        .flatMap(landing -> content.saveSpace(new Space(space.id(), space.slug(), space.name(),
                                space.tagline(), space.icon(), space.accent(), space.order(), landing.getValue(), space.kind(), space.owner())))
                        .defaultIfEmpty(space));
    }
}
