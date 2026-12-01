# TripChoice Backend API

The Express and MySQL2 backend provides authentication, attraction queries, account-based trips, budgets, reviews, collaboration, catalogue administration, and optional DeepSeek itinerary suggestions. It listens on `127.0.0.1:3001` by default.

## Setup and startup

For a fresh installation, first import `database/001_schema.sql` and `database/002_seed.sql` as described in the root README. Then run these commands from `backend/`:

```powershell
npm.cmd ci
Copy-Item .env.example .env
```

Set the MySQL connection values in the local `.env` file. Keep an existing configured `.env` when updating the project. The committed example contains blank credentials rather than local secrets.

Apply the migrations and start the API:

```powershell
node migrate.mjs
node migrate-features.mjs
npm.cmd run dev
```

`GET /api/health` should report `database: connected`. Run the frontend separately and open its Vite address to use the application.

New accounts have ordinary user permissions. To grant administrator access to a selected account, register it first, then run `node migrate-features.mjs "registered-user@example.com"`, replacing the example address. The migrations can be rerun while preserving existing business records. See `../database/README.md` for attraction imports and optional video demonstration data.

## API routes

All routes below use the `/api` prefix. Private routes require `Authorization: Bearer <token>`. The backend resolves the account identity from the session.

| Module | Routes |
| --- | --- |
| Authentication | `POST /auth/register`, `/auth/login`, `/auth/logout`; `GET /auth/me` |
| Profile | `PATCH /auth/me` |
| Catalogue | `GET /places?q=&category=&district=&page=1&pageSize=6`; `GET /categories`, `/options` |
| Reviews | `GET /places/:id/reviews?page=1`; `GET/PUT/DELETE /places/:id/review` for the current user's review |
| Trips | `GET/POST /trips`; `GET/PUT/DELETE /trips/:id` |
| Daily itinerary | `PUT /trips/:id/days/:day/items` |
| Budget | `GET/PUT /trips/:id/budget`; the response includes category aggregates |
| Favourites | `GET /saved`; `PUT/DELETE /saved/:placeId` |
| Visited destinations | `GET/POST /visited`; `DELETE /visited/:id` |
| Invitations | `GET /collaboration/invitations`; `POST /collaboration/:id/invitation` to accept or decline |
| Trip members | `GET/POST /collaboration/:id/members`; `PUT/DELETE /collaboration/:id/members/:userId` |
| Administration | `GET /admin/stats`; `POST /admin/places`, `/admin/categories`; `PUT/DELETE /admin/places/:id`, `/admin/categories/:id` |
| AI assistant | `GET /assistant/status`; `POST /assistant/chat`; `POST /assistant/plans/:id/confirm` |

### Authentication and profile

Registration accepts `{email,password,displayName}`. Passwords must contain 10 to 128 characters and are hashed with scrypt. The database stores SHA-256 session token digests. Sessions expire after eight hours and survive a backend restart.

`PATCH /auth/me` accepts `{displayName}` and updates only the current user's name, with a length of 1 to 80 characters. It cannot change the email address, account ID, or administrator role.

### Trips and budgets

Creating a trip accepts `{name,destination_id,start_date,end_date}`. Updating a trip also requires its current `version`.

A daily itinerary replacement accepts:

```json
{
  "version": 1,
  "items": [
    {"place_id": 1, "arrival_time": "10:00", "transport_mode_id": 1, "note": "Morning walk"}
  ]
}
```

A budget replacement accepts:

```json
{
  "version": 2,
  "budget": 100,
  "expenses": [
    {"name": "Lunch", "planned_amount": 30, "actual_amount": 25, "category_id": null}
  ]
}
```

Use the latest version returned by the API for each subsequent update. Amounts are in the trip's currency; exchange-rate conversion is not implemented.

### Collaboration and reviews

An invitation accepts `{email,role:"viewer"}` or the `editor` role. Its recipient responds with `{action:"accept"}` or `{action:"decline"}`. Invitees cannot read the trip before accepting. Only owners can manage members or delete trips.

A review accepts `{rating:5,comment:"..."}`. Ratings must be integers from 1 to 5, and comments may contain up to 2,000 characters. Each account has at most one review per attraction.

### Data consistency and permissions

The backend uses parameterized SQL, foreign keys, input validation, and transactions for related updates. Stale trip versions return HTTP 409, writes by view-only members return HTTP 403, and attempts to read inaccessible trips return HTTP 404. Administrator permissions are checked against the database for each request.

Budget summaries use `SUM` and `GROUP BY`; review summaries use `AVG` and `COUNT`. Collaboration and category queries use table joins. A complete frontend save makes multiple API requests; each related backend operation has its own transaction boundary.

## DeepSeek travel assistant

The sidebar calls `POST /api/assistant/chat` through the direct DeepSeek provider in the Vercel AI SDK. It requires a signed-in account. `GET /api/assistant/status` reports configuration availability without exposing credentials.

Set `DEEPSEEK_API_KEY` in the local `backend/.env` and restart the backend. `DEEPSEEK_MODEL` defaults to `deepseek-flash`. Model identifiers follow the [DeepSeek API documentation](https://api-docs.deepseek.com/). Keep the provider credential on the server; never give it a frontend `VITE_` prefix.

By default, requests include the question and recent conversation history. The optional **Share current itinerary and budget** checkbox adds a bounded snapshot of visible stops, times, transport options, and total budget, excluding account details and private notes. The backend also supplies a small public attraction catalogue. Messages remain in browser memory for the current account and are not saved in MySQL.

Limits include 2,000 characters per question, up to 13 messages, eight calls per user per minute, one active call per user, and ten active calls across the process. The AI SDK call has a 60-second timeout and no automatic retries. Upstream credentials and raw provider error bodies are not returned to the browser. Rate limits are local to one backend process; multiple server instances would require shared rate-limit state.

### Itinerary proposals and confirmation

A chat response contains a reply and an optional structured proposal. Proposals use validated catalogue places, one destination, up to 14 days, and at most six stops per day. Chatting and generating a proposal do not write a trip to MySQL. The user previews the stops, chooses a start date, and selects **Agree & save itinerary**.

`POST /api/assistant/plans/:id/confirm` accepts `{confirmed:true,start_date:"2026-12-12"}`. The server binds the proposal to its owner, ignores replacement plan or user fields, and creates the trip, days, stops, and total budget within one transaction. Existing trips are retained. Budget amounts are estimates rather than actual expenses. Repeated or concurrent confirmations of the same proposal return the same saved trip during the proposal's lifetime.

Pending proposals and confirmation receipts remain in server memory for one hour. A backend restart clears them; saved trips remain in MySQL. Generate a new proposal if an unsaved one expires. A shared durable proposal store would be needed for multiple backend instances. This feature uses the existing database tables.

## Verification

Run checks against a configured local development database. Tests create temporary records and clean them up:

```powershell
node check-trips.mjs
node check-frontend.mjs
node check-features.mjs
node check-profile-export.mjs
node check-assistant.mjs
node check-assistant-plans.mjs
```

Coverage includes persistence and reloading, date handling, ordered stops, budgets, search and pagination, review uniqueness, category summaries, account isolation, collaboration permissions, stale versions, administrator restrictions, profile validation, export formatting, and HTML escaping.

`check-assistant.mjs` uses mocked provider responses. `check-assistant-plans.mjs` uses temporary database records and a mocked provider to verify confirmation, persistence, rollback, permissions, and retries. Neither makes paid AI calls.

`node check-assistant-live.mjs` is a separate optional connection check that makes one small real DeepSeek request using the configured key, without sending account or trip data. Use a MySQL account with only the privileges required by the application when deploying the service.
