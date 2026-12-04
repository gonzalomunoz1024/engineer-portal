package com.engineerportal.content;

import java.util.List;

public record PageContent(String title, String summary, List<Variable> variables, List<Block> blocks) {
    public PageContent {
        variables = variables == null ? List.of() : List.copyOf(variables);
        blocks = blocks == null ? List.of() : List.copyOf(blocks);
    }
}
