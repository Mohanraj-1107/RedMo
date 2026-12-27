package com.core.redmo.dto;

/**
 * Payload for creating, updating, and testing a connection profile.
 * Username and password are optional (Redis can run without auth).
 */
public record ConnectionRequest(
		String connectionName,
		String host,
		Integer port,
		String redisUserName,
		String redisPassword) {
}
