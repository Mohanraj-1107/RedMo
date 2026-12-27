package com.core.redmo.dto;

/** A Redis key name together with its data type, as returned by the key list. */
public record KeyEntry(String name, String type) {
}
