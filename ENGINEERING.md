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
