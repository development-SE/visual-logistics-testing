# Logistics Assignment Visualizer

Frontend console for testing real courier assignment, route, and simulation state against the existing logistics debug API.

## Run

```powershell
npm run dev
```

Open the Vite URL, usually `http://localhost:5173`.

By default the app proxies `/api/...` to `http://localhost:8080`. To point at another backend:

```powershell
$env:VITE_PROXY_TARGET = "http://localhost:8081"
npm run dev
```

You can also bypass the proxy with:

```powershell
$env:VITE_API_BASE_URL = "http://localhost:8080"
npm run dev
```

## Real prerequisites

The dashboard does not inject fake courier, order, assignment, or route data.

You need:
- backend services running and reachable through the gateway
- `logistics.debug.enabled=true` in the backend environment
- a valid `ADMIN` or `SUPER_ADMIN` JWT for the visualizer
- real couriers with online locations inside the selected city scope if you expect map markers
- real orders in `READY` or assignment-related states if you expect preview/assignment data

## Dashboard use

1. Paste a valid admin JWT into the visualizer.
2. Start with `ASTANA`, `ALMATY`, or `CUSTOM`.
3. Use `Show Wider Area` when data exists outside the current city bounds.
4. Select rows in `Couriers`, `Orders`, `Assignments`, or `Routes` to highlight the related map object.
5. Use `Preview` for candidate evaluation and `Run Auto-Assign` for the real debug assignment endpoint.
6. Use the `Simulation` tab with selected route/courier/assignment IDs or `Start All Active`.

## When the map looks empty

The most common reasons are:
- no valid JWT, so snapshot requests are rejected
- no courier locations inside the selected scope
- no routes for the visible couriers
- no real orders currently returned by `/assignment-map`
- the backend is returning state outside the current map bounds

## Scenario runner

Scenario scripts live under `../scripts/assignment-visual-tests`.

Required environment:
- `API_BASE_URL`
- `ADMIN_TOKEN` or `ADMIN_EMAIL` + `ADMIN_PASSWORD`

Optional scenario overrides:
- `SCENARIO_09_STEPS`
- `SCENARIO_09_ROUTE_IDS`
- `SCENARIO_09_COURIER_IDS`
- `SCENARIO_09_ASSIGNMENT_IDS`
- `SCENARIO_09_DELIVERY_ASSIGNMENT_ID`
- `SCENARIO_09_DELIVERY_OTP`

Real setup flow:
1. create users, courier profiles, locations, and orders through APIs
2. if courier login is blocked by email verification, run `scripts/dev-db/verify-users.sql`
3. if courier profile eligibility is blocked, run `scripts/dev-db/activate-couriers.sql`
4. rerun the scenario

Delivery confirmation must still use the real OTP verification endpoint.

## Dev DB scripts

Guarded setup scripts live in `../scripts/dev-db`.

Allowed SQL shortcuts:
- email verification
- account activation
- courier verification and availability setup
- company approval

Forbidden SQL shortcuts:
- creating final assignment results
- selecting the winning courier
- completing pickup, dropoff, route, or delivery
- bypassing OTP confirmation

Run DB unblockers only when an external verification or activation step is blocking a real API flow.

## Existing backend endpoints used

The frontend relies on these existing endpoints:
- `GET /api/v1/logistics/debug/assignment-map`
- `POST /api/v1/logistics/debug/assignment-preview/{orderId}`
- `POST /api/v1/logistics/debug/assign/{orderId}`
- `DELETE /api/v1/logistics/debug/scenarios/current`
- `POST /api/v1/logistics/debug/simulation/start`
- `POST /api/v1/logistics/debug/simulation/step`
- `POST /api/v1/logistics/debug/simulation/tick`
- `POST /api/v1/logistics/debug/simulation/stop`
- `GET /api/v1/logistics/debug/simulation/status`

`/assignment-map` returns `summary`, `scope`, `dataSources`, `couriers`, `orders`, `routes`, and `assignments`. `/simulation/status` is polled separately from the main snapshot.

## Known backend-owned gaps

This repo does not patch backend behavior outside the visualizer workspace. If the backend still blocks certain flows after the frontend and scripts are fixed, those issues belong in `../courier-platform-backend`.
