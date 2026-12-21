# Owner and teacher dashboard setup

## Owner account bootstrap

The owner role is granted only after a successful password login to the existing account whose username matches the Worker secret `OWNER_USERNAME`.

In Cloudflare Dashboard:
1. Open Workers & Pages → `ielts-speaking` → Settings → Variables and Secrets.
2. Add a **secret** named `OWNER_USERNAME` with the exact value `doston_main`.
3. Deploy the `feature/owner-teacher-dashboard` branch to a preview first. Do not add any password or API key to source control.
4. Sign in to the existing `doston_main` account. Its role is upgraded to `owner` after password verification.

Do not create a second owner account. Do not share the existing password with teachers.

## Teacher accounts

Only the owner can create teacher accounts and assign students. Teachers use the dedicated **Teacher sign in** link on the account screen. They can see only students assigned to their teacher account. Owner-only endpoints enforce permissions in the Worker, not just in the browser.

Teacher passwords are stored as salted hashes. The owner should share the initial password privately. Teachers and the owner can change their password from the Account security panel in the staff dashboard. Changing a password revokes all other active sessions. A self-service forgotten-password reset flow is not included.

## Data safety

The migration adds a role column and a teacher-student assignment table. It does not delete, rewrite, or clear existing student records, practice answers, sessions, or recordings.
