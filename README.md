# RedMo

A visualization tool for your Redis — add, update, delete, and manage keys through a UI.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Java](https://img.shields.io/badge/Java-17-orange.svg)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4-6db33f.svg)
![React](https://img.shields.io/badge/React-18-61dafb.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6.svg)

## Features

- Manage Redis connections — add, test, connect, edit, and delete profiles
- Browse keys with their data types
- Create, view, edit, and delete keys — string, list, set, hash, and sorted set
- Dark and light mode

## Tech Stack

- **Backend** — Spring Boot 4 (Java 17) + MySQL + Lettuce
- **Frontend** — React + Vite + TypeScript

## Prerequisites

- JDK 17+
- Node.js 20+
- MySQL running at `localhost:3306` (user `root`)
- A Redis server to connect to

## Getting Started

### Backend

```bash
./mvnw spring-boot:run   # Windows: mvnw.cmd spring-boot:run
```

Starts the API at `http://localhost:8080/redis/api`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Opens `http://localhost:5173` and proxies API calls to the backend.

## Configuration

Backend settings live in `src/main/resources/application.properties`:

- `spring.datasource.*` — MySQL connection
- `server.servlet.context-path` — API prefix

## License

[MIT](LICENSE)
