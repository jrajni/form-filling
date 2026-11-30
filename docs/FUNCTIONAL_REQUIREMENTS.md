# PhysioResearch functional requirements

See [project status](../PROJECT_STATUS.md) for delivery and verification. The functional demonstration targets December 1, 2026 and uses synthetic data.

## Sources and decisions

- **Diary PDF** refers to Patient's Data collection form with headache diary.pdf, pages 1–9. The approved consent pages 1–3 are preserved in an [exact copy](../study-content/consent-diary-v1.pdf).
- **Assessment PDF** refers to Assessment performa for migraine patients.pdf, pages 1–9.
- **Confirmed** marks stakeholder decisions. **Source** marks statements from a PDF. **Engineering** marks implementation choices. **Open** marks decisions requiring confirmation.

## Consent and access

**Confirmed** Mobile-first Next.js PWA for Android and iOS browsers, English only, India-only phone/password login, researcher and patient roles, and individually assigned invitations. No SMS, OTP, required email, paid services, push notifications, or daily reminders. Researcher access is limited to assigned participants.

**Source** Diary PDF pp. 1–3 contains the WHO-format title and investigator details, Information Sheet, and Certificate of Consent, including the signature and witness blocks. **Confirmed** Display the full source, registered name, and an initially unchecked checkbox. Allow explicit submission or decline. Timestamp acceptance automatically. Handwritten, researcher and witness signatures and thumbprints are deferred for the demo. Checkbox consent still requires institutional approval.

**Engineering** Record attributed acceptance and decline against immutable document versions. Show the original and accepted version to its participant. A registered patient opens Add headache directly and can try the form. Saving requires consent. For the synthetic demonstration, valid acceptance automatically activates the linked enrollment in the same database transaction and opens the diary. The separate researcher verification capability and its historical audit fields remain available. **Acceptance** Register, open Add headache, accept consent when ready to save, then return to Add headache without a researcher approval step. Institutional approval of this simplified workflow is required before clinical use. The accepted copy remains available and decline leaves enrollment pending. The **participant declaration** in Assessment PDF p. 8 is separate. Its digital acceptance remains open.

## Patient headache diary and researcher review

| Field | Source, validation, and open decisions |
| --- | --- |
| Episode, date and duration | **Source** Diary PDF p. 9 records serial number, date and onset-to-resolution duration. **Confirmed** Multiple separate episodes and retrospective entry. **Engineering** Unique episode ID, IST start date, timezone-aware start/end, and calculated elapsed time. End must follow start and cannot be in the future. Overnight episodes have a separate end date. |
| Pain | **Source** Diary PDF p. 9 NPRS 0–10, 0 no pain and 10 worst pain. Require an explicit integer choice. Preserve the raw value. Assessment PDF p. 1 describes a separate intake VAS 0–10. |
| Medication | **Source** Diary PDF p. 9 asks for all medications and dosages. **Confirmed** Allow multiple medication records per episode. Show conditionally, and require name and reported dosage in each entered record. |
| Relief | **Source** Diary PDF p. 9 instructions ask how many hours until relief, while the table calls the field “duration in hours.” Capture optional Yes/No and hours **until** relief, rounded to whole minutes for storage. **Open** Duration and magnitude of relief need separate definitions. |
| Triggers and symptoms | **Source** Diary PDF p. 9 lists stress, lack of sleep, excessive sleep, dehydration, hunger, sunlight, food, weather change, bright light, loud noise, nausea, vomiting, dizziness, fatigue, photophobia, phonophobia, neck pain and eye pain. Allow multiple selections and Other. The researcher activating factors in Assessment PDF p. 7 are separate. |
| Timing and corrections | **Engineering** Current editor requires completed episodes. Overlaps are flagged without deleting records. Batch IDs prevent duplicate writes on retries. **Open** Ongoing episodes, recurrence, and correction rules. |

**Confirmed** Patients see their own history, and researchers see assigned history with date filtering, episode and medication details, and summaries. The three-episode example produces 3 episodes, 1 recorded headache day, mean NPRS 6.67, and mean duration 2.17 hours. **Engineering** Count distinct IST start dates and calculate means over recorded episodes. Round displayed means to two decimals. Count case-normalized tags once per episode. Days without entries remain unknown. **Open** Confirm cross-midnight day rules, missing coverage, and calendar-month summary (Diary PDF p. 9) versus frequency per four weeks (Diary PDF p. 4 and Assessment PDF p. 6).

**Confirmed grouped NPRS** 0→0, 1–3→1, 4–6→2, 7–9→3, 10→4. Keep the mapping separate from the activity-limitation functional 0–4 scale in Diary PDF p. 4 and Assessment PDF p. 6. No clinical equivalence has been confirmed.

## Researcher assessment and questionnaires

| Area | Source and implementation decision |
| --- | --- |
| Intake and posture | **Source** Assessment PDF pp. 1–3, Sections A–D, covers demographics, diagnosis, medication, history, exclusions, neck/posture, screen time and prior therapy. Seed a raw baseline form and reuse registered name/mobile. Eligibility rules and wording anomalies require clinical review. |
| Headache parameters and activating factors | **Source** Assessment PDF pp. 6–7 covers functional severity, frequency, duration and researcher triggers including menstrual cycle, emotion, hormones, smells, exertion, posture and neck tension. The baseline form stores these separately from the diary. |
| MS-Q, Migraine Screening Questionnaire | **Source** Diary PDF p. 4, five yes/no items coded 0 and 1. Assessment PDF p. 1 calls the screening instrument “MSQ.” Keep the identifier separate from the quality-of-life instrument. **Open** Permission and screening threshold. |
| MIDAS | **Source** Assessment PDF p. 3 and Diary PDF p. 5. Keep five three-month day counts and supplemental A (headache days) and B (0–10 pain). Total sums Q1–Q5 only. Source categories 0–5, 6–10, 11–20 and >21 leave 21 unclassified. **Open** Permissions, boundary, and follow-up recall. |
| MSQ, Migraine-Specific Quality of Life | **Source** Assessment PDF pp. 4–5 and Diary PDF p. 6. Four-week recall, 14 items, domains of 7/4/3 items and six options. The reproduced sheet shows a total score box while the narrative describes domain scores. **Open** Permission, domain mapping/transformation, and recall at follow-up. |
| Physiotherapy satisfaction | **Source** Assessment PDF pp. 7–8 and Diary PDF p. 7. 14 items and domains of 5/3/4/2, with a separate recommendation response scale on the reproduced form. The stated range reaches 70, while 14 × (5 − 1) reaches 56. **Open** Permissions, coding, missing items, scaling, and the final analysis denominator. Final assessment only. |
| Separate declaration | **Source** Assessment PDF p. 8. Participant signature and date are separate from consent. **Open** Digital acceptance mechanism. |

**Engineering** Collect raw answers only through assigned researcher sessions. Store actual assessment date, instrument/version, sections, raw answers, completion state and researcher attribution. The framework supports numeric, text, choice and multiple selections. Third-party instrument text remains unpublished until permission is confirmed. Unresolved scores remain absent, with no inferred algorithm. No generic form builder.

## Longitudinal assessment, muscle measurements and treatment

**Confirmed** Baseline, Week 3 and Week 6 with actual dates independent of scheduled timepoints. **Source** Diary PDF p. 8 repeats MIDAS, intensity, frequency, duration, quality of life and PPT. Satisfaction is at the end. Actual dates are implemented. **Open** Repeated outcome capture depends on units, instrument permission, and timepoint recall definitions.

**Source** Initial trigger-point assessment (Assessment PDF pp. 6–7) uses upper trapezius, sternocleidomastoid, splenius capitis, levator scapulae, suboccipitalis, semispinalis capitis and scalenes. Capture side, presence, latent/active, count, average PPT (kg), referred pain and migraine-symptom reproduction. Keep sides and initial/raw values separate. Longitudinal PPT (Diary PDF p. 8) lists bilateral upper trapezius, levator scapulae, sternocleidomastoid, anterior scalene and suboccipitalis. It does not print a unit. **Open** Confirm longitudinal scope and unit and resolve the stakeholder reference to serratus anterior versus the source's anterior scalene. No substitution made.

**Confirmed** Six weeks of supervised physiotherapy (Diary PDF p. 2). **Engineering** Track confirmed week-level dates only. **Open** Define sessions, attendance, exercises, sets, repetitions and durations. No clinical protocol invented.

## Excel export

Export authorized active participant data by subject number. Exclude withdrawn participants and direct identity fields by default. Sheets cover participants, enrollment and consent, episodes, medication, separate calculated episode outcomes and summaries, assessments, raw questionnaire responses, initial muscle measurements and treatment dates. Free text must be reviewed under the study's release policy. Audit the cohort and recheck eligibility before release. Formula-like strings remain text. No invitations or credentials. Omit unresolved clinical scores and longitudinal outcomes.

## Remaining clinical decisions and readiness

- Resolve relief timing, duration and magnitude, recurrence, ongoing entries, editing permissions, missing diary days, month/four-week windows and cross-midnight counting.
- Confirm the relationship between grouped NPRS and functional severity, and clinical definitions and recall periods at each timepoint.
- Confirm the longitudinal muscle list, serratus anterior versus anterior scalene and measurement units. Define session-level treatment data.
- Confirm instrument permissions, approved interpretations of MS-Q/MIDAS/MSQ/satisfaction, and digital participant declaration.
- Confirm researcher/guide privileges and whether independent registrations are needed.
- Before real clinical use, approve the checkbox consent and deferred signatures, data handling and hosting, retention and withdrawal policies, security validation, researcher MFA and assisted account recovery. Continue synthetic-only development.
