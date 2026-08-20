# Database Schema

Core entities:
- User: customer, delivery agent and admin identities.
- Agent: current location and availability.
- Zone: configurable geographical rectangle.
- RateCard: B2B/B2C pricing by origin/destination zone plus COD surcharge.
- Order: package, addresses, calculated weights, charge, assignment and status.
- TrackingEvent: append-only status history with timestamp and actor.

An order stores both actual and volumetric weight and uses `billableKg = max(actualWeightKg, volumetricKg)`.
