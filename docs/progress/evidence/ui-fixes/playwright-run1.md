# Playwright run after UI fix run 1 (Waves 1 to 3)

Run on 9 Dec 2026 in the cloud copy, with a fresh `tracex_fresh_e2e` database, after the Wave 1, 2 and 3 commits.

Result: 49 of 49 tests passed.

The first run after the waves passed 42 of 49. The 7 failures were tests that still expected the old behaviour, and they were updated in the follow-up commit:

- E2E-02 expected the old sign-in error text ("Invalid username or password").
- P6-E2E-02 and P6-E2E-08 relied on the create batch form picking a product, unit and dates for the user. The form now starts empty, so the tests choose them.
- P6-E2E-03 relied on the inspection form starting with a verdict, a rating and every check set to Pass. The tests now answer each check. It also read the raw server text "Validation failed"; the reason is now shown in plain words under the verdict.
- P6-E2E-09 found that the dispatch queue dropped its tab panel while loading, so the selected tab pointed at a missing element (axe `aria-valid-attr-value`). The panel now stays in the page while it loads.
- P7-E2E-04 read the old status line on the public QR page, which the freshness banner replaced. It now checks the "Dispatched to the seller" step.
- P7-E2E-05 failed only in a copy whose `node_modules` was a link outside the project (fonts blocked by Vite). It passes in a normal copy.

A screenshot and axe pass then covered 12 changed pages (sign in, request access, activation, code entry, home, old trace link, public trace page as fresh, use soon and expired, batch page, create batch, record inspection) at 1440 and 390 px in light and dark: 48 scans, 0 axe violations, no sideways scroll, no console errors, and each page had its own tab title.

The phase 6, 7 and 8 suites call Windows PowerShell cleanup scripts. In the cloud copy a stand-in ran the same Java cleanup code from each script.

| Spec | Test | Result |
|---|---|---|
| phase05-1.spec.ts | P51-E2E-01 (Check 3) | Pass |
| phase05-1.spec.ts | P51-E2E-02 (Check 4) | Pass |
| phase05-1.spec.ts | P51-E2E-03 (Check 5) | Pass |
| phase05-1.spec.ts | P51-E2E-04 (Check 6) | Pass |
| phase05-1.spec.ts | P51-E2E-05 (Check 7) | Pass |
| phase05-1.spec.ts | P51-E2E-06 (Check 8) | Pass |
| phase05-1.spec.ts | P51-E2E-07 (Check 9) | Pass |
| phase05.spec.ts | E2E-01 (Check 5 & Check 13) | Pass |
| phase05.spec.ts | E2E-02 (Check 5) | Pass |
| phase05.spec.ts | E2E-03 (Check 6) | Pass |
| phase05.spec.ts | E2E-04 (Check 6) | Pass |
| phase05.spec.ts | E2E-05 (Check 7 & Check 13) | Pass |
| phase05.spec.ts | E2E-06 (Check 7) | Pass |
| phase05.spec.ts | E2E-07 (Check 7) | Pass |
| phase05.spec.ts | E2E-08 (Check 7) | Pass |
| phase05.spec.ts | E2E-09 (Check 8 & Check 9) | Pass |
| phase05.spec.ts | E2E-10 (Check 10 & Check 14) | Pass |
| phase05.spec.ts | E2E-11 (Check 11) | Pass |
| phase06.spec.ts | P6-E2E-01 | Pass |
| phase06.spec.ts | P6-E2E-02 | Pass |
| phase06.spec.ts | P6-E2E-03 | Pass |
| phase06.spec.ts | P6-E2E-04 | Pass |
| phase06.spec.ts | P6-E2E-05 | Pass |
| phase06.spec.ts | P6-E2E-06 | Pass |
| phase06.spec.ts | P6-E2E-07 (Check 8) | Pass |
| phase06.spec.ts | P6-E2E-08 (Check 9) | Pass |
| phase06.spec.ts | P6-E2E-09 | Pass |
| phase06.spec.ts | P6-E2E-10 | Pass |
| phase07.spec.ts | P7-E2E-01 | Pass |
| phase07.spec.ts | P7-E2E-02 | Pass |
| phase07.spec.ts | P7-E2E-03 | Pass |
| phase07.spec.ts | P7-E2E-04 | Pass |
| phase07.spec.ts | P7-E2E-05 | Pass |
| phase07.spec.ts | P7-E2E-06 | Pass |
| phase07.spec.ts | P7-E2E-07 | Pass |
| phase07.spec.ts | P7-E2E-08 | Pass |
| phase07.spec.ts | P7-E2E-09 | Pass |
| phase08.spec.ts | P8-E2E-01 | Pass |
| phase08.spec.ts | P8-E2E-02 | Pass |
| phase09.spec.ts | P9-E2E-01 | Pass |
| phase09.spec.ts | P9-E2E-02 | Pass |
| phase09.spec.ts | P9-E2E-03 | Pass |
| phase09.spec.ts | P9-E2E-04 | Pass |
| phase10-1.spec.ts | P101-E2E-01 | Pass |
| phase10-1.spec.ts | P101-E2E-02 | Pass |
| phase10.spec.ts | P10-E2E-01 | Pass |
| phase10.spec.ts | P10-E2E-02 | Pass |
| phase11.spec.ts | P11-E2E-01 | Pass |
| redesign-r4.spec.ts | R4-E2E-01 | Pass |
