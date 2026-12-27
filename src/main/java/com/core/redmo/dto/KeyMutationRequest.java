package com.core.redmo.dto;

import java.util.List;

/**
 * A single, type-specific mutation on an existing key.
 *
 * <p>Supported operations and the fields they use:
 * <ul>
 *   <li>{@code set}  -> {@code value}, optional {@code ttl} (string update)</li>
 *   <li>{@code lpush}/{@code rpush} -> {@code values} (prepend / append)</li>
 *   <li>{@code lrem} -> {@code values} (remove all occurrences)</li>
 *   <li>{@code sadd}/{@code srem} -> {@code values}</li>
 *   <li>{@code hset} -> {@code field} + {@code value}</li>
 *   <li>{@code hdel} -> {@code values} (fields)</li>
 *   <li>{@code zadd} -> {@code member} + {@code score}</li>
 *   <li>{@code zrem} -> {@code values} (members)</li>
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
		Long ttl) {
}
