# Last-Mile Delivery Tracker

A full-stack delivery management platform implementing customer/admin order creation, configurable zone-based pricing, volumetric-weight billing, COD surcharge, agent assignment, tracking history, failed-delivery rescheduling, and notifications.

## Stack
- Backend: Node.js, Express, TypeScript
- Database: PostgreSQL + Prisma
- Frontend: React + Vite
- Auth: JWT + bcrypt
- Notifications: SMTP email via Nodemailer; SMS provider can be added
- Deployment: Render/Railway for API and Vercel/Render for frontend

## Setup

### Backend
```bash
cd backend
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run seed
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Backend defaults to `http://localhost:5000`, frontend to `http://localhost:5173`.

See `docs/API.md`, `docs/DB_SCHEMA.md`, and `docs/SYSTEM_DESIGN.md`.
