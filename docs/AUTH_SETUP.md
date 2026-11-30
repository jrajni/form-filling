# Development authentication setup

Use only synthetic accounts in the Supabase development project.

1. Set the project URL and publishable key using [.env.example](../.env.example). A server-only `SUPABASE_SECRET_KEY` is needed only for trusted Auth admin operations. The application sign-in and normal database queries use the publishable key and user session.
2. In Supabase Auth, enable the Phone provider and disable public sign-ups and phone confirmations. Leave SMS provider credentials unset for this flow. Review other enabled providers and disable any unused sign-in methods. The provisioning operator verifies identity outside Supabase before confirming the Auth user and activating their enrollment.
3. After approval, review and apply the [identity migration](../supabase/migrations/20261128000100_identity_and_participants.sql) and [participant lifecycle and invitations migration](../supabase/migrations/20261128000200_participant_lifecycle_and_registration_invites.sql) in order. Skip migrations already recorded as applied. Use the project's established migration workflow. Existing participant rows start pending after the second migration and must be reviewed individually before activation.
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

2. In the development SQL Editor, provision the roles and enrollment. Use the already provisioned researcher ID and replace the patient ID and subject number placeholders. For an existing pending participant, link their Auth profile and activate that row after verification instead of inserting another enrollment.

   ```sql
   begin;
   insert into public.profiles (id, role) values
     ('<patient-auth-user-id>', 'patient');

   insert into public.participants
     (subject_number, patient_profile_id, enrollment_date, researcher_id, status, identity_verified_at)
   values
     ('SYNTHETIC-001', '<patient-auth-user-id>', current_date,
      '<researcher-auth-user-id>', 'active', now());
   commit;
   ```

3. Use separate browser sessions to verify sign-in, refresh and sign-out. Check that unauthenticated requests redirect to login, roles land in the correct workspace, withdrawn or pending patients cannot enter, patients cannot read another patient's enrollment, researchers cannot read unassigned enrollments, and authenticated users cannot modify roles or read invite rows. Run access checks with user sessions because the SQL Editor is privileged.

## Invitation lifecycle

The researcher dashboard creates a pending participant and a 48-hour invitation in one transaction. The database assigns a unique subject number and rejects a repeated mobile number for that researcher. The invite stores the SHA-256 digest of a 32-byte random token and the intended E.164 phone. The dashboard displays the link for manual copying once. The raw token is in the URL fragment and should stay out of telemetry and logs. Patient registration and redemption will reuse the India-only field and compare the normalized mobile number with the invitation identity.

After approval, apply the [researcher issuance migration](../supabase/migrations/20261130000100_researcher_patient_invites.sql). Sign in with a synthetic researcher account and add a synthetic patient. Verify the pending count, assigned list, duplicate error, and link copying. The link cannot be redeemed until the patient registration route is implemented. Existing participant names and phone numbers are left unset where the database has no source values.

A future redemption operation must match the token digest and intended identity, reject expired, revoked, or redeemed rows, and claim a single invite atomically with a guarded update using `revoked_at is null and redeemed_at is null and expires_at > clock_timestamp()`. It must handle Auth provisioning failures without granting access or reusing a consumed invitation. Activation is a separate researcher verification step. The schema blocks changes to invitation identity and reopening terminal rows. The redemption endpoint is deferred.

Researcher-assisted password recovery and researcher MFA are required before clinical use.
