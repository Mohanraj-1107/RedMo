package com.core.redmo.dto;

import java.util.List;

/** Redis instance memory and selected-database key statistics. */
public record RedisStatsResponse(
		long totalKeys,
		Long usedMemoryBytes,
		Long maxMemoryBytes,
		int sampledKeys,
		int sampleLimit,
		boolean scanComplete,
		boolean memoryUsageAvailable,
		List<LargestKey> largestKeys) {

	public record LargestKey(String name, String type, long memoryBytes) {
	}
}
