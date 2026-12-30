# Database

## What to run

| Situation | Run |
|---|---|
| The live project | `migrations/034_admin_audit_and_rights_records.sql`, then `035_subtitles_and_support.sql` and `036_unlock_codes.sql`, in the SQL editor |
| A new, empty project | `baseline.sql` once, then every migration numbered 034 and up |

`schema.sql` and migrations `002` to `033` are history. They do not rebuild the database on an empty
project (several depend on tables created by hand), so do not replay them.

`baseline.sql` was generated from the live project's structure in December 2026 and contains no customer data.
It names the owner account in the administrator functions: change that address before using it for a different owner.

After creating a new project you still need to: deploy the functions in `functions/`, set their secrets,
configure Auth (site URL, redirect URLs, leaked-password protection), and make your account an administrator.

## Backups

Database backups depend on your Supabase plan: check **Database → Backups**. Test a restore into a separate
project at least once. Files in Storage and ImageKit are not part of a database backup.
