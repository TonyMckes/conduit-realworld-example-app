# Test Execution Summary: Conduit (CSE731 Final Project)

**Tool:** Playwright · **Workers:** 1 (serial, shared database) · **Machine:** MacBook Air, macOS, Node.js v24, PostgreSQL 16

## Overall (per browser, 29 Nov 2026)

| Total | Passed | Failed | Pass rate | Duration |
|---|---|---|---|---|
| 61 | 39 | 22 | **63.9 %** | 1.9 min |

All 22 failures come from application bugs (19 distinct bugs, see `BUGS.md`). No failure was caused by the test code.

## By module (Chromium)

| Module | Spec file | Tests | Passed | Failed | Pass rate |
|---|---|---|---|---|---|
| Registration & Authentication | auth.spec.ts | 8 | 8 | 0 | 100 % |
| Articles CRUD | articles.spec.ts | 9 | 7 | 2 | 77.8 % |
| Comments, Favorites, Follow, Settings | social.spec.ts | 8 | 7 | 1 | 87.5 % |
| Bypass testing | bypass.spec.ts | 14 | 4 | 10 | 28.6 % |
| Unauthorized access | access.spec.ts | 12 | 10 | 2 | 83.3 % |
| Network failures | network.spec.ts | 10 | 3 | 7 | 30.0 % |
| **Total** | | **61** | **39** | **22** | **63.9 %** |

## By technique (Chromium)

| Technique | Tests | Passed | Failed |
|---|---|---|---|
| E2E workflows (positive, negative, edge) | 22 | 20 | 2 |
| Client-side validation | 2 | 1 | 1 |
| Bypass-UI | 6 | 4 | 2 |
| Bypass-API | 8 | 0 | 8 |
| Access control (UI + API) | 13 | 11 | 2 |
| Network failure simulation | 10 | 3 | 7 |

## Cross-browser results

| Browser | Engine | Total | Passed | Failed | Pass rate |
|---|---|---|---|---|---|
| Chromium | Blink | 61 | 39 | 22 | 63.9 % |
| Firefox | Gecko | 61 | 39 | 22 | 63.9 % |
| WebKit | WebKit (Safari) | 61 | 39 | 22 | 63.9 % ¹ |
| **All browsers** | | **183** | **117** | **66** | **63.9 %** |

¹ The first WebKit run reported 37 / 24: TC03 and TC06 failed with a Playwright `ENOENT … .trace` error, not an assertion, because the Firefox and WebKit runs were started at the same time and deleted each other's files in the shared `test-results` folder. Each browser now writes to its own folder (`test-results/<browser>`). The WebKit re-run on its own gave 39 / 22, the same as the other browsers, and TC03/TC06 passed.

## Cross-browser differences
- The same 22 tests fail in all three browsers, so every bug is browser-independent (they are server-side or React logic bugs).
- **TC53 / TC54 (BUG-14)** behave worse in Firefox and WebKit: after a dropped login/sign-up request the whole page goes blank (the navbar disappears). In Chromium the page stays up but shows no error.

## Observations
- The main workflows (register, log in, write/edit/delete articles, comment, favorite, follow) all work.
- Most defects were found by **bypass testing**: the server trusts the browser's validation and checks almost nothing itself (10 of 14 bypass tests failed).
- The second-largest group is **network failure handling**: the frontend swallows connection errors, so users get no feedback and can lose data (7 of 10 failed).
- Two critical defects: Settings silently resets the password (BUG-01), and an email can be moved onto another user's account (BUG-04).
