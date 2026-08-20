# Testing Checklist

- Register/login as customer.
- Create B2B and B2C quotes.
- Verify volumetric formula `(L*B*H)/5000`.
- Verify billable weight is max(actual, volumetric).
- Verify intra-zone and inter-zone rate lookup.
- Verify COD surcharge.
- Verify order creation.
- Verify immutable tracking events.
- Verify nearest available agent assignment.
- Verify each delivery status transition.
- Mark an order FAILED and reschedule it.
- Verify admin order filtering can be added on top of the indexed order fields.
- Configure SMTP and verify status email delivery.
