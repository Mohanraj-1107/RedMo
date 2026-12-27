# RedMo

A Redis connection manager: store connection profiles, test/connect to them, and browse keys and values in a web UI.

- **Backend** — Spring Boot 4 (Java 17) + MySQL + Lettuce
- **Frontend** — React + Vite + TypeScript

## Prerequisites

- JDK 17+
- MySQL running at `localhost:3306` (user `root`, empty password). The `redisDB` database is created automatically.
- Node.js 20+
- One or more Redis servers to connect to

## Run the backend

```bash
./mvnw spring-boot:run   # or: mvnw.cmd spring-boot:run
```

Starts the API at `http://localhost:8080/redis/api`.

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Opens `http://localhost:5173` and proxies API calls to the backend.

## Configuration

Backend settings live in `src/main/resources/application.properties`:

- `spring.datasource.*` — MySQL connection (default: `localhost:3306`, `root`, empty password)
- `server.servlet.context-path` — API prefix (`/redis/api`)

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/redis/api/connection` | List connection profiles |
| POST | `/redis/api/connection` | Create a profile |
| PUT/DELETE | `/redis/api/connection/{id}` | Update / delete a profile |
| POST | `/redis/api/connection/test` | Test an unsaved profile |
| POST | `/redis/api/connection/test/{id}` | Test a saved profile |
| POST | `/redis/api/connection/connect/{id}` | Verify connectivity and update status |
| GET | `/redis/api/connection/{id}/keys` | List keys with their data types (supports `pattern` and `limit`) |
| GET | `/redis/api/connection/{id}/key?key=` | Read a key's value (any type) |
| POST | `/redis/api/connection/{id}/key` | Create a key of any type (`{key, type, ...}`) |
| POST | `/redis/api/connection/{id}/key/op` | Type-specific mutation (`set`, `lpush`, `rpush`, `lrem`, `sadd`, `srem`, `hset`, `hdel`, `zadd`, `zrem`) |
| DELETE | `/redis/api/connection/{id}/key?key=` | Delete a key |

### Create key payloads

`type` is one of `string`, `list`, `set`, `hash`, `zset`; only the matching field is used.

| type | field | example |
| --- | --- | --- |
| `string` | `stringValue` | `{"key":"k","type":"string","stringValue":"hi","ttl":300}` |
| `list` / `set` | `listValues` | `{"key":"k","type":"list","listValues":["a","b"]}` |
| `hash` | `hashFields` | `{"key":"k","type":"hash","hashFields":{"f":"v"}}` |
| `zset` | `zsetMembers` | `{"key":"k","type":"zset","zsetMembers":[{"member":"m","score":1.5}]}` |
