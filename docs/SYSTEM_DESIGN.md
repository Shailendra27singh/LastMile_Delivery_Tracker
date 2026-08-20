# System Design

## Rate Calculation Engine
At order quote time, pickup and drop coordinates are mapped to configured zones. Volumetric weight follows the required formula `(L × B × H) / 5000`. The billable weight is the higher of actual and volumetric weight. The engine selects a RateCard using pickup zone, drop zone and order type (B2B/B2C). The charge is `baseRate + billableKg × perKgRate`, with the configured COD surcharge added only for COD orders. Rate cards are database records, so pricing is configurable by admins rather than hardcoded.

## Zone Detection
The reference implementation uses configurable latitude/longitude rectangles. This keeps zone detection deterministic and fast. A production deployment can replace the rectangle lookup with geocoding plus polygon/GIS boundaries without changing the pricing interface.

## Auto Assignment
Available agents with known current coordinates are loaded and ranked by Haversine distance from the pickup location. The nearest available agent is assigned and marked BUSY in a transaction. A production version can add periodic location updates, Redis geospatial indexing, workload limits and a fallback zone-based assignment strategy.

## Order Lifecycle and Immutable History
Order status is stored on the Order for fast filtering, while every transition is inserted into TrackingEvent with actor and timestamp. Existing tracking events are never updated or deleted by the application. This provides a complete customer-facing timeline and an audit trail for administrators.

## Failed Delivery
An agent/admin changes an order to FAILED, creating a tracking event and triggering customer notification. The customer can provide a new date. The order becomes RESCHEDULED and its previous agent is cleared so a new assignment can be made for the next attempt.

## Roles and Security
JWT authentication distinguishes CUSTOMER, AGENT and ADMIN. Endpoint middleware restricts privileged actions. Passwords are hashed with bcrypt. Production deployment should additionally enforce HTTPS, rate limiting, validation, secure cookies/token storage, audit logging, secret management and strict CORS.

## Notifications
The API uses Nodemailer for email when SMTP configuration is present. SMS is represented as an integration point and can be connected to a free-tier provider. Every status change invokes the notification service.

## Deployment
Deploy PostgreSQL on a managed provider, run Prisma migrations, deploy the API to Render/Railway and the frontend to Vercel/Render. Set environment variables in the hosting platforms rather than committing secrets.
