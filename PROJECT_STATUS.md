# Project status

Updated 2026-11-30. Functional demonstration target is December 1, 2026.

| Item | Status |
| --- | --- |
| Verified on development Supabase | The first two migrations applied successfully. The researcher account was provisioned. Phone/password sign-in works without Twilio or SMS. The login accepts 10 Indian mobile digits after the fixed +91 prefix and redirects to the researcher workspace. |
| Implemented locally | Mobile-first researcher dashboard with assigned participants and database counts. Add Patient validates Indian numbers, creates pending enrollment, and generates a copyable 48-hour registration link. |
| Local verification | Researcher issuance and RLS SQL tests passed in isolated PostgreSQL. Unit tests, lint, type checking, and production build are recorded for this milestone. |
| Pending development setup | The new researcher issuance migration awaits approval. After application, verify the signed-in dashboard and Add Patient with synthetic data. |
| Study inputs | Obtain the source PDF and confirm diary fields, summaries, researcher-completed questionnaires, consent, assessment, and treatment workflows. |
| Clinical-use gates | Researcher-assisted recovery, researcher MFA, consent and security validation, and approved hosting. Use synthetic data only until ready. |

## Next step

After approval to apply the researcher issuance migration, run the [synthetic dashboard checks](docs/AUTH_SETUP.md#invitation-lifecycle). Patient invitation redemption, activation, and clinical forms remain pending.
