package com.engineerportal.invoke;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SecretsTest {

    @Test
    void acceptsOrdinaryEnvironmentVariableNames() {
        assertThat(Secrets.allowed("PLATFORM_API_TOKEN")).isTrue();
        assertThat(Secrets.problem(null)).isNull();
        assertThat(Secrets.problem("")).isNull();
    }

    @Test
    void refusesThePortalsOwnSettings() {
        assertThat(Secrets.allowed("DEVIN_API_KEY")).isFalse();
        assertThat(Secrets.allowed("MONGODB_URI")).isFalse();
        assertThat(Secrets.allowed("PORTAL_PUBLIC_URL")).isFalse();
        assertThat(Secrets.allowed("SPRING_DATA_MONGODB_URI")).isFalse();
    }

    @Test
    void refusesSpringPropertyNames() {
        assertThat(Secrets.allowed("portal.devin.api-key")).isFalse();
        assertThat(Secrets.allowed("spring.mongodb.uri")).isFalse();
        assertThat(Secrets.problem("portal.devin.api-key")).contains("environment variable");
    }
}
