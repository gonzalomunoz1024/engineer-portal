package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import reactor.core.publisher.Flux;

public interface PageVersionRepository extends ReactiveMongoRepository<PageVersion, String> {
    Flux<PageVersion> findByPageId(String pageId);
}
