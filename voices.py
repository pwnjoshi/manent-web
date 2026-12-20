"""Cluster speech across a meeting without identifying anyone."""
import os,sys,json
from pathlib import Path
import soundfile as sf
root=Path(__file__).parent/'film'
sys.path.insert(0,str(root/'diar'))
import sherpa_onnx as so
audio,sr=sf.read(sys.argv[1],dtype='float32')
assert sr==16000 and audio.ndim==1
config=so.OfflineSpeakerDiarizationConfig(
 segmentation=so.OfflineSpeakerSegmentationModelConfig(
 pyannote=so.OfflineSpeakerSegmentationPyannoteModelConfig(model=str(root/'sherpa-onnx-pyannote-segmentation-3-0/model.onnx')),num_threads=2),
 embedding=so.SpeakerEmbeddingExtractorConfig(model=str(root/'embed.onnx'),num_threads=2),
 clustering=so.FastClusteringConfig(num_clusters=int(sys.argv[3]),threshold=0.5),
 min_duration_on=0.25,min_duration_off=0.35)
model=so.OfflineSpeakerDiarization(config)
def progress(i,n):
 if i%50==0:print(i,n,flush=True)
 return 0
segments=model.process(audio,callback=progress).sort_by_start_time()
with open(sys.argv[2],'w') as f:json.dump([[s.start,s.end,s.speaker] for s in segments],f)
print(len(segments))
