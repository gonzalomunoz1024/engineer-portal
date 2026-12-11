package com.engineerportal.connections;

import com.engineerportal.invoke.InvokeResult;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/v1/connections")
public class ConnectionController {

    private final ConnectionService connections;

    public ConnectionController(ConnectionService connections) {
        this.connections = connections;
    }

    @GetMapping
    public Flux<Connection> all() {
        return connections.all();
    }

    @GetMapping("/{id}")
    public Mono<Connection> get(@PathVariable String id) {
        return connections.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Mono<Connection> create(@RequestBody Connection c) {
        return connections.save(null, c);
    }

    @PutMapping("/{id}")
    public Mono<Connection> update(@PathVariable String id, @RequestBody Connection c) {
        return connections.save(id, c);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public Mono<Void> delete(@PathVariable String id) {
        return connections.delete(id);
    }

    @GetMapping("/{id}/operations")
    public Mono<List<Operation>> operations(@PathVariable String id) {
        return connections.operations(id);
    }

    @GetMapping("/{id}/reference")
    public Mono<ApiReference> reference(@PathVariable String id) {
        return connections.reference(id);
    }

    @PostMapping("/{id}/test")
    public Mono<InvokeResult> test(@PathVariable String id) {
        return connections.test(id);
    }
}
