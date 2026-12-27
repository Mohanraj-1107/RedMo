# AGENTS.md

## Overview
"RedMo" — a Redis connection manager. Two apps:

- **Backend**: Spring Boot 4.1.0 (Java 17), single Maven module, package `com.core.redmo`. Stores Redis connection profiles in MySQL and talks to Redis via **Lettuce**.
- **Frontend**: React + Vite + TypeScript in `frontend/`.

## Commands
Use the Maven wrapper (`./mvnw` on Unix, `mvnw.cmd` on Windows).

Backend:
- `./mvnw spring-boot:run` — start API on :8080
- `./mvnw test` — run all tests
- `./mvnw -Dtest=RedmoApplicationTests test` — single test class
- `./mvnw clean package` — build jar

Frontend (from `frontend/`):
- `npm install` — first time only
- `npm run dev` — dev server on :5173 (proxies `/redis` → :8080)
- `npm run build` — `tsc --noEmit` type-check + Vite production build

## Prerequisites / gotchas
- **MySQL must be running** at `localhost:3306`, user `root`, empty password. `RedmoApplicationTests` is `@SpringBootTest` and fails without it. The `redisDB` database auto-creates (`createDatabaseIfNotExist=true`); schema is Hibernate-managed (`ddl-auto=update`) — **no migration files**.
- The app **manages external Redis servers**; it does not bundle one. Redis servers to connect to are separate prerequisites.
- Frontend needs Node 20+.

## Architecture
- Backend is layered `controller → service → repository` (Spring Data JPA).
- `RedisService` (Lettuce) performs real Redis ops: it caches one `RedisClient` per connection id and opens a fresh connection per operation (so a dead server never leaves stale pooled connections). `evictClient(id)` is called on update/delete.
- API DTOs are Java records: `ConnectionRequest`, `SetKeyRequest`, `KeyValueResponse`. The `Connections` entity is not used as a request body.
- `Connections` maps to MySQL table `Connections`; `ConnectionStatus` enum (`UP`/`DOWN`/`ISSUE`) is persisted as `EnumType.STRING`.

## API
All endpoints are prefixed by `server.servlet.context-path=/redis/api`:

- `GET/POST /connection`, `GET/PUT/DELETE /connection/{id}`
- `POST /connection/test` (unsaved profile), `POST /connection/test/{id}`, `POST /connection/connect/{id}`
- `GET /connection/{id}/keys?pattern=&limit=`, `GET /connection/{id}/key?key=`, `POST/DELETE /connection/{id}/key`

Responses are `{status, message, ...}`; errors are normalized by `GlobalExceptionHandler`.

## Notes
- `Connections.redisPassword` is `@JsonProperty(WRITE_ONLY)` — accepted on input, never serialized.
- `createdOn`/`modifiedOn` are `Long` epoch millis set via `@PrePersist`/`@PreUpdate`. Do **not** reintroduce `@CreationTimestamp`/`@UpdateTimestamp` — Hibernate 6 does not support them on `Long`.
- Lettuce version is managed by the Spring Boot parent; the pom declares `io.lettuce:lettuce-core` with no version.
