# Running Manent

## Guest build

Use Node 24. After npm ci, run the following in PowerShell.

~~~powershell
$env:VITE_GUEST_ONLY='true'
npm run build
npm exec --offline -- vite preview --host 127.0.0.1
~~~

Open the printed address. Use the same URL as the last argument to each browser test in the README. The guest flag changes the entry experience. It is not an authorization mechanism. Deploy only the contents of dist for the static demo. Keep secrets, database files, test output and recordings outside the public directory.

## Signed-in development build

Use a fresh shell without the guest flag. Run npm run build and npm start. The local server listens at http://127.0.0.1:4173 and stores SQLite data under .data. Use fictional content only. Keep this development server private.

A separate browser profile lets a second user join a club with a secretary invite. Include the chair in private meetings. Have the secretary submit, then refresh the chair's workspace to review. The submitter cannot approve their own revision. This is a separate test from switching demo roles.

## Design choices

| Concern | Code | Boundary |
| --- | --- | --- |
| Investigation | Front.jsx, Investigation.jsx, Guide.jsx | The guided case is authored. Accepting a correction updates the working draft. Replay is optional. |
| Evidence | logic.js, playback.js | Rules check cues, amounts, dates and votes against timed text. Paraphrases, transcription errors and multiple topics can mislead them. Audio is paused on navigation or collapse. |
| Continuity | Identity.jsx, Calendar.jsx, rail.css | Handover links published minutes and tasks to their meeting. The sample has a known timestamp. Evidence availability depends on access and retention. |
| Roles | state.js, server.mjs, cloud.mjs | Guest state is temporary. The hosted backend uses Amplify authentication and Postgres, with membership and revision checks on the server. |
| Optional processing | models.js, speech-trigger.mjs | Browser models can require downloads. The separate AWS transcription path requires infrastructure and can incur charges. Neither powers the prepared transcript. |

See [provider setup](CONNECTORS.md) before attempting Meet or Zoom. Those integrations require registrations. Background email requires a configured sender. Retention requires a functioning scheduler. Do not infer delivery, deletion or production readiness from the guest demo.

## What to measure next

Use consented meetings with independent reference transcripts. Score amount, owner and due-date mistakes separately from word error rate. Measure false alarms and review time against manual review on the same material. Report model, language, speaker count, hardware, elapsed time and cost. An authored demonstration cannot establish those outcomes.

## Local review update · December 21

The refreshed guest build has a phone navigation bar, a wrapping meeting section grid and an explicit source selection for Vidur. Run node phone.test.mjs and node citation.test.mjs with the local preview URL as the last argument. These checks expect the local changes. The public guest link still points at the earlier build.

In the signed-in workflow a secretary can submit a revision for review before verification. The chair can request changes immediately. For approval the secretary must record an evidence note and confirm each outstanding flag. The server binds that verification to the submitted revision, invalidates it on return and requires a different president to approve. Reviewers should return old pending drafts that predate revision identifiers. Only the supported fictional training case skips the note. The server validates who recorded the review and which version it covers. It cannot determine whether a person's explanation is true.

## Follow-up · evidence lifetime and speech estimates

Signed-in Handover offers Check source lines on published meetings with accessible transcripts. Matching uses the same evidence rules as review. Expanding a card computes the matches, then a source button opens the selected line. A revision in progress links to publication history. Deletion and scheduled expiry invalidate pending verification and its review identifier. Previously approved text remains.

The browser and speech API calculate a planning estimate for batch transcription at [AWS US East batch pricing](https://aws.amazon.com/transcribe/pricing/) of $0.006/minute, at a planning conversion of ₹100/USD. Each pass rounds up to whole seconds with a 15-second floor. The ₹30 speech allowance reserves ₹10 from the ₹40 target for other costs. Unknown duration blocks cloud upload. The server reserves estimated charges using conditional S3 writes under quota/estimate- and an organization-scoped digest of the original recording. Retries and extra passes count while the reservation exists. Failed attempts can consume the allowance. S3 permissions must allow conditional writes and reads of those keys, including detection of a missing key. Check lifecycle expiry and permissions before a cloud rollout. A denied ledger read blocks the request.

These are client-reported durations and recording identifiers. Re-encoding or changing a source can change the identifier. This estimate cannot enforce actual account spending or include exact taxes, storage or exchange rates. No paid job was run to verify it. Captions and manual on-device selection remain available. The optional private build supports the timed fallback below.

## Private English speech preview

From the workspace with existing licensed model assets, set VITE_LOCAL_SPEECH=true and VITE_GUEST_ONLY=true in the build environment. Run npm run build -- --outDir phone-preview followed by node stage-local.mjs phone-preview. Set VITE_GUEST_ONLY=false for a signed build and stage into its actual output directory. The packaging script requires the Transformers cache for Xenova/whisper-base.en and onnx-community/pyannote-segmentation-3.0, ONNX Runtime assets and the existing WeSpeaker file film/embed.onnx. These weights are external prerequisites. Do not publish the staged directory or assume model distribution rights.

English recognition in this mode uses same-origin assets. A supplied count enables cross-window voice grouping. Speaker numbers are provisional and cannot identify people. The reviewer must verify uncertain commitments and select an owner. The preview accumulates partial text while recognition runs. Review even a fluent draft against the audio. Long recordings require substantial device memory and CPU.

Signed-in over-budget jobs offer immediate device processing or a two-hour timer. The timer stores a deadline under a digest scoped to the account, organization and file. Reopen the same workspace and select the identical file with consent to resume after reload. The page must be active for timely execution. Edited transcripts cancel fallback. No lower-cost provider poller or independent background worker runs. Neither the timer nor the cost estimate guarantees a bill or an accuracy threshold.
