package com.core.redmo.service;

import com.core.redmo.dto.KeyCreateRequest;
import com.core.redmo.dto.KeyEntry;
import com.core.redmo.dto.KeyMutationRequest;
import com.core.redmo.dto.KeyValueResponse;
import com.core.redmo.dto.RedisStatsResponse;
import com.core.redmo.entity.Connections;
import io.lettuce.core.KeyScanCursor;
import io.lettuce.core.RedisClient;
import io.lettuce.core.RedisFuture;
import io.lettuce.core.RedisURI;
import io.lettuce.core.ScanArgs;
import io.lettuce.core.ScanCursor;
import io.lettuce.core.ScoredValue;
import io.lettuce.core.api.StatefulRedisConnection;
import io.lettuce.core.api.async.RedisAsyncCommands;
import io.lettuce.core.api.sync.RedisCommands;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Talks to Redis servers using Lettuce. A RedisClient is cached per saved
 * connection id; a fresh connection is opened for each operation and closed
 * afterwards so a dead server never leaves a stale pooled connection around.
 *
 * <p>Reads and writes for all five core data types (string, list, set, hash,
 * sorted set) share a single connection-opening helper so command execution
 * logic is not duplicated.
 */
@Service
public class RedisService {

	private static final int STATS_SCAN_LIMIT = 1000;
	private static final int STATS_TOP_KEY_LIMIT = 5;

	private final Map<Long, RedisClient> clients = new ConcurrentHashMap<>();

	/** PING a saved connection; throws on any connectivity problem. */
	public String ping(Connections connection) {
		RedisClient client = clientFor(connection);
		try (StatefulRedisConnection<String, String> conn = client.connect()) {
			String pong = conn.sync().ping();
			if (!"PONG".equalsIgnoreCase(pong)) {
				throw new IllegalStateException("unexpected PING reply: " + pong);
			}
			return pong;
		}
	}

	/** PING a connection (saved or unsaved), returning a structured result rather than throwing. */
	public Map<String, Object> testConnection(Connections connection) {
		boolean transientClient = connection.getConnectionId() == null;
		RedisClient client = transientClient ? buildClient(connection) : clientFor(connection);
		Map<String, Object> response = new HashMap<>();
		try (StatefulRedisConnection<String, String> conn = client.connect()) {
			String pong = conn.sync().ping();
			response.put("status", "success");
			response.put("reachable", true);
			response.put("ping", pong);
			response.put("message", "connection successful");
		} catch (Exception e) {
			response.put("status", "error");
			response.put("reachable", false);
			response.put("message", rootMessage(e));
		} finally {
			if (transientClient) {
				client.shutdown();
			}
		}
		return response;
	}

	/** List keys matching a pattern, annotated with their data type. */
	public List<KeyEntry> scanKeys(Connections connection, String pattern, int limit) {
		String match = (pattern == null || pattern.isBlank()) ? "*" : pattern.trim();
		int cap = Math.max(1, Math.min(limit <= 0 ? 100 : limit, 10000));
		final List<String> names = new ArrayList<>();
		ScanArgs args = ScanArgs.Builder.matches(match).limit(200);
		ScanCursor cursor = ScanCursor.INITIAL;
		int guard = 0;
		try (StatefulRedisConnection<String, String> conn = clientFor(connection).connect()) {
			RedisCommands<String, String> sync = conn.sync();
			while (names.size() < cap && guard++ < 1000) {
				KeyScanCursor<String> result = sync.scan(cursor, args);
				names.addAll(result.getKeys());
				if (result.isFinished()) {
					break;
				}
				cursor = ScanCursor.of(result.getCursor());
			}
		}
		final List<String> scoped = names.size() > cap ? new ArrayList<>(names.subList(0, cap)) : names;
		return withConnection(connection, sync -> {
			List<KeyEntry> entries = new ArrayList<>();
			for (String name : scoped) {
				String type = sync.type(name);
				if (type != null && !"none".equalsIgnoreCase(type)) {
					entries.add(new KeyEntry(name, type));
				}
			}
			return entries;
		});
	}

	/**
	 * Collect exact key count and instance-wide memory information, then estimate
	 * the largest keys by checking MEMORY USAGE on a bounded SCAN sample.
	 */
	public RedisStatsResponse getStats(Connections connection) {
		try (StatefulRedisConnection<String, String> conn = clientFor(connection).connect()) {
			RedisCommands<String, String> sync = conn.sync();
			long totalKeys = sync.dbsize();
			Map<String, Long> memoryInfo = parseInfoLongs(sync.info("memory"));
			Long usedMemory = memoryInfo.get("used_memory");
			Long maxMemory = memoryInfo.getOrDefault("maxmemory", 0L);
			if (maxMemory != null && maxMemory == 0L) {
				maxMemory = null;
			}

			Set<String> sampledNames = new LinkedHashSet<>();
			ScanCursor cursor = ScanCursor.INITIAL;
			boolean scanComplete = false;
			int guard = 0;
			while (sampledNames.size() < STATS_SCAN_LIMIT && guard++ < 10_000) {
				KeyScanCursor<String> result = sync.scan(cursor, ScanArgs.Builder.limit(500));
				boolean hitSampleLimit = false;
				for (String name : result.getKeys()) {
					sampledNames.add(name);
					if (sampledNames.size() >= STATS_SCAN_LIMIT) {
						hitSampleLimit = true;
						break;
					}
				}
				scanComplete = result.isFinished() && !hitSampleLimit;
				if (result.isFinished() || hitSampleLimit) {
					break;
				}
				cursor = ScanCursor.of(result.getCursor());
			}

			List<String> names = new ArrayList<>(sampledNames);
			List<RedisStatsResponse.LargestKey> largestKeys = new ArrayList<>();
			boolean memoryUsageAvailable = names.isEmpty();
			if (!names.isEmpty()) {
				RedisAsyncCommands<String, String> async = conn.async();
				conn.setAutoFlushCommands(false);
				List<RedisFuture<Long>> usageResults = new ArrayList<>(names.size());
				List<RedisFuture<String>> typeResults = new ArrayList<>(names.size());
				try {
					for (String name : names) {
						usageResults.add(async.memoryUsage(name));
						typeResults.add(async.type(name));
					}
				} finally {
					conn.flushCommands();
					conn.setAutoFlushCommands(true);
				}

				for (int i = 0; i < usageResults.size(); i++) {
					try {
						Long bytes = usageResults.get(i).get();
						String type = typeResults.get(i).get();
						if (bytes != null && type != null && !"none".equalsIgnoreCase(type)) {
							memoryUsageAvailable = true;
							largestKeys.add(new RedisStatsResponse.LargestKey(names.get(i), type, bytes));
						}
					} catch (Exception ignored) {
						// Older Redis versions or restricted ACLs may not allow MEMORY USAGE.
					}
				}
			}
			largestKeys.sort(Comparator.comparingLong(RedisStatsResponse.LargestKey::memoryBytes).reversed());
			if (largestKeys.size() > STATS_TOP_KEY_LIMIT) {
				largestKeys = new ArrayList<>(largestKeys.subList(0, STATS_TOP_KEY_LIMIT));
			}

			return new RedisStatsResponse(totalKeys, usedMemory, maxMemory, names.size(),
					STATS_SCAN_LIMIT, scanComplete, memoryUsageAvailable, largestKeys);
		}
	}

	private Map<String, Long> parseInfoLongs(String info) {
		Map<String, Long> values = new HashMap<>();
		for (String line : info.split("\\r?\\n")) {
			int separator = line.indexOf(':');
			if (separator <= 0) {
				continue;
			}
			try {
				values.put(line.substring(0, separator), Long.parseLong(line.substring(separator + 1).trim()));
			} catch (NumberFormatException ignored) {
				// Ignore INFO values that are not integer counters.
			}
		}
		return values;
	}

	public KeyValueResponse getKey(Connections connection, String key) {
		String k = requireKey(key);
		return withConnection(connection, sync -> {
			String type = sync.type(k);
			if ("none".equalsIgnoreCase(type)) {
				throw new ResponseStatusException(HttpStatus.NOT_FOUND, "key does not exist: " + k);
			}
			long ttl = sync.ttl(k);
			Object value = null;
			long size = 0;
			switch (type) {
				case "string" -> {
					String v = sync.get(k);
					value = v;
					size = v == null ? 0 : v.length();
				}
				case "hash" -> {
					Map<String, String> m = sync.hgetall(k);
					value = m;
					size = sync.hlen(k);
				}
				case "list" -> {
					List<String> l = sync.lrange(k, 0, -1);
					value = l;
					size = sync.llen(k);
				}
				case "set" -> {
					Set<String> s = sync.smembers(k);
					value = new ArrayList<>(s);
					size = sync.scard(k);
				}
				case "zset" -> {
					List<ScoredValue<String>> z = sync.zrangeWithScores(k, 0, -1);
					value = z.stream()
							.map(sv -> new KeyValueResponse.ScoredMember(sv.getValue(), sv.getScore()))
							.collect(Collectors.toList());
					size = sync.zcard(k);
				}
				default -> throw new IllegalStateException("unsupported key type: " + type);
			}
			return new KeyValueResponse(type, value, ttl, size);
		});
	}

	/** Create a key of any supported type. */
	public void createKey(Connections connection, KeyCreateRequest request) {
		if (request == null) {
			throw badRequest("request body is required");
		}
		String key = requireKey(request.key());
		String type = request.type() == null ? null : request.type().trim().toLowerCase();
		if (type == null || type.isBlank()) {
			throw badRequest("type is required");
		}
		switch (type) {
			case "string" -> withConnection(connection, sync -> {
				sync.set(key, request.stringValue() == null ? "" : request.stringValue());
				return null;
			});
			case "list" -> {
				List<String> values = requireNonEmpty(request.listValues(), "list requires at least one element");
				withConnection(connection, sync -> {
					sync.rpush(key, values.toArray(new String[0]));
					return null;
				});
			}
			case "set" -> {
				List<String> values = requireNonEmpty(request.listValues(), "set requires at least one member");
				withConnection(connection, sync -> {
					sync.sadd(key, values.toArray(new String[0]));
					return null;
				});
			}
			case "hash" -> {
				Map<String, String> fields = request.hashFields();
				if (fields == null || fields.isEmpty()) {
					throw badRequest("hash requires at least one field");
				}
				withConnection(connection, sync -> {
					sync.hset(key, fields);
					return null;
				});
			}
			case "zset" -> {
				List<KeyValueResponse.ScoredMember> members = request.zsetMembers();
				if (members == null || members.isEmpty()) {
					throw badRequest("sorted set requires at least one member");
				}
				withConnection(connection, sync -> {
					for (KeyValueResponse.ScoredMember m : members) {
						sync.zadd(key, m.score(), m.member());
					}
					return null;
				});
			}
			default -> throw badRequest("unknown type: " + type);
		}
		if (request.ttl() != null && request.ttl() > 0) {
			withConnection(connection, sync -> {
				sync.expire(key, request.ttl());
				return null;
			});
		}
	}

	/** Apply a type-specific mutation to an existing key. */
	public void mutateKey(Connections connection, KeyMutationRequest request) {
		if (request == null) {
			throw badRequest("request body is required");
		}
		String key = requireKey(request.key());
		String op = request.op() == null ? null : request.op().trim().toLowerCase();
		if (op == null || op.isBlank()) {
			throw badRequest("op is required");
		}
		switch (op) {
			case "set" -> withConnection(connection, sync -> {
				sync.set(key, request.value() == null ? "" : request.value());
				if (request.ttl() != null && request.ttl() > 0) {
					sync.expire(key, request.ttl());
				}
				return null;
			});
			case "lpush", "rpush" -> {
				List<String> values = requireNonEmpty(request.values(), "list elements are required");
				withConnection(connection, sync -> {
					if ("lpush".equals(op)) {
						sync.lpush(key, values.toArray(new String[0]));
					} else {
						sync.rpush(key, values.toArray(new String[0]));
					}
					return null;
				});
			}
			case "lrem" -> {
				List<String> values = requireNonEmpty(request.values(), "list elements are required");
				withConnection(connection, sync -> {
					for (String v : values) {
						sync.lrem(key, 0, v);
					}
					return null;
				});
			}
			case "sadd" -> {
				List<String> values = requireNonEmpty(request.values(), "members are required");
				withConnection(connection, sync -> {
					sync.sadd(key, values.toArray(new String[0]));
					return null;
				});
			}
			case "srem" -> {
				List<String> values = requireNonEmpty(request.values(), "members are required");
				withConnection(connection, sync -> {
					sync.srem(key, values.toArray(new String[0]));
					return null;
				});
			}
			case "hset" -> {
				Map<String, String> fields = request.hashFields();
				if (fields != null && !fields.isEmpty()) {
					withConnection(connection, sync -> {
						sync.hset(key, fields);
						return null;
					});
				} else {
					if (isBlank(request.field())) {
						throw badRequest("field is required");
					}
					withConnection(connection, sync -> {
						sync.hset(key, request.field(), request.value() == null ? "" : request.value());
						return null;
					});
				}
			}
			case "hdel" -> {
				List<String> fields = requireNonEmpty(request.values(), "fields are required");
				withConnection(connection, sync -> {
					sync.hdel(key, fields.toArray(new String[0]));
					return null;
				});
			}
			case "zadd" -> {
				List<KeyValueResponse.ScoredMember> members = request.zsetMembers();
				if (members != null && !members.isEmpty()) {
					withConnection(connection, sync -> {
						for (KeyValueResponse.ScoredMember m : members) {
							sync.zadd(key, m.score(), m.member());
						}
						return null;
					});
				} else {
					if (isBlank(request.member())) {
						throw badRequest("member is required");
					}
					if (request.score() == null) {
						throw badRequest("score is required");
					}
					withConnection(connection, sync -> {
						sync.zadd(key, request.score(), request.member());
						return null;
					});
				}
			}
			case "zrem" -> {
				List<String> members = requireNonEmpty(request.values(), "members are required");
				withConnection(connection, sync -> {
					sync.zrem(key, members.toArray(new String[0]));
					return null;
				});
			}
			case "rename" -> {
				if (isBlank(request.newKey())) {
					throw badRequest("new key name is required");
				}
				withConnection(connection, sync -> {
					sync.rename(key, request.newKey());
					return null;
				});
			}
			case "copy" -> {
				if (isBlank(request.newKey())) {
					throw badRequest("destination key name is required");
				}
				// COPY needs Redis 6.2+; DUMP/RESTORE works on any version and
				// preserves the value and TTL.
				withConnection(connection, sync -> {
					byte[] dump = sync.dump(key);
					if (dump == null) {
						throw new ResponseStatusException(HttpStatus.NOT_FOUND, "key does not exist: " + key);
					}
					long ttl = sync.ttl(key);
					sync.restore(request.newKey(), ttl > 0 ? ttl * 1000 : 0, dump);
					return null;
				});
			}
			case "expire" -> {
				if (request.ttl() == null || request.ttl() <= 0) {
					throw badRequest("ttl must be a positive number of seconds");
				}
				withConnection(connection, sync -> {
					sync.expire(key, request.ttl());
					return null;
				});
			}
			case "persist" -> withConnection(connection, sync -> {
				sync.persist(key);
				return null;
			});
			case "incr" -> {
				long amount = request.amount() == null ? 1 : request.amount();
				withConnection(connection, sync -> {
					sync.incrby(key, amount);
					return null;
				});
			}
			case "decr" -> {
				long amount = request.amount() == null ? 1 : request.amount();
				withConnection(connection, sync -> {
					sync.decrby(key, amount);
					return null;
				});
			}
			default -> throw badRequest("unknown op: " + op);
		}
	}

	public long deleteKey(Connections connection, String key) {
		String k = requireKey(key);
		return withConnection(connection, sync -> sync.del(k));
	}

	/** Delete multiple keys at once; returns the number of keys removed. */
	public long deleteKeys(Connections connection, List<String> keys) {
		if (keys == null || keys.isEmpty()) {
			throw badRequest("keys are required");
		}
		return withConnection(connection, sync -> sync.del(keys.toArray(new String[0])));
	}

	/** Drop and close the cached client for a connection (call on update/delete). */
	public void evictClient(Long connectionId) {
		RedisClient client = clients.remove(connectionId);
		if (client != null) {
			client.shutdown();
		}
	}

	private <T> T withConnection(Connections connection, Function<RedisCommands<String, String>, T> action) {
		try (StatefulRedisConnection<String, String> conn = clientFor(connection).connect()) {
			return action.apply(conn.sync());
		}
	}

	private RedisClient clientFor(Connections connection) {
		return clients.computeIfAbsent(connection.getConnectionId(), id -> buildClient(connection));
	}

	private RedisClient buildClient(Connections connection) {
		RedisURI.Builder builder = RedisURI.builder()
				.withHost(connection.getHost())
				.withPort(connection.getPort())
				.withTimeout(Duration.ofSeconds(8));
		String username = trimToNull(connection.getRedisUserName());
		String password = trimToNull(connection.getRedisPassword());
		if (username != null) {
			builder.withAuthentication(username, password == null ? "" : password);
		} else if (password != null) {
			builder.withPassword(password);
		}
		return RedisClient.create(builder.build());
	}

	private List<String> requireNonEmpty(List<String> values, String message) {
		if (values == null || values.isEmpty()) {
			throw badRequest(message);
		}
		return values;
	}

	private String requireKey(String key) {
		if (isBlank(key)) {
			throw badRequest("key is required");
		}
		return key;
	}

	private ResponseStatusException badRequest(String message) {
		return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
	}

	private boolean isBlank(String value) {
		return value == null || value.isBlank();
	}

	private String trimToNull(String value) {
		return (value == null || value.isBlank()) ? null : value.trim();
	}

	private String rootMessage(Throwable throwable) {
		Throwable current = throwable;
		while (current.getCause() != null) {
			current = current.getCause();
		}
		return current.getMessage() == null ? current.getClass().getSimpleName() : current.getMessage();
	}
}
