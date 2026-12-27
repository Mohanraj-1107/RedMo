package com.core.redmo.exception;

import io.lettuce.core.RedisException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;

/**
 * Converts exceptions into a consistent JSON body: {@code {status, message}}.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

	@ExceptionHandler(ResponseStatusException.class)
	public ResponseEntity<Map<String, Object>> handleStatus(ResponseStatusException ex) {
		Map<String, Object> body = new HashMap<>();
		body.put("status", "error");
		body.put("message", ex.getReason());
		return ResponseEntity.status(ex.getStatusCode()).body(body);
	}

	@ExceptionHandler(RedisException.class)
	public ResponseEntity<Map<String, Object>> handleRedis(RedisException ex) {
		Map<String, Object> body = new HashMap<>();
		body.put("status", "error");
		body.put("message", rootMessage(ex));
		return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(body);
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<Map<String, Object>> handleGeneric(Exception ex) {
		Map<String, Object> body = new HashMap<>();
		body.put("status", "error");
		body.put("message", ex.getMessage() == null ? "internal server error" : ex.getMessage());
		return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
	}

	private String rootMessage(Throwable throwable) {
		Throwable current = throwable;
		while (current.getCause() != null) {
			current = current.getCause();
		}
		return current.getMessage() == null ? current.getClass().getSimpleName() : current.getMessage();
	}
}
