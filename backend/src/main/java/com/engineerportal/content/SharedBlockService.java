package com.engineerportal.content;

import com.engineerportal.common.NotFoundException;
import com.engineerportal.content.ContentDtos.SaveShared;
import com.engineerportal.content.ContentDtos.SharedView;
import com.engineerportal.content.ContentDtos.UsedOn;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

/**
 * Blocks written once and shown on many pages: a warning, a contact table, a standard note. A page
 * points at one with a block of type {@code shared}; a change here reaches every page at once, without
 * anyone publishing those pages again.
 */
@Service
public class SharedBlockService {

    private final SharedBlockRepository shared;
    private final PageRepository pages;
    private final SpaceRepository spaces;

    public SharedBlockService(SharedBlockRepository shared, PageRepository pages, SpaceRepository spaces) {
        this.shared = shared;
        this.pages = pages;
        this.spaces = spaces;
    }

    public Flux<SharedView> all() {
        return usage().flatMapMany(used -> shared.findAll()
                .sort(Comparator.comparing((SharedBlock b) -> b.name().toLowerCase(Locale.ROOT)))
                .map(b -> view(b, used)));
    }

    public Mono<SharedView> get(String id) {
        return usage().flatMap(used -> find(id).map(b -> view(b, used)));
    }

    public Mono<SharedView> create(SaveShared req) {
        return Mono.fromSupplier(() -> checked(null, req)).flatMap(shared::save).map(b -> view(b, Map.of()));
    }

    public Mono<SharedView> update(String id, SaveShared req) {
        return find(id).map(old -> checked(old, req)).flatMap(shared::save)
                .flatMap(b -> usage().map(used -> view(b, used)));
    }

    /** A block still shown on a page stays: deleting it would leave a hole in that page. */
    public Mono<Void> delete(String id) {
        return usage().flatMap(used -> {
            int n = used.getOrDefault(id, List.of()).size();
            if (n > 0) return Mono.error(new IllegalArgumentException("This block is on " + n
                    + (n == 1 ? " page" : " pages") + ". Take it off or detach it there first."));
            return shared.deleteById(id);
        });
    }

    private Mono<SharedBlock> find(String id) {
        return shared.findById(id).switchIfEmpty(Mono.error(new NotFoundException("Shared block", id)));
    }

    /** The block as it will be stored. Refuses what a shared block cannot be. */
    static SharedBlock checked(SharedBlock old, SaveShared req) {
        Block b = req == null ? null : req.block();
        if (b == null) throw new IllegalArgumentException("A shared block needs a block to show");
        if ("shared".equals(b.type())) throw new IllegalArgumentException("A shared block cannot hold another shared block");
        if (b.query() != null)
            throw new IllegalArgumentException("A shared block holds words, not a live request. Share a text, a callout, a typed table, code or a diagram.");
        String type = b.type() == null || b.type().isBlank() ? "prose" : b.type().trim();
        Block clean = new Block(b.id() == null || b.id().isBlank() ? ContentService.newId() : b.id(), type,
                b.title(), b.markdown(), null, null, b.options());
        String name = req.name() != null && !req.name().isBlank() ? req.name().trim()
                : old != null ? old.name() : nameFrom(clean);
        return new SharedBlock(old == null ? null : old.id(), name.length() > 80 ? name.substring(0, 80) : name,
                clean, Instant.now());
    }

    /** A name for a block nobody named: its title, or its first words. */
    static String nameFrom(Block b) {
        if (b.title() != null && !b.title().isBlank()) return b.title().trim();
        String words = b.markdown() == null ? "" : b.markdown()
                .replaceAll("(?s)```.*?```", " ").replaceAll("!?\\[([^\\]]*)]\\([^)]*\\)", "$1")
                // the marks of Markdown go; a # or a - inside the words (#platform-help) stays
                .replaceAll("(?m)^\\s*(#{1,6}|[-*+]|>|\\d+\\.)\\s+", " ").replaceAll("[*_`|~]+", " ")
                .replaceAll("\\s+", " ").trim();
        if (words.isEmpty()) return "Shared block";
        if (words.length() <= 48) return words;
        int cut = words.lastIndexOf(' ', 48);
        return words.substring(0, cut > 20 ? cut : 48).trim() + "…";
    }

    /** Which pages show which shared block, in their draft or in what readers see. */
    private Mono<Map<String, List<UsedOn>>> usage() {
        return spaces.findAll().collectMap(Space::id).flatMap(byId -> pages.findAll().collectList().map(all -> {
            Map<String, List<UsedOn>> out = new java.util.HashMap<>();
            for (Page p : all) {
                Space s = byId.get(p.spaceId());
                if (s == null) continue;
                List<String> live = ids(p.published());
                List<String> ids = new ArrayList<>(live);
                for (String id : ids(p.draft())) if (!ids.contains(id)) ids.add(id);
                for (String id : ids)
                    out.computeIfAbsent(id, k -> new ArrayList<>()).add(new UsedOn(p.id(), p.visible().title(),
                            s.slug(), p.slug(), live.contains(id)));
            }
            return out;
        }));
    }

    private static final java.util.regex.Pattern IN_HTML =
            java.util.regex.Pattern.compile("data-portal-shared\\s*=\\s*[\"']([^\"']+)[\"']");

    /**
     * The shared blocks a page shows: as blocks of their own, and by id inside an HTML block
     * ({@code <div data-portal-shared="id">}), which is how a page built by an AI agent names one.
     */
    static List<String> ids(PageContent c) {
        if (c == null) return List.of();
        List<String> out = new ArrayList<>();
        for (Block b : c.blocks()) {
            String own = ContentService.sharedId(b);
            if (own != null && !out.contains(own)) out.add(own);
            if ("html".equals(b.type()) && b.markdown() != null) {
                var m = IN_HTML.matcher(b.markdown());
                while (m.find()) if (!out.contains(m.group(1).trim())) out.add(m.group(1).trim());
            }
        }
        return out;
    }

    private static SharedView view(SharedBlock b, Map<String, List<UsedOn>> used) {
        return new SharedView(b.id(), b.name(), b.block(), b.updatedAt(), used.getOrDefault(b.id(), List.of()));
    }
}
