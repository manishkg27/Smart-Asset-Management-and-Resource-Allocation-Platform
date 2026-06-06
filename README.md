# Smart Asset Management and Resource Allocation Platform

A full-stack web application for managing institutional assets (cameras, laptops, audio gear, etc.), with category grouping, QR-based identification, role-based booking workflow, real-time inventory tracking, and admin analytics.

## Repository Structure

```
smart-asset-platform/
├── backend/                # Node.js + Express + MongoDB API
│   ├── src/
│   │   ├── config/         # env, db, logger, cors
│   │   ├── constants/      # roles, statuses, enums
│   │   ├── middlewares/    # auth, validate, errorHandler, rateLimit
│   │   ├── models/         # User, Category, Asset, Booking, Notification, AuditLog
│   │   ├── validators/     # zod request schemas
│   │   ├── services/       # business logic (atomic booking ops live here)
│   │   ├── controllers/    # thin HTTP adapters
│   │   ├── routes/v1/      # API v1 endpoints
│   │   ├── utils/          # ApiError, ApiResponse, token, cookie, pagination
│   │   └── seeds/seed.js   # admin + sample data
│   ├── tests/              # jest unit + integration
│   ├── server.js           # http + graceful shutdown
│   ├── app.js              # express middleware chain
│   ├── Dockerfile
│   ├── .env.example
│   └── package.json
├── docs/                   # design doc, ERD, API contract (Phase-2)
├── docker-compose.yml
└── README.md
```

## Tech Stack

**Backend:** Node.js 20, Express 4, Mongoose 8, MongoDB 7, JWT (access + refresh), bcrypt, zod, pino, helmet, express-rate-limit, swagger-jsdoc + swagger-ui-express, qrcode.

**Frontend (coming in the next step):** React 18, Vite, Redux Toolkit + RTK Query, react-router-dom, axios, react-hook-form + zod, tailwindcss, recharts, lucide-react, react-hot-toast.

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js >= 18
- MongoDB >= 6 (running locally on port 27017, or via Docker)
- npm

### 2. Backend setup
```bash
cd backend
cp .env.example .env
# Edit .env and set strong values for JWT_ACCESS_SECRET and JWT_REFRESH_SECRET
# (use: openssl rand -hex 64)

npm install
npm run seed          # creates admin user + sample data
npm run dev           # starts API on http://localhost:5000
```

### 3. Verify
- API health: <http://localhost:5000/health>
- Swagger docs: <http://localhost:5000/api/v1/docs>
- Root: <http://localhost:5000/>

**Default admin login (after seeding):**
- email: `admin@iitr.ac.in`
- password: `ChangeMe!2026`

## Quick Start (Docker)

```bash
# from repo root
docker compose up -d --build
# wait ~10s for mongo to be ready
docker compose exec backend node src/seeds/seed.js
```

API is then available on `http://localhost:5000`.

## API Overview (v1)

All responses follow:
```json
{ "success": true, "statusCode": 200, "message": "OK", "data": {}, "meta": {} }
```

| Module        | Base path            | Highlights                                                          |
|---------------|----------------------|---------------------------------------------------------------------|
| Auth          | `/api/v1/auth`       | register, login, refresh, logout, me, change-password, forgot       |
| Users         | `/api/v1/users`      | admin user CRUD, role mgmt, profile, reset password                 |
| Categories    | `/api/v1/categories` | list, get, create, update, soft-delete                              |
| Assets        | `/api/v1/assets`     | list, get, create, update, soft-delete, QR, availability check     |
| Bookings      | `/api/v1/bookings`   | create, list, my, active, overdue, approve, reject, issue, return   |
| Notifications | `/api/v1/notifications` | list, mark read, mark all read, unread count, delete            |
| Analytics     | `/api/v1/analytics`  | overview, utilization, top-assets, category-dist, trends, users     |
| Audit Logs    | `/api/v1/audit-logs` | list, by-id, export (Phase-2)                                       |
| System        | `/health`, `/`       | health-check, root                                                  |
| Docs          | `/api/v1/docs`       | Swagger UI                                                          |

### Auth flow
- `POST /auth/login` returns `{user, accessToken}` and sets an httpOnly `rt` cookie containing the refresh token.
- The frontend stores `accessToken` in memory (Redux) and uses the cookie for silent refresh.
- `POST /auth/refresh-token` rotates both.
- `POST /auth/logout` clears the cookie and bumps `tokenVersion` to invalidate all sessions.

### Atomic booking flow (race-condition safe)
`POST /bookings` creates a `pending` booking. `PATCH /bookings/:id/approve` does:
1. `findOneAndUpdate` on `Asset` with guard `availableQuantity: { $gte: qty }` and `$inc: { availableQuantity: -qty }`.
2. If matched `null` → 409.
3. Otherwise transitions booking to `approved` with `status: 'pending'` guard.
4. If the booking transition lost the race (someone else cancelled), it compensates by reverting the inventory change.
5. Writes `AuditLog` and sends a `Notification`.

Return path is symmetric — increment + flip status in a single update.

## Error Contract

| Status | Meaning                                                                  |
|--------|--------------------------------------------------------------------------|
| 400    | Malformed JSON / wrong content-type / query parse error                  |
| 401    | Missing / invalid / expired access token or refresh cookie               |
| 403    | Authenticated but role / ownership check fails                           |
| 404    | Resource not found (intentionally opaque; same for "not yours")          |
| 409    | State conflict — duplicate, insufficient inventory, already-approved     |
| 422    | Validation failed (zod) — semantic, not syntactic                        |
| 429    | Rate-limit hit                                                           |
| 500    | Unhandled — logged with requestId, generic message to client             |

## Environment Variables

See `backend/.env.example`. All values are validated at boot via zod.

## NPM Scripts

| Script               | Description                                                |
|----------------------|------------------------------------------------------------|
| `npm start`          | Run in production mode                                     |
| `npm run dev`        | Run with nodemon                                           |
| `npm test`           | Run jest test suite                                        |
| `npm run test:coverage` | Run tests with coverage                                |
| `npm run seed`       | Insert / update default admin and sample data              |
| `npm run seed:destroy` | Delete all data                                         |

## Roadmap

- [x] Backend MVP — all CRUD + atomic booking + analytics
- [ ] Frontend (React + Vite + RTK Query)
- [ ] Email notifications (Nodemailer)
- [ ] Real-time notifications (Socket.IO)
- [ ] Scheduled overdue scanner (node-cron)
- [ ] Maintenance tracking module
- [ ] QR camera scanning (html5-qrcode)
- [ ] Audit log CSV export
- [ ] Asset image upload (Cloudinary / multer)
- [ ] PWA offline browse
- [ ] OAuth (Google) login
