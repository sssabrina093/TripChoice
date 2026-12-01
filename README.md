# TripChoice

A database course project following Track 1: Database Application Development.

TripChoice is a Hong Kong travel planner with attraction search, detailed place pages, reviews, account-based itineraries, daily stops, and budget tracking. React communicates with an Express API, and persistent account records are stored in MySQL.

## Repository structure

| Directory | Contents |
| --- | --- |
| `frontend/` | React interface, Vite setup, maps, and frontend data adapter |
| `backend/` | Express API, authentication, permissions, seeds, checks, and evaluation scripts |
| `database/` | MySQL schema, migrations, reference data, and source links |

Editable diagrams are provided as `.drawio` files in the project root. Local credentials, dependencies, runtime logs, temporary files, and generated report documents are excluded by `.gitignore`.

## Requirements

- Node.js 24 and npm
- MySQL 8.0.16 or newer
- A MySQL administration tool such as Navicat, or the MySQL command-line client

## Set up a fresh database

For a **new installation**, execute these SQL files in order using Navicat or the MySQL client:

1. `database/001_schema.sql`
2. `database/002_seed.sql`
3. `database/002_sessions.sql`
4. `database/004_features.sql`

The first file creates and selects the `tripchoice` database. Execute subsequent files against that database. Do not rerun the initial schema or base seed on an existing installation with user records. The schema contains 17 tables and one budget summary view after all migrations.

## Configure and start the backend

Open PowerShell in the project root:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
```

Edit the local `backend/.env` file with your own MySQL connection settings. Keep `.env` out of version control. `DB_PASSWORD` is intentionally blank in the committed template. A DeepSeek API key is optional and is only needed for the travel assistant.

Start the backend in this terminal:

```powershell
npm.cmd run dev
```

The API listens on `http://127.0.0.1:3001`. Check `http://127.0.0.1:3001/api/health` for database connectivity. The API root is not the frontend application.

## Start the frontend

Open a second PowerShell terminal in the project root:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open the Vite address printed in the terminal, normally `http://127.0.0.1:5173/`. Vite proxies `/api` requests to the backend. MySQL, the backend, and the frontend must all be running for account features to work.

Interactive maps use MapLibre GL JS and Stadia Maps. Location search uses Nominatim. These services and remote photographs require network access. See `frontend/.env.example` for the optional browser-visible map key setting; restrict such a key to the application domains.

## Optional attraction and video demonstration data

The base SQL seed contains three attractions. To import the retained catalogue JSON, run the following scripts from `backend/` after configuring its `.env`:

```powershell
node seed-places.mjs
```

Before importing the shopping mall data, create the category in the selected `tripchoice` database if it is missing:

```sql
INSERT IGNORE INTO categories(name) VALUES ('Shopping Malls');
```

Then continue in `backend/`:

```powershell
node seed-malls.mjs
node seed-more-places.mjs
node seed-video-demo.mjs
```

These scripts use the retained JSON files without needing to fetch new metadata. The video seed provides six fictional ordinary users, eight trips, and 118 reviews when all 53 retained attractions have been imported. It does not grant administrator permissions or add tables. Repeated runs skip existing demo records rather than resetting edits. The seed prints its demo login details. Demo records are labelled in account and trip names; the amounts and comments are fictional.

## Main features

- Search and filter attractions, open a full place introduction, save favourites, and read paginated reviews.
- Require sign-in before trip creation; guests can browse read-only sample itineraries.
- Create and switch between trips; arrange stops by day, arrival time, order, and transport mode.
- Track planned and actual spending, remaining budget, and totals by category.
- Use **Save changes** to synchronize itinerary, budget, and saved-place edits; reload to retrieve persistent records.
- Invite registered collaborators with viewer or editor access. Only trip owners manage members and delete trips.
- Allow administrators to maintain the attraction catalogue. Ordinary accounts have no administrator privileges.
- Optionally request AI itinerary proposals and explicitly confirm before saving a new trip.
- Export or print a trip and update the current user's display name.

The backend checks permissions and trip versions. Parameterized SQL, database constraints, and transactions protect related data operations. A full frontend save involves several requests; each related backend update has its own transaction boundary.

## Checks and build

Run the backend checks only against a local development database. They create temporary records and clean them up:

```powershell
cd backend
node check-trips.mjs
node check-frontend.mjs
node check-features.mjs
node check-profile-export.mjs
```

From `frontend/`:

```powershell
node --test src/tripState.test.js
npm.cmd run build
```

Large-scale evaluation runners are in `backend/evaluate-scale.mjs` and `backend/evaluate-scale-concurrency.mjs`. Read their setup before running them: they are separate SQL workload experiments, not browser load tests.

## Data and service acknowledgements

Frameworks and libraries include React, Vite, Node.js, Express, MySQL2, MapLibre GL JS, and the Vercel AI SDK with its DeepSeek provider. Maps retain their service attribution. Attraction metadata and image-source URLs are retained in the JSON files under `database/`, and photo-source links are displayed by the application. Those resources retain their respective ownership and terms.

See `frontend/README.md`, `backend/README.md`, and `database/README.md` for component-specific details.
