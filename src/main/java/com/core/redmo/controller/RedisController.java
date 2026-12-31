package com.core.redmo.controller;

import com.core.redmo.dto.DeleteKeysRequest;
import com.core.redmo.dto.KeyCreateRequest;
import com.core.redmo.dto.KeyEntry;
import com.core.redmo.dto.KeyMutationRequest;
import com.core.redmo.dto.KeyValueResponse;
import com.core.redmo.dto.RedisStatsResponse;
import com.core.redmo.entity.Connections;
import com.core.redmo.service.ConnectionService;
import com.core.redmo.service.RedisService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Key/value browsing for a specific connection, e.g.
 * GET /connection/1/keys, GET /connection/1/key?key=foo.
 */
@RestController
@RequestMapping("/connection/{connectionId}")
public class RedisController {

	private final ConnectionService connectionService;
	private final RedisService redisService;

	public RedisController(ConnectionService connectionService, RedisService redisService) {
		this.connectionService = connectionService;
		this.redisService = redisService;
	}

	@GetMapping("/keys")
	public ResponseEntity<Map<String, Object>> listKeys(@PathVariable Long connectionId,
			@RequestParam(defaultValue = "*") String pattern,
			@RequestParam(defaultValue = "100") int limit) {
		Connections connection = connectionService.getById(connectionId);
		List<KeyEntry> keys = redisService.scanKeys(connection, pattern, limit);
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("keys", keys);
		body.put("count", keys.size());
		return ResponseEntity.ok(body);
	}

	@GetMapping("/stats")
	public ResponseEntity<Map<String, Object>> getStats(@PathVariable Long connectionId) {
		Connections connection = connectionService.getById(connectionId);
		RedisStatsResponse stats = redisService.getStats(connection);
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("stats", stats);
		return ResponseEntity.ok(body);
	}

	@GetMapping("/key")
	public ResponseEntity<Map<String, Object>> getKey(@PathVariable Long connectionId,
			@RequestParam String key) {
		Connections connection = connectionService.getById(connectionId);
		KeyValueResponse value = redisService.getKey(connection, key);
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("key", value);
		return ResponseEntity.ok(body);
	}

	@PostMapping("/key")
	public ResponseEntity<Map<String, Object>> createKey(@PathVariable Long connectionId,
			@RequestBody KeyCreateRequest request) {
		Connections connection = connectionService.getById(connectionId);
		redisService.createKey(connection, request);
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("message", "key created");
		return ResponseEntity.ok(body);
	}

	@PostMapping("/key/op")
	public ResponseEntity<Map<String, Object>> mutateKey(@PathVariable Long connectionId,
			@RequestBody KeyMutationRequest request) {
		Connections connection = connectionService.getById(connectionId);
		redisService.mutateKey(connection, request);
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("message", "key updated");
		return ResponseEntity.ok(body);
	}

	@DeleteMapping("/key")
	public ResponseEntity<Map<String, Object>> deleteKey(@PathVariable Long connectionId,
			@RequestParam String key) {
		Connections connection = connectionService.getById(connectionId);
		long deleted = redisService.deleteKey(connection, key);
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("deleted", deleted);
		return ResponseEntity.ok(body);
	}

	@PostMapping("/keys/delete")
	public ResponseEntity<Map<String, Object>> deleteKeys(@PathVariable Long connectionId,
			@RequestBody DeleteKeysRequest request) {
		Connections connection = connectionService.getById(connectionId);
		long deleted = redisService.deleteKeys(connection, request.keys());
		Map<String, Object> body = new HashMap<>();
		body.put("status", "success");
		body.put("deleted", deleted);
		return ResponseEntity.ok(body);
	}
}
