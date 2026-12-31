# Meta map

- See `README.md`. Plain scripts in `site/`, no bundler; keep it that way.
- The repository may be public: never commit anyone's cards, pictures, progress, email or secret keys. The `url` and
  publishable `key` in `site/config.js` are the only connection details allowed here.
- Test with `tests/app.js` before pushing: a push to `main` goes live.
- Keep saved data readable: keep row ids and kinds, or convert them.
- Every country and language must have Street View coverage (`COVERED` in `langs.js`), and every sign must have
  something that tells its language apart.
