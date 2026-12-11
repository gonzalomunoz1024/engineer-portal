package com.engineerportal.glossary;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;

public interface TermRepository extends ReactiveMongoRepository<Term, String> {}
