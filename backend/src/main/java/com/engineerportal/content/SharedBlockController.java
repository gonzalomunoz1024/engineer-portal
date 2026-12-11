package com.engineerportal.content;

import com.engineerportal.content.ContentDtos.SaveShared;
import com.engineerportal.content.ContentDtos.SharedView;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/v1/shared")
public class SharedBlockController {

    private final SharedBlockService shared;

    public SharedBlockController(SharedBlockService shared) {
        this.shared = shared;
    }

    @GetMapping
    public Flux<SharedView> all() {
        return shared.all();
    }

    @GetMapping("/{id}")
    public Mono<SharedView> get(@PathVariable String id) {
        return shared.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<SharedView> create(@RequestBody SaveShared req) {
        return shared.create(req);
    }

    @PutMapping("/{id}")
    public Mono<SharedView> update(@PathVariable String id, @RequestBody SaveShared req) {
        return shared.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> delete(@PathVariable String id) {
        return shared.delete(id);
    }
}
