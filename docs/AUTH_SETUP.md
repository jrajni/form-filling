# Development authentication setup

Use only synthetic accounts in the Supabase development project.

1. Set the project URL and publishable key using [.env.example](../.env.example). A server-only `SUPABASE_SECRET_KEY` is needed only for trusted Auth admin operations. The application sign-in and normal database queries use the publishable key and user session.
2. In Supabase Auth, enable the Phone provider and disable public sign-ups and phone confirmations. Leave SMS provider credentials unset for this flow. Review other enabled providers and disable any unused sign-in methods. The provisioning operator verifies identity outside Supabase before confirming the Auth user and activating their enrollment.
3. After approval, review and apply the [identity migration](../supabase/migrations/20261128000100_identity_and_participants.sql) and [participant lifecycle and invitations migration](../supabase/migrations/20261128000200_participant_lifecycle_and_registration_invites.sql) in order. Skip migrations already recorded as applied. Use the project's established migration workflow. Existing participant rows start pending after the second migration.
## Provision a synthetic researcher

From the project root, run:

```sh
pnpm supabase:provision-researcher
```

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the existing server-side `SUPABASE_SECRET_KEY` in your local environment. Confirm the displayed project is development. Enter a synthetic E.164 phone number, full name, and password at the prompts. Password entry and confirmation are hidden. The command checks that it can query the required `profiles` columns before creating an Auth user. It confirms the phone through the Auth Admin API without SMS, stores the name as Auth metadata, and inserts the authorization role into the profile.

If the number is already registered, the command leaves the existing account alone. If a profile write is rejected and the profile is confirmed absent, it attempts to remove the new Auth account. For an uncertain result or failed cleanup, inspect **Authentication → Users** and `public.profiles` in the development dashboard before retrying. If the script printed a user ID, use it to correlate those records. Resolve any orphan only after verifying that it belongs to the intended synthetic account.

Run `pnpm dev` and open `http://localhost:3000/login` in a private browser window. For a synthetic Indian account, enter only the 10 national digits beside the fixed `+91` prefix and enter the password. Confirm the URL becomes `/researcher`. Visit `/` and `/patient` while signed in and confirm both redirect to `/researcher`. Sign out and confirm that opening `/researcher` redirects to `/login`.

Existing synthetic international accounts can still be provisioned through the developer command and tested separately using `supabase.auth.signInWithPassword({ phone, password })` from a trusted local development harness with the project publishable key. Supply the full E.164 number and read the password through a hidden prompt or secret store. Report pass or fail without logging the Auth response, session, or credentials. Use an Indian synthetic account for browser role-routing checks.

## Manual provisioning for remaining test accounts

1. Manually create remaining synthetic guide or patient Auth users through an operator-only Supabase Auth Admin call. Use unique, syntactically valid synthetic phone numbers with international prefixes and private passwords. Supply values through a private prompt or secret store, and keep them out of source, shell history, and logs. Guide accounts use the researcher role. Create a guide account only when needed and assign participant access explicitly.

   Example call in a trusted local Node session with `@supabase/supabase-js` available:

   ```ts
   import { createClient } from '@supabase/supabase-js';

   const supabase = createClient(projectUrl, secretKey, {
     auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
   });
   const { data, error } = await supabase.auth.admin.createUser({
     phone: syntheticPhoneE164,
     password: syntheticPassword,
     phone_confirm: true,
   });
   if (error || !data.user) throw new Error('Could not provision synthetic account.');
   // Use data.user.id in the trusted provisioning SQL below.
   ```

2. In the development SQL Editor, provision the roles and enrollment. Use the already provisioned researcher ID and replace the patient ID and subject number placeholders. For an existing pending participant, link their Auth profile to that row instead of inserting another enrollment. Keep it pending until the onboarding requirements are met.

   ```sql
   begin;
   insert into public.profiles (id, role) values
     ('<patient-auth-user-id>', 'patient');

   insert into public.participants
     (subject_number, patient_profile_id, enrollment_date, researcher_id, status)
   values
     ('SYNTHETIC-001', '<patient-auth-user-id>', current_date,
      '<researcher-auth-user-id>', 'pending');
   commit;
   ```

3. Use separate browser sessions to verify sign-in, refresh and sign-out. Check that unauthenticated requests redirect to login, roles land in the correct workspace, withdrawn patients are denied and pending patients can enter only onboarding, patients cannot read another patient's enrollment, researchers cannot read unassigned enrollments, and authenticated users cannot modify roles or read invite rows. Run access checks with user sessions because the SQL Editor is privileged.

## Invitation lifecycle

The researcher dashboard creates a pending participant and a 48-hour invitation in one transaction. The database assigns a unique subject number and rejects a repeated mobile number for that researcher. The invite stores the SHA-256 digest of a 32-byte random token and the intended E.164 phone. The dashboard displays the link for manual copying once. On hosted deployments, set server-side `APP_PUBLIC_ORIGIN` to the canonical HTTPS origin (for example, `https://study.example.org`). Generate and redeem links on that host. When running `pnpm dev` with the setting unset, a loopback request can issue a local link. An invalid or missing hosted origin blocks issuance before a participant is created. The raw token is in the URL fragment and should stay out of telemetry and logs. Redemption uses the assigned E.164 mobile number directly and displays only its last four digits.

After approval, apply the [researcher issuance migration](../supabase/migrations/20261130000100_researcher_patient_invites.sql). Sign in with a synthetic researcher account and add a synthetic patient. Verify the pending count, assigned list, duplicate error, and link copying. Existing participant names and phone numbers are left unset where the database has no source values.

### Verify patient redemption

1. After approval, apply the [patient redemption migration](../supabase/migrations/20261130000200_patient_invitation_redemption.sql). Set the existing server-only `SUPABASE_SECRET_KEY` locally and restart the app.
2. From a researcher session, create a synthetic patient and copy the invitation. For a localhost link, use a private browser window on the device running the app. To invite a different device, generate the link from the app's HTTPS deployment. The fragment should disappear after loading. Confirm only the masked assigned mobile is shown and create a password.
3. Confirm the new account lands on Add headache and that saving requires consent. If automatic sign-in is unavailable, sign in with the assigned mobile and new password. Verify `/patient` opens Add headache. Before acceptance, the researcher sees the enrollment awaiting consent.
4. Reopen the original link and confirm that it is unavailable. Test revoked and expired fixtures and submit the same fresh synthetic link in two windows. Verify one Auth user and one linked participant. Use HTTPS and verify the same-origin POST on the deployment host.

The server checks the token digest, expiry, revocation, and consumption before claiming the invitation. The trusted service provisions the assigned phone without SMS and completes the profile, enrollment link, and invitation in one database transaction. Uncertain Auth or completion failures keep the claim locked. An operator should reconcile the invitation claim, Auth user's server-managed claim metadata, and participant profile in the development dashboard before any cleanup. Do not release a claim while its Auth result is unknown.

The database shares a fixed-window limit across instances at 120 attempts per minute globally and 10 per valid invitation. It does not trust forwarded client IPs. The shared ceiling can temporarily block legitimate requests during heavy traffic. Legacy active rows remain readable. New or updated active rows must satisfy the current consent and audit constraints.

Researcher-assisted password recovery and researcher MFA are required before clinical use.

## Verify the expanded MVP

Use synthetic accounts and separate researcher and patient browser sessions. Run `pnpm dev` and use `http://localhost:3000` on the same device, or use the canonical hosted HTTPS origin. Supply the existing Supabase public configuration and server-only secret. The linked development project has the required migrations through `20261130000700`. Automatic activation after consent is approved only for the synthetic demonstration.

| Test | Steps | Expected result |
| --- | --- | --- |
| Researcher login and issuance | Sign in from `/login` with the synthetic researcher’s national 10 digits. Open **Add Patient**, enter a fresh synthetic name and mobile, generate and copy the link, then repeat the add with the same mobile. | Researcher dashboard opens. One assigned participant appears as **Invited** with a unique subject number. The link has the local or configured HTTPS origin and uses `/register#token=…`. The duplicate is rejected. |
| Redemption | Open the copied link in the patient session, create and confirm a password, then reopen the original copied link in a fresh session. Also try an invalid link and, if available, expired and revoked synthetic fixtures. | The fragment disappears, the assigned number is masked, and registration opens Add headache. The researcher sees **Awaiting consent** and an invitation redemption timestamp. Replay and invalid, expired or revoked links fail. |
| Consent and activation | Open Add headache before consent and try the fields. Select **Open consent to enable saving**, then accept using the checkbox. Refresh the researcher dashboard. Repeat through decline with a separate synthetic participant. For an already registered pending account, sign in normally and complete consent. | Before consent the form is available for trial entry and saving is unavailable. Acceptance returns to Add headache with saving enabled and the researcher sees **Active**, with consent and activation timestamps. Decline leaves enrollment pending. An already registered pending patient completes consent without a new invitation. |
| Diary, retrospective and overnight | On a past date enter three episodes in IST: 08:00–10:00 at intensity 4, 13:00–14:30 at 7, and 23:30–00:30 at 9 with the next date selected as the end date. Add two fictional medication records to the first episode. Save and open history. Attempt a future end or reversed times with a separate entry. | The past entries save as three episodes for one headache date. History shows both medications and the overnight duration of 60 minutes. Invalid times are rejected. |
| Retry and replay | In the local SQL fixture, submit the same diary batch ID twice. For redemption, submit the same fresh synthetic link concurrently in two browser sessions. | Each diary episode exists once. Only one invitation redemption succeeds and the participant is linked to one patient profile. |
| Researcher view and date filtering | Open the participant review. Filter to include only the example start date, then filter to exclude it. | Including that date shows 1 headache day, 3 episodes, average intensity 6.67 and average duration 1.5 hours (90 minutes). Excluding it shows no matching episodes. |
| Initial assessment and trigger points | From the active participant’s review, expand **Baseline**, save an actual assessment date, then open `assessment-performa` and `initial-trigger-points`. Enter synthetic values in the displayed source fields, save and reopen each form. | Saved raw values and assessment dates are visible. Unconfirmed scoring and treatment decisions remain deferred. |
| Excel and withdrawal | Download the workbook as the researcher. Include an existing withdrawn synthetic fixture in the dataset, or run the withdrawal assertion in the local SQL fixture. | The workbook includes authorized active subjects and their matching records. Withdrawn subjects, direct identity columns and invitation data are excluded. |
| Authorization | Sign out, then try `/researcher` and `/patient/diary`. In the patient session try a researcher detail URL. With isolated synthetic database fixtures, run the assigned/unassigned read and mutation assertions under the patient and researcher roles. | Protected pages require authentication. Patients cannot read another participant’s data or approve themselves, and researchers cannot review unassigned participants. |
| Hosted mobile | Open a fresh hosted link on Android Chrome and iPhone Safari. Repeat registration and sign-in using separate synthetic invites. | Both browsers open the app over HTTPS, can redeem on the canonical origin and retain their session on refresh. |

See [functional requirements](FUNCTIONAL_REQUIREMENTS.md#remaining-clinical-decisions-and-readiness) for open clinical decisions.

### Vercel and mobile preparation

After deployment approval, use the repository root and the Next.js framework preset. In the intended Vercel environment, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for `physio-research-dev`. Set `SUPABASE_SECRET_KEY` as a server-only secret and set `APP_PUBLIC_ORIGIN` to the exact HTTPS origin patients will visit. Choose a stable origin for the demonstration and confirm both test devices can access it. Build again after setting the variables. See [Vercel environment variables](https://vercel.com/docs/environment-variables).

Use fresh synthetic invites on Android Chrome and iPhone Safari from the configured HTTPS host. Confirm the copied links open on both devices and that sign-in, consent, diary history and sign-out work after refresh. Clinical use requires institutional approval of the enrollment workflow, approved hosting, security validation, researcher MFA and assisted account recovery.
