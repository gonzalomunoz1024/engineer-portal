package com.engineerportal.assets;

import org.springframework.data.mongodb.repository.ReactiveMongoRepository;

public interface AssetRepository extends ReactiveMongoRepository<Asset, String> {}
