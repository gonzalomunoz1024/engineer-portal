package com.engineerportal.invoke;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/v1/invoke")
public class InvokeController {

    private final InvokeService invoke;

    public InvokeController(InvokeService invoke) {
        this.invoke = invoke;
    }

    @PostMapping
    public Mono<InvokeResult> invoke(@RequestBody InvokeRequest req) {
        return invoke.invoke(req);
    }
}
