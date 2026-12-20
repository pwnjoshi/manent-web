# Manent Studio

Optional English transcription for longer meetings. This command-line tool needs Python 3.12, FFmpeg on PATH, a few GB of free space and network access to install packages and download model weights. Audio processing runs on this computer. Get permission before recording and before sharing the transcript. Review the model licenses before redistribution. No models or recordings are bundled.

## Windows PowerShell

Extract the zip, open its folder and run these commands. Replace the example path and count with the recording and the number of people who spoke. Omit --speakers if unknown. The count guides clustering and does not establish anyone's identity.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe setup_studio.py
.\.venv\Scripts\python.exe studio.py "C:\Meetings\committee.mp3" --speakers 4
```

On macOS or Linux use python3.12 -m venv .venv followed by .venv/bin/python in place of the Windows interpreter. Processing can take longer than playback. Temporary working files are removed on normal exit. Keep the resulting .manent file private. It contains the transcript and a SHA-256 digest of the original recording.

## In Manent

Choose New meeting, Upload a recording and confirm consent. Select the same audio file, then choose the matching .manent file under the transcript input. Changing even a file tag changes the digest. A match confirms the pairing only. Anyone can edit the transcript. Listen to marked passages and verify speakers, amounts and tasks. For sensitive data use the local app, not the shared preview.

## Engine

Whisper small.en generates word timestamps and confidence estimates. A second pass uses [NVIDIA Parakeet TDT v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) via the [Sherpa-ONNX INT8 export](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/offline-transducer/nemo-transducer-models.html). The installer downloads its 487 MB archive. Studio aligns matching words near the same timestamp and fills gaps from the alternative pass. Disagreements can still be wrong. Sherpa-ONNX uses pyannote segmentation and WeSpeaker embeddings to group voices across the recording. Words are assigned by time overlap. The app flags passages with many disagreements, uncertain words, gaps or competing voices. Missed speech cannot always be detected. Overlaps and short replies can produce incorrect speaker labels. Maximum upload is 48 MiB and two hours.

