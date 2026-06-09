# Visual Testing Current State Report

Refreshed on: 2026-06-03

This report supersedes older findings that said the frontend did not build, scenario auth still used a mock token, and `reset-debug-data.sql` used the broad `+7700%` selector. Those findings are no longer current in this workspace.

## 1. Executive Summary

### Current status

The `logistics-visualizer` workspace is now buildable and materially more usable than in the earlier diagnosis, but it is still only **partially end-to-end verified**.

Evidence:
- `npm run build` now succeeds in [assignment-visualizer](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer) using the rebuilt [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx).
- The scenario runner authenticates through real login in [scripts/assignment-visual-tests/lib/auth.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/lib/auth.js), method `loginAsAdmin`, instead of returning a mock JWT.
- Scenario `01-custom-basic.js` now creates a real courier/order/assignment flow through [scenarioSetup.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/lib/scenarioSetup.js), method `createContractorAssignmentScenario`.
- Scenario `09-movement-otp-confirmation.js` now derives `routeIds`, `courierIds`, and `assignmentIds` from created data before calling `/api/v1/logistics/debug/simulation/start`.
- [reset-debug-data.sql](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/dev-db/reset-debug-data.sql) is now scoped to `DEBUG_SCENARIO_%` and `@test.local` markers only.

### What is working in source

- Frontend dashboard builds.
- Operations dashboard layout exists and is actively maintained in [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx).
- Map now shows:
  - pickup and dropoff markers with richer popups
  - courier markers with availability and route info
  - selected-route stop markers via `CircleMarker`
  - preview route polylines
  - mounted legend in the page
- Frontend-side visualization seeding exists inside `SimulationTab` via `createSeededOverlay(...)` in [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx).

### What remains unverified or incomplete

- Runtime success against the real backend is still `NOT VERIFIED` in this report because no live scenario execution was performed.
- Backend scenario seeding via `POST /api/v1/logistics/debug/scenarios/{scenarioName}` is still backend-owned and was not runtime-verified here.
- Scenarios `03` through `08` still exist as placeholders or partials and are not confirmed runnable.
- Courier names in the snapshot are still backend-owned and may still be synthetic unless the backend repo was separately updated.

## 2. Commands Executed For This Refresh

### Executed

1. Command:
```powershell
npm run build
```
Working directory:
`c:\Users\LENOVO\Desktop\JavaThings\logistics-visualizer\assignment-visualizer`

Result:
Succeeded

Output summary:
- `tsc -b && vite build`
- produced `dist/index.html`, CSS bundle, and JS bundle
- no TypeScript build errors

Conclusion:
The current frontend worktree builds successfully.

2. Commands:
Multiple `Get-Content -Raw` reads for:
- [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx)
- [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx)
- [auth.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/lib/auth.js)
- [scenarioSetup.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/lib/scenarioSetup.js)
- [01-custom-basic.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/scenarios/01-custom-basic.js)
- [09-movement-otp-confirmation.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/scenarios/09-movement-otp-confirmation.js)
- [run-all.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/run-all.js)
- [verify-users.sql](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/dev-db/verify-users.sql)
- [activate-couriers.sql](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/dev-db/activate-couriers.sql)
- [reset-debug-data.sql](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/dev-db/reset-debug-data.sql)

Result:
Succeeded

Output summary:
Used to refresh all source-based findings below.

### NOT EXECUTED

1. Scenario runner execution  
Result: `NOT EXECUTED`  
Reason: would mutate backend state and requires valid runtime credentials and service readiness.

2. Backend startup / Docker / Maven build  
Result: `NOT EXECUTED`  
Reason: outside current writable workspace and not required to confirm the source-level changes in this refresh.

3. Live browser verification of responsive breakpoints  
Result: `NOT EXECUTED`  
Reason: local Vite dev server startup is still blocked in this environment by the Windows `spawn EPERM` issue previously observed.

## 3. Frontend Status

### Build status

Yes, the frontend currently builds.

Evidence:
- `npm run build` succeeded in [assignment-visualizer](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer).

### Login and token handling

Frontend token handling still exists and remains real-token based.

Evidence:
- [authApi.ts](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/api/authApi.ts) function `setAuthToken`
- [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx) function `handleLogin`

Runtime success:
- `NOT VERIFIED`

### Dashboard layout state

The page is now explicitly structured as:
- left operations dashboard
- top-right map area
- bottom-right tab content panel

Evidence:
- [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx): `workspace`, `data-panel`, `main-panel`, `map-panel`, `bottom-panel`
- [index.css](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/index.css): `.workspace`, `.data-panel`, `.main-panel`, `.map-panel`, `.bottom-panel`

### Simulation tab state

The Simulation tab now contains grouped sections:
- `Backend status`
- `Scenario selection`
- `City and scope controls`
- `Entity counts`
- `Route and assignment settings`
- `Seed test data`
- `Actions`
- `Logs and results`

Evidence:
- `SimulationTab` in [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx)
- `SimulationSection` in the same file

### Seeding behavior

Frontend-side visualization seeding is now present and explicitly separated from real backend data.

Evidence:
- `SeedFormState`, `SeededOverlayState`, `createSeededOverlay(...)`, `handleSeedOverlay(...)`, `handleClearSeededData(...)` in [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx)

Important limitation:
- This seeded overlay is **not real backend state**. It is merged into the UI through `withOverlaySummary(...)` and marked as a visualization overlay in `dataSources.simulation`.

## 4. Real-State Verification

### Conclusion

The frontend now renders **both**:

A) real backend state from `/api/v1/logistics/debug/**`  
and  
B) optional frontend-only visualization overlay data when the seeding panel is used

This means the answer is:

**B) frontend contains fallback/test visualization data paths**, but they are now explicitly separated from real backend state rather than pretending to be backend truth.

Evidence:
- Real backend API usage: [logisticsDebugApi.ts](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/api/logisticsDebugApi.ts)
- Frontend-only overlay generation: `createSeededOverlay(...)` in [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx)
- Merge point: `withOverlaySummary(...)` in the same file

No local JSON fixture files were found in the current workspace refresh.

## 5. Map Data Analysis

| Point Type | DTO Source | Color/Icon | Popup Fields | Real Data? | Problems |
|---|---|---|---|---|---|
| courier | `CourierMapDto` from `AssignmentMapProps.couriers` in [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx) | `greenIcon` for `EMPLOYEE`, `blueIcon` for `CONTRACTOR`, `yellowIcon` when selected | name/id, type, load, online, availability, route, next stop, distance | Real backend by default; overlay when seeded | No dedicated label unless selected via popup; still no separate assignment icon |
| pickup | `OrderMapDto` in [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx) | `redIcon`, `yellowIcon` when selected | orderId, status, serviceType, assignment state/status, courier | Real backend by default; overlay when seeded | No permanent label |
| dropoff | `OrderMapDto` in [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx) | `orangeIcon`, `yellowIcon` when selected | orderId, status, OTP, progress | Real backend by default; overlay when seeded | No permanent label |
| route stop | `RouteStopMapDto` from `selectedRoute?.stops` in [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx) | `CircleMarker`, red for pickup / orange for dropoff / yellow focused | stop type, stopId, sequence, orderId, status | Real backend for selected route; overlay when seeded | Only shown for selected route, not all routes globally |
| selected assignment | No dedicated assignment marker DTO or map layer | None | None | N/A | Assignment selection still maps indirectly through route/courier/order context rather than a dedicated assignment point |
| selected route | `RouteMapDto` polyline in [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx) | `selectedRouteColor` (`#2563eb`) | No popup on line; stop popups carry detail | Real backend by default; overlay when seeded | Route line itself has no popup/summary |

### Map clarity summary

Improved compared to the old report:
- Legend is now mounted through [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx)
- Selected route stops are visible
- Pickup and dropoff popups carry more state

Still incomplete:
- no dedicated assignment marker
- no permanent labels for normal markers
- route-stop markers are only visible for the selected route

## 6. Scenario Scripts Status

| Scenario | Exists? | Runs? | Creates Real Data? | Current state |
|---|---|---|---|---|
| `01-custom-basic.js` | Yes | `NOT VERIFIED` runtime | Yes | Calls `resetDebugScenarios(...)`, then `createContractorAssignmentScenario(...)` |
| `02-company-employee-first.js` | Yes | `NOT VERIFIED` runtime | Partially real | Still depends on `SCENARIO_02_COMPANY_ID` and does manual setup logic |
| `03-contractor-fallback.js` | Yes | No | No | Placeholder `SkipScenarioError('NOT IMPLEMENTED...')` |
| `04-reject-reassign.js` | Yes | `NOT VERIFIED` in this refresh | `NOT VERIFIED` | Not inspected in detail during this refresh |
| `05-timeout-reassign.js` | Yes | `NOT VERIFIED` in this refresh | `NOT VERIFIED` | Not inspected in detail during this refresh |
| `06-capacity-route-insertion.js` | Yes | `NOT VERIFIED` in this refresh | `NOT VERIFIED` | Not inspected in detail during this refresh |
| `07-express-nearest.js` | Yes | `NOT VERIFIED` in this refresh | `NOT VERIFIED` | Not inspected in detail during this refresh |
| `08-duplicate-protection.js` | Yes | `NOT VERIFIED` in this refresh | `NOT VERIFIED` | Not inspected in detail during this refresh |
| `09-movement-otp-confirmation.js` | Yes | `NOT VERIFIED` runtime | Yes for setup path | Creates setup data, derives IDs, runs simulation, verifies movement, optionally verifies OTP |

Additional runner facts:
- [run-all.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/run-all.js) iterates every `.js` file in `scenarios`
- `SkipScenarioError` is supported and used to mark intentionally skipped scenarios

## 7. DB Setup Scripts Status

| Script | Exists? | Safe Scope? | Purpose | Current note |
|---|---|---|---|---|
| `verify-users.sql` | Yes | Mostly yes | email verification + activation for `@test.local` / `DEBUG_SCENARIO_%` users | still pattern-based, but scoped |
| `activate-couriers.sql` | Yes | Yes for known local courier tables | activate debug courier profiles + schedules using `courier_profiles.notes LIKE 'DEBUG_SCENARIO_%'` | no longer assumes `users` table in the same DB |
| `approve-companies.sql` | Yes | Mostly yes | conditional company approval fields when those columns exist | schema-variant dependent |
| `reset-debug-data.sql` | Yes | Yes in current source | clean only `DEBUG_SCENARIO_%` / `@test.local` records | earlier broad phone-selector issue has been removed |

## 8. Assignment Visibility Investigation

| Category | Supported? | Source of data | Missing implementation |
|---|---|---|---|
| assigned orders | Yes | backend `assignment-map` response, displayed through `OrderMapDto` | runtime still `NOT VERIFIED` |
| unassigned `READY` orders | Yes | backend `assignment-map` response | runtime still `NOT VERIFIED` |
| `ASSIGNMENT_PENDING` orders | Yes | backend `assignment-map` response | runtime still `NOT VERIFIED` |
| pending contractor offers | Partially | surfaced through `AssignmentMapDto.status === 'PENDING'` | no contractor-offer specific grouping in UI |
| manual required assignments | Yes | displayed through `AssignmentsTab` group `MANUAL_REQUIRED` | runtime still `NOT VERIFIED` |

## 9. Current High-Priority Issues

1. **Runtime remains unverified against a live backend**
   - File/endpoint references:
     - [logisticsDebugApi.ts](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/api/logisticsDebugApi.ts)
     - `/api/v1/logistics/debug/assignment-map`
     - `/api/v1/logistics/debug/simulation/status`
   - Reason:
     the build passes, but no live request execution was performed in this refresh.

2. **Frontend now contains a visualization-only seeding path**
   - File reference:
     - [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx)
   - Reason:
     `createSeededOverlay(...)` and `withOverlaySummary(...)` intentionally mix non-backend data into the displayed dashboard when the user presses seed actions.

3. **Assignment map still has no dedicated assignment marker**
   - File reference:
     - [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx)
   - Reason:
     assignment visibility is still inferred through order/courier/route context only.

4. **Scenario inventory is mixed: some real, some placeholders**
   - Files:
     - [01-custom-basic.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/scenarios/01-custom-basic.js)
     - [03-contractor-fallback.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/scenarios/03-contractor-fallback.js)
   - Reason:
     not all scenarios are upgraded to the same real-data standard.

## 10. Top Concrete Follow-Ups

### 1
Priority: `CRITICAL`  
File(s):
- [AssignmentSimulatorPage.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/pages/AssignmentSimulatorPage.tsx)

Problem:
The page now supports frontend-only overlay seeding, which can blur the distinction between real backend state and visualization data.

Fix:
Add an explicit top-level banner or mode badge whenever `seedOverlay` is active.

Expected result:
Users can immediately distinguish backend truth from local visualization overlays.

### 2
Priority: `HIGH`  
File(s):
- [AssignmentMap.tsx](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/src/components/AssignmentMap.tsx)

Problem:
Selected route stops are visible, but assignments still have no dedicated visual representation.

Fix:
Add a dedicated assignment indicator layer or marker treatment.

Expected result:
Assignment state becomes directly visible on the map.

### 3
Priority: `HIGH`  
File(s):
- [03-contractor-fallback.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/scenarios/03-contractor-fallback.js)
- remaining scenario files `04` through `08`

Problem:
Scenario coverage is inconsistent.

Fix:
Upgrade the placeholder scenarios to the same real-data setup pattern used by [scenarioSetup.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/lib/scenarioSetup.js).

Expected result:
The scenario runner can exercise a broader set of assignment behaviors.

### 4
Priority: `HIGH`  
File(s):
- [run-all.js](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/scripts/assignment-visual-tests/run-all.js)

Problem:
The runner still opens all scenarios indiscriminately, including placeholders.

Fix:
Add readiness metadata or a filter to skip non-implemented scenarios by default.

Expected result:
Automated runs become less noisy and more trustworthy.

### 5
Priority: `MEDIUM`  
File(s):
- [README.md](c:/Users/LENOVO/Desktop/JavaThings/logistics-visualizer/assignment-visualizer/README.md)

Problem:
The README should call out that seeded frontend overlay data is not real backend state.

Fix:
Document the distinction explicitly in the simulation/seeding section.

Expected result:
Users understand what “seeded” means in the current frontend.
