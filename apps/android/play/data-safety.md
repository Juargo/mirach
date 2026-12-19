# Google Play data safety answers

Source of truth for the Play Console "Data safety" form (Policy > App content > Data safety).
Keep it aligned with what the Android app sends today and with the privacy policy (PUB-03).
Reviewed on 2026-12-18 against `main` (#151).

## What the Android app includes

- Sign-in: Google only, through Credential Manager (`androidx.credentials`,
  `credentials-play-services-auth`, `googleid`). Android has no anonymous account and no
  password.
- No purchases yet: Mirach Plus on Android is planned for v1.1 (#155), so no RevenueCat SDK.
- No third-party analytics, crash, or advertising SDK. The networking libraries (OkHttp,
  Retrofit) only talk to the Mirach API.
- Product events (ADR-011 §2, #389) go to the Mirach API (`POST /api/eventos`) and are stored with
  the user id for 13 months.

## Data collection and security

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes (HTTPS only) |
| Do you provide a way for users to request that their data is deleted? | Yes: in the app (Perfil > Eliminar cuenta) and at https://mirachbudget.app/eliminar-cuenta |

## Data types

None of the data is shared: the hosting providers (Render, Supabase) process it on Mirach's
behalf, which Play does not count as sharing.

| Category | Data type | Collected | Processed ephemerally | Required or optional | Purposes |
|---|---|---|---|---|---|
| Personal info | Name | Yes | No | Required | App functionality, Account management |
| Personal info | Email address | Yes | No | Required | App functionality, Account management |
| Personal info | User IDs | Yes | No | Required | App functionality, Account management, Analytics |
| Financial info | Other financial info | Yes | No | Required | App functionality |
| App activity | App interactions | Yes | No | Required | Analytics |

Notes:

- Other financial info: the movements of the bank statements the user uploads (date,
  description, amount, bank) and their categories. The uploaded file itself is parsed in memory
  and not stored; only its name is kept.
- App interactions: summary viewed, onboarding step shown, bank guide opened and the «¿te
  sirvió?» answer. Events carry closed values only, never amounts or descriptions. There is no
  opt-out, so the answer is Required.
- Not collected: location, phone number, contacts, photos, files kept on the server, device or
  other IDs, crash logs, diagnostics, purchase history.

## Open points

- The privacy policy does not mention the product events yet. That fix is tracked in #190
  (Sprint 6). Until it lands, this declaration and the policy disagree on App interactions.
- Not checked against Google's own documentation for the Credential Manager and Google Identity
  libraries.
