# ShareList — Android app

Native Android app (Kotlin + Jetpack Compose) for ShareList. It talks to the same backend as the website (`/api/v1`), so lists, likes and comments are shared between the two.

## Run it in Android Studio

1. **Start the backend** from the repo root: `docker compose up -d --build` (API on http://localhost:4000).
2. Android Studio → **File › Open** → choose this `android/` folder. Let Gradle sync finish.
3. Pick an emulator (Device Manager) and press **Run ▶**.
4. Sign in with a dev user (users 1–3 from `db/init-sql/init-002-seed-dev.sql`, password `password123`), or register.

The emulator reaches your computer's `localhost` at `10.0.2.2`. That is the default API URL.

## On your phone (from anywhere, only your phone)

How it's protected:

```
phone ──(Tailscale, encrypted)──▶ PC: Tailscale Serve (HTTPS :443) ──▶ 127.0.0.1:4000 (Docker API)
```

- Docker publishes the API on **127.0.0.1 only** (`API_BIND` in `docker-compose.yml`), so nothing on your Wi-Fi or the internet can reach port 4000.
- **Tailscale Serve** is the only way in from outside the PC, and it answers only on your private tailnet (no router port-forwarding).
- A **Tailscale access rule** (step 3) allows only your phone to reach the PC.

### 1. Tailscale on the PC and the phone

1. Install Tailscale on the PC (https://tailscale.com/download) and sign in.
2. Install **Tailscale** from the Play Store on the phone and sign in with the **same account**.
3. In the admin console (https://login.tailscale.com/admin) → **DNS**: make sure **MagicDNS** is on and **HTTPS Certificates** is enabled.
4. On the PC, note its name and both devices' IPs: `tailscale status` (100.x.y.z addresses).

### 2. Publish the API on the tailnet (on the PC)

```powershell
docker compose up -d --build      # recreate the api so it binds to 127.0.0.1
tailscale serve --bg 4000         # https://<pc-name>.<tailnet>.ts.net  →  http://127.0.0.1:4000
tailscale serve status            # shows the https URL
```

Check it from the phone's browser, with Tailscale connected: `https://<pc-name>.<tailnet>.ts.net/api/v1/health`.
To stop sharing: `tailscale serve reset`.

### 3. Only my phone: access rule

Admin console → **Access controls**. Replace the default "allow everything" rule with this, using the IPs from `tailscale status`:

```json
{
  "hosts": {
    "my-phone": "100.x.x.x",
    "my-pc": "100.y.y.y"
  },
  "grants": [
    { "src": ["my-phone"], "dst": ["my-pc"], "ip": ["443"] }
  ]
}
```

Now only the phone, and only to the HTTPS port, can talk to the PC over Tailscale. Every other tailnet connection is blocked, so add more grants later if you use Tailscale for anything else (e.g. SSH).

### 4. Point the app at it

In `gradle.properties`:

```
shareListApiUrl=https://<pc-name>.<tailnet>.ts.net/api/v1/
```

Then **Sync Gradle**. Settings › Server in the app shows which URL the build uses. The emulator needs `http://10.0.2.2:4000/api/v1/` again.

### 5. Install the app on the phone

**With Android Studio (easiest):**
1. On the phone: Settings › About phone → tap **Build number** 7 times (turns on Developer options).
2. Settings › Developer options → turn on **USB debugging** (or **Wireless debugging**, then in Android Studio: Device Manager › Pair devices using Wi-Fi).
3. Connect by USB and accept the "Allow USB debugging?" prompt on the phone.
4. Pick the phone in Android Studio's device list → **Run ▶**. The app stays installed after you unplug.

**Without a cable:** Build › Build App Bundle(s) / APK(s) › **Build APK(s)** → copy `C:\Users\<you>\.sharelist-android-build\app\outputs\apk\debug\app-debug.apk` to the phone (Drive, email to yourself…; build output is kept outside OneDrive, see Notes) → open it → allow "Install unknown apps" for that app.

The PC must be on with Docker running and Tailscale connected, and the phone's Tailscale must be on.

## What's in it

| Screen | Website equivalent | API |
|---|---|---|
| Feed: search, category chips, newest/popular, pull to refresh, load more | FeedPage | `GET /lists` |
| List: items (tick, add, rename, delete), like, fork, comments, edit/delete list | ListDetailPage | `/lists/:id`, items, likes, comments |
| New / edit list | CreateListPage | `POST /lists`, `PUT /lists/:id` |
| Sign in / register | AuthPage | `/auth/login`, `/auth/register` |
| Profile: my lists, liked lists, edit profile, delete account | ProfilePage | `/lists/mylists`, `/users/me/*` |
| User page: someone's public lists | UserPage | `/users/:id`, `/users/:id/lists` |
| Settings: English / עברית (RTL), light / dark / system | Language + theme toggles | — |

## Code map (`app/src/main/java/com/sharelist/app/`)

- `MainActivity.kt`: theme, language/RTL, bottom tabs, navigation routes
- `data/`: `Models.kt` (JSON shapes), `ApiService.kt` (every endpoint), `ApiClient.kt` (Retrofit, Bearer token, error → `ApiError`), `SessionStore.kt` (token, user, language and theme saved with DataStore), `DataEvents.kt` (tells open screens to reload after a change)
- `i18n/Strings.kt`: all text in English + Hebrew
- `ui/theme/`: colours from the website's CSS tokens and category colours
- `ui/components/`: shared rows, pills, avatars, loading/error/empty states
- `ui/screens/`: one file per screen, each with its ViewModel

## Notes

- **HTTPS only**, except plain http to `10.0.2.2` / `localhost` for the emulator (`res/xml/network_security_config.xml`).
- **OneDrive:** the repo is inside OneDrive, which locks files in a build folder mid-build (`AccessDeniedException`). So `build.gradle.kts` puts all build output in `~/.sharelist-android-build/` instead of `app/build/`.
- Versions match the Android Studio already on this machine: AGP 9.4.1, Gradle 9.6, compileSdk 37, minSdk 26.
- Command line build: `gradlew assembleDebug`. Set `JAVA_HOME` to Android Studio's `jbr` folder first.
