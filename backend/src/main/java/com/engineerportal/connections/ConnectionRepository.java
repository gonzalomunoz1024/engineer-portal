package com.engineerportal.connections;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;

public interface ConnectionRepository extends ReactiveMongoRepository<Connection, String> {}
