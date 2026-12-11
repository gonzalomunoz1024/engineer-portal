package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

public interface PageRepository extends ReactiveMongoRepository<Page, String> {
    Flux<Page> findBySpaceId(String spaceId);

    Mono<Page> findBySpaceIdAndSlug(String spaceId, String slug);
}
