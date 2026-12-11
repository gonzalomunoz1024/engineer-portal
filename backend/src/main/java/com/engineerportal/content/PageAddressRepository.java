package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

public interface PageAddressRepository extends ReactiveMongoRepository<PageAddress, String> {
    Flux<PageAddress> findBySpaceIdAndSlug(String spaceId, String slug);
    Flux<PageAddress> findByPageId(String pageId);
    Mono<Void> deleteBySpaceIdAndSlug(String spaceId, String slug);
    Mono<Void> deleteByPageId(String pageId);
    Mono<Void> deleteBySpaceId(String spaceId);
}
