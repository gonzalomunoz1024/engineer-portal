package com.engineerportal.agent;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

/** Serves the agent skill (see {@link AgentSkill}) so people can hand it, or its link, to their own AI agent. */
@RestController
@RequestMapping("/v1/agent")
public class AgentSkillController {

    private final AgentSkill skill;

    public AgentSkillController(AgentSkill skill) {
        this.skill = skill;
    }

    /** SKILL.md as text. {@code download=true} asks the browser to save it as a file. */
    @GetMapping(value = "/skill", produces = "text/markdown;charset=UTF-8")
    public Mono<ResponseEntity<String>> skill(@RequestParam(defaultValue = "false") boolean download) {
        return skill.render().map(md -> {
            var res = ResponseEntity.ok().contentType(MediaType.parseMediaType("text/markdown;charset=UTF-8"));
            if (download) res = res.header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"SKILL.md\"");
            return res.body(md);
        });
    }
}
