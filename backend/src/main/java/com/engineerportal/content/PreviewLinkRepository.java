package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

public interface PreviewLinkRepository extends ReactiveMongoRepository<PreviewLink, String> {
    Flux<PreviewLink> findByPageId(String pageId);
    Mono<Void> deleteByPageId(String pageId);
}
