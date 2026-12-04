package com.engineerportal.connections;

import java.util.List;

/** One operation read from a connection's OpenAPI document, used to pre-fill the Studio. */
public record Operation(String method, String path, String summary, String tag, List<Param> params) {
    public record Param(String name, String in, boolean required, String description) {}
}
