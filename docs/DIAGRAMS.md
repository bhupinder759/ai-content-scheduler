# AI Content Scheduler: Diagrams

## 1. System architecture

```mermaid
flowchart LR
  APP["📱 Mobile App<br/>React Native + Expo"] -->|"REST + JWT"| API
  subgraph SERVER["Server: Node.js + TypeScript"]
    API["API<br/>Express"]
    WORKER["Background Worker<br/>checks every 5 seconds"]
  end
  API --> DB[("MongoDB")]
  WORKER --> DB
  API --> TEXT["Text AI"]
  API --> IMAGE["Image AI"]
  API --> FILES["Image files"]
  WORKER -->|"publish"| CHANNEL["Social Channel<br/>demo webhook"]
```

## 2. From idea to published post

```mermaid
flowchart LR
  A["Business<br/>profile"] --> B["AI writes<br/>the text"] --> C["AI makes<br/>the image"] --> D["User picks<br/>date and time"] --> E["Worker<br/>publishes"] --> F["Dashboard<br/>shows status"]
```

## 3. App screens

```mermaid
flowchart TD
  LOGIN["Login / Register"] --> SETUP["Business setup<br/>first time only"] --> TABS{"Tabs"}
  TABS --> DASH["Dashboard"]
  TABS --> CREATE["Create"]
  TABS --> CAL["Calendar"]
  TABS --> PROFILE["Profile"]
  CREATE --> CONTENT["Content<br/>edit, regenerate, image"]
  CONTENT --> SCHEDULE["Schedule"]
  CAL --> POST["Post details<br/>move, retry, remove"]
```

## 4. API request flow

```mermaid
flowchart LR
  REQ["Request"] --> AUTH{"Valid<br/>token?"}
  AUTH -->|"no"| E401["401"]
  AUTH -->|"yes"| VALID{"Valid<br/>input?"}
  VALID -->|"no"| E400["400"]
  VALID -->|"yes"| SERVICE["Service<br/>business logic"]
  SERVICE --> DB[("MongoDB")]
  SERVICE --> OK["200 / 201"]
  SERVICE -->|"not found"| E404["404"]
  SERVICE -->|"already scheduled"| E409["409"]
  SERVICE -->|"AI is down"| E502["502"]
```

## 5. API endpoints

```mermaid
flowchart LR
  API["API"] --> AUTH["/auth"]
  API --> BUSINESS["/business"]
  API --> CONTENT["/content"]
  API --> POSTS["/posts"]
  API --> DASH["/dashboard"]
  AUTH --> AUTH1["register, login<br/>refresh, logout"]
  BUSINESS --> BUSINESS1["read, save"]
  CONTENT --> CONTENT1["generate, edit, delete<br/>regenerate, image, schedule"]
  POSTS --> POSTS1["list, move<br/>retry, remove"]
  DASH --> DASH1["counts, upcoming<br/>history"]
```

## 6. Login and tokens

```mermaid
sequenceDiagram
  participant App
  participant API
  participant DB as MongoDB
  App->>API: Email + password
  API->>DB: Find user, compare password hash
  API->>DB: Save refresh token hash
  API-->>App: Access token (15 min) + refresh token (30 days)
  App->>API: Request with expired access token
  API-->>App: 401
  App->>API: Refresh token
  API->>DB: Delete old session, create new one
  API-->>App: New tokens
  App->>API: Same request again
  API-->>App: 200
```

## 7. Database

```mermaid
erDiagram
  USER ||--o{ SESSION : "logs in"
  USER ||--o| BUSINESS : "has"
  USER ||--o{ CONTENT : "creates"
  USER ||--o{ ACTIVITY : "history"
  CONTENT ||--o{ POST : "scheduled as"
  USER {
    string email UK
    string passwordHash
    string timezone
  }
  CONTENT {
    string title
    string description
    string callToAction
    array hashtags
    string imagePrompt
    string imagePath
  }
  POST {
    objectId contentId UK
    date runAt UK
    string status
    number attempts
    date nextAttemptAt
    date lockedUntil
    string lockId
  }
```

## 8. AI text generation

```mermaid
flowchart TD
  P1["Business profile"] --> PROMPT["Prompt"]
  P2["Category + style"] --> PROMPT
  P3["Topic"] --> PROMPT
  PROMPT --> PROVIDER{"Provider<br/>from .env"}
  PROVIDER --> AI1["OpenAI or<br/>local model"]
  PROVIDER --> AI2["Claude"]
  PROVIDER --> AI3["Pollinations"]
  AI1 --> CHECK{"Complete<br/>JSON?"}
  AI2 --> CHECK
  AI3 --> CHECK
  CHECK -->|"yes"| SAVE["Save as Draft<br/>title, text, call to action, hashtags, image prompt"]
  CHECK -->|"no"| ERROR["Clear error<br/>nothing saved"]
```

## 9. AI image generation

```mermaid
flowchart LR
  A["Image prompt<br/>written with the post"] --> B["Image AI"] --> C{"Real<br/>JPEG?"}
  C -->|"yes"| D["Save file"] --> E["Matched to<br/>your content"]
  C -->|"no"| F["Clear error"]
  E -->|"text edited"| G["No longer matched"] -->|"regenerate image"| B
```

## 10. Scheduling logic

```mermaid
flowchart LR
  A["Once"] --> R["Rule"]
  B["Daily"] --> R
  C["Weekly"] --> R
  D["Custom days"] --> R
  R --> Z["Dates in the<br/>user's time zone"] --> U["Convert<br/>to UTC"] --> I{"Same content<br/>and time exists?"}
  I -->|"no"| N["One post row<br/>per date"]
  I -->|"yes"| S["Not created again"]
```

## 11. Background worker

```mermaid
flowchart TD
  T["Every 5 seconds"] --> Q{"Post due<br/>and not locked?"}
  Q -->|"no"| T
  Q -->|"yes"| L["Lock for 60 seconds<br/>attempts + 1"]
  L --> P["Publish to channel"]
  P --> R{"Success?"}
  R -->|"yes"| OK["✅ Published"]
  R -->|"no"| K{"Temporary error and<br/>attempts left?"}
  K -->|"yes"| W["Wait 10s, then 20s"] --> T
  K -->|"no"| F["❌ Failed<br/>reason saved"]
  F -->|"user taps Retry"| T
```

## 12. Two workers, one post

```mermaid
sequenceDiagram
  participant W1 as Worker 1
  participant DB as MongoDB
  participant W2 as Worker 2
  participant CH as Channel
  W1->>DB: Find and lock a due post
  W2->>DB: Find and lock a due post
  DB-->>W1: Post, locked for 60 seconds
  DB-->>W2: Nothing
  W1->>CH: Publish
  CH-->>W1: OK
  W1->>DB: Status = Published
```

## 13. Crash after publishing

```mermaid
sequenceDiagram
  participant W as Worker
  participant CH as Channel
  participant DB as MongoDB
  W->>CH: Publish, key = post id
  CH-->>W: 201 Created
  Note over W: Server crashes before saving
  Note over DB: Lock ends after 60 seconds
  W->>DB: Find and lock the same post
  W->>CH: Publish, same key
  CH-->>W: 200 Already published
  W->>DB: Status = Published
```

## 14. Duplicate protection

```mermaid
flowchart LR
  A["Schedule<br/>tapped twice"] --> A1["Unique index<br/>content + time"] --> OK["Published<br/>once"]
  B["Two workers,<br/>same post"] --> B1["Atomic lock"] --> OK
  C["Crash after<br/>publishing"] --> C1["Idempotency key"] --> OK
```

## 15. API failure handling

```mermaid
flowchart LR
  E["External API error"] --> T{"Type"}
  T -->|"timeout, network<br/>429, 5xx"| R["Retry<br/>wait doubles"]
  T -->|"400, 401"| S["Stop at once"]
  R -->|"works"| OK["Success"]
  R -->|"no attempts left"| F["Error shown<br/>to the user"]
  S --> F
```

## 16. Post status

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Scheduled: Schedule
  Scheduled --> Published: Worker publishes
  Scheduled --> Failed: Attempts used up
  Failed --> Scheduled: Retry
  Published --> [*]
```

## 17. Tests and Android build

```mermaid
flowchart LR
  PUSH["Push to GitHub"] --> S["Server"]
  PUSH --> M["Mobile"]
  S --> S1["Type check"] --> S2["Tests with<br/>MongoDB"] --> S3["Build"]
  M --> M1["Type check"] --> M2["Android build"] --> M3["APK in<br/>Releases"]
```

## 18. Next step: thousands of users

```mermaid
flowchart LR
  APPS["Apps"] --> LB["Load<br/>balancer"]
  LB --> API1["API 1"]
  LB --> API2["API 2"]
  API1 --> DB[("MongoDB")]
  API2 --> DB
  API1 --> REDIS[("Redis<br/>rate limits")]
  API2 --> REDIS
  API1 --> S3["S3 + CDN<br/>images"]
  API2 --> S3
  DB --> SCH["Scheduler"] --> QUEUE["Message<br/>queue"]
  QUEUE --> W1["Worker 1"] --> CH["Social<br/>channels"]
  QUEUE --> W2["Worker 2"] --> CH
```
