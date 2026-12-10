package com.engineerportal.freshness;

import com.dashjoin.jsonata.Jsonata;
import com.engineerportal.config.PortalProperties;
import com.engineerportal.content.Block;
import com.engineerportal.content.Feedback;
import com.engineerportal.content.FeedbackRepository;
import com.engineerportal.content.Page;
import com.engineerportal.content.PagePublished;
import com.engineerportal.content.PageRepository;
import com.engineerportal.content.Space;
import com.engineerportal.content.SpaceRepository;
import com.engineerportal.content.Variable;
import com.engineerportal.invoke.InvokeRequest;
import com.engineerportal.invoke.InvokeService;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

/**
 * Feature 2, the freshness guardian. On every publish it records the shape of each live block's
 * response. On a schedule it calls the same APIs again, runs the same JSONata transforms the
 * browser runs, and checks every bound field. Drift becomes a visible, specific issue instead of
 * a page that silently shows the wrong thing.
 */
@Service
public class FreshnessService {

    private static final Logger log = LoggerFactory.getLogger(FreshnessService.class);
    private static final Pattern DATA_TOKEN = Pattern.compile("\\{\\{\\s*data\\.([^}\\s]+)\\s*}}");

    private final PageRepository pages;
    private final SpaceRepository spaces;
    private final FeedbackRepository feedback;
    private final BlockCheckRepository checks;
    private final InvokeService invoke;
    private final PortalProperties.Freshness settings;

    public FreshnessService(PageRepository pages, SpaceRepository spaces, FeedbackRepository feedback,
                            BlockCheckRepository checks, InvokeService invoke, PortalProperties props) {
        this.pages = pages;
        this.spaces = spaces;
        this.feedback = feedback;
        this.checks = checks;
        this.invoke = invoke;
        this.settings = props.freshness();
    }

    // ---- triggers -------------------------------------------------------------------------------

    @Scheduled(fixedDelayString = "${portal.freshness.interval}", initialDelayString = "PT20S")
    public void scheduled() {
        if (!settings.enabled()) return;
        checkAll().count().subscribe(n -> log.info("Freshness guardian checked {} pages", n),
                e -> log.warn("Freshness run failed: {}", e.toString()));
    }

    /** A publish resets the baseline: the page as published is, by definition, correct. */
    @EventListener
    public void onPublished(PagePublished event) {
        checks.deleteByPageId(event.pageId())
                .then(pages.findById(event.pageId()))
                .flatMap(this::checkPage)
                .subscribe(f -> { }, e -> log.warn("Baseline for {} failed: {}", event.pageId(), e.toString()));
    }

    /** A deleted page takes its checks with it. */
    @EventListener
    public void onDeleted(com.engineerportal.content.ContentDtos.PageDeleted event) {
        checks.deleteByPageId(event.pageId())
                .subscribe(v -> { }, e -> log.warn("Could not drop checks for {}: {}", event.pageId(), e.toString()));
    }

    public Flux<PageFreshness> checkAll() {
        return pages.findAll().filter(Page::isPublished).concatMap(this::checkPage)
                .sort(Comparator.comparingInt(PageFreshness::score));
    }

    public Mono<PageFreshness> checkPage(String pageId) {
        return pages.findById(pageId).flatMap(this::checkPage);
    }

    // ---- reads ----------------------------------------------------------------------------------

    public Flux<PageFreshness> all() {
        return pages.findAll().filter(Page::isPublished).concatMap(this::summarize)
                .sort(Comparator.comparingInt(PageFreshness::score));
    }

    public Mono<PageFreshness> forPage(String pageId) {
        return pages.findById(pageId).flatMap(this::summarize);
    }

    // ---- the check ------------------------------------------------------------------------------

    /** Blocks the guardian re-runs on its own: reads only. A "Try it" call is sent by a reader, never by us. */
    static boolean autoChecked(Block b) {
        return b.query() != null && b.query().connectionId() != null && !"apicall".equals(b.type())
                && (b.query().method() == null || "GET".equalsIgnoreCase(b.query().method()));
    }

    Mono<PageFreshness> checkPage(Page page) {
        if (!page.isPublished()) return summarize(page);
        Map<String, String> vars = defaults(page.published().variables());
        List<Block> live = page.published().blocks().stream()
                .filter(FreshnessService::autoChecked).toList();
        return Flux.fromIterable(live)
                .concatMap(b -> checks.findById(BlockCheck.key(page.id(), b.id()))
                        .map(java.util.Optional::of).defaultIfEmpty(java.util.Optional.empty())
                        .flatMap(prev -> checkBlock(page, b, vars, prev.orElse(null))))
                .flatMap(checks::save)
                .then(summarize(page));
    }

    private Mono<BlockCheck> checkBlock(Page page, Block b, Map<String, String> vars, BlockCheck prev) {
        return invoke.invoke(InvokeRequest.of(b.query(), vars, true)).map(r -> {
            Instant now = Instant.now();
            // the title as readers see it, with the page's inputs filled in
            String title = b.title() == null || b.title().isBlank() ? b.type()
                    : com.engineerportal.common.Templates.render(b.title(), vars);
            List<String> baseline = prev == null ? null : prev.baseline();
            Instant baselineAt = prev == null ? null : prev.baselineAt();
            if (!r.ok()) {
                return new BlockCheck(BlockCheck.key(page.id(), b.id()), page.id(), b.id(), title, b.type(), "ERROR",
                        r.error() == null ? "The API call failed" : r.error(), List.of(), List.of(), List.of(),
                        baseline, baselineAt, now, r.status());
            }
            Map<String, String> shape = Shape.of(r.body());
            if (baseline == null || baseline.isEmpty()) {
                baseline = Shape.encode(shape);
                baselineAt = now;
            }
            Map<String, String> base = Shape.decode(baseline);
            List<String> missing = new ArrayList<>();
            List<String> changed = new ArrayList<>();
            base.forEach((path, type) -> {
                String now2 = shape.get(path);
                if (now2 == null) missing.add(path);
                else if (!now2.equals(type) && !"null".equals(now2) && !"null".equals(type))
                    changed.add(path + ": " + type + " → " + now2);
            });
            List<String> gone = topMost(missing);

            String status = "OK";
            String message = "Live and matching what was published";
            List<String> broken = new ArrayList<>();
            Object output = r.body();
            boolean transformFailed = false;
            if (b.transform() != null && !b.transform().isBlank()) {
                try {
                    output = Jsonata.jsonata(b.transform()).evaluate(r.body());
                } catch (RuntimeException e) {
                    transformFailed = true;
                    status = "BROKEN";
                    message = "The transform no longer runs: " + e.getMessage();
                }
            }
            boolean empty = output == null || (output instanceof List<?> l && l.isEmpty());
            if (!transformFailed) {
                if (empty && !gone.isEmpty()) {
                    status = "BROKEN";
                    message = "The API no longer returns " + friendly(gone.get(0)) + ", so this view has no data";
                } else if (!empty) {
                    for (String f : boundFields(b)) if (!Shape.has(output, f)) broken.add(f);
                    if (!broken.isEmpty()) {
                        status = "BROKEN";
                        message = "The API no longer returns " + (broken.size() == 1
                                ? friendly(broken.get(0)) + ", which this view shows"
                                : broken.size() + " fields this view shows (" + String.join(", ", broken) + ")");
                    } else if (!gone.isEmpty() || !changed.isEmpty()) {
                        status = "CHANGED";
                        message = gone.isEmpty()
                                ? "Some values changed type, but this view still works"
                                : "The API no longer returns " + friendly(gone.get(0))
                                        + (gone.size() > 1 ? " and " + (gone.size() - 1) + " more" : "")
                                        + ". This view does not use " + (gone.size() > 1 ? "them" : "it") + ", so it still works";
                    }
                }
            }
            return new BlockCheck(BlockCheck.key(page.id(), b.id()), page.id(), b.id(), title, b.type(), status,
                    message, cap(gone), cap(changed), broken, baseline, baselineAt, now, r.status());
        });
    }

    /** Field paths a view depends on: options.bind values, table columns, and {{data.x}} tokens. */
    @SuppressWarnings("unchecked")
    static Set<String> boundFields(Block b) {
        Set<String> out = new LinkedHashSet<>();
        Map<String, Object> o = b.options() == null ? Map.of() : b.options();
        if (o.get("bind") instanceof Map<?, ?> bind)
            ((Map<String, Object>) bind).values().forEach(v -> {
                if (v instanceof String s && !s.isBlank()) out.add(s);
            });
        if (o.get("columns") instanceof List<?> cols)
            for (Object c : cols)
                if (c instanceof Map<?, ?> m && m.get("field") instanceof String f && !f.isBlank()) out.add(f);
        if (b.markdown() != null) {
            Matcher m = DATA_TOKEN.matcher(b.markdown());
            while (m.find()) out.add(m.group(1));
        }
        return out;
    }

    // ---- scoring --------------------------------------------------------------------------------

    private Mono<PageFreshness> summarize(Page page) {
        Mono<List<BlockCheck>> blockChecks = checks.findByPageId(page.id()).collectList();
        Mono<List<Feedback>> fb = feedback.findByPageId(page.id()).collectList();
        Mono<Space> space = spaces.findById(page.spaceId()).defaultIfEmpty(new Space(null, "", "", null, null, null, 0, null, null, null));
        return Mono.zip(blockChecks, fb, space).map(t -> score(page, t.getT1(), t.getT2(), t.getT3()));
    }

    PageFreshness score(Page page, List<BlockCheck> blockChecks, List<Feedback> fb, Space space) {
        Set<String> liveIds = new LinkedHashSet<>();
        if (page.published() != null)
            page.published().blocks().stream().filter(FreshnessService::autoChecked).forEach(b -> liveIds.add(b.id()));
        List<BlockCheck> current = blockChecks.stream().filter(c -> liveIds.contains(c.blockId())).toList();

        double blocks = 1.0;
        if (!current.isEmpty()) {
            double sum = 0;
            // a view that still shows the right thing is a working view, whatever changed around it
            for (BlockCheck c : current) sum += needsNothing(c) ? 1.0 : 0.0;
            blocks = sum / current.size();
        }

        LocalDate today = LocalDate.now();
        String reviewState;
        double review;
        if (page.reviewBy() == null) {
            reviewState = "unset";
            review = 0.8;
        } else if (page.reviewBy().isBefore(today)) {
            reviewState = "overdue";
            review = 0;
        } else if (!page.reviewBy().isAfter(today.plusDays(settings.reviewWarningDays()))) {
            reviewState = "soon";
            review = 0.6;
        } else {
            reviewState = "ok";
            review = 1;
        }

        long helpful = fb.stream().filter(Feedback::helpful).count();
        double feedbackScore = fb.isEmpty() ? 1.0 : (double) helpful / fb.size();

        int score = (int) Math.round(60 * blocks + 25 * review + 15 * feedbackScore);
        String level = score >= 80 ? "good" : score >= 50 ? "warning" : "critical";

        List<String> issues = new ArrayList<>();
        for (BlockCheck c : current)
            if (!needsNothing(c)) issues.add((c.blockTitle() == null ? "A view" : c.blockTitle()) + ": " + c.message());
        if ("overdue".equals(reviewState))
            issues.add("Review was due " + page.reviewBy().format(java.time.format.DateTimeFormatter.ofPattern("MMM d, yyyy", java.util.Locale.ENGLISH)));
        if ("unset".equals(reviewState)) issues.add("No review date set");
        long unhelpful = fb.size() - helpful;
        if (unhelpful > 0) issues.add(unhelpful + " reader" + (unhelpful == 1 ? "" : "s") + " found this unhelpful");

        Instant checkedAt = current.stream().map(BlockCheck::checkedAt).filter(java.util.Objects::nonNull)
                .max(Comparator.naturalOrder()).orElse(null);
        String title = page.visible().title();
        return new PageFreshness(page.id(), page.spaceId(), space.slug(), page.slug(), title, page.owner(), score,
                level, current, page.reviewBy(), reviewState, helpful, fb.size(), page.views(), checkedAt, issues);
    }

    /** OK, or CHANGED: the API changed shape but not in anything this view shows, so nobody has anything to do. */
    static boolean needsNothing(BlockCheck c) {
        return "OK".equals(c.status()) || "CHANGED".equals(c.status());
    }

    private static Map<String, String> defaults(List<Variable> vars) {
        Map<String, String> out = new LinkedHashMap<>();
        if (vars != null) for (Variable v : vars) if (v.name() != null) out.put(v.name(), v.defaultValue());
        return out;
    }

    /** A field the way a person would say it: {@code $.components[].status} is "status (in components)". */
    static String friendly(String path) {
        String p = path == null ? "" : path.replace("[]", "").replaceFirst("^\\$\\.?", "");
        if (p.isEmpty()) return "the data it used to";
        int dot = p.lastIndexOf('.');
        return dot < 0 ? p : p.substring(dot + 1) + " (in " + p.substring(0, dot).replace(".", ", ") + ")";
    }

    /** Drops paths whose parent is also missing, so a removed object reports once. */
    static List<String> topMost(List<String> paths) {
        List<String> out = new ArrayList<>();
        for (String p : paths) {
            boolean covered = false;
            for (String o : paths)
                if (!o.equals(p) && (p.startsWith(o + ".") || p.startsWith(o + "[]"))) covered = true;
            if (!covered) out.add(p);
        }
        return out;
    }

    private static List<String> cap(List<String> l) {
        return l.size() > 25 ? List.copyOf(l.subList(0, 25)) : List.copyOf(l);
    }
}
