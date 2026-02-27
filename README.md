# Tax-Advantaged Strategy Landing Page Funnel

A production-ready Next.js 14 (App Router) + Tailwind landing page funnel.  
Converts Meta ad traffic → pre-qualified leads → booked Calendly appointments.

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file
cp .env.example .env.local

# 3. Fill in values (see Environment Variables below)

# 4. Start dev server
npm run dev
# → http://localhost:3000
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_META_PIXEL_ID` | Yes (prod) | Your Meta Pixel ID from Events Manager |
| `NEXT_PUBLIC_CALENDLY_URL` | Yes | Your Calendly scheduling link (e.g. `https://calendly.com/your-name/30min`) |
| `VANILLASOFT_WEBHOOK_URL` | Optional | VanillaSoft inbound webhook URL. If empty, leads are logged to console. |

---

## Deploy to Vercel

```bash
# Option A — Vercel CLI
npm i -g vercel
vercel --prod

# Option B — Vercel Dashboard
# 1. Push this repo to GitHub / GitLab
# 2. Go to https://vercel.com/new → Import repository
# 3. Add env vars under Project Settings → Environment Variables
# 4. Deploy
```

**Set environment variables in Vercel:**  
Project Settings → Environment Variables → add `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_CALENDLY_URL`, `VANILLASOFT_WEBHOOK_URL`.

---

## Calendly Setup — Redirect to /thank-you

To redirect users to your confirmation page after booking:

1. Log into [Calendly](https://calendly.com).
2. Go to **Event Types** → select your event → **Edit**.
3. Scroll to **Confirmation Page**.
4. Select **Redirect to an external site**.
5. Enter: `https://YOURDOMAIN.com/thank-you`
6. Save.

> Meta Pixel booking events fire on `/thank-you`. If Calendly does NOT redirect, events will not fire.

---

## Verify Meta Events

1. Go to [Meta Events Manager](https://business.facebook.com/events_manager).
2. Select your Pixel → **Test Events** tab.
3. Enter your live URL and click **Open Website**.
4. Complete a test booking — you should see:
   - `PageView` on every page load
   - `Booked_Call` (custom) on `/thank-you`
   - `Schedule` on `/thank-you`

---

## Test the Lead API

```bash
curl -X POST https://YOURDOMAIN.com/api/lead \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "Alex",
    "last_name": "Smith",
    "email": "alex@example.com",
    "phone": "5550001234",
    "state": "CA",
    "employment_status": "self_employed",
    "income_range": "100k_150k",
    "goal": "tax_reduction",
    "time_horizon": "3_7",
    "tcpa": true,
    "utm_source": "facebook",
    "utm_campaign": "test-campaign"
  }'
```

**Expected response:**
```json
{ "ok": true }
```

**Locally (without webhook):** the payload is printed to your terminal/console.

---

## Compliance Notes

- This page does **not** mention "IUL" or "life insurance" anywhere.
- No guaranteed return claims.
- TCPA consent is captured on the phone field.
- FAQ section includes required "not financial/tax/legal advice" disclosures.
- Footer repeats compliance disclaimer sitewide.
- `robots: noindex` is set by default in `layout.tsx` — change to `index: true` when ready to go live.

---

## Project Structure

```
app/
  layout.tsx          # Root layout, Meta Pixel, Inter font
  globals.css         # Tailwind + design system
  page.tsx            # Landing page (all sections)
  thank-you/
    page.tsx          # Confirmation + Pixel booking events
  api/
    lead/
      route.ts        # Lead capture API (validate → webhook)
components/
  MetaPixel.tsx       # Client component — fbq init + PageView
  CalendlyWidget.tsx  # Calendly inline embed with prefill
```
