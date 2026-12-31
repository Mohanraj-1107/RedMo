package com.core.redmo.service;

import com.core.redmo.dto.ConnectionRequest;
import com.core.redmo.entity.ConnectionStatus;
import com.core.redmo.entity.Connections;
import com.core.redmo.repository.ConnectionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class ConnectionService {

	private final ConnectionRepository connectionRepo;
	private final RedisService redisService;

	public ConnectionService(ConnectionRepository connectionRepo, RedisService redisService) {
		this.connectionRepo = connectionRepo;
		this.redisService = redisService;
	}

	public Map<String, Object> getAllConnections() {
		Map<String, Object> response = new HashMap<>();
		response.put("status", "success");
		response.put("connections", connectionRepo.findAll());
		response.put("message", "connections list fetched successfully");
		return response;
	}

	public Connections getById(long connectionId) {
		return connectionRepo.findById(connectionId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
						"No connection found with id " + connectionId));
	}

	public Map<String, Object> createConnection(ConnectionRequest request) {
		validateCreate(request);
		String host = normalizeHost(request.host());
		if (connectionRepo.findByPortAndHost(request.port(), host).isPresent()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"connection already exists with given Port and Host");
		}
		if (connectionRepo.findByConnectionName(request.connectionName()).isPresent()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"connection already exists with given connection name");
		}
		Connections connection = toEntity(request);
		connectionRepo.save(connection);
		Map<String, Object> response = new HashMap<>();
		response.put("status", "success");
		response.put("connection", connection);
		response.put("message", "connection created successfully");
		return response;
	}

	public Map<String, Object> updateConnection(long connectionId, ConnectionRequest request) {
		if (request == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "request body is required");
		}
		Connections existing = getById(connectionId);

		if (!isBlank(request.connectionName())) {
			if (!request.connectionName().equals(existing.getConnectionName())
					&& connectionRepo.findByConnectionName(request.connectionName()).isPresent()) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"connection already exists with given connection name");
			}
			existing.setConnectionName(request.connectionName());
		}
		if (!isBlank(request.host())) {
			existing.setHost(normalizeHost(request.host()));
		}
		if (request.port() != null) {
			if (request.port() < 1 || request.port() > 65535) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "port must be between 1 and 65535");
			}
			existing.setPort(request.port());
		}
		if (request.redisUserName() != null) {
			existing.setRedisUserName(request.redisUserName());
		}
		if (request.redisPassword() != null) {
			existing.setRedisPassword(request.redisPassword());
		}

		Optional<Connections> duplicate = connectionRepo.findByPortAndHost(existing.getPort(), existing.getHost());
		if (duplicate.isPresent() && !duplicate.get().getConnectionId().equals(existing.getConnectionId())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"connection already exists with given Port and Host");
		}

		redisService.evictClient(connectionId);
		connectionRepo.save(existing);

		Map<String, Object> response = new HashMap<>();
		response.put("status", "success");
		response.put("connection", existing);
		response.put("message", "connection updated successfully");
		return response;
	}

	public Map<String, Object> deleteConnection(long connectionId) {
		Connections existing = getById(connectionId);
		redisService.evictClient(connectionId);
		connectionRepo.delete(existing);
		Map<String, Object> response = new HashMap<>();
		response.put("status", "success");
		response.put("message", "connection deleted successfully");
		return response;
	}

	/** Establish (verify) a connection and record the resulting status. */
	public Map<String, Object> connect(long connectionId) {
		Connections connection = getById(connectionId);
		Map<String, Object> response = new HashMap<>();
		try {
			String pong = redisService.ping(connection);
			connection.setConnectionStatus(ConnectionStatus.UP);
			connection.setLastConnectedOn(System.currentTimeMillis());
			connectionRepo.save(connection);
			response.put("status", "success");
			response.put("reachable", true);
			response.put("ping", pong);
			response.put("message", "connected");
		} catch (Exception e) {
			connection.setConnectionStatus(ConnectionStatus.DOWN);
			connectionRepo.save(connection);
			response.put("status", "error");
			response.put("reachable", false);
			response.put("message", e.getMessage());
		}
		return response;
	}

	/** Test a saved connection and persist its status. */
	public Map<String, Object> test(long connectionId) {
		Connections connection = getById(connectionId);
		Map<String, Object> response = redisService.testConnection(connection);
		boolean reachable = Boolean.TRUE.equals(response.get("reachable"));
		connection.setConnectionStatus(reachable ? ConnectionStatus.UP : ConnectionStatus.DOWN);
		connectionRepo.save(connection);
		return response;
	}

	/** Test an unsaved profile without persisting anything. */
	public Map<String, Object> test(ConnectionRequest request) {
		validateCreate(request);
		return redisService.testConnection(toEntity(request));
	}

	private void validateCreate(ConnectionRequest request) {
		if (request == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "request body is required");
		}
		if (isBlank(request.connectionName())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "connectionName is required");
		}
		if (isBlank(request.host())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "host is required");
		}
		if (request.port() == null || request.port() < 1 || request.port() > 65535) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "port must be between 1 and 65535");
		}
	}

	private Connections toEntity(ConnectionRequest request) {
		Connections connection = new Connections();
		connection.setConnectionName(request.connectionName());
		connection.setHost(normalizeHost(request.host()));
		connection.setPort(request.port() == null ? 0 : request.port());
		connection.setRedisUserName(request.redisUserName());
		connection.setRedisPassword(request.redisPassword());
		return connection;
	}

	/**
	 * Canonicalise a host so that loopback aliases are treated as the same
	 * host (e.g. {@code localhost} -> {@code 127.0.0.1}). This also avoids
	 * IPv6 resolution issues when {@code localhost} is used for connecting.
	 */
	private String normalizeHost(String host) {
		if (host == null) {
			return null;
		}
		String h = host.trim().toLowerCase();
		if ("localhost".equals(h) || "::1".equals(h) || "[::1]".equals(h)) {
			return "127.0.0.1";
		}
		return h;
	}

	private boolean isBlank(String value) {
		return value == null || value.isBlank();
	}
}
