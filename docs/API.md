# API Documentation

Base URL: `/api`

## Authentication
- `POST /auth/register`
- `POST /auth/login`

## Orders
- `POST /orders/quote` — calculate zone, volumetric weight, billable weight and charge.
- `POST /orders` — create order.
- `GET /orders/my` — customer orders.
- `GET /orders` — admin order list.
- `GET /orders/:id/tracking` — tracking timeline.
- `PATCH /orders/:id/status` — agent/admin status update.
- `POST /orders/:id/reschedule` — customer reschedule after failure.
- `POST /orders/:id/auto-assign` — admin nearest-agent assignment.

## Admin/Agent
- `GET /agents/available` — available agents.

All protected endpoints require `Authorization: Bearer <JWT>`.
