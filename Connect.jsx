import React, { useState } from "react";
const params = new URLSearchParams(location.search);
export const callback = !!(
  window.opener &&
  params.get("state") &&
  (params.has("code") || params.has("error"))
);
if (callback) {
  window.opener.postMessage(
    { state: params.get("state"), code: params.get("code") },
    location.origin,
  );
  history.replaceState(null, "", "/");
  window.close();
}
export default function Connect({ api, disabled, onImport }) {
  const [provider, P] = useState("Google"),
    [meeting, M] = useState(""),
    [message, F] = useState(""),
    [wait, W] = useState(false);
  async function launch() {
    const popup = window.open(
      "about:blank",
      "_blank",
      "popup,width=600,height=700",
    );
    if (!popup) return F("Allow the authorization popup to continue.");
    const state = crypto.randomUUID(),
      verifier =
        state.replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const data = { provider, meeting, state, verifier };
    W(true);
    F("Connecting…");
    let timer, listener;
    try {
      const { url } = await api({ op: "connect", ...data });
      const code = await new Promise((resolve, reject) => {
        listener = (e) => {
          if (
            e.origin === location.origin &&
            e.source === popup &&
            e.data?.state === state
          )
            resolve(e.data.code);
        };
        window.addEventListener("message", listener);
        timer = setTimeout(
          () => reject(Error("Authorization expired.")),
          120000,
        );
        popup.location.href = url;
      });
      if (!code) throw Error("Authorization declined");
      F("Importing transcript…");
      const r = await api({ op: "providerImport", ...data, code });
      onImport(r.transcript);
      F("Imported. Review the text before saving.");
    } catch (e) {
      F(e.message);
    } finally {
      window.removeEventListener("message", listener);
      clearTimeout(timer);
      popup.close();
      W(false);
    }
  }
  return (
    <details>
      <summary>Connect Google Meet or Zoom</summary>
      <select
        aria-label="Provider"
        value={provider}
        onChange={(e) => P(e.target.value)}
      >
        <option value="Google">Google Meet</option>
        <option>Zoom</option>
      </select>
      <input
        value={meeting}
        onChange={(e) => M(e.target.value)}
        placeholder={
          provider === "Google"
            ? "Latest Meet session · abc-defg-hij"
            : "Zoom meeting ID"
        }
      />
      <button
        type="button"
        disabled={disabled || wait || !meeting}
        onClick={launch}
      >
        Authorize and import transcript
      </button>
      <small>{message}</small>
    </details>
  );
}
