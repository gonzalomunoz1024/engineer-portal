package com.engineerportal.invoke;

import com.engineerportal.common.NotFoundException;
import com.engineerportal.content.Block;
import com.engineerportal.content.Page;
import com.engineerportal.content.PageRepository;
import com.engineerportal.content.Variable;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

/**
 * How readers get live data: by naming a published block, never by sending a request of their own.
 * The server looks up the block's saved request, fills in the page's inputs and runs it through the
 * proxy. A reader can therefore only run what an author published; a custom HTML page can read
 * (GET) and nothing else. The open {@code /v1/invoke} endpoint is for the authoring tools, where
 * the request is still being written.
 */
@RestController
@RequestMapping("/v1/pages")
public class BlockRunController {

    /** @param variables values for the page's inputs; names the page does not declare are ignored */
    public record RunRequest(Map<String, String> variables, boolean fresh) {}

    /** What a custom HTML page may ask for: one read, by connection and path. */
    public record GetRequest(String connection, String path, Map<String, String> params, Map<String, String> variables) {}

    private final PageRepository pages;
    private final InvokeService invoke;

    public BlockRunController(PageRepository pages, InvokeService invoke) {
        this.pages = pages;
        this.invoke = invoke;
    }

    @PostMapping("/{pageId}/blocks/{blockId}/run")
    public Mono<InvokeResult> run(@PathVariable String pageId, @PathVariable String blockId,
                                  @RequestBody(required = false) RunRequest req) {
        return pages.findById(pageId)
                .filter(Page::isPublished)
                .switchIfEmpty(Mono.error(new NotFoundException("Page", pageId)))
                .flatMap(page -> {
                    Block block = page.published().blocks().stream()
                            .filter(b -> blockId.equals(b.id()) && b.query() != null).findFirst().orElse(null);
                    if (block == null) return Mono.error(new NotFoundException("Live block", blockId));
                    Map<String, String> vars = variables(page, req == null ? null : req.variables());
                    return invoke.invoke(InvokeRequest.of(block.query(), vars, req != null && req.fresh()),
                            block.query().cacheTtlSeconds());
                });
    }

    /**
     * {@code portal.get(connection, path)} from a published custom HTML page, and "Try it" on an API
     * reference. Always a GET, with no headers or body from the page, and only for a page that really
     * holds custom HTML or the reference of that API.
     */
    @PostMapping("/{pageId}/data")
    public Mono<InvokeResult> get(@PathVariable String pageId, @RequestBody GetRequest req) {
        return pages.findById(pageId)
                .filter(Page::isPublished)
                .filter(page -> page.published().blocks().stream().anyMatch(b -> "html".equals(b.type())
                        || isReferenceFor(b, req.connection())))
                .switchIfEmpty(Mono.error(new NotFoundException("Custom HTML page", pageId)))
                .flatMap(page -> invoke.invoke(new InvokeRequest(req.connection(), "GET", req.path(), req.params(),
                        null, null, variables(page, req.variables()), false)));
    }

    /** An API reference block lets its readers try the reads of the one API it documents. */
    static boolean isReferenceFor(Block b, String connection) {
        return "apiref".equals(b.type()) && b.options() != null && connection != null
                && connection.equals(b.options().get("connectionId"));
    }

    /** The page's declared inputs: the reader's value when given, else the default. */
    static Map<String, String> variables(Page page, Map<String, String> given) {
        Map<String, String> out = new LinkedHashMap<>();
        for (Variable v : page.published().variables()) {
            if (v.name() == null || v.name().isBlank()) continue;
            String value = given == null ? null : given.get(v.name());
            out.put(v.name(), value != null ? value : v.defaultValue() == null ? "" : v.defaultValue());
        }
        return out;
    }
}
