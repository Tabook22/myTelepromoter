# PromptFlow Studio implementation plan

One origin serves a React SPA and a FastAPI process. Vite proxies /api and /ws in development. SQLite holds per-user scripts and settings. Only the server can decrypt provider credentials. The reader and alignment engine run in the browser, with a server channel for transcription. The operator is the sole authority for external displays.

1. Build the data model and versioned migrations, authentication, file conversion, library, dashboard and editor. Verify round trips, isolation, formatting and a browser build.
2. Add the layout-aware reader, controls and presets. Verify timing, positioning, shortcuts and responsive behavior.
3. Add audio capture, speech transports, normalization and local sequence alignment. Exercise deterministic transcripts, failures and alignment timing.
4. Verify provider protocols, implement model profiles, protected secrets, cost management and the writing workflow. Test with isolated HTTP fixtures.
5. Connect interviews, cues, operator, approved phone controllers and read-only outputs. Verify permissions, state propagation and revocation.
6. Finish rehearsal reporting, offline behavior, installation and deployment. Run automated tests, inspect desktop and phone layouts, record measurements and identify any integrations that still require hardware, models or credentials.
