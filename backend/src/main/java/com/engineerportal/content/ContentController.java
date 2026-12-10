package com.engineerportal.content;

import com.engineerportal.content.ContentDtos.CreatePage;
import com.engineerportal.content.ContentDtos.NewFeedback;
import com.engineerportal.content.ContentDtos.PageSummary;
import com.engineerportal.content.ContentDtos.Publish;
import com.engineerportal.content.ContentDtos.ReaderPage;
import com.engineerportal.content.ContentDtos.SaveDraft;
import com.engineerportal.content.ContentDtos.SearchHit;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/v1")
public class ContentController {

    private final ContentService content;

    public ContentController(ContentService content) {
        this.content = content;
    }

    @GetMapping("/spaces")
    public Flux<Space> spaces() {
        return content.spaces();
    }

    @GetMapping("/spaces/{slug}")
    public Mono<Space> space(@PathVariable String slug) {
        return content.space(slug);
    }

    @PostMapping("/spaces")
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<Space> createSpace(@RequestBody Space space) {
        return content.saveSpace(new Space(null, space.slug(), space.name(), space.tagline(), space.icon(),
                space.accent(), space.order(), space.landingPageId(), space.kind(), space.owner()));
    }

    @PutMapping("/spaces/{id}")
    public Mono<Space> updateSpace(@PathVariable String id, @RequestBody Space space) {
        return content.saveSpace(new Space(id, space.slug(), space.name(), space.tagline(), space.icon(),
                space.accent(), space.order(), space.landingPageId(), space.kind(), space.owner()));
    }

    @DeleteMapping("/spaces/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> deleteSpace(@PathVariable String id) {
        return content.deleteSpace(id);
    }

    @GetMapping("/spaces/{slug}/pages")
    public Flux<PageSummary> pages(@PathVariable String slug) {
        return content.pagesIn(slug);
    }

    @GetMapping("/spaces/{spaceSlug}/pages/{pageSlug}")
    public Mono<ReaderPage> read(@PathVariable String spaceSlug, @PathVariable String pageSlug) {
        return content.read(spaceSlug, pageSlug);
    }

    @GetMapping("/pages")
    public Flux<PageSummary> allPages() {
        return content.allPages();
    }

    @GetMapping("/pages/{id}")
    public Mono<Page> page(@PathVariable String id) {
        return content.page(id);
    }

    @GetMapping("/templates")
    public Flux<ContentDtos.Template> templates() {
        return content.templates();
    }

    @PostMapping("/pages")
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<Page> create(@RequestBody CreatePage req) {
        return content.create(req);
    }

    @PutMapping("/pages/{id}/draft")
    public Mono<Page> saveDraft(@PathVariable String id, @RequestBody SaveDraft req) {
        return content.saveDraft(id, req);
    }

    @PostMapping("/pages/{id}/publish")
    public Mono<Page> publish(@PathVariable String id, @RequestBody(required = false) Publish req) {
        return content.publish(id, req == null ? null : req.note());
    }

    @GetMapping("/pages/{id}/versions")
    public Flux<PageVersion> versions(@PathVariable String id) {
        return content.versions(id);
    }

    @DeleteMapping("/pages/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> delete(@PathVariable String id) {
        return content.deletePage(id);
    }

    @PostMapping("/pages/{id}/feedback")
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<Feedback> feedback(@PathVariable String id, @RequestBody NewFeedback req) {
        return content.addFeedback(id, req.helpful(), req.comment());
    }

    @GetMapping("/search")
    public Flux<SearchHit> search(@RequestParam("q") String q) {
        return content.search(q);
    }
}
