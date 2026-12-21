// Only one piece of evidence may play, including across React route changes.
// Detached HTML audio can otherwise keep playing until the file ends.
export function pauseEvidence() {
  document.querySelectorAll("audio").forEach((clip) => clip.pause());
}

export function managePlayback() {
  let current;
  const stop = () => {
    current?.pause();
    current = null;
  };
  const onPlay = (e) => {
    if (!(e.target instanceof HTMLAudioElement)) return;
    if (current !== e.target) stop();
    current = e.target;
    guard();
  };
  const guard = () => {
    if (
      current &&
      (!current.isConnected ||
        current.closest("dialog:not([open]),details:not([open]),[hidden]"))
    )
      stop();
  };
  const observer = new MutationObserver(guard);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["open", "hidden"],
  });
  document.addEventListener("play", onPlay, true);
  window.addEventListener("pagehide", stop);
  return () => {
    stop();
    observer.disconnect();
    document.removeEventListener("play", onPlay, true);
    window.removeEventListener("pagehide", stop);
  };
}
