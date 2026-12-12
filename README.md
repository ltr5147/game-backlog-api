# Game Backlog API

**[Live API](https://logan-game-backlog-api.onrender.com)** · [Browse games](https://logan-game-backlog-api.onrender.com/api/games) · [Database health](https://logan-game-backlog-api.onrender.com/api/health) · **[Import the final Postman collection](https://raw.githubusercontent.com/ltr5147/game-backlog-api/main/docs/Game_Backlog_API.postman_collection.json)**

Logan Runyan · Application Development I · Backend final project

I wanted a way to keep track of what I was playing and where I left off. A player can save Skyrim, mark it as playing, log 42 hours and leave a note about the next quest. Someone else can save the same game without seeing that note. An admin maintains the shared catalog.

The service returns JSON. Open the games link above for a public example. The free Render demo can take a little while to wake up. It uses temporary SQLite storage, so accounts and edits can disappear when the service restarts, sleeps or redeploys. Use sample data only.

## What changed since the MVP

- Registration and login now return signed, expiring JWTs. Logout invalidates existing tokens.
- Players manage their own profiles and backlogs. Admins manage accounts and the shared catalog.
- Separate route files handle accounts, games and backlog entries. Each validates its own allowed fields.
- Search games by title or genre, filter by progress and retrieve game details with each saved entry.
- Tests cover ownership, role restrictions, CRUD, invalid requests and database failures.

## Run locally

Use Node.js 22 or 24 and npm. From a terminal on macOS or Linux, run the following once.

```sh
git clone https://github.com/ltr5147/game-backlog-api.git
cd game-backlog-api
npm ci
cp .env.example .env
node -e "const fs=require('node:fs');fs.writeFileSync('.env',fs.readFileSync('.env','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+require('node:crypto').randomBytes(32).toString('hex')))"
npm run setup
npm run seed
npm start
```

Open [the local catalog](http://localhost:3000/api/games). On later runs, use `npm start`. Keep the generated secret and the database out of Git.

| Setting | Purpose |
| --- | --- |
| NODE_ENV | Use development locally and production on Render. |
| PORT | Defaults to 3000. Render supplies its own port. |
| DB_NAME | SQLite file, default game_backlog_v2.db. Use a fresh filename for the final schema. |
| JWT_SECRET | Required, at least 32 bytes. Use a separate random secret for each environment. |
| JWT_EXPIRES_IN | JWT lifetime, default 24h. |
| ADMIN_PASSWORD | Optional local override. Required for a fresh production database. Use a random 12–72 byte value. |

**Upgrading from the MVP** — Keep your old database as a backup. Set DB_NAME to game_backlog_v2.db and follow the setup instructions. The new file starts fresh because old accounts had no passwords. Setup creates missing tables without dropping existing ones. Seeding adds missing samples. It does not reset existing passwords.

### Local demo accounts

| Role | Email | Local password |
| --- | --- | --- |
| Player | logan@example.com | LocalPlayer123! |
| Admin | admin@example.com | LocalAdmin123! |

The local seed also creates Alex and Sam, four games and five linked entries. Production initializes an empty database with the catalog and one admin using the private Render password. No public demo passwords are used there.

## Try it in Postman

1. Import [Game_Backlog_API.postman_collection.json](docs/Game_Backlog_API.postman_collection.json) from this repository, or paste the raw collection link above into Postman's Import dialog.
2. Start the seeded local API. Run the five folders in order. The collection generates a unique player, captures both bearer tokens and IDs, tests the permissions and deletes its temporary records. The final logout signs the admin out on all devices.
3. Expand individual requests for saved JSON examples. The collection includes 34 requests with status and response checks. Saved tokens are redacted.
4. For the hosted demo, set `baseUrl` to `https://logan-game-backlog-api.onrender.com` in a private Postman environment. Anyone can run the public and player requests. A full hosted run also requires the owner to set `adminPassword` privately. Use the local seed to grade both roles without production credentials.

## Authentication and permissions

Send JSON with `Content-Type: application/json`. Register at `POST /api/register` with a unique username, email and password. To sign back in, send email and password to `POST /api/login`. Both return a user and token.

```json
{
  "user": { "id": 5, "username": "Casey", "email": "casey@example.com", "role": "player" },
  "token": "<signed JWT>"
}
```

For protected routes, set the header `Authorization: Bearer <token>`. In Postman, choose Bearer Token and paste only the token value. Call `GET /api/me` to verify it. Send `POST /api/logout` to invalidate all tokens for the account. Discard your copy and log in again after logout or expiration.

Passwords are hashed with bcrypt at cost 12. The server checks each token's signature, issuer, audience, expiration and account key, then looks up the current role. A deleted account loses access. Public registration cannot grant admin access. Login and registration share a limit of 20 attempts per IP per minute.

## Endpoint reference

All paths are relative to the server URL. Every `:id` is a positive integer identifying a record in that route's table. All successful responses are JSON. Lists are arrays, including an empty array when nothing matches. POST creates a record with 201 unless shown otherwise. PUT replaces the editable fields. DELETE returns a JSON message.

### Service and accounts

| Method | Path | Access | Input | Response |
| --- | --- | --- | --- | --- |
| GET | / | Public | None | 200 service name, version, status and links |
| GET | /api/health | Public | None | 200 status and database connection |
| POST | /api/register | Public | username, email, password | 201 user and token |
| POST | /api/login | Public | email, password | 200 user and token |
| GET | /api/me | Signed in | None | 200 current user |
| POST | /api/logout | Signed in | None | 200 logout message |
| GET | /api/users | Admin | None | 200 user array |
| POST | /api/users | Admin | username, email, password | 201 new player |
| GET | /api/users/:id | Owner or admin | User ID | 200 user |
| PUT | /api/users/:id | Owner or admin | User ID, username, email | 200 updated user |
| DELETE | /api/users/:id | Owner or admin | Player ID | 200 deletion message |

User responses contain id, username, email and role. Usernames are 1–100 characters. Emails are normalized to lowercase and limited to 254 characters. Passwords must be at least 8 characters and at most 72 UTF-8 bytes. The catalog admin cannot be deleted.

### Shared games

| Method | Path | Access | Input | Response |
| --- | --- | --- | --- | --- |
| GET | /api/games | Public | Optional q and genre | 200 game array |
| GET | /api/games/:id | Public | Game ID | 200 game |
| POST | /api/games | Admin | Game body | 201 game |
| PUT | /api/games/:id | Admin | Game ID and game body | 200 updated game |
| DELETE | /api/games/:id | Admin | Game ID | 200 deletion message |

Example search: [games with Skyrim in the title and RPG as the genre](https://logan-game-backlog-api.onrender.com/api/games?q=Skyrim&genre=RPG). The title search matches part of a title and excludes SQL wildcard characters. Genre must match exactly.

```json
{ "title": "Fallout 4", "developer": "Bethesda Game Studios", "genre": "Action RPG", "releaseYear": 2015 }
```

All four fields are required. Title and developer allow up to 200 characters, genre up to 100 and releaseYear an integer from 1950 to 2100. Game responses add id, createdAt and updatedAt.

### Private backlog

| Method | Path | Access | Input | Response |
| --- | --- | --- | --- | --- |
| GET | /api/backlog | Signed in | Optional status | 200 caller's entries with Game |
| GET | /api/backlog/:id | Owner | Entry ID | 200 entry with Game |
| POST | /api/backlog | Signed in | Entry body | 201 entry |
| PUT | /api/backlog/:id | Owner | Entry ID and entry body | 200 updated entry with Game |
| DELETE | /api/backlog/:id | Owner | Entry ID | 200 deletion message |

```json
{ "gameId": 1, "status": "playing", "hoursPlayed": 42, "rating": 9, "notes": "Head back to Whiterun." }
```

Only gameId is required. The API sets userId from the token. Never send userId. The status values are want_to_play (default), playing, finished and dropped. Hours must be nonnegative and default to zero. Rating is null or an integer from 1 to 10. Notes default to an empty string and allow 2,000 characters. Omitted fields reset to their defaults on PUT. Responses add id, userId, createdAt and updatedAt. Use the returned entry id for later requests.

Sequelize maps Users and Games to BacklogEntries through userId and gameId. Each player can save a game once. Removing a player or game removes related entries. Deleting a backlog entry leaves the game in the catalog. Even admins cannot read someone else's private notes.

### Errors

Errors use JSON such as `{"error":"Game not found."}`. Some validation errors include a details array.

| Code | Meaning |
| --- | --- |
| 400 | Invalid JSON, field, ID format, filter or referenced game |
| 401 | Incorrect credentials or missing, invalid, expired or revoked token |
| 403 | Insufficient role or prohibited profile action |
| 404 | Unknown path, missing record or another player's private entry |
| 409 | Duplicate username, email or saved game |
| 413 | JSON larger than 30 KB |
| 429 | Too many login or registration attempts |
| 500 | Unexpected server or database error |

## Testing and deployment

`npm test` runs Jest and Supertest against isolated in-memory databases. `npm run collection` regenerates the Postman examples with a separate temporary database. Neither command changes the development database.

Render uses a Node web service on the main branch with `npm ci --omit=dev` as the build command and `npm start` as the start command. Configure the production variables above in Render. The server listens on 0.0.0.0 and initializes the database before accepting traffic. This demo uses manual deployments. After deploying a code change, check the health endpoint and run the collection against the new version.
