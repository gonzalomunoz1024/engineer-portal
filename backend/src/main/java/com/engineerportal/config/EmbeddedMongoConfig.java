package com.engineerportal.config;

import com.mongodb.reactivestreams.client.MongoClient;
import com.mongodb.reactivestreams.client.MongoClients;
import de.bwaldvogel.mongo.MongoServer;
import de.bwaldvogel.mongo.backend.memory.MemoryBackend;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Demo / local mode: an in-memory MongoDB wire server, so the portal runs with nothing installed.
 * Data is lost on restart. Production sets portal.mongo.embedded=false and spring.mongodb.uri.
 */
@Configuration
@ConditionalOnProperty(prefix = "portal.mongo", name = "embedded", havingValue = "true")
public class EmbeddedMongoConfig {

    private static final Logger log = LoggerFactory.getLogger(EmbeddedMongoConfig.class);

    @Bean(destroyMethod = "shutdown")
    public MongoServer embeddedMongoServer(PortalProperties props) {
        MongoServer server = new MongoServer(new MemoryBackend());
        int port = props.mongo().embeddedPort();
        server.bind("127.0.0.1", port);
        log.warn("Using the embedded in-memory MongoDB on port {} (data is not persisted)", port);
        return server;
    }

    @Bean
    public MongoClient reactiveMongoClient(MongoServer server, PortalProperties props) {
        return MongoClients.create("mongodb://127.0.0.1:" + props.mongo().embeddedPort());
    }
}
