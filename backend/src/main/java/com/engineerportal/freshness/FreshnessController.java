package com.engineerportal.freshness;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/v1")
public class FreshnessController {

    private final FreshnessService freshness;

    public FreshnessController(FreshnessService freshness) {
        this.freshness = freshness;
    }

    /** Every published page, least healthy first: the Hub's health list. */
    @GetMapping("/freshness")
    public Flux<PageFreshness> all() {
        return freshness.all();
    }

    @PostMapping("/freshness/run")
    public Flux<PageFreshness> runAll() {
        return freshness.checkAll();
    }

    @GetMapping("/pages/{id}/freshness")
    public Mono<PageFreshness> page(@PathVariable String id) {
        return freshness.forPage(id);
    }

    @PostMapping("/pages/{id}/freshness/run")
    public Mono<PageFreshness> runPage(@PathVariable String id) {
        return freshness.checkPage(id);
    }
}
