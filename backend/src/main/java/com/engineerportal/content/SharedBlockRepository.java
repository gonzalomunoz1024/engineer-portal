package com.engineerportal.content;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;

public interface SharedBlockRepository extends ReactiveMongoRepository<SharedBlock, String> {}
