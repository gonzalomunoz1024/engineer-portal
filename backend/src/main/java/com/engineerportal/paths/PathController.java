package com.engineerportal.paths;

import com.engineerportal.paths.PathService.PathView;
import com.engineerportal.paths.PathService.SavePath;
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
@RequestMapping("/v1/paths")
public class PathController {

    private final PathService paths;

    public PathController(PathService paths) {
        this.paths = paths;
    }

    @GetMapping
    public Flux<PathView> all() {
        return paths.all();
    }

    @GetMapping("/{slugOrId}")
    public Mono<PathView> get(@PathVariable String slugOrId) {
        return paths.get(slugOrId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<PathView> create(@RequestBody SavePath req) {
        return paths.create(req);
    }

    @PutMapping("/{id}")
    public Mono<PathView> update(@PathVariable String id, @RequestBody SavePath req) {
        return paths.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> delete(@PathVariable String id) {
        return paths.delete(id);
    }
}
