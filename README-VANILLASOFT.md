# VanillaSoft & Vercel Postgres Lead Integration

This project uses Vercel Postgres and a highly resilient integration architecture to ensure all leads are delivered to VanillaSoft.

## How it works

1. The frontend form submits via `POST /api/lead`.
2. The endpoint normalizes data, validates with Zod, and calculates an **idempotency key**.
3. If duplicate, it returns ok. 
4. If unique, the lead is stored in Vercel Postgres (`leads` table).
5. The system performs an immediate POST to VanillaSoft (fast-path).
6. Success or failure data is saved to `lead_deliveries`.
7. If VanillaSoft is down, Vercel Cron hits `/api/retry-vanillasoft` every 5 minutes to automatically retry with exponential backoff.

## Database Setup

1. Enable **Vercel Postgres (Neon)** in your Vercel project dashboard under the "Storage" tab.
2. Link the database to your environment. This will automatically inject `POSTGRES_URL`, `POSTGRES_USER`, etc., into your Vercel environment.
3. Access your database via Vercel DB prompt or Data Explorer and run the schema found in `db/schema.sql`.

## Environment Variables required in Vercel

```env
# Injected via Vercel Postgres integration automatically:
POSTGRES_URL="..."
POSTGRES_PRISMA_URL="..."
POSTGRES_URL_NON_POOLING="..."
POSTGRES_USER="..."
POSTGRES_HOST="..."
POSTGRES_PASSWORD="..."
POSTGRES_DATABASE="..."

# Custom VanillaSoft Vars
VANILLASOFT_WEBHOOK_URL="https://your.vanillasoft.endpoint/..."
VANILLASOFT_API_KEY="" # Optional, if required by your endpoint

# Custom Cron Execution Secret
CRON_SECRET="generate_a_secure_random_string"
```

> **Important**: Add the exact `CRON_SECRET` to your environment variables on Vercel so the cron job verifies execution. Your client-side cron invocation should automatically add this header on Vercel: `Authorization: Bearer <CRON_SECRET>`

## Local Testing with cURL

You can test the endpoint using the following cURL. (Ensure you run `npm run dev` and have a linked neon database).

```bash
curl -X POST http://localhost:3000/api/lead \
-H "Content-Type: application/json" \
-d '{
  "first_name": "Test",
  "last_name": "User",
  "email": "test@example.com",
  "phone": "555-555-5555",
  "state": "CA",
  "age": "45",
  "main_reason": "Protect what I’ve built",
  "retirement_accounts": ["401k", "IRA"]
}'
```

Test the Cron Job locally:
```bash
curl -X GET http://localhost:3000/api/retry-vanillasoft
# (If CRON_SECRET is set, pass -H "Authorization: Bearer YOUR_SECRET")
```

## Production Observability

You can view near real-time statistics of queued, sent, and failed leads, as well as fetch error payloads utilizing the Admin API endpoint:

```bash
# Returns JSON counts and failed payloads
curl -X GET "https://<your_domain>/api/admin/health?token=<YOUR_CRON_SECRET>"
```
