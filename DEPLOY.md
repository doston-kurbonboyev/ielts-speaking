# Put the website online (free)

You need a free GitHub account and a free Cloudflare account. Menu names may differ slightly.

## 1. Code on GitHub
1. github.com → New repository (name it `ielts-speaking`).
2. "uploading an existing file" → drag in everything from the unzipped folder → Commit.
3. Check that `.github/workflows/voice.yml` is there. Some computers hide folders starting with a dot.
   If it is missing: Add file → Create new file, type that full path, paste the file's contents.

## 2. Database
1. dash.cloudflare.com → Storage & databases → D1 → Create database, name `ielts`.
2. Copy its Database ID.
3. On GitHub open `wrangler.toml` → edit → replace PASTE_YOUR_DATABASE_ID_HERE → Commit.
Tables are created automatically.

## 3. Website
1. Cloudflare → Workers & Pages → Create → Import a repository → choose `ielts-speaking`.
2. Project name `ielts-speaking-master`, deploy command `npx wrangler deploy` → Deploy.
3. Open the `...workers.dev` address, press "Sign in", create an account, then run "Mic test".

Optional: to let only your students register, add a Secret named `SIGNUP_CODE`
(project → Settings → Variables and Secrets).

## Owner and teacher access

1. In Cloudflare → Workers & Pages → `ielts-speaking` → Settings → Variables and Secrets, add `OWNER_USERNAME` with the exact existing owner login username (for this platform: `doston_main`). Keep this as a Worker secret or protected variable; do not hard-code it in the repository.
2. The owner signs in through the **Teacher? Sign in to your workspace** link. The backend grants the owner role only after the existing account's password has been verified and the username matches `OWNER_USERNAME`.
3. From the Owner dashboard, create teacher accounts and assign students. Teachers can see only students assigned to them; the owner can see all students and platform-wide totals.
4. Student registration asks for the student's full name, which is shown in their profile and staff dashboards. No class code is required.

## 4. Natural examiner voice
1. GitHub → Actions → "Make examiner voice" → Run workflow (limit 20 for a first listen).
2. When the site has redeployed, open Settings → "Hear it".
3. Happy? Run again with limit 0. It can take a few hours; if it stops early, run it again.
   Choosing a different voice records everything again.

## Editing later
Every commit on GitHub redeploys the site automatically. Saved progress stays in the database.
Questions are in `src/*.txt`; after editing them run `python3 build.py` and commit `public/js/questions.js`.
Then run the voice workflow again to record new questions.

## Free limits to watch
- Scripts: about 200 minutes of audio a day for the whole site.
- Recordings: the database holds 500 MB, roughly 30 hours of audio. Each user keeps about 25 MB.

## Email reports (optional)
1. Sign up at resend.com with the address that should receive the reports. Without your own domain, Resend only delivers to that address.
2. Create an API key.
3. Cloudflare -> the project -> Settings -> Variables and Secrets -> add two secrets: `RESEND_API_KEY` and `REPORT_EMAIL`.
You get one email when someone registers and a summary every day at 20:00 Tashkent time. Never put the key in the code.


## Practice Lab AI feedback

The Practice Lab stores attempts and recordings using the existing IndexedDB/Cloud sync pipeline. AI feedback is requested only after the learner presses **Analyse my answer**.

To enable the optional Groq provider, add a Worker **secret** named `GROQ_API_KEY` in Cloudflare → Workers & Pages → `ielts-speaking` → Settings → Variables and Secrets. Add it separately to the Preview environment if preview feedback should work. Never put the key in JavaScript, HTML, GitHub, or a client-side variable. Without this secret, recording, replay, transcript editing and local history continue to work; only AI feedback is unavailable.

The provider is isolated behind `/api/practice-lab/feedback`; the browser never receives the Groq key. The endpoint enforces authentication and the existing daily AI assessment limit. Transcript-only feedback never scores pronunciation. Any criterion estimate is explicitly unofficial.
