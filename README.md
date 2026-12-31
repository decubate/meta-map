# Meta map

A study app for GeoGuessr metas: see a clue, say where it belongs. Spaced repetition, language signs, region quizzes and
Anki import. It installs on a phone's home screen and works without a connection.

- `site/`: the whole app, plain scripts without a build step for the code itself.
- `tools/build.sh`: copies `site/` to `dist/` and stamps the offline worker (`sw.js`) with a version and file list.
- `supabase/`: the database that keeps cards, progress and pictures for signed-in people. Everyone reaches only their own.
- `tests/app.js`: runs the app in a browser against a local database.

Without `url` and `key` in `site/config.js` there is no sign-in, and everything stays in the browser.

## Try it locally

    npx supabase start
    tools/build.sh
    node tests/app.js

## Website

A push to `main` builds and deploys to GitHub Pages (`.github/workflows/pages.yml`).

No personal cards, pictures or progress belong in this repository.

## Credits

Overpass typeface (SIL Open Font License), D3, TopoJSON, supabase-js, sql.js, fzstd.
