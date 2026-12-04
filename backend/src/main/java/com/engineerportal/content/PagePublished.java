package com.engineerportal.content;

/** Raised after a publish so other slices (the freshness guardian) can react. */
public record PagePublished(String pageId) {}
