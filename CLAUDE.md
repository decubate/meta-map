# Meta map

- See `README.md`. Plain scripts in `site/`, no bundler; keep it that way.
- The repository may be public: never commit anyone's cards, pictures, progress, email or secret keys. The `url` and
  publishable `key` in `site/config.js` are the only connection details allowed here.
- Test with `tests/app.js` before pushing: a push to `main` goes live.
- Keep saved data readable: keep row ids and kinds, or convert them.
- `node tests/signs.js` checks that every sign can be placed from its letters or spelling, not only by knowing the word.
- Every country and language must have Street View coverage (`COVERED` in `langs.js`), and every sign must have
  something that tells its language apart.
- The live database is the Supabase project `meta-map` (`hiirqdjfjnaotjchbiue`). It shares an account with Snello's, which
  this app must never touch. Add a new migration for a change; never edit an applied one.
