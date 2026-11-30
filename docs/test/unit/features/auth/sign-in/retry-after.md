# Sign-in Retry-After parsing and wait copy

- Status: PASS
- Last run: 2026-11-30 14:38:16 (UTC+8)
- Environment: Windows, Node 24.20.0, pnpm 12.18.0, Vitest 5.1.0
- Command: pnpm test:unit tests/unit/server/auth/proxy.test.ts tests/unit/features/auth/sign-in/retry-after.test.ts
- Results: 4 passed here (7ms); suite 208 passed, 0 failed/skipped, 47 files, 3.84s.
- Criteria: parses positive integer delay-seconds and future HTTP-dates; rejects zero, negative, empty, non-finite (`Infinity`, `NaN`), malformed, and elapsed values; formats seconds under 60s and singular/plural minutes from 60s up without contradictory "shortly" copy.

## Run History

| Run (UTC+8) | Result | Duration |
| --- | --- | --- |
| 2026-11-13 16:03:09 | 4 passed | 620ms suite |
| 2026-11-13 16:07:20 | 4 passed | 608ms suite |
| 2026-11-13 16:20:19 | 4 passed | 546ms suite |
| 2026-11-13 16:36:03 | 4 passed | 604ms suite |
| 2026-11-13 16:40:30 | 4 passed | 562ms suite |
| 2026-11-13 16:43:20 | 4 passed | 491ms suite |
| 2026-11-13 16:50:09 | 4 passed | 484ms suite |
| 2026-11-13 16:55:34 | 4 passed | 509ms suite |
| 2026-11-30 14:38:16 | 4 passed | 3.84s suite |
