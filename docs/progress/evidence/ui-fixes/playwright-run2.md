# Playwright run after UI fix run 2 (Waves 4 to 6)

Run on 9 Dec 2026 in the cloud copy, with a fresh `tracex_fresh_e2e` database, after the Wave 4, 5 and 6 commits.

Result: 49 of 49 tests passed.

The first run after the waves passed 46 of 49. Two of the 3 failures were real problems in the new screens, fixed in the follow-up commit; the third did not come back:

- P6-E2E-02 timed out opening Print QR label from the batch page More menu. Playwright scrolls the button into view before it clicks, and the menu closed on that scroll event. The menu now follows its button when the page scrolls and only closes when the button leaves the screen. A unit test covers it.
- P6-E2E-09 found a colour contrast failure (axe) on the "Held" label in the dispatch queue in dark mode, added in Wave 4. The label now sits on the hold colour background, like the On hold badge (10.7:1).
- P51-E2E-03 showed "Could not reach TraceX" once while signing in during its axe pass. Nothing was changed for it, and it passed in the re-run and in the full run after the fixes.

The 3 tests passed on their own after the fixes, and then the whole suite passed again from a fresh database.

A screenshot and axe pass then covered 17 pages changed in run 2 (dashboard as administrator, inspector and coordinator, dispatch queue, batches, batch page, batch page More menu, start recall from the Recalls page, recalls, notifications, activity log, import, inspections, profile, settings, the no-access page, and the public trace page) at 1440 and 390 px in light and dark: 68 scans, 0 axe violations, no sideways scroll, no console errors, and each page had its own tab title.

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
