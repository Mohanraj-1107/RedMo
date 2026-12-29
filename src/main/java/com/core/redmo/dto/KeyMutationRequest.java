package com.core.redmo.dto;

import java.util.List;
import java.util.Map;

/**
 * A single, type-specific mutation on an existing key.
 *
 * <p>Supported operations and the fields they use:
 * <ul>
 *   <li>{@code set}  -> {@code value}, optional {@code ttl} (string update)</li>
 *   <li>{@code lpush}/{@code rpush} -> {@code values} (prepend / append)</li>
 *   <li>{@code lrem} -> {@code values} (remove all occurrences)</li>
 *   <li>{@code sadd}/{@code srem} -> {@code values}</li>
 *   <li>{@code hset} -> single: {@code field} + {@code value}; multi: {@code hashFields}</li>
 *   <li>{@code hdel} -> {@code values} (fields)</li>
 *   <li>{@code zadd} -> single: {@code member} + {@code score}; multi: {@code zsetMembers}</li>
 *   <li>{@code zrem} -> {@code values} (members)</li>
 *   <li>{@code rename} -> {@code newKey}</li>
 *   <li>{@code copy} -> {@code newKey} (duplicate the key)</li>
 *   <li>{@code expire} -> {@code ttl} seconds</li>
 *   <li>{@code persist} -> remove expiry</li>
 *   <li>{@code incr} -> {@code amount} (default 1)</li>
 *   <li>{@code decr} -> {@code amount} (default 1)</li>
 * </ul>
 */
public record KeyMutationRequest(
		String key,
		String op,
		String value,
		List<String> values,
		String field,
		String member,
		Double score,
		Long ttl,
		Map<String, String> hashFields,
		List<KeyValueResponse.ScoredMember> zsetMembers,
		String newKey,
		Long amount) {
}
