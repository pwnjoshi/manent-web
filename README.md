# Manent · Meeting minutes you can check

[Try the guest workspace on AWS Amplify](https://demo.d2n6tqyh59pmed.amplifyapp.com/) · No account, microphone or upload required

A student volunteer is about to call the print vendor. The festival minutes say ₹25,000. That number really was spoken. **Was it approved?**

Manent helps a club secretary compare a draft with the recording, ask the chair to approve a specific revision and leave successors a record they can check. In the fictional meeting, Kabir proposes ₹25,000, Asha suggests ₹18,000 and Meera confirms the change at 00:14. The ₹7,000 difference illustrates a risk. We have no evidence of money saved in real use.

![Manent handover with the approved record and evidence controls](docs/evidence.webp)

## Follow one decision

1. Choose **Check the decision**. Listen or read the transcript. Pick an amount, then **Use ₹18,000 and continue**. Inspect the revised draft or undo the change.
2. Try **Replay meeting** to hear the discussion in order. Return to your work. Ask Vidur what was approved for marketing and check the source and draft warning.
3. **Submit for approval** → **Switch to president** → **Approve revision** → **Publish minutes**. To explore disagreement, keep the original figure in a fresh sample and request changes as president.
4. Assign Asha the print vendor task. In **View handover**, open **Hear the decision · 00:14** or export a DOCX. Reload to start over.

## How the guest demo works

~~~mermaid
flowchart LR
  P[Amazon Polly · prepared voices] --> A[AWS Amplify Hosting]
  A --> B[React app and sample MP3]
  B --> C[Browser · draft and timed transcript]
  C --> D[Secretary reviews discrepancy]
  D --> E[Chair reviews revision]
  E -->|Changes requested| D
  E -->|Approved| F[Publish]
  F --> G[Task and handover with evidence]
~~~

The sample uses scripted speech and a prepared transcript. Browser rules compare claims against the evidence. A match can still be a proposal, so a person decides. Guest roles simulate the workflow in one tab. Practice changes live in memory. The guided path requires no paid inference per replay. Hosting and delivery still have costs.

The full-stack code also contains a local SQLite server and a hosted Amplify backend. The public walkthrough does not test cross-account enforcement, retention, mail delivery, live transcription or provider integrations. Use fictional data. See [engineering notes](ENGINEERING.md) for boundaries and setup.

## Reproduce the checks

Use Node 24, npm and an existing Google Chrome installation for browser checks. Run from the project root.

~~~sh
npm ci
npm test
node investigation.test.mjs https://demo.d2n6tqyh59pmed.amplifyapp.com/
node experience.test.mjs https://demo.d2n6tqyh59pmed.amplifyapp.com/
node guided.test.mjs https://demo.d2n6tqyh59pmed.amplifyapp.com/
~~~

The December 21 guest review passed 30 automated unit tests locally. Chrome checks on the hosted app covered approval, return for changes, replay, handover and evidence at 320, 390 and 1440 CSS pixels. Navigation, audio controls and layout checks also ran at 1024. These are simulated viewports. Real-device accessibility and time saved by student committees remain unmeasured.

## Project history

This is an existing meeting application developed before December 17, 2026. Earlier history in this repository includes a separate Winter Relay prototype. The December 20 restoration of Manent does not establish the project's start date. Manent addresses a year-round committee problem. This page makes no claim of Winter Hacks eligibility. Development used AI assistance for code, tests, documentation and synthetic speech.
