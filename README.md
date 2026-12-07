# Commonroom

Commonroom is a small social network and engagement dashboard built as a MERN internship project. It runs independently from Fieldwork Supply and uses its own npm workspaces, database name, and ports.

## Features

- Create an account, sign in, and sign out. The backend hashes passwords with bcrypt and issues HTTP-only JWT session cookies. Signing out revokes the session and disconnects its sockets.
- Customize a profile and avatar, search for people, follow accounts, and see their posts and follower counts.
- Browse a newest-first feed or a feed of accounts you follow. Share text and images, like posts, and add or remove your own comments and posts.
- Open private two-person conversations with real-time delivery, online and offline indicators, timestamps, and persisted chat history. The backend checks membership for HTTP and Socket.IO operations.
- Get stored and live notifications for likes, comments, follows, and messages. Read notifications individually or all at once.
- View posts, likes and comments received, followers, following, seven UTC days of posting and engagement trends, and top posts ranked by likes plus comments. All figures come from MongoDB.

## Stack and folders

React, Vite, Tailwind CSS, and Recharts render the client. Node.js, Express, Mongoose, and MongoDB run the API. Socket.IO handles messaging and live updates. Zod validates inputs. Multer accepts JPEG, PNG, and WebP uploads up to 5 MB with server-side file signature checks. Redis Pub/Sub is optional.

```text
client/
  public/demo/        Seeded avatars and post images
  src/components/    Navigation, post cards, and shared UI
  src/pages/         Feed, Explore, Messages, Notifications, Analytics, and Profile
  src/state/         Session and socket state
server/
  src/config/        Environment, MongoDB, and Redis
  src/controllers/   HTTP request handlers
  src/middleware/    JWT sessions, media validation, and errors
  src/models/        Mongoose schemas and indexes
  src/routes/        API endpoints
  src/services/      Message persistence and notification delivery
  src/sockets/       Socket.IO authentication, messaging, and presence
  src/seed/          Eight users, 24 posts, follows, engagement, and a sample chat
  uploads/           Local uploads created at runtime
README.md
package.json         Root workspace commands
package-lock.json
```

## Run locally

Use Node.js **22.13+ on the 22.x line** or **24+**, and npm. From the Commonroom project root, run:

```sh
npm ci
cp client/.env.example client/.env
cp server/.env.example server/.env
node -e "require('node:fs').appendFileSync('server/.env', 'JWT_SECRET=' + require('node:crypto').randomBytes(32).toString('hex') + '\\n')"
```

### MongoDB

Commonroom uses `mongodb://127.0.0.1:27017/commonroom` by default. A standalone MongoDB instance works. If MongoDB is already listening on that port, use it directly. For a new local Docker instance, run:

```sh
docker run -d --name commonroom-mongo -p 127.0.0.1:27017:27017 \
  -v commonroom-data:/data/db mongo:8.0 --wiredTigerCacheSizeGB 0.5
```

With a native MongoDB installation, you can instead run `mkdir -p .mongo && mongod --dbpath .mongo --bind_ip 127.0.0.1 --port 27017 --wiredTigerCacheSizeGB 0.5`. For MongoDB Atlas, set `MONGODB_URI` to the Atlas connection string with a database name.

```sh
npm run seed
npm run dev
```

Open **http://localhost:5174**. The API and Socket.IO listen on port **4001**. The seed inserts missing demo data and preserves existing records with the same seed keys.

### Environment variables

| File | Variable | Purpose |
| --- | --- | --- |
| `server/.env` | `HOST` | Listen address, default `127.0.0.1` |
| `server/.env` | `PORT` | HTTP and Socket.IO port, default `4001` |
| `server/.env` | `CLIENT_ORIGIN` | Exact browser origin, default `http://localhost:5174` |
| `server/.env` | `MONGODB_URI` | MongoDB connection string and database |
| `server/.env` | `JWT_SECRET` | Random signing secret, at least 32 bytes |
| `server/.env` | `COOKIE_SECURE` | Set `true` when serving via HTTPS |
| `server/.env` | `REDIS_URL` | Optional Redis connection URL |
| `client/.env` | `API_PROXY_TARGET` | Vite proxy target, default `http://localhost:4001` |
| `client/.env` | `VITE_API_URL` | Optional alternate API base. The default is `/api` |
| `client/.env` | `VITE_SOCKET_URL` | Optional alternate Socket.IO origin. The default is the browser origin |

For local sessions, open the frontend using the hostname configured in `CLIENT_ORIGIN`. A same-origin reverse proxy works for deployment. Keep upload storage persistent if redeploying the API.

### Optional Redis

Leave `REDIS_URL` blank to use MongoDB and one Socket.IO server. To try Redis locally, start it and set `REDIS_URL=redis://127.0.0.1:6379` in `server/.env`, then restart the API.

```sh
docker run -d --name commonroom-redis -p 127.0.0.1:6379:6379 redis:7-alpine
```

Redis fans out live notification events between API processes using the same MongoDB. Notifications stay durable in MongoDB. An unavailable Redis instance leaves local notifications enabled. Private live delivery and online presence are scoped to a Socket.IO server instance. For the full demo, connect both browser sessions to the same instance. [Redis Pub/Sub documentation](https://redis.io/docs/latest/develop/pubsub/)

### Demo and real-time messaging

| Account | Email | Password |
| --- | --- | --- |
| Maya Thompson (`maya`) | `maya@commonroom.example` | `CommonroomDemo123!` |
| Alex Kim (`alex`) | `alex@commonroom.example` | `CommonroomDemo123!` |

1. Open the app in a normal browser window and sign in as Maya.
2. Open a private window or a second browser profile and sign in as Alex.
3. In both windows, open **Messages** and select the other person. Their status should show **Online**.
4. Send a message from either window. It should appear immediately in the other window and create a notification. Refresh either window to verify the conversation history.
5. Sign out in one window to see the other window update that user's presence.

### Lint, build, and serve

```sh
npm run lint
npm run build
CLIENT_ORIGIN=http://localhost:4001 npm start
```

Stop the development server first. The last command serves the compiled app, API, and Socket.IO together at **http://localhost:4001**.

## API overview

The API prefixes every route with `/api`. JSON is the default body format. Uploads use `multipart/form-data` with one optional field named `image`. Login and registration set the session cookie. Routes within the app require that cookie.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Check database connectivity |
| `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` | Manage sessions |
| `GET /auth/me` | Get your account |
| `GET /users?q=`, `GET /users/:username` | Search people and view profile details |
| `PATCH /users/me` | Edit your name, username, bio, or avatar |
| `PUT /users/:username/follow`, `DELETE /users/:username/follow` | Follow or unfollow |
| `GET /posts?mode=all\|following&username=` | List posts, optionally for a particular person |
| `POST /posts`, `GET /posts/:id`, `DELETE /posts/:id` | Publish, open, or remove a post |
| `PUT /posts/:id/like`, `DELETE /posts/:id/like` | Like or unlike a post |
| `GET /posts/:id/comments`, `POST /posts/:id/comments`, `DELETE /posts/:id/comments/:commentId` | Read, add, or delete comments |
| `GET /conversations`, `POST /conversations`, `GET /conversations/:id` | List chats, start one with `userId`, or open an existing chat |
| `GET /conversations/:id/messages?before=`, `POST /conversations/:id/messages` | Page through history or submit a message using `body` and a UUID `clientId` |
| `GET /notifications`, `GET /notifications/unread` | List notifications or count unread items |
| `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | Mark notifications read |
| `GET /analytics` | Get engagement totals, seven-day history, and most popular posts |

Authenticated Socket.IO clients send `message:send` with `conversationId`, `clientId`, and `body`, and receive `message:new`, `notification:new`, `presence:list`, and `presence:change`. HTTP and socket sends share the same persistence and deduplication logic. [Socket.IO middleware documentation](https://socket.io/docs/v4/middlewares/)

## Demo images

The built-in ImageGen tool generated the photos and profile portraits in [client/public/demo](client/public/demo).

<details>
<summary>Image generation prompts</summary>

**Community photos**

> Create a landscape 3:2 edge-to-edge contact sheet of four independent realistic editorial community photos in an EXACT 2x2 grid, no borders or gutters, equal rectangular quadrants. Top left: a quiet Pacific Northwest alpine lake with evergreen trees, rocky shoreline, and a small hiker near the right side, moody green and slate colors, wide outdoor photography. Top right: modern coffee shop table, white ceramic cup of espresso and open sketchbook in afternoon sun. Bottom left: contemporary art museum interior with warm concrete stairs and daylight. Bottom right: indie design studio tabletop from above with color swatches, notebook, and terracotta pencils. Each full quadrant is an independent beautifully composed photo. No text, no collage except the exact four equal photos, no watermark.

**Profile portraits**

> Photographic contact sheet 3 by 3 square grid, exactly nine equally sized square portraits edge to edge, no gutters, no borders. Realistic candid adult community app profile avatars with head and shoulders centered and safety margin within each of all nine squares. Diverse individuals with thoughtful natural expressions. Top left: young Black woman with natural curls, warm yellow-green background. Top middle: young East Asian man with short hair and glasses, sage background. Top right: young South Asian woman with wavy dark hair, dusty pink wall. Middle left: young white man with dark hair and short beard, muted tan. Middle middle: young Latina woman with brown bob, teal muted wall. Middle right: young Black man with short hair, blue background. Bottom left: young Southeast Asian woman with straight hair, cream background. Bottom middle: young white woman with auburn hair and freckles, dusty violet. Bottom right: young Middle Eastern man, warm neutral background. Friendly realistic modern photography, flat soft lighting, no text, no logos, no boundaries between cells.

</details>
