package com.engineerportal.freshness;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

public interface BlockCheckRepository extends ReactiveMongoRepository<BlockCheck, String> {
    Flux<BlockCheck> findByPageId(String pageId);

    Mono<Void> deleteByPageId(String pageId);
}
