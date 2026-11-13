# Property Intelligence: interface

The Next.js 16 app for Property Intelligence. It talks to the FastAPI service in `../backend` and has no data of its own.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Start the backend first (`uvicorn app.main:app --port 8000` in `../backend`). Requests to `/api/*` are passed through to it. Set `BACKEND_URL` before building if the API is somewhere other than `http://localhost:8000`.

## Where things are

| Path | What it holds |
|---|---|
| `src/app/` | One folder per page: overview (`page.tsx`), `chat`, `dashboard`, `properties`, `schema`, `how-it-works`, `about`, `issues` |
| `src/styles/` | The design system, one file per layer: `tokens` (every colour, both themes), `base`, `shell`, `ui`, `charts`, `pages` |
| `src/components/shell/` | The frame around every page: sidebar, top bar, search palette, property panel, theme switch |
| `src/components/ui/` | Shared pieces: icons, headline figure, SQL block, result table, popover |
| `src/components/charts/` | The unit skyline, bar list, tooltip and the hatched fills |
| `src/components/ask/` | The question box, an answer and its steps, the question library, the report dialog |
| `src/components/dashboard/` | One file per dashboard panel |
| `src/components/schema/`, `src/components/how/` | The table diagram and column profile; the report viewer and guard runner |
| `src/lib/` | API calls, types, formatting, and the small stores that pages share |
| `src/fonts/` | Geist and Geist Mono, bundled so nothing loads from a font service |

## How colour is used

The interface is neutral. Blue marks what you can act on or have selected. Green, red and grey are kept for data and always mean occupied, vacant and not reported. Hatching means a unit is about to change hands. The chart colours were checked for colour-blind separation on both the light and the dark surface.

## Checks

```bash
npm run lint
npm run build
```
