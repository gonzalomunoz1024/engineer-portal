package com.engineerportal.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.reactive.config.CorsRegistry;
import org.springframework.web.reactive.config.WebFluxConfigurer;

@Configuration
public class WebConfig implements WebFluxConfigurer {
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        // Dev convenience; the Vite dev server proxies /v1, so this matters only for direct calls.
        registry.addMapping("/**").allowedOriginPatterns("http://localhost:*").allowedMethods("*");
    }
}
