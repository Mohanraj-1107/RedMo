package com.core.redmo.dto;

import java.util.List;
import java.util.Map;

/**
 * Payload for creating a Redis key of any supported type. Only the field that
 * matches {@code type} is used; the others are ignored.
 *
 * <ul>
 *   <li>{@code type=string} -> {@code stringValue}</li>
 *   <li>{@code type=list}   -> {@code listValues}</li>
 *   <li>{@code type=set}    -> {@code listValues}</li>
 *   <li>{@code type=hash}   -> {@code hashFields}</li>
 *   <li>{@code type=zset}   -> {@code zsetMembers}</li>
 * </ul>
 */
public record KeyCreateRequest(
		String key,
		String type,
		String stringValue,
		List<String> listValues,
		Map<String, String> hashFields,
		List<KeyValueResponse.ScoredMember> zsetMembers,
		Long ttl) {
}
