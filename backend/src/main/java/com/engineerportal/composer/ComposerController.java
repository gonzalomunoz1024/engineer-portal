package com.engineerportal.composer;

import com.engineerportal.content.Page;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/v1/compose")
public class ComposerController {

    private final ComposerService composer;

    public ComposerController(ComposerService composer) {
        this.composer = composer;
    }

    @GetMapping
    public Map<String, Object> info() {
        return composer.info();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<ComposeJob> start(@RequestBody ComposeRequest req) {
        return composer.start(req);
    }

    @GetMapping("/{id}")
    public Mono<ComposeJob> get(@PathVariable String id) {
        return composer.get(id);
    }

    @PostMapping("/{id}/apply")
    public Mono<Page> apply(@PathVariable String id) {
        return composer.apply(id);
    }
}
