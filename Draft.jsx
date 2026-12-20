import React, { useState } from "react";
const encoder = new TextEncoder();
async function key(password, salt) {
  const raw = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export function Draft({ value, onChange, notify }) {
  const [pass, P] = useState(""),
    [busy, B] = useState(false);
  async function save() {
    B(true);
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16)),
        iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        await key(pass, salt),
        encoder.encode(value),
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([salt, iv, data]));
      a.download = "notes.manent";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      P("");
    } catch {
      notify("Cannot export this draft.");
    } finally {
      B(false);
    }
  }
  async function restore(file) {
    if (!file) return;
    if (file.size > 2000000) return notify("Draft must be under 2 MB.");
    B(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const data = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: bytes.slice(16, 28) },
        await key(pass, bytes.slice(0, 16)),
        bytes.slice(28),
      );
      if (!value || confirm("Replace this editor’s text with the local draft?"))
        onChange(new TextDecoder().decode(data));
      P("");
    } catch {
      notify("Check the passphrase and draft file.");
    } finally {
      B(false);
    }
  }
  return (
    <details>
      <summary>Encrypted offline draft</summary>
      <p>
        Only the minutes text is encrypted and downloaded. Keep the passphrase
        safe. A lost passphrase cannot be recovered.
      </p>
      <input
        type="password"
        autoComplete="new-password"
        value={pass}
        onChange={(e) => P(e.target.value)}
        placeholder="Draft passphrase · 12 or more characters"
      />
      <button
        type="button"
        disabled={busy || pass.length < 12 || !value}
        onClick={save}
      >
        Download encrypted file
      </button>
      <label>
        Restore .manent file
        <input
          type="file"
          accept=".manent"
          disabled={busy || pass.length < 12}
          onChange={(e) => {
            restore(e.target.files[0]);
            e.target.value = "";
          }}
        />
      </label>
    </details>
  );
}
export function Notebook({ close }) {
  const [value, V] = useState(""),
    [msg, M] = useState("");
  return (
    <div className="auth">
      <div className="card">
        <h2>Offline notes</h2>
        <p>
          Write minutes without signing in. Download an encrypted copy before
          leaving this page.
        </p>
        <textarea
          aria-label="Offline notes"
          value={value}
          onChange={(e) => V(e.target.value)}
        />
        <Draft value={value} onChange={V} notify={M} />
        <small>{msg}</small>
        <button
          onClick={() => {
            if (
              !value ||
              confirm("Leave the editor? Unsaved changes will be lost.")
            )
              close();
          }}
        >
          Back to Manent
        </button>
      </div>
    </div>
  );
}
