package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

public interface PageVersionRepository extends ReactiveMongoRepository<PageVersion, String> {
    Flux<PageVersion> findByPageId(String pageId);
    Flux<PageVersion> findByPageIdAndVersion(String pageId, int version);

    Mono<Void> deleteByPageId(String pageId);
}
