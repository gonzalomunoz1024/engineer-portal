package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Mono;

public interface SpaceRepository extends ReactiveMongoRepository<Space, String> {
    Mono<Space> findBySlug(String slug);
}
