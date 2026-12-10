package com.engineerportal.demo;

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
    private final JsonMapper json;

    public DemoSeeder(PortalProperties props, SpaceRepository spaces, ConnectionRepository connections,
                      ContentService content, JsonMapper json) {
        this.props = props;
        this.spaces = spaces;
        this.connections = connections;
        this.content = content;
        this.json = json;
    }

    record SeedPage(String slug, Boolean landing, String section, Integer order, String owner, LocalDate reviewBy,
                    PageContent content) {}

    record SeedSpace(String slug, String name, String tagline, String icon, String accent, Integer order,
                     String kind, String owner, List<SeedPage> pages) {}

    record Seed(List<Connection> connections, List<SeedSpace> spaces) {}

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
        return conns.then(Flux.fromIterable(seed.spaces()).concatMap(this::loadSpace).count());
    }

    private Mono<Space> loadSpace(SeedSpace s) {
        return content.saveSpace(new Space(null, s.slug(), s.name(), s.tagline(), s.icon(), s.accent(), s.order() == null ? 99 : s.order(), null, s.kind(), s.owner()))
                .flatMap(space -> Flux.fromIterable(s.pages() == null ? List.<SeedPage>of() : s.pages())
                        .concatMap(p -> content.create(new CreatePage(space.id(), p.content().title(), p.section(), null, null))
                                .flatMap(created -> content.saveDraft(created.id(), new SaveDraft(p.content(),
                                        p.section(), p.order(), p.owner(), p.reviewBy(), p.slug())))
                                .flatMap(saved -> content.publish(saved.id(), "Sample content"))
                                .map(published -> Map.entry(Boolean.TRUE.equals(p.landing()), published.id())))
                        .collectList()
                        .flatMap(all -> Mono.justOrEmpty(all.stream().filter(Map.Entry::getKey).findFirst()))
                        .flatMap(landing -> content.saveSpace(new Space(space.id(), space.slug(), space.name(),
                                space.tagline(), space.icon(), space.accent(), space.order(), landing.getValue(), space.kind(), space.owner())))
                        .defaultIfEmpty(space));
    }
}
