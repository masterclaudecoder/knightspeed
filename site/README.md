# Knightspeed site

Run npm ci, npm run build and npm test with Node 24. This Sites Worker uses D1 DB for records, R2 BUCKET for temporary photos and release files. The deployed manifest enables the owner review tools. The public website uses independent player accounts or optional Sites authentication. ChatGPT owner sign-in is required for the review inbox. Switch accounts by signing out first. The verified reviewer email is checked on the server.

Configure three runtime secrets through Sites. REVIEWER is the Site owner's verified email. AUTH_PEPPER is used in local password verification and must remain stable. RELEASE_KEY is a separate publishing credential. Never put these in the Android app or client JS. For future releases rotate RELEASE_KEY through Sites as needed. The publishing endpoint assembles and verifies each file once. Downloads read a single stored object and support byte ranges. Upload the current APK and corresponding source in 4 MiB parts with the matching release id, verify both downloads and retain only the current release.

## Automated cleanup

The scheduled task should POST an empty body to https://knightspeed.carefulwasp1.chatgpt.site/api/expire until the response contains removed below 500. GET https://knightspeed.carefulwasp1.chatgpt.site/api/expiry-status and confirm clean is true. These operations have no access to report content and use server time. No sign-in or shared secret is needed for either operation. The same cutoff applies to every image read. Each cleanup request also removes expired local sessions, rate limits and unused pairing codes. Review via finish_correction deletes its photo immediately and marks the report reviewed. Leave photographs out of persistent logs.

Public content includes the latest download and source, an interactive product tour and changelog. Replays are stored as move lists. Private games and submitted corrections are independently removable. A seven-day expiry applies to camera crops only. App and website source contain no player records, credentials or Android signing keys.

## Interface

Before a UI change, check [DESIGN.md](DESIGN.md). Run npm run build before npm test so that tests cover the published Worker and client bundle.

## APK delivery

The default download supports resuming and byte ranges. The single-connection link at `/download/single` returns the complete APK even if a download manager tries to split it. An interrupted single-connection transfer must restart. Both routes serve the identical current file from object storage with its exact byte length and SHA-256 ETag.

Both install buttons point to `/get`. For the verified 4.0.1 release, the Worker matches the exact SHA-256, size and version before using the public GitHub URL. The backup link remains available. For other builds the Worker checks the GitHub release for the version in the current APK metadata without forwarding user credentials. The asset must match its expected URL, size and SHA-256 digest. If unavailable, the button goes to the first-party APK. Successful checks are reused for five minutes. The backup download always uses the single-stream route. Publish the release with tag v4.0.1 and filename Knightspeed-4.0.1.apk. Upload the identical signed APK and corresponding source to Sites.

## Android sign-in

Version 3.3 supports direct username sign-in from Android. Each account has one connected phone. Connecting a new phone resets correction and photo consent. ChatGPT uses the browser pairing flow. Anonymous reports require explicit opt-in and contain board states only with event type, mode, version and submission time. No photo or device identifier is stored with guest reports. A short-lived request counter limits abuse. Daily UTC cleanup removes guest records older than seven days.

## Correction replays

Install both SQL migrations in order. Board photos, board replay and interface replay have separate permissions. Replays use the same private JPEG storage as photos. Each sheet contains twelve frames in three columns and four rows. With both sources enabled, each frame places the board beside the reconstructed interface. The report owner and reviewer can scrub through the replay. Reviewing a report removes its media. Seven-day expiry also applies to replays. Anonymous correction reports can include a reason and never include media.
