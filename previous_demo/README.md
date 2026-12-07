# Dispatch / AJAX Polling

A complete, independent Node.js + Vite delivery-tracking application. Node.js 20.19+ or 22.12+ and npm are required. No API keys, database, or sibling app required.

## Install and run

From this folder:

```sh
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. The backend listens at **http://127.0.0.1:4101**. Use 127.0.0.1 rather than localhost for the development URL. Run the other app in another terminal to compare side by side. Ctrl+C stops both processes.

## Production build

```sh
npm run build
npm start
```

Open **http://127.0.0.1:4101**. The backend serves the built frontend and transport on the same origin. `PORT` can override the production port. Both servers bind to loopback for local demos.

## What is real

The frontend creates an order with POST /api/orders, then uses fetch inside setInterval to GET /api/orders/:id/status every 3,000 ms. Each request is counted at dispatch and logged on completion with its measured browser round-trip duration, HTTP code, and whether the order version changed. Requests time out after five seconds; an in-flight guard skips an overlapping tick. The interval is cleared when Delivered is observed. A replay creates a new independent server-side order. Creation requests are explicitly labeled and included in the request counter.

The server advances each order every **10 seconds**, through Order Placed → Preparing → Out for Delivery → Arriving Soon → Delivered (40 seconds total). The browser countdown derives from the server-provided ETA timestamp; it is an estimate and never changes delivery status. The route is explicitly illustrative and follows stages, not GPS. Order details, courier identity, rating, address, and price are demo fixtures. Every tab starts its own order; replay affects only that tab. Server memory resets on restart and orders expire after one hour. The activity drawer retains its last 150 entries, while counters remain cumulative. Google Fonts is optional; local font fallbacks work offline.

## Verify the mechanism

Open DevTools → Network → Fetch/XHR. Watch a real GET every three seconds, including unchanged responses. After Delivered there are no further polling requests. The initial POST is also visible. Open Live activity to compare request counts and timings.

```sh
npm test
```

Tests start an isolated backend on port 4201, exercise real transport traffic over a complete 40-second lifecycle, and stop it afterward. They also test no-store responses, unchanged versions, and unknown-order errors. `npm run build` checks the frontend production bundle.

## Where this pattern fits

Polling is common in simple operational dashboards, job-status pages, and APIs that do not offer a push channel. It is straightforward over ordinary HTTP but trades freshness for request volume: even unchanged state requires a round trip. Production clients must respect rate limits and usually add backoff and visibility handling.

## Layout

- `backend/server.mjs`: HTTP/static server and REST routes.
- `backend/order.mjs`: in-memory server-side simulator.
- `backend/server.test.mjs`: real transport integration tests.
- `frontend/`: standalone Vite app, styles, and transport client.
- `dev.mjs`: runs both development processes.

This local demonstration intentionally has no user authentication, payment integration, persistent database, or actual courier location service.
