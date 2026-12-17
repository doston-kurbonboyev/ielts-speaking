# IELTS Speaking Master
See DEPLOY.md to put it online.

- `public/`   the website (`js/`: store, cloud sync, audio, session, views)
- `worker/`   backend: accounts, progress, recordings, speech-to-text
- `src/`      question banks (`python3 build.py` regenerates the data)
- `tools/`    examiner voice generator, run by GitHub Actions
- Local preview without a backend: `cd public && python3 -m http.server 8000`
