# Connect Google Meet and Zoom to Manent

The import buttons appear under **New meeting → Capture or import** in a signed-in workspace. No OAuth client is preconfigured. Each import is a one-time authorization. The server exchanges the code, retrieves transcript text, and discards the provider token. Manent saves meeting content when the editor chooses Create meeting. No meeting bot joins a call.

## 1. Choose the callback

For the current AWS preview use these exact values.

| Setting | Value |
|---|---|
| MANENT_ORIGIN | https://preview-3fym--manent.amplify.app |
| OAuth redirect URI | https://preview-3fym--manent.amplify.app/ |

The trailing slash matters. The popup returns to the application root. Connect.jsx checks the origin, popup identity and random state before accepting a code. Use the stable environment URL for the preview. A deployment-specific hostname, localhost and a future production domain are different origins. Configure separate registrations for separate environments where possible.

## 2. Google Meet

1. In [Google Cloud Console](https://console.cloud.google.com/), choose a project you control. Enable the Google Meet REST API. Configure Google Auth Platform branding, audience and a monitored support email. For an external app in testing, add the Google accounts that will authorize imports.
2. In Data Access request only `https://www.googleapis.com/auth/meetings.space.readonly`. Manent reads accessible conference records and transcript entries. It does not need Drive-wide access.
3. Create a **Web application** OAuth client. Register the redirect URI above. Keep the ID and secret in a password manager. The connector uses an authorization code with a PKCE challenge.
4. Use a Google account with access to a completed, transcribed Meet conference. Choose **Google Meet**, enter the code in the format `abc-defg-hij` and authorize the popup. Manent looks up the latest accessible session for that code. It does not retrieve older occurrences by date.
5. Verify the correct event, speaker numbers, chronological order and offsets against the source. The API can differ from the Docs transcript. Rename speakers before review. Test with a second account lacking access to confirm denial.

[Google conference lookup](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords/list) · [Google transcript entries](https://developers.google.com/workspace/meet/api/reference/rest/v2/conferenceRecords.transcripts.entries/list)

## 3. Zoom

1. In the [Zoom App Marketplace](https://marketplace.zoom.us/), create a user-managed General App with user OAuth authorization. Use development credentials for testing. Add the exact HTTPS redirect URI and include the corresponding URL in the OAuth allow list.
2. Add `cloud_recording:read:list_recording_files` for the authorizing user. Do not request account-wide administrator access for this workflow. Install or authorize the development app for an eligible test host. Your organization may require approval.
3. With permission, use a completed cloud recording for which Zoom finished generating a transcript. Choose **Zoom**, enter the numeric meeting ID without spaces, and authorize. The connector retrieves the transcript file from the recording list, then parses VTT cues. Recurring meetings can require a specific occurrence. UUID selection and multiple transcript files are not supported in this version.
4. Compare the first, middle and final lines with the exported transcript. Confirm the consent control, cancellation and missing-file behavior. A local-only recording or summary without transcript text will not work through this path.

[Zoom OAuth](https://developers.zoom.us/docs/integrations/oauth/) · [Zoom Meetings API](https://developers.zoom.us/docs/api/meetings/)

## 4. Configure Amplify Gen 3

Use a terminal in the Manent folder authenticated to the correct AWS account and region. These commands affect **preview only**. Set client IDs to your actual IDs. Run only the pair of provider commands you need. For each secret, use the interactive prompt. Do not paste secret values into the command line, chat, frontend code, Git or amplify.jsonc.

```powershell
aws amplifygen3 var set MANENT_ORIGIN https://preview-3fym--manent.amplify.app -e preview
aws amplifygen3 var set GOOGLE_CLIENT_ID YOUR_GOOGLE_CLIENT_ID -e preview
aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret -e preview
aws amplifygen3 var set ZOOM_CLIENT_ID YOUR_ZOOM_CLIENT_ID -e preview
aws amplifygen3 var set ZOOM_CLIENT_SECRET --secret -e preview
npm run build
aws amplifygen3 deploy -e preview
```

Use AWS CLI v2 with amplifygen3 support. The installed system CLI used during initial setup was too old. The preview was built with v2.43.7 in a temporary directory. Do not prefix the secret names with VITE_ or NEXT_PUBLIC_. If you rotate secrets, redeploy.

For local development, put the same variables in a gitignored .env.local and use `node --env-file=.env.local server.mjs` after building. Use an origin and callback registered with the provider. For Google loopback testing, MANENT_ORIGIN may be http://127.0.0.1:4173 with a redirect ending in /. Zoom may require a registered HTTPS test host. The local server accepts loopback origins only.

## 5. Acceptance and fallback

Run `npm test` for provider fixture tests. These exercise the authorization URL, timing and VTT parsing without credentials. They cannot establish live permissions, provider approval or callback behavior. Verify both flows on a real account before advertising them as connected.

If credentials are unavailable, choose the exported file field instead. Supported inputs are .txt, .md, .vtt and .srt. For a Google Docs transcript, export plain text and review the timestamp and speaker formatting. A transcript alone does not provide audio playback. Attach the corresponding authorized recording separately and check that timestamps refer to the same starting point.

For failed redirects check exact host, slash and application mode. For a blocked popup allow this site or use the file path. Avoid sharing callback URLs, provider logs, tokens or meeting identifiers in support requests. Revoke provider access through the account’s connected-app settings when testing ends.
