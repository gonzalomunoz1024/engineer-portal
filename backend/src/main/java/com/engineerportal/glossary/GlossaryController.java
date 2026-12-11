package com.engineerportal.glossary;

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
@RequestMapping("/v1/glossary")
public class GlossaryController {

    private final GlossaryService glossary;

    public GlossaryController(GlossaryService glossary) {
        this.glossary = glossary;
    }

    @GetMapping
    public Flux<Term> all(@RequestParam(value = "q", required = false) String q) {
        return glossary.all(q);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<Term> create(@RequestBody Term term) {
        return glossary.save(null, term);
    }

    @PutMapping("/{id}")
    public Mono<Term> update(@PathVariable String id, @RequestBody Term term) {
        return glossary.save(id, term);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> delete(@PathVariable String id) {
        return glossary.delete(id);
    }
}
