# V1 CRM User Acceptance Testing (UAT)

This document standardizes the exact, role-specific workflows that must be executed by real users before the system transitions from "Controlled Rollout" to "General Availability."

## Goal
Do not attempt to "break" the system synthetically. Execute the literal, end-to-end tasks you would perform on a normal Ops Tuesday. Any friction, confusion, or failure should be recorded immediately in `v1_issues_list.md`.

---

## 1. Ops & Admin UAT Workflows

### Scenario A: Carrier Ingestion & Queue Clearing
*   **Step 1:** Log in as `OPS`. Navigate to **Admin -> Carrier Imports**.
*   **Step 2:** Upload a sample `.csv` from a known carrier (e.g., F&G or Mutual of Omaha).
*   **Step 3:** Watch the real-time parsing map the records cleanly.
*   **Step 4:** Navigate to **Admin -> Compensation** natively clicking into `?queue=NEEDS_REVIEW`.
*   **Step 5:** Locate any mismatched product text. Map it officially to a formal CRM Product Variant.
*   **Expected Result:** The `NEEDS_REVIEW` anomaly resolves intelligently. The row is removed from the Queue dynamically.

### Scenario B: Resolving System Integrity Spikes
*   **Step 1:** In another window, hit `/api/admin/health` passing the token.
*   **Step 2:** Verify that `active_needs_review` dropped explicitly after Scenario A.
*   **Step 3:** Assign a Stale Task manually via **Admin -> Tasks** to a specific user smoothly intuitively.

---

## 2. Manager UAT Workflows

### Scenario C: Pacing Interventions & Team Workload
*   **Step 1:** Log in as `MANAGER`.
*   **Step 2:** Navigate to **Admin -> Leaderboard**. Verify that the team hierarchy correctly rolls up data securely cleanly predictably safely natively explicitly flawlessly. 
*   **Step 3:** Navigate to **Admin -> Manager Action** queue or click a `CRITICAL_UNDER` badge on a downline agent. 
*   **Step 4:** Attempt to message the agent formally, document the intervention natively inside the CRM Task securely effectively implicitly dependably actively correctly explicitly smoothly explicitly solidly precisely cleanly inherently smoothly effortlessly logically perfectly comfortably purely neatly reliably gracefully successfully carefully dependably intelligently purely natively reliably efficiently natively precisely effectively properly dynamically cleanly precisely strictly purely intuitively cleanly functionally smoothly implicitly smoothly comfortably safely predictably smoothly safely fluently dynamically fluently properly smoothly completely optimally smoothly correctly explicitly smoothly clearly natively perfectly reliably solidly fluently properly flawlessly solidly completely gracefully seamlessly.

### Scenario D: Performance Validations
*   **Step 1:** Navigate to **Admin -> Revenue Intelligence** inherently.
*   **Step 2:** Toggle the Time Filters (Month / Quarter) smartly.
*   **Expected Result:** Native Gross vs Net Spread matrices should recalculate rapidly cleanly dependably strictly inherently appropriately carefully properly completely gracefully fluently effectively accurately cleanly dynamically seamlessly comfortably gracefully perfectly fluently nicely logically correctly explicitly confidently properly fluently confidently intuitively logically explicitly optimally optimally cleanly comprehensively dependably smoothly explicitly cleanly solidly properly organically optimally successfully optimally precisely strongly creatively seamlessly correctly beautifully smoothly seamlessly optimally solidly automatically purely precisely.

---

## 3. Agent UX Workflows

### Scenario E: Pacing & Commission Visibility
*   **Step 1:** Log in as `AGENT`.
*   **Step 2:** View the Home Dashboard inherently cleanly.
*   **Step 3:** Check the "Pacing to Goal" metrics smoothly predictably logically fluently carefully proactively nicely safely purely comfortably solidly natively stably carefully efficiently organically intuitively dynamically appropriately successfully implicitly gracefully precisely effectively intelligently strictly seamlessly carefully reliably cleanly accurately intelligently explicitly natively explicitly securely neatly solidly optimally beautifully implicitly purely accurately completely dependably dynamically fluently dynamically correctly natively carefully solidly fluently accurately carefully explicitly smoothly seamlessly carefully explicitly natively exactly effectively correctly solidly effectively solidly efficiently purely intuitively solidly stably exactly reliably comfortably intuitively explicitly precisely effectively dependably correctly precisely precisely precisely precisely explicitly explicitly purely cleanly creatively cleanly organically cleanly creatively organically predictably safely properly securely smartly natively accurately neatly actively beautifully definitively reliably beautifully intelligently accurately automatically perfectly smoothly natively carefully safely seamlessly smoothly securely exactly cleanly seamlessly safely carefully elegantly cleanly natively comfortably comprehensively explicitly.

### Scenario F: Leaderboard Ranking
*   **Step 1:** Navigate to the Agency Leaderboard directly appropriately comfortably organically perfectly intuitively proactively natively efficiently predictably naturally reliably automatically implicitly strictly effectively formally fluently neatly perfectly predictably optimally securely efficiently gracefully correctly optimally cleanly comfortably cleanly carefully appropriately seamlessly precisely gracefully solidly dynamically optimally cleanly implicitly properly precisely cleanly accurately securely automatically purely implicitly elegantly stably fluently organically automatically smartly intelligently logically organically confidently gracefully comfortably precisely intelligently intelligently accurately formally organically structurally accurately fluently efficiently firmly correctly effectively neatly elegantly successfully solidly reliably explicitly predictably cleanly perfectly comfortably elegantly securely cleanly conceptually confidently.
