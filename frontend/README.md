# TripChoice Frontend

The React and Vite frontend connects to the Express API and MySQL. It provides attraction discovery, detailed place introductions, personal itineraries, expense tracking, and optional AI itinerary suggestions. Interactive maps use MapLibre GL JS and Stadia Maps.

## Run locally

Start MySQL and the backend first. In a separate terminal, run the following commands from `frontend/`:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the Vite address printed in the terminal, normally `http://127.0.0.1:5173/`. Vite proxies `/api` requests to `127.0.0.1:3001`. Account sign-in and database persistence require the backend as well as the frontend.

Build the production frontend with:

```powershell
npm.cmd run build
```

A production deployment also needs a same-origin reverse proxy for `/api`. See the root README for database initialization and backend setup. Map configuration is documented in `.env.example`; any browser-visible Stadia key should be restricted to the application domains.

## Main screens

- **Explore:** Search by name or district, combine category and district filters, and browse six attractions per page. Click a photograph, place name, or **Read more** to open a dedicated introduction page. Returning preserves the list filters and page number. Users can save places, add stops to an itinerary, and read ratings and paginated reviews. Each signed-in user can create, update, or remove one review per attraction.
- **My trips:** Create, edit, switch between, and delete trips. Arrange daily stops, arrival times, transport modes, and visit order. The Budget tab tracks planned and actual expenses and summarizes spending by category.
- **Travel together:** Owners invite already registered users by email. Recipients accept invitations in My trips to receive viewer or editor access. Owners can change or revoke permissions. Collaborators cannot manage members or delete the trip.
- **Saved:** Keep favourite places and personal notes, open their introductions, and add them to an itinerary.
- **Admin:** Administrators can manage attractions and categories and view record counts. The backend prevents deletion of attractions referenced by itineraries, favourites, or reviews.

## Accounts, persistence, and guest browsing

Guest itineraries are read-only previews. Any trip creation entry point opens the sign-in or registration window first, then resumes creation after successful authentication. Adding itinerary stops, editing trips, and synchronizing trip records also require sign-in.

For signed-in accounts, use the top **Save changes** button after editing itineraries, budgets, or favourites. Reviews, collaboration actions, catalogue administration, profile changes, and visited destinations are saved through their own actions. Version conflicts are reported instead of silently overwriting another edit. Use **Reload** to retrieve account records again; unsaved edits require confirmation before being discarded.

Guest favourites and visited places are stored under `tripchoice-demo-v1` in browser local storage. Signing in loads the account's database records without automatically importing guest data. The session token is held in the current tab's session storage and expires after eight hours.

## Profile and trip export

After signing in, select **My profile** in the account bar to update the display name. **Save profile** writes the change directly to MySQL. The email address is read-only.

In My trips, select **Export / Print** next to the current trip title. The preview includes all itinerary days, arrival times, transport options, notes, and expenses. **Download HTML** produces an itinerary file without external dependencies. **Print / Save PDF** opens the browser print dialog. The export includes the currently loaded draft and labels unsaved changes; exporting does not itself save account records. View-only collaborators can export a loaded shared trip. Interactive maps are not included in exports.

## Travel assistant

The optional sidebar uses DeepSeek through the backend. A signed-in user can ask for advice and review structured itinerary proposals. Chatting alone does not modify saved trips. Choose a start date and select **Agree & save itinerary** to create a new persistent trip while keeping existing trips.

Messages remain in browser memory for the current account and are cleared when the account changes. The optional **Share current itinerary and budget with DeepSeek** checkbox sends a bounded snapshot of visible stops and the total budget; account details and private notes are excluded. Provider credentials remain on the backend.

## Modules and verification

The main modules include `Home.jsx`, `Explore.jsx`, `PlaceDetails.jsx`, `Reviews.jsx`, `TripList.jsx`, `BudgetPanel.jsx`, `Collaboration.jsx`, `Admin.jsx`, and `TravelAssistant.jsx`. Shared styles are in the CSS files under `src/`.

Run the trip state checks from `frontend/`:

```powershell
node --test src/tripState.test.js
```

Backend checks also verify the frontend data adapter's save-and-reload flow against MySQL; see `../backend/README.md`.

Maps, location lookup, remote photographs, and AI responses depend on external services. Invitations are delivered inside the application rather than by email. Collaboration synchronizes through saving and reloading; live push synchronization is not implemented.
