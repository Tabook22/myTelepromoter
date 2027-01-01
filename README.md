# PromptFlow Studio

A teleprompter that runs on your own computer. Write or import a script, then read it from a plain screen or over your camera while you record. Works in English and Arabic, including right-to-left text.

![PromptFlow Studio dashboard](docs/dashboard.png)

## Features

- **Text prompter:** large scrolling text with adjustable font, colours, speed, mirroring and reading position.
- **Video prompter:** records your camera with the script on top, near the lens. The script is not part of the video.
- **Scrolling that suits you:** follow your voice, match your words, hold a steady speed, or scroll by hand.
- **Timing:** pause cues such as `[PAUSE 2s]` stop the text at steady speed, and the speed can be fitted to a set time.
- **Film with your phone:** scan a code to open your scripts on a phone on the same Wi-Fi.
- **Remote and outputs:** control the prompter from another device and show the script on other screens.
- **Scripts:** formatting, folders, tags, version history, and rehearsal reports.
- **Import and export:** reads TXT, Markdown, HTML, PDF and Word. Saves as TXT, Markdown, PDF and Word.
- **AI writing help (optional):** uses your own key for OpenAI, Anthropic, Google Gemini and others, or a local model through Ollama or LM Studio.

## Install on Windows

You need [Git](https://git-scm.com/), [uv](https://docs.astral.sh/uv/getting-started/installation/) and [Node.js](https://nodejs.org/) 22.12 or newer. uv downloads Python if you don't have a suitable version.

```powershell
git clone https://github.com/Tabook22/myTelepromoter
cd myTelepromoter
uv sync
cd frontend
npm ci
npm run build
cd ..
```

Then double-click **`start.bat`**. The app opens at <http://localhost:8000> with a few sample scripts. Keep the black window open while you use it.

After downloading a newer version, run `uv sync`, `npm ci` and `npm run build` again.

### macOS and Linux

Install the same way, then start it with:

```bash
PF_LOCAL=1 .venv/bin/python -m uvicorn backend.main:app --port 8000
```

`PF_LOCAL=1` opens the app without a password, but only on the computer running it.

## Use your phone

1. Close the app if it is running, then double-click **`phone.bat`** (on macOS or Linux, run `.venv/bin/python -m backend.phone`).
2. If Windows asks about network access for Python, choose **Allow**.
3. Connect the phone to the same Wi-Fi and scan the code on the screen.
4. The first time, the phone warns that the connection is not private, because the app makes its own certificate. Check that the address matches the one under the code, then continue.

Each code works once, for 10 minutes. Don't share it: whoever scans it can open your scripts. If the computer's network address changes, start `phone.bat` again and scan a new code.

## Cues

Cues are shown in the script but are not counted as words. Add them from **Insert cue** in the editor, or type them:

| English | Arabic |
|---|---|
| `[PAUSE 2s]` | `[توقف 2ث]` |
| `[BREATH]` | `[تنفس]` |
| `[SMILE]` | `[ابتسم]` |
| `[LOOK AT CAMERA]` | `[انظر للكاميرا]` |
| `[EMPHASIS]` | `[تأكيد]` |
| `[CHANGE SLIDE]` | `[غير الشريحة]` |
| `[SHOW IMAGE]` | `[اعرض الصورة]` |
| `[QUESTION]` / `[ANSWER]` | `[سؤال]` / `[إجابة]` |

Start a line with a name and a colon, such as `HOST:`, to mark who is speaking.

## Main shortcuts

| Key | Action |
|---|---|
| Space | Play or pause |
| ↑ / ↓ | Faster / slower |
| ← / → | Previous / next sentence |
| `+` / `-` | Larger / smaller text |
| `c` | Record video |
| `f` | Full screen |
| `h` | Hide or show controls |
| `?` | Show every shortcut |

You can change them in **Settings**.

## Optional setup

The app works without any of this. Settings are kept in a private `.env` file, which you create with:

```powershell
uv run python -m backend.manage init
```

Restart the app after changing it. [`.env.example`](.env.example) lists every setting.

- **AI providers:** create `.env` first, because its `PF_KEY` encrypts the API keys you save. Then add a provider under **AI providers** in the app. Keep `PF_KEY` safe: saved keys can't be read without it.
- **Speech recognition on your own computer:** run `uv sync --extra speech`, then choose Faster-Whisper under **Speech recognition**. The model is downloaded the first time.
- **Cloud speech recognition:** set `PF_STT_PROVIDER` (`openai` or `groq`), `PF_STT_KEY` and `PF_STT_MODEL`.

## Privacy

Scripts and settings are stored in the `data` folder on your computer. Recordings stay in the browser until you save them. Text or audio leaves your computer only if you use a cloud AI provider, cloud speech recognition, or the browser's own speech recognition, which may send audio to the browser's maker.

Never publish `.env` or the `data` folder. Git already ignores both.

## Back up your scripts

```powershell
uv run python -m backend.manage backup my-backup.db
```

To restore, close the app first. This replaces the current scripts and keeps the previous database beside it:

```powershell
uv run python -m backend.manage restore my-backup.db --stopped
```

If it says to stop the server cleanly, make sure the app is closed, run this once, then restore again:

```powershell
uv run python -c "import sqlite3; db=sqlite3.connect('data/studio.db'); db.execute('pragma wal_checkpoint(truncate)'); db.close()"
```

## Run on a server with Docker

```bash
uv run python -m backend.manage init
docker compose up -d --build
```

Open <http://localhost:8080> and create an account with the `PF_INVITE` value from `.env`. By default only that computer can connect.

To allow other devices, use HTTPS: put `fullchain.pem` and `privkey.pem` in `deploy/certs`, then set `PF_NGINX=./deploy/https.conf`, `PF_HTTPS=1`, `PF_ORIGIN` to the exact public address, and `PF_BIND`, `PF_HTTP_PORT` and `PF_TLS_PORT` to suit your server.

## Development

The server uses FastAPI and SQLite, and the interface uses React, TypeScript and Vite.

```powershell
uv run pytest
cd frontend
npm test
npm run build
npx playwright install chromium
npm run e2e
```

The browser tests use the built interface, so build before running them.
