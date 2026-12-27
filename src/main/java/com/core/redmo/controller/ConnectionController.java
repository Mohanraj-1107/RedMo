package com.core.redmo.controller;

import com.core.redmo.dto.ConnectionRequest;
import com.core.redmo.entity.Connections;
import com.core.redmo.service.ConnectionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/connection")
public class ConnectionController {

	private final ConnectionService connectionService;

	public ConnectionController(ConnectionService connectionService) {
		this.connectionService = connectionService;
	}

	@GetMapping
	public ResponseEntity<Map<String, Object>> getAllConnections() {
		return ResponseEntity.ok(connectionService.getAllConnections());
	}

	@GetMapping("/{connectionId}")
	public ResponseEntity<Map<String, Object>> getConnection(@PathVariable Long connectionId) {
		Connections connection = connectionService.getById(connectionId);
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("connection", connection);
		return ResponseEntity.ok(body);
	}

	@PostMapping
	public ResponseEntity<Map<String, Object>> createConnection(@RequestBody ConnectionRequest request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(connectionService.createConnection(request));
	}

	@PutMapping("/{connectionId}")
	public ResponseEntity<Map<String, Object>> updateConnection(@PathVariable Long connectionId,
			@RequestBody ConnectionRequest request) {
		return ResponseEntity.ok(connectionService.updateConnection(connectionId, request));
	}

	@DeleteMapping("/{connectionId}")
	public ResponseEntity<Map<String, Object>> deleteConnection(@PathVariable Long connectionId) {
		return ResponseEntity.ok(connectionService.deleteConnection(connectionId));
	}

	@PostMapping("/test")
	public ResponseEntity<Map<String, Object>> testConnection(@RequestBody ConnectionRequest request) {
		return ResponseEntity.ok(connectionService.test(request));
	}

	@PostMapping("/test/{connectionId}")
	public ResponseEntity<Map<String, Object>> testConnection(@PathVariable Long connectionId) {
		return ResponseEntity.ok(connectionService.test(connectionId));
	}

	@PostMapping("/connect/{connectionId}")
	public ResponseEntity<Map<String, Object>> connect(@PathVariable Long connectionId) {
		return ResponseEntity.ok(connectionService.connect(connectionId));
	}
}
