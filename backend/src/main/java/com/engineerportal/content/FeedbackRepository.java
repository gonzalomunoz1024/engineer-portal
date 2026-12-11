package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

public interface FeedbackRepository extends ReactiveMongoRepository<Feedback, String> {
    Flux<Feedback> findByPageId(String pageId);

    Mono<Void> deleteByPageId(String pageId);
}
