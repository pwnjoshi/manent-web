from pathlib import Path
from studio import pack
root=Path("film")
for name in ("filtered","continuous","parakeet","after"):
    source="combined" if name=="after" else name
    text=pack(root/"full.mp3",root/(source+".jsonl"),root/"turns.json",root/(name+".manent"))
    (root/(name+".txt")).write_bytes(text.encode("utf8"))
