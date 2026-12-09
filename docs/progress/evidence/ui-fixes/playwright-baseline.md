# Playwright baseline before the UI fixes

Run on 9 Dec 2026 against commit eff75c7 (before Wave 1), in the cloud copy, with a fresh `tracex_fresh_e2e` database.

Result: 48 of 49 tests passed.

Before this run, two onboarding tests (E2E-03, E2E-04) failed because the request access page has used role cards instead of a role select since the redesign. Their fix is in the same commit as this note. The one remaining failure, P6-E2E-02, read a test id that the batch page shows twice (header and overview); the same commit points it at the overview.

The phase 6, 7 and 8 suites call Windows PowerShell cleanup scripts. In the cloud copy a stand-in ran the same Java cleanup code from each script, so all 49 tests ran.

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
| phase06.spec.ts | P6-E2E-02 | Fail |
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
