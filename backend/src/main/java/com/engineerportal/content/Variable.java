package com.engineerportal.content;

/** A page input such as resourceId. Comes from the URL, a picker on the page, or its default. */
public record Variable(String name, String label, String defaultValue) {}
