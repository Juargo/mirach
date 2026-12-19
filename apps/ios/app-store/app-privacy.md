# App Store privacy label answers

Source of truth for App Store Connect > App Privacy. Keep it aligned with the privacy
manifests in the build and with the privacy policy (PUB-03). Reviewed on 2026-12-18 against
`main` (#151); it supersedes the table in the #151 comment of 2026-11-03.

## Source

The label is the union of the privacy manifests in the build:

- the app: `apps/ios/Mirach/Resources/PrivacyInfo.xcprivacy`;
- GoogleSignIn-iOS 10.1.0 (as recorded on 2026-11-03);
- RevenueCat `purchases-ios-spm` 5.103.2: Purchase History, not linked, App Functionality.

AppAuth, GTMAppAuth, GTMSessionFetcher and GoogleUtilities declare no collected data.

## Answers

- Does the app collect data? **Yes.**
- Every data type is **linked to the user**.
- No data type is used for **tracking**.

| Category | Data type | Purposes | Declared by |
|---|---|---|---|
| Contact Info | Name | App Functionality | App, GoogleSignIn |
| Contact Info | Email Address | App Functionality | App, GoogleSignIn |
| Contact Info | Phone Number | App Functionality | GoogleSignIn |
| Financial Info | Other Financial Info | App Functionality | App |
| Purchases | Purchase History | App Functionality, Analytics | App, RevenueCat |
| Location | Coarse Location | App Functionality | GoogleSignIn |
| Identifiers | User ID | App Functionality, Analytics | App, GoogleSignIn |
| Identifiers | Device ID | Analytics | GoogleSignIn |
| Usage Data | Product Interaction | Analytics | App (product events, #389) |
| Usage Data | Other Usage Data | Analytics | GoogleSignIn |
| Other Data | Other Data Types | App Functionality, Analytics | GoogleSignIn |

## Open points

- The privacy policy does not mention the product events or the anonymous account yet. That
  fix is tracked in #190 (Sprint 6). Until it lands, this label and the policy disagree on
  Product Interaction.
- The GoogleSignIn entries come from its manifest, not from Google's documentation.
