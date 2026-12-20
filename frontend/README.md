# Shaadi Seating Solver: web app

The React front end: Vite, React and TypeScript, with plain CSS and no UI library. The project overview, AWS architecture and API contract are in the [main README](../README.md).

## Run it locally
Built and tested with Node 22.

```bash
npm ci
VITE_API_URL=<ApiUrl> npm run dev
```

`VITE_API_URL` is the `ApiUrl` output of `sam deploy`, without a trailing slash. Without it the screens load, but "Seat everyone" says there is no server to send the plan to.

## Check and build
```bash
npm run lint      # oxlint
npm run build     # type-check, then build into dist/
```

## Layout
| Path | Contents |
|---|---|
| `src/App.tsx` | The three screens (Guests, Seating plan, Late change) and the saved-event restore after a refresh |
| `src/components/` | Screens, the marigold hall map, the table details panel and the drag-and-drop hall editor |
| `src/lib/api.ts`, `solve.ts` | API client; start a solve and poll the run until the plan is ready |
| `src/lib/explain.ts` | "Why here?" and "Why not?", plain code that applies the solver's rules |
| `src/lib/warmth.ts`, `parts.ts` | Warmth rating and family splitting, matching `backend/seating/` |
| `public/` | The sample wedding (`sample-wedding.csv`, `sample-floor.json`) and the test datasets the app loads in one click |

## Deploy
The live site is on AWS Amplify Hosting, deployed by uploading a zip of the contents of `dist/`. Zip it with forward-slash paths: a zip with backslash paths (Windows PowerShell 5.1 `Compress-Archive`) can break the JS and CSS on Amplify.
