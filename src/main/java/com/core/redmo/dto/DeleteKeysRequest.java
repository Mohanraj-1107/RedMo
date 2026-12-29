package com.core.redmo.dto;

import java.util.List;

/** Payload for deleting multiple keys at once. */
public record DeleteKeysRequest(List<String> keys) {
}
