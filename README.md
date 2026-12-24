# AI Content Scheduler

A mobile app that writes social media posts with AI, creates a matching image, and publishes them at the
planned time.

| Dashboard | Text | Image | Schedule | Failed and retry |
|---|---|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Generated text](docs/screenshots/content.png) | ![Generated image](docs/screenshots/image.png) | ![Schedule](docs/screenshots/schedule.png) | ![Failed post](docs/screenshots/failed.png) |

- **App:** React Native (Expo), TypeScript
- **Server:** Node.js, Express, TypeScript, MongoDB, and a background worker
- **AI:** works without a key through a free provider. OpenAI or Claude can be switched on in `.env`.

Documents: [architecture, database and scheduling logic](docs/ARCHITECTURE.md) ·
[API (OpenAPI)](server/openapi.yaml), also at `http://localhost:4000/docs` while the server runs.

## Run it

You need Node.js 22 or newer and Docker.

**1. Database and server**

```bash
docker compose up -d --wait
cd server
npm install
cp .env.example .env
npm run dev
```

**2. Demo channel**, in a second terminal. It stands in for a social network and shows the published posts
at http://localhost:4100.

```bash
cd server
npm run channel
```

**3. App**, in a third terminal

```bash
cd mobile
npm install
npx expo start
```

Press `w` to open it in the browser, or scan the QR code with Expo Go on a phone in the same Wi-Fi network.

## Android APK

Every push to `main` builds an APK and attaches it to the
[latest release](../../releases/latest). After installing it:

1. Connect the phone to the same Wi-Fi network as the computer that runs the server.
2. On the login screen tap **Change server** and enter the computer's address, for example
   `http://192.168.1.5:4000`.

## Try the full flow

1. Create an account and fill in the business profile.
2. **Create:** choose a category and a writing style, enter a topic, and generate the text.
3. Edit or regenerate the text. Generate the image and download it.
4. **Schedule** it one minute from now. It turns from Scheduled to Published, and appears on the demo channel.
5. **Failure:** press **Simulate outage** at http://localhost:4100 and schedule another post. It is tried
   3 times and then shown as Failed. End the outage and tap **Retry**.

## Settings

All settings are in [`server/.env.example`](server/.env.example). For faster AI answers and images without a
watermark:

```bash
TEXT_PROVIDER=openai
IMAGE_PROVIDER=openai
OPENAI_API_KEY=...
```

The free provider is shared by many people and is sometimes busy. [Ollama](https://ollama.com) is a second free
option for the text. It runs on your own computer, so it has no limit:

```bash
ollama pull llama3.2:3b
```
```bash
TEXT_PROVIDER=openai
OPENAI_BASE_URL=http://localhost:11434/v1
OPENAI_API_KEY=ollama
OPENAI_TEXT_MODEL=llama3.2:3b
```

## Tests

```bash
cd server
npm test
```

The tests use the real database from `docker compose`. They cover login, content, schedules and time zones,
retries, and the duplicate cases: 10 identical requests at once create one post, and 4 workers running
together publish each post once.
