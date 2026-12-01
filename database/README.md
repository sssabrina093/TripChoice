# TripChoice Database (MySQL and Navicat)

TripChoice stores persistent application records in MySQL. Navicat is an optional administration client. The application requires MySQL 8.0.16 or newer and uses the `tripchoice` database by default. Configure the connection in the local `backend/.env` file using `backend/.env.example` as a template.

## Initialization and migrations

For a fresh installation:

1. Execute `001_schema.sql`, followed by `002_seed.sql`, using Navicat or the MySQL client. The first script creates and selects `tripchoice`. Run subsequent scripts against that database. The base seed contains three attractions and the initial lookup values.
2. Install the backend dependencies and configure `backend/.env` as described in the root README.
3. From `backend/`, run `node migrate.mjs` to create the persistent session table, then `node migrate-features.mjs` to create the administrator, collaboration, and review tables. Alternatively, execute `002_sessions.sql` and `004_features.sql` directly against `tripchoice`.

Do not reimport the initial schema or base seed into an existing installation with business records. The migration scripts can be rerun without clearing existing records.

## Attraction catalogue

The JSON files retain attraction descriptions, districts, coordinates, photographs, and source links:

| File | Contents |
| --- | --- |
| `003_places.json` | 9 additional attractions |
| `005_malls.json` | 6 shopping malls |
| `006_more_places.json` | 35 additional places and their category memberships |

Run the import scripts from `backend/` after configuring its database connection:

```powershell
node seed-places.mjs
```

The shopping mall importer requires the `Shopping Malls` category. Create it in the selected `tripchoice` database if it is missing:

```sql
INSERT IGNORE INTO categories(name) VALUES ('Shopping Malls');
```

Then continue from `backend/`:

```powershell
node seed-malls.mjs
node seed-more-places.mjs
```

Together with the three base attractions, these files provide 53 places and 10 categories in a fresh database. A place can belong to multiple categories through `place_categories`. Imports use transactions and skip existing place records, preserving existing places and user data.

The catalogue covers theme parks, museums, heritage buildings, beaches, islands, walking routes, and markets. Source links identify the corresponding Wikipedia or Wikidata entries, Wikimedia Commons photographs, and selected official venue pages. Coordinates are reference points rather than verified pedestrian entrances. Opening hours and live ticket prices are not included.

To refresh the public metadata, run `node seed-more-places.mjs --fetch`. Review the resulting JSON before importing it with the command without `--fetch`. Fetching and database insertion are separate operations. Candidate places without the required coordinates or photographs are skipped.

## Video demonstration data

After importing the complete attraction catalogue, run this command from `backend/`:

```powershell
node seed-video-demo.mjs
```

The seed adds six fictional ordinary users, eight trips, 18 itinerary days, 39 stops, 32 expenses, 22 saved places, and 118 reviews. It prints the demo login details. It uses existing tables, grants no administrator roles, and preserves existing application accounts and trips. Account and trip names identify the demo records; comments and amounts are fictional.

Repeated runs skip existing demo records without resetting edits. If an original demo review, saved place, or entire demo trip has been deleted, rerunning the seed can recreate that missing record. These demo records are separate from the synthetic datasets used for performance evaluation.

## Tables and constraints

After all migrations, the database contains **17 tables and one budget summary view**:

| Tables or view | Purpose |
| --- | --- |
| `users`, `sessions` | Accounts and persistent sessions; password hashes and token digests are stored instead of plaintext credentials |
| `destinations`, `places`, `categories`, `place_categories` | Destinations, attractions, and many-to-many category memberships |
| `saved_places` | Personal favourites and notes, unique for each user and place |
| `trips`, `trip_days`, `itinerary_items`, `transport_modes` | Trips, relative day numbers, ordered stops, and transport options |
| `expenses`, `expense_categories` | Planned and actual spending with decimal monetary values |
| `trip_budget_summary` | View aggregating spending and the remaining budget for each trip |
| `visited_destinations` | Destinations marked as visited by each user |
| `admin_users` | Administrator roles associated with registered accounts |
| `trip_members` | Viewer or editor permissions, with invited or accepted membership status |
| `place_reviews` | One review per user and place, with a rating from 1 to 5 |

Foreign keys maintain referential integrity. Composite keys and unique constraints prevent duplicate favourites, reviews, day numbers, and itinerary positions. The backend uses transactions for related itinerary, budget, and permission updates. Trip versions detect conflicting edits. Do not manually change version numbers or delete related records while demonstrating application workflows.

New accounts are ordinary users. To grant administrator access to a deliberately selected, already registered account, run `node migrate-features.mjs "registered-user@example.com"` from `backend/`, replacing the example address with that account's email.

## Read-only demonstration queries

The following queries can be run in Navicat or the MySQL client.

### Attraction review counts and average ratings

```sql
USE tripchoice;
SELECT p.name,COUNT(r.user_id) AS reviews,ROUND(AVG(r.rating),1) AS rating
FROM places p LEFT JOIN place_reviews r ON r.place_id=p.id GROUP BY p.id,p.name;
```

### Planned and actual spending by category

```sql
SELECT t.name,COALESCE(c.name,'Uncategorized') AS category,
       SUM(e.planned_amount) AS planned,SUM(e.actual_amount) AS actual
FROM expenses e JOIN trips t ON t.id=e.trip_id
LEFT JOIN expense_categories c ON c.id=e.category_id
GROUP BY t.id,t.name,c.id,c.name;
```

### Collaboration roles and invitation status

```sql
SELECT t.name,u.display_name,m.role,m.status
FROM trip_members m JOIN trips t ON t.id=m.trip_id JOIN users u ON u.id=m.user_id;
```
