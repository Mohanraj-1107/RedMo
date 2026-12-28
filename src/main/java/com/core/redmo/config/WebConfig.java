package com.core.redmo.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Allows the React dev server (Vite) to call the API. The dev server can land
 * on any local port (5173, 5174, ...), so localhost/127.0.0.1 origins are
 * allowed by pattern rather than pinned to a single port. Requests also arrive
 * with an Origin header even through the Vite proxy, so this must be broad
 * enough or mutations return 403.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

	@Override
	public void addCorsMappings(CorsRegistry registry) {
		registry.addMapping("/**")
				.allowedOriginPatterns("http://localhost:*", "http://127.0.0.1:*")
				.allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
				.allowedHeaders("*");
	}
}
