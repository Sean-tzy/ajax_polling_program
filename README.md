# Standalone AJAX polling demo

Start with npm.cmd run build and npm.cmd start in PowerShell.
Open http://127.0.0.1:4101.

## Demonstration

1. Browse Our menu, search or filter dishes, and add favorites to Your bag.
2. Adjust quantities, enter delivery details and optional notes, then place the order.
3. Checkout opens My orders. Its tracker receives the saved order on the next polling GET.
4. Expand AJAX polling at the bottom and pause polling.
5. Open Kitchen desk and advance the selected order. My orders keeps the last status received.
6. Resume polling and watch the tracker catch up after the next GET.

Menu photos use Unsplash and fonts use Google Fonts, requiring an internet connection.

The page shows actual HTTP requests, response codes, measured durations, a GET count, a countdown, and the JSON from the last polling response. Idle GETs show no change. Browser DevTools Network / Fetch/XHR shows the same traffic.

The browser uses fetch to GET /api/orders, then waits three seconds after the response before checking again. One poll runs at a time. Pause aborts an in-flight poll and prevents further automatic requests. Failed requests time out after five seconds and retry after three seconds. Customer rendering happens only in the successful polling handler. POST and PATCH update the kitchen independently.

The server validates and saves orders in backend/data/orders.json. Status advances one stage at a time with version checking. Existing saved orders remain selectable. The frontend and backend run together on port 4101. This program has no WebSocket dependency or event connection.

For development use npm.cmd run dev and open http://127.0.0.1:5173.
Run npm.cmd test after building to check checkout, repeated reads, all status transitions, stale updates, persistence, and asset serving.
The previous_demo folder is an archived implementation.
