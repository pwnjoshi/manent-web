# Manent

**Meeting minutes you can check against the recording.**

[Try the guest demo](https://demo.d2n6tqyh59pmed.amplifyapp.com/) · [Run locally](#run-locally) · [Engineering notes](ENGINEERING.md) · [Limitations](#what-the-demo-cannot-prove)

A student volunteer is about to call the print vendor. The minutes say **₹25,000**. The recording contains that exact number. Should the volunteer spend it?

Manent helps a club secretary distinguish a proposal from an approval, a chair review the exact revision, and the next committee find the evidence behind a decision. You can follow the decision from draft to handover without signing in, uploading a file or enabling a microphone.

## Follow the money

Choose **Check the decision** in the [guest workspace](https://demo.d2n6tqyh59pmed.amplifyapp.com/). Listen to the exchange or select **Read transcript**.

| Time | What happened | What belongs in the record |
| --- | --- | --- |
| 00:00 | Kabir proposed ₹25,000 for festival marketing. | The original proposal |
| 00:06 | Asha suggested reducing it to ₹18,000. | A proposed amendment |
| 00:14 | Meera confirmed the committee approved ₹18,000. | **The approved amount** |

1. **Correct the draft.** Pick an amount and choose **Use ₹18,000 and continue**. The correction carries into the workspace. **Replay meeting** lets you hear the full exchange.
2. **Check the source.** Ask Vidur “What was approved for marketing?” Open the cited line and listen. A matching number alone cannot establish that a vote passed.
3. **Review as chair.** Choose **Submit for approval**, then **Switch to president**. Approve the revision and publish the minutes. To try the disagreement path, start a fresh sample, keep the original draft and request changes.
4. **Hand it on.** Assign the print vendor follow-up to Asha. In **View handover**, check the source and export the DOCX. Look for ₹18,000, Asha and the vendor task.

![Manent handover showing a published committee decision and its source controls](docs/evidence.webp)

The example is fictional. The ₹7,000 difference illustrates a possible mistake. No financial savings or reduction in review time have been measured. Reloading resets the guest workspace. **Use fictional data only.**

## What runs where

| Environment | What it demonstrates | Boundary |
| --- | --- | --- |
| [Hosted guest demo](https://demo.d2n6tqyh59pmed.amplifyapp.com/) | Investigation, replay, correction, role switching, publication and handover | Temporary state in one browser tab. The hosted version predates the latest mobile, citation and verification changes in this checkout. |
| Local guest build | Updated phone navigation, source selection and evidence playback | Simulated roles. No account isolation test. |
| Local signed-in server | Separate secretary and chair accounts, revision checks, private evidence and retention controls | Development SQLite database. The local tests do not establish production privacy or deletion guarantees. |
| Optional services | Amplify authentication and Postgres backend, AWS transcription, Meet and Zoom transcript import, scheduled cleanup and email | Require separate infrastructure, registrations, permissions or credentials. The guest walkthrough does not exercise them. |

### Why the sample is repeatable

Amazon Polly generated the sample voices in advance. AWS Amplify Hosting serves the React app and sample MP3. The browser compares a prepared transcript with the draft using rules for amounts, dates, votes and commitments. Replaying the case makes no new transcription request. Hosting and data transfer can still cost money.

~~~mermaid
flowchart LR
  A[Timed transcript and audio] --> B[Secretary checks draft]
  B --> C[Chair reviews revision]
  C -->|Changes requested| B
  C -->|Approved| D[Publish minutes]
  D --> E[Assign task]
  E --> F[Committee handover]
  F -. Check source if retained .-> A
~~~

For implementation details, start with [claim checks](logic.js), [guided review](Guide.jsx), [role and revision rules](state.js) and [playback controls](playback.js). The [engineering notes](ENGINEERING.md) cover the other deployment paths.

## Run locally

Use Node.js 24 and npm. From the repository root, install the locked dependencies and run the unit suite.

~~~sh
npm ci
npm test
~~~

For the **guest demo**, use PowerShell in the same directory.

~~~powershell
$env:VITE_GUEST_ONLY = 'true'
npm run build
npm exec --offline -- vite preview --host 127.0.0.1 --port 4173 --strictPort
~~~

On macOS or Linux, use `VITE_GUEST_ONLY=true npm run build` in place of the first two lines. Open [localhost on port 4173](http://127.0.0.1:4173/). The prepared case needs no AWS credentials or speech model downloads.

For **separate accounts**, stop the preview. In a fresh shell without the guest flag, run `npm run build` and then `npm start`. Open the same local address in two browser profiles. Create a club as chair and invite a second account as secretary. Keep the server private. Local data lives under `.data/`.

### Check the workflow

With the local guest preview running and Google Chrome installed, run these from another terminal.

~~~sh
node investigation.test.mjs http://127.0.0.1:4173/
node citation.test.mjs http://127.0.0.1:4173/
node phone.test.mjs http://127.0.0.1:4173/
~~~

At source checkpoint `b679c03`, 40 automated tests passed. Chrome touch emulation covered seven widths from 300 to 430 CSS pixels, including handover, calendar navigation and audio interruption. These checks do not cover physical phones or assistive technologies.

## What the demo cannot prove

**Transcription remains experimental.** The guided case uses prepared text. In a separate local test, the browser transcribed the synthetic MP3 in 21.45 seconds with a supplied count of three speakers. The test followed the result through verification, publication, task assignment and source playback. A voice group such as *Speaker 2* still needs a person to confirm who spoke.

The following results use two recordings from the [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/). Word error rate counts substitutions, deletions and insertions per reference word. Lower is better.

| Recording | Historical full recording, baseline | Historical full recording, selective processing | Local browser test, first 60 seconds only |
| --- | ---: | ---: | ---: |
| EN2006a | 46.16% | 25.57% | 52.53% |
| IN1009 | 39.92% | 26.89% | 52.63% |

The full-recording columns were rescored from saved outputs. The short tests used different audio spans and a different processing path, before the final text cleanup. They cannot establish a full-meeting improvement or regression. These recordings and model weights are outside the repository. **Neither sub-15% word error nor a ₹40 total cost per meeting has been demonstrated.** Verify consequential amounts, dates and owners against the audio before approving.

- **Budget and fallback.** The cloud estimate reserves ₹30 for speech and leaves ₹10 for other costs. It cannot cap an actual invoice. The optional private English build can wait up to two hours before starting on-device processing. Keep the tab active or reattach the same recording after reopening. No background service searches for cheaper compute.
- **Consent and access.** Obtain permission before recording. Once evidence expires, approved minutes can remain without playable audio. Check access, retention and deletion in the intended environment before using real records.
- **Integrations.** [Meet and Zoom setup](CONNECTORS.md) covers transcript import. No bot joins the call. Email delivery and scheduled deletion require a configured sender and scheduler. See [private speech prerequisites](ENGINEERING.md) before enabling local models.

## History and credits

Manent was in development before December 17, 2026. This repository also contains the history of a separate [Winter Relay prototype](https://github.com/pwnjoshi/manent-web/commit/603d52e9d68e080801d3dae4d16c4536142127ab). [Restoring the meeting application](https://github.com/pwnjoshi/manent-web/commit/bac087e5b9f216e5cd9c296e15d0c02770d8759a) on December 20 did not start a new project. Manent serves committees year-round and makes no claim of Winter Hacks eligibility.

OpenAI Codex assisted with implementation, tests and documentation. Amazon Polly supplied the synthetic sample voices. The interface uses Lucide icons and Fontsource fonts. See the [dependency manifest](package.json) and [lockfile](package-lock.json) for packages and versions. Check the separate terms for recordings, models and third-party assets before redistribution.
