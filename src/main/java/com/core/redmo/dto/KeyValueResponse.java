package com.core.redmo.dto;

/**
 * Value of a Redis key, normalised for a UI.
 * {@code value} is a String for type "string", a Map for "hash", a List for
 * "list"/"set", and a List of ScoredMember for "zset".
 */
public record KeyValueResponse(String type, Object value, long ttl, long size) {

	public record ScoredMember(String member, double score) {
	}
}
