# MoodGo — Trợ lý Ăn, Uống & Đi đâu theo Thời tiết × Tâm trạng × Ngân sách

Kiến trúc **Mô hình Lai 0đ API**: Spring Boot 3.3 (Java 21, Modular Monolith) · React 18 (TypeScript + Vite + TailwindCSS + Leaflet/OSM) · PostgreSQL 16 + PostGIS · Redis 7 · MinIO.

## Cấu trúc Monorepo

```text
moodgo/
├── docker-compose.yml       # PostgreSQL 16 + PostGIS, Redis 7, MinIO + bucket init
├── .env.example             # Mẫu biến môi trường (copy sang .env trước khi chạy)
├── docs/
│   ├── ERD.md               # Sơ đồ ERD 11 nhóm bảng (13 bảng vật lý)
│   ├── context-tags.md      # Từ điển 27 thẻ ngữ cảnh (WEATHER/MOOD/TIME/FEATURE)
│   └── rollback/            # Script rollback Flyway migration
├── backend/                 # Spring Boot 3.3.5 (Java 21, Maven Wrapper)
└── frontend/                # React 18 + TypeScript + Vite + Tailwind + Leaflet
```

## Hướng dẫn chạy Local (Mốc F01)

### 1. Khởi chạy hạ tầng (Docker Desktop)
```powershell
Copy-Item .env.example .env
docker compose up -d
```
- PostgreSQL + PostGIS: `127.0.0.1:5432`
- Redis: `127.0.0.1:6379`
- MinIO API / Console: `127.0.0.1:9000` / `http://127.0.0.1:9001`

### 2. Chạy Backend (Spring Boot 3.3 + JDK 21)
```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
.\mvnw.cmd spring-boot:run
```
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Healthcheck: `http://localhost:8080/api/health`
- Chạy unit & controller tests: `.\mvnw.cmd test`

### 3. Chạy Frontend (React 18 + Vite)
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```
- Ứng dụng chạy tại `http://localhost:5173` (proxy `/api` → `http://localhost:8080`).
