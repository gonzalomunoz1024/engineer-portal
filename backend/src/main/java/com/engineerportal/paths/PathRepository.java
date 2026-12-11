package com.engineerportal.paths;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Mono;

public interface PathRepository extends ReactiveMongoRepository<LearningPath, String> {
    Mono<LearningPath> findBySlug(String slug);
}
