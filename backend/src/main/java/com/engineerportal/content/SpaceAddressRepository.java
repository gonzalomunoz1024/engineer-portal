package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

public interface SpaceAddressRepository extends ReactiveMongoRepository<SpaceAddress, String> {
    Flux<SpaceAddress> findBySlug(String slug);
    Mono<Void> deleteBySlug(String slug);
    Mono<Void> deleteBySpaceId(String spaceId);
}
