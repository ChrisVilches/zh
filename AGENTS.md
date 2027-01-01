# Agent instructions

zh is a Chinese study app: an Express server that builds study entries with an LLM and local dictionaries, and a React web app that shows them. The project's documentation lives in [docs/](docs/README.md).

## Before you change anything
- Read [docs/README.md](docs/README.md). It is the index: it says what each document covers, so you can open the ones your change touches.
- Follow [docs/conventions.md](docs/conventions.md) whenever you change the web or the server. It covers the interface text (every string comes from a locale file) and the API errors (codes, never messages).
- Run `npm test` and `npm run typecheck -w web` before committing.

## Keep the documents in sync
The documents are how agents learn the architecture, so a stale one misleads every later change. Treat them as part of the code:
- **Every change updates the documents it makes wrong, in the same commit.** That includes a new or renamed file, module, endpoint, route, setting, env variable, error code, entry kind or section, script, storage file, or data flow, and any change to how the web and the server talk to each other.
- Before committing, search `docs/` (and `README.md`) for the names you touched, such as files, functions, endpoints and settings, and fix every mention.
- A new area that none of the documents covers gets a section in the right one, or a new document in `docs/` linked from [docs/README.md](docs/README.md).
- Describe what the code does now. Don't keep history ("used to…") or plans in the documents; plans go in the TODO list in [docs/features.md](docs/features.md).
- If you find a document that disagrees with the code, fix the document (or the code, if the document describes the intended behaviour), even when it isn't part of your task.
