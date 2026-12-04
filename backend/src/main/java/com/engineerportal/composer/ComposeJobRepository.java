package com.engineerportal.composer;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;

public interface ComposeJobRepository extends ReactiveMongoRepository<ComposeJob, String> {}
