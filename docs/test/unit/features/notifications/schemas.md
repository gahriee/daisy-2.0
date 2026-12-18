# Notification helpers unit verification

- Status: PASS
- Last run: 2026-12-18 18:49:37 (UTC+8)
- Runtime: Windows, Vitest 5.1.0
- Command: `pnpm exec vitest run tests/unit/features/notifications/schemas.test.ts tests/unit/features/transients tests/unit/features/dashboard`
- Result: 3 passed here (24 ms); 25 passed, 0 failed, 0 skipped across 5 files, 712 ms.
- Target file: [tests/unit/features/notifications/schemas.test.ts](tests/unit/features/notifications/schemas.test.ts) -> [src/features/notifications/schemas.ts](src/features/notifications/schemas.ts)

## Verified criteria

- Maps active notification key prefixes (`invoice:`, `booking_request:`, `maintenance:`, `sec:`) to explicit categories.
- Sorts unread notifications ahead of read notifications and orders newest `createdAt` first within each group.
- Deduplicates, trims, and chunks notification keys into batches of at most 50 keys matching `POST /api/notifications/read`.

## Run History

| Run (UTC+8) | Command | Result | Duration |
| --- | --- | --- | --- |
| 2026-11-17 00:44:38 | `pnpm test:unit tests/unit/features/notifications/schemas.test.ts tests/unit/offline/sw-policy.test.ts` | 3 passed (suite: 162/162 across 42 files) | 24 ms (3.06 s suite) |
| 2026-12-18 16:21:18 | `pnpm exec vitest run tests/unit/features/notifications/schemas.test.ts tests/unit/server/notifications/web-push.test.ts` | 3 passed (5/5 across 2 files) | 15 ms (711 ms total) |
| 2026-12-18 18:49:37 | `pnpm exec vitest run tests/unit/features/notifications/schemas.test.ts tests/unit/features/transients tests/unit/features/dashboard` | 3 passed (25/25 across 5 files) | 24 ms (712 ms total) |

