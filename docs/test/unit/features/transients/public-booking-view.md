# Public booking storefront view helpers

- Status: PASS
- Last run: 2026-12-18 18:49:37 (UTC+8)
- Runtime: Windows, Node 24.20.0, pnpm 12.18.0, Vitest 5.1.0
- Command: `pnpm exec vitest run tests/unit/features/notifications/schemas.test.ts tests/unit/features/transients tests/unit/features/dashboard`
- Result: 9 passed here (13 ms); 25 passed, 0 failed, 0 skipped across 5 files, 712 ms.
- Target file: [tests/unit/features/transients/public-booking-view.test.ts](../../../../tests/unit/features/transients/public-booking-view.test.ts) -> [src/features/transients/public-booking-view.ts](../../../../src/features/transients/public-booking-view.ts)

## Verified criteria

- Builds deduplicated room photo slide lists placing preview covers first followed by captioned gallery shots.
- Formats `HH:mm` stay times (`formatStayTime`), plain room scope labels (`getScopeLabel`), `Male`/`Female` labels (`getGuestSexLabel`), and adult/child summaries (`formatGuestsSummary`).
- Parses and encodes bounded When (`checkIn`/`checkOut`) and Who (`adults >= 1`, `children >= 0`, sum `<= 20`) URL query params cleanly across `/book`, `/book/[roomId]`, and `/book/[roomId]/request`.
- Derives non-technical availability status and capacity diagnostics across `WHOLE_ROOM` and `BED` scopes.
- Filters and sorts published rooms using exact `BigInt` centavo comparisons and builds encoded OpenStreetMap area links, Google Maps turn-by-turn direction URLs (`buildMapDirectionsUrl`), and Grab passenger ride-booking deep links (`buildGrabBookingUrl`) targeting pinned coordinates (`dropOffLatitude`, `dropOffLongitude`) or fallback street addresses.
- Computes unavailable Asia/Manila nights (`computeUnavailableNightDates`) from active half-open `[startDate, endDate)` allocations for both `WHOLE_ROOM` and shared `BED` scopes, preserving same-day turnover check-in/check-out.
- Finds the earliest occupied night after check-in (`findFirstUnavailableNightAfter`) and blocks ranges spanning across occupied dates (`isRangeBlockedByUnavailableDates`) while permitting abutting same-day check-out.

## Run History

| Run (UTC+8) | Command | Result | Duration |
| --- | --- | --- | --- |
| 2026-12-18 18:49:37 | `pnpm exec vitest run tests/unit/features/notifications/schemas.test.ts tests/unit/features/transients tests/unit/features/dashboard` | 9 passed (25/25 across 5 files) | 13 ms (712 ms total) |
| 2026-11-30 15:17:32 | `pnpm test:unit` | 9 passed (suite: 208/208 across 47 files) | 15 ms (3.96 s suite) |
| 2026-11-27 20:29:14 | `pnpm test:unit` | 9 passed (suite: 219/219 across 51 files) | 14 ms (3.83 s suite) |
| 2026-11-23 15:08:01 | `pnpm test:unit tests/unit/features/transients/public-booking-view.test.ts tests/unit/server/mail/booking-mailer.test.ts` | 9 passed (suite: 194/194 across 48 files) | 3.76 s suite |
| 2026-11-23 14:56:18 | `pnpm test:unit tests/unit/server/mail/booking-mailer.test.ts tests/unit/features/transients/public-booking-view.test.ts` | 9 passed (suite: 194/194 across 48 files) | 3.39 s suite |
| 2026-11-22 21:46:58 | `pnpm test:unit tests/unit/features/transients/public-booking-view.test.ts` | 9 passed (suite: 188/188 across 47 files) | 18 ms (5.36 s suite) |
| 2026-11-17 21:17:04 | `pnpm test:unit tests/unit/features/transients/public-booking-view.test.ts` | 6 passed (suite: 169/169 across 43 files) | 19 ms (6.36 s suite) |
| 2026-11-17 20:50:50 | pnpm test:unit tests/unit/features/transients/public-booking-view.test.ts | 5 passed (suite: 168/168 across 43 files) | 10 ms (3.22 s suite) |

