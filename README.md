# Manent

A committee secretary can check a draft against a timed transcript, hear the discussion behind a correction, and hand a specific revision to a president for approval. A successor can search the published decisions and export a handover.

[Open the Amplify preview](https://preview-3fym--manent.amplify.app)

## Winter Hacks demo

A campus festival committee has two budget numbers in its meeting. Which one can the next volunteer spend? Open the sample without signing in. Check the audio before approving the handover. The original Manent application predates Winter Hacks. This submission demonstrates its use for festival planning.

## Walkthrough

1. Choose **Try a sample meeting**. This opens an in-memory fictional club. No account or microphone is needed. Reset or reload to discard changes.
2. Play the evidence at 00:14. The committee proposed ₹25,000 and approved ₹18,000. The speech is synthetic.
3. Choose **Use ₹18,000**, inspect the minutes and select **Submit for approval**. Switch to the president in the demo, approve the revision and publish.
4. Confirm a task owner and due date. Open Handover to see the official decision and pending work. Try the budget question in Vidur. Keyword search runs immediately. Semantic search downloads an optional model.
5. Try a new meeting with your own consented, non-sensitive test material. Set the language, attach a short supported clip, select on-device transcription, or import TXT, VTT, SRT or Markdown. Each timed line should look like `[00:14] Meera: The committee approved ₹18,000 for festival marketing.` Use one claim per draft line. Check the transcript and any generated minutes before relying on them.

## New in this preview

The homepage has a playable decision. The guided workspace shows one review item at a time. Use Keep draft to flag a disagreement for the president or Undo last review to revisit it. Tools opens the full record. Schedule for later saves the agenda and participants for Start meeting. Calendar files include a 15-minute reminder.

Optional on-device speaker labels restart each minute. Confirm identities manually. The synthetic single-speaker test does not establish multi-speaker accuracy. Run node guided.test.mjs against the preview URL to check both viewport sizes.

 The fictional organization contains 15 meetings across the academic year, 12 members, 30 assignments and a review queue. Try the calendar, board, decision history, library and inbox. The recorder supports bookmarks, agenda checkboxes, pause and resume. Speaker labels can be renamed. Follow-up emails open as drafts in your mail client. The inbox is calculated from the latest workspace contents. Refresh for other users' changes.

The offline editor in the footer creates encrypted .manent files using AES-GCM and a passphrase-derived key. Reopen them from the draft minutes editor after reconnecting. Offline editing is explicit and file-based. The app does not store private meeting records in the service-worker cache. A first online visit is required. The meeting recorder and on-device translation support depend on browser capabilities.

[Configure Google Meet and Zoom](CONNECTORS.md). Both require separate provider registrations. OAuth import uses the server in a signed-in workspace. The public demo uses exported files only.

## Run locally

Use Node 24 with npm. From this directory run

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4173. The local server uses Node SQLite in the ignored .data directory and in-memory session cookies. Use fictional data. Do not expose this development server publicly. npm run dev serves the Vite UI alone.

For a two-user trial, create a president account and a club. In Members choose Secretary and generate a one-time code. Register a second account in another browser profile and join with the code. Draft as the secretary, include the president in private meetings and refresh the president's workspace to review. A president cannot approve their own submitted revision.

## Structure

- main.jsx, more.jsx and style.css implement the React workspace. Vite lazy loads DOCX and inference dependencies.
- logic.js extracts English action and decision cues and limited regional approval phrases and compares amounts, dates and votes. Suggestions include source lines. These checks can miss paraphrases and multi-topic discussions. An exact textual match only verifies correspondence to the supplied transcript.
- models.js runs Whisper Base English, multilingual Whisper Tiny and MiniLM with Transformers.js in the browser. First use requires network access to the model host. Browser live dictation is separate, optional and may transmit audio to the browser's provider.
- state.js contains authorization and meeting transitions shared by the local and hosted servers. Demo role switching changes only browser memory.
- cloud.mjs handles the hosted API with Amplify Gen 3 managed authentication and Postgres. The browser calls POST /api. The server checks the session and membership, filters records, applies a permitted transition and checks the revision when saving. A server-only database role uses SigV4. The migration denies direct table access to anon and authenticated browser roles.
- The service worker only caches public assets. Authenticated records require a connection.

## Tests

```sh
npm test
npm run bench
node browser.mjs https://preview-3fym--manent.amplify.app
```

The browser test requires installed Chrome. For local end-to-end tests run the built server with PORT=4174 and then node browser.mjs in another terminal. The optional ai-test.mjs expects port 4175 and downloads model weights. check-cloud.mjs is an administrative integration test that creates test data, requires an authorized backend URL and AWS credentials, and should only be used in an isolated test environment.

The three public-text checks use a short passage at 2:02:31 of the [Clayton City Council meeting, August 11, 2026](https://actalux.org/document/2674). The vote covered consent to consider the bill that day. The excerpt alone cannot establish the separate adoption vote. The other seven checks use staged or generated inputs. These are developer regression tests selected while building the rules. There is no blinded human baseline or measured time advantage yet.

## Preview limitations

The preview is for non-sensitive test material. An organizer attests to consent. There are no independently signed participant consents. Workspace metadata has a 3.9 MB serialized ceiling. New recordings are stored separately in private database chunks, up to 48 MiB per clip. Each part is fetched on demand when the review screen opens. Long audio can exceed browser memory. The decoder rejects clips over two hours. A failed part upload can leave an incomplete recording. Keep your own original. A Windows scheduler triggers preview retention checks every 15 minutes while available. See [operations and tests](OPERATIONS.md). Approved text, notes, prior revisions, task descriptions and exported files can still contain information from expired evidence. The local database is unencrypted at the application layer.

The language selector controls browser recognition and Whisper. Quality varies by browser and language. Claim checks use English heuristics and a limited set of regional-language approval cues. Vidur combines extractive answers with source references and optional semantic retrieval. Local generation and translation depend on the browser's LanguageModel and Translator APIs. On-device speech translation into English uses Whisper. Imported speaker labels are editable. Fully automatic diarization, background reminder delivery, regular scheduled erasure, live OAuth validation, long-duration reliability tests and independent accuracy testing remain open.

### Additional verification

- node advanced.test.mjs followed by the preview URL checks transcript search, DOCX, Vidur and workspace navigation.
- node workflow.mjs with a local server on port 4178 creates two synthetic accounts and verifies private media retrieval, approval separation, task completion and evidence deletion. Against the hosted preview this is an administrative test requiring AMPLIFY_BACKEND_URL and the relevant AWS permissions. It creates persistent test accounts and a workspace.
- node visual.mjs followed by the preview URL captures desktop and mobile layouts and tests the audio controls.
- The campus demo contains fictional fixtures. The public transcript checks and provider fixtures do not validate live provider integrations or imply endorsement.

## AWS preview

AWS Agent Toolkit installed aws-amplify v3 with `aws agent-toolkit add-skill --skill-name aws-amplify --region us-east-1`. The Gen 3 guide informed the Vite and Node adapter configuration, managed backend, migration and preview deploy. The original CLI 2.35.6 lacked amplifygen3. A portable CLI 2.43.7 was used. No production deployment is required to run locally.

For an existing authorized preview, check the AWS profile and region and run npm run build, then aws amplifygen3 deploy -e preview. This changes a live service. Confirm the intended account before running it. Keep .secrets, .data, keys, customer records and local environment files out of source control. The two schema migrations are already applied to the preview.

The build does not invoke a paid generative API. Actual AWS metering, the spending ceiling and ongoing free-tier eligibility have not been verified. Confirm billing before broader use. Database lint on the two preview tables returned no errors and two expected no_api_grant warnings. Only the server should access them. The optional procedural-function checker was unavailable. An independent privacy review is outstanding.



## Audio-only release

Open [Manent](https://preview-3fym--manent.amplify.app) and select Try a sample meeting → Meetings → New meeting → Upload a recording. With consent, choose an English recording and enable Enhanced English transcription. Select Suggest speaker labels and set the number of people who spoke (1–12). Click Transcribe on device. Keep the tab open. The first run downloads roughly 1.3 GB of model files. Use a laptop with adequate memory and an unmetered connection. The lighter default remains available.

The enhanced worker runs Parakeet TDT v2 and v3 in sequence and matches words by time and order. It favors fuller alternatives when lengths differ and marks disagreements for audio review. Optional pyannote segmentation and WeSpeaker embeddings group voices across the meeting. Clusters are suggestions. Check names and overlapping speech manually. If the second pass or voice grouping fails, the UI reports partial results. Transcription runs locally. Saving a meeting in a connected workspace is a separate action.

To repeat the benchmark, use AMI IN1009 mixed headset audio at film/new/full.mp3 (16 kHz, 64 kbps) and place the four word XML files under film/new/words. Start the built server on port 4201, then run node enhanced.test.mjs. With original and Studio transcripts in before.txt and studio.txt under film/new, run node new-score.mjs before studio web followed by node new-report.mjs. Open film/new/Comparison.html beside the recording.


In Listen & correct, use the priority view for uncertain amounts, dates and commitments. Other uncertain turns remain accessible. The minutes view groups timed speech into ten-minute sections. A check means at least one draft line has a matching reference. A section with no draft references may contain missed decisions. A secretary can add a time-linked discussion note, and the president can replay contested claims before approving. Review all names, amounts, currency, decisions and tasks.

See [full recording test protocol](FULL-TEST.md) and [operating limits](OPERATIONS.md). The Studio process can take tens of minutes on a CPU. Use the curated synthetic meeting for a short demonstration.

### Two-meeting browser comparison

The enhanced English option defaults to two passes. Fast mode uses one pass, runs speaker grouping concurrently and can miss words. Use Check speaker names to hear examples before applying a name. This feature groups voices and requires human confirmation of identity.

On the first 300 seconds of AMI EN2006a and IN1009 (mixed headset audio, 4 speakers specified, Chrome), pooled word error was 30.12% for the previous release, 29.41% for revised two-pass and 31.74% for fast. All six transcripts reached handover in the demo workspace. Baselines were replayed from saved automatic output for workflow testing. For excerpts without an actionable decision, the secretary step added a discussion excerpt. No transcript corrections were used in scoring.

To repeat, put the first 300 seconds of each MP3 in film/multi under its meeting ID, keep EN2006a annotations in film/words and IN1009 annotations in film/new/words, and serve the production build locally on port 4201. Set MEETING to the meeting ID and RUN to dual or after (fast), then run node multi.test.mjs. The before run requires the previous build. With all three outputs and console logs named by meeting ID followed by run name in film/multi, use node multi-score.mjs before dual after for each MEETING and node multi-report.mjs for the comparison.

### Cloud transcription on preview

The preview uses a private us-east-1 S3 bucket connected as manent_audio, with BUCKET_NAME and BUCKET_REGION supplied by Amplify. Only a signed-in president or secretary can start a job. Upload a recording in English, open Cloud transcription and confirm consent. Keep the tab open. Three upload reservations are available across the preview until storage lifecycle expiry. A failed upload also consumes a reservation. A signed upload URL expires after 10 minutes. The UI polls for 40 minutes. AWS job failures after acceptance can surface as a timeout. The current implementation does not resume across a refresh.

A bucket notification for input/app- invokes speech-trigger.mjs on Node.js 22 using a separate worker role. It starts English batch recognition with up to four speaker groups, reading input/ and writing results/. The backend binds the object identifier to the signed-in email, club, format and random ticket. Temporary input and output objects are deleted after successful retrieval, with a one-day expiry rule on the dedicated bucket. Expiry is asynchronous. AWS job metadata and provider policies are separate from club retention. The preview has a CORS rule for the preview origin and local testing at http://127.0.0.1:4201. Local testing requires BUCKET_NAME, AWS_REGION and authorized AWS credentials. The cloud browser test sends public/sample.mp3 through this paid pipeline.

Full recordings live under film/new/full.mp3 and film/full.mp3, excluded from the source archive. aws-benchmark.mjs needs MANENT_BUCKET and AWS credentials. cloud-eval.mjs converts AWS items to the same representation as the application. Run node new-score.mjs before studio web aws and node compare.mjs before filtered continuous parakeet after aws, then node cloud-report.mjs. The optional Deepgram comparison uses node --env-file=.env deepgram-benchmark.mjs --run with DEEPGRAM_API_KEY and the same MP3 files. Append deepgram to each scoring command to include those results in scores.json. Do not publish raw provider output or credentials.

