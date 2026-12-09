# What protects the cloud copy (Supabase)

The app talks to Supabase over HTTPS with two things: a publishable key (shipped inside `js/app.js`, which
is expected for a client-side app and is not a secret) and, once someone signs in, that user's access
token. The publishable key alone must never be enough to read anyone's data. This file records what was
checked, how, and what is still unverified.

## What was verified (read-only probes against the live project)

| Probe | Result |
|---|---|
| Read `app_state` with only the publishable key | 401, `permission denied for table app_state` |
| Read `app_state_history` with only the publishable key | 401, `permission denied for table app_state_history` |
| Update a row with only the publishable key | 401, permission denied |
| Delete a row with only the publishable key | 401, permission denied |
| `GET /auth/v1/admin/users` with the publishable key | 401, requires a valid bearer token |
| Read with a malformed token | 401, JWT verification failed |
| `GET /rest/v1/` (the API's own table listing) | refused: needs a secret key |

The important finding: the anonymous role does not even hold table privileges on the data tables. That is
stricter than relying on row level security alone, because there is no policy for an anonymous request to
slip through.

## What the frontend does

Every read is filtered by the signed-in user's id (`user_id=eq.<session uid>`), on both `app_state` and
`app_state_history`. The only unfiltered call is the first insert, which carries `user_id` in the body. The
sync sends `rev` and updates only when the stored revision still matches, so two devices do not silently
overwrite each other.

## What is not verified, and why

These need either a write or a second account, so they were left alone:

- That a signed-in user cannot read another user's row (row level security on `SELECT`).
- That an insert cannot claim another user's `user_id`.
- That an update cannot change `user_id` (ownership transfer).

The client never does any of these, but the client is not what protects the data: the database policies are.

## How to close the gap

Either of these settles it:

1. In the Supabase dashboard, Database -> Policies, read the policies on `app_state` and
   `app_state_history`. They should be, per operation, `using (auth.uid() = user_id)` for select/update/
   delete and `with check (auth.uid() = user_id)` for insert and update.
2. Create a second test account, sign in with it in a throwaway browser profile, and try to read the first
   account's row by id. A 200 with an empty array (or zero rows) means the policy holds.

Until one of those is done, treat "other users' rows are unreachable" as expected but unproven.
