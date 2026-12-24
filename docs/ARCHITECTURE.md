# Architecture

## Overview

```mermaid
flowchart LR
  App["Mobile app<br/>React Native (Expo)"] -->|REST + JWT| API["API<br/>Node.js + Express"]
  API --> DB[(MongoDB)]
  API -->|text, image| AI["AI provider"]
  Worker["Background worker"] -->|takes due posts| DB
  Worker -->|publishes| Channel["Publishing channel"]
```

- **App:** screens only. It never talks to the AI or the channel, so no secret key is inside the APK.
- **API:** login, validation, AI calls, schedules. It keeps no state in memory between requests.
- **Worker:** looks for due posts every 5 seconds and publishes them. It runs inside the API process by
  default. With `RUN_WORKER=false` on the API and `npm run worker`, it runs as its own process.
- **Channel:** receives a post over HTTP. This project includes a demo channel. Facebook, Instagram and
  LinkedIn need an approved business app, so a real one would replace `server/src/publishing/publisher.ts`.

## Database

```mermaid
erDiagram
  USER ||--o{ SESSION : "logs in"
  USER ||--o| BUSINESS : has
  USER ||--o{ CONTENT : writes
  CONTENT ||--o{ POST : "is published as"
  USER ||--o{ ACTIVITY : has
```

| Collection | Holds | Indexes |
|---|---|---|
| `users` | name, email, bcrypt password hash, time zone | `email` unique |
| `sessions` | one row per logged-in device, only the hash of the refresh token | `tokenHash` unique, `userId`, `expiresAt` (MongoDB deletes expired rows) |
| `businesses` | name, category, services, location, keywords | `userId` unique |
| `contents` | the text, image prompt, image path | `userId + createdAt` |
| `posts` | one content at one time: `runAt`, `status`, `attempts`, `nextAttemptAt`, lock, last error | `contentId + runAt` **unique**, `status + nextAttemptAt`, `userId + status + runAt` |
| `activities` | the activity history | `userId + at` |

One **content** can have many **posts**: a daily schedule for 7 days is 7 posts. Each has its own status,
so one failed day does not affect the others.

A content without posts is a **Draft**. Otherwise its status comes from its posts, so the two can never
disagree.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Scheduled: Schedule
  Scheduled --> Published: Worker publishes
  Scheduled --> Failed: 3 attempts failed
  Failed --> Scheduled: Retry
  Published --> [*]
```

## The five questions

### 1. How is the application designed?

A mobile app, an API and a worker share one database. The server code is grouped by feature (`auth`,
`business`, `content`, `schedule`, `publishing`, `ai`). The AI provider is chosen by an environment
variable, and all of them return the same shape, so the rest of the code does not know which one is used.

### 2. How does scheduling work?

1. The user picks a date, a time and a repeat rule: once, daily, weekly, or chosen weekdays.
2. The server turns the rule into exact moments in the **user's time zone** and stores them in UTC. A 10:00
   post stays at 10:00 local time when the clocks change.
3. Each moment becomes one row in `posts`.
4. The worker takes rows where `status = scheduled` and `nextAttemptAt` has passed.

The plan is in the database, not in memory, so a restart loses nothing. Posts that became due while the
server was off are published when it starts again.

### 3. How are API failures handled?

| Where | What happens |
|---|---|
| AI text and image | Timeouts, 429 and 5xx are tried up to 5 times (3 for OpenAI and Claude) with a growing pause. `Retry-After` is respected. After that the app shows a clear message, and nothing is saved. |
| AI answer is broken | The answer is checked against a schema. An incomplete answer counts as a failure and is requested again. |
| Publishing | Up to 3 attempts, waiting 10 s and then 20 s (`PUBLISH_RETRY_SECONDS`). Then the post is **Failed** with its reason, and the user can tap **Retry**. |
| Mistakes a retry cannot fix (400, 401...) | Not repeated. The post fails at once. |
| App has no connection | A message names the server that could not be reached. Loads are tried again. |

### 4. How is duplicate processing prevented?

There are three places where a duplicate could appear, and each has its own protection:

1. **Scheduling twice** (a double tap): the unique index on `contentId + runAt` lets the database refuse
   the second row, even when both requests arrive together.
2. **Two workers taking the same post:** `findOneAndUpdate` finds and locks a post in one step, so only one
   worker gets it. The lock ends after 60 seconds, so a crashed worker does not block the post.
3. **A crash right after sending:** the post is sent again, but with the same `Idempotency-Key` (its id).
   The channel recognises the key and does not publish it again.

The third protection needs a channel that supports such a key. For one that does not, the worker would
first ask the channel whether the post already exists.

### 5. How would it scale to thousands of users?

It already allows this:

- The API keeps no state, so several copies can run behind a load balancer.
- Several workers can run at the same time because of the lock.
- Every frequent query has an index, and lists have a maximum length.

What I would change, in this order:

1. **Images** to object storage such as S3 with a CDN. They are on the server's disk now, so the API copies
   would not share them.
2. **AI requests** to a background job. The app would get an id at once and then the result, so slow AI
   answers do not hold connections open.
3. **Rate limits** to a shared store such as Redis. They are counted per process now.
4. **Dashboard updates** by push notification instead of asking every 5 seconds.
5. **A message queue** between "due" and "publish" when one database query every few seconds is not enough.

## Known limits

- Publishing goes to the demo channel, not to a real social network.
- The free AI provider allows about one text and one image per 45 seconds and adds a small watermark to
  images. It is sometimes busy. `openai` has neither limit but needs a paid key. Ollama is free and local, for
  the text only.
- There is no "forgot password" email.
