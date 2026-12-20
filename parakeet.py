"""Transcribe local mono audio in sections divided at quiet gaps."""
import sys,json
from pathlib import Path
import soundfile as sf
import numpy as np
root=Path(__file__).parent/'film'
sys.path.insert(0,str(root/'diar'))
import sherpa_onnx as so
folder=root/'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8'
models={k:str(folder/(k+'.int8.onnx')) for k in ('encoder','decoder','joiner')}
model=so.OfflineRecognizer.from_transducer(**models,tokens=str(folder/'tokens.txt'),model_type='nemo_transducer',num_threads=5)
audio,sr=sf.read(sys.argv[1],dtype='float32')
assert sr==16000 and audio.ndim==1
offset=0
with open(sys.argv[2],'w',encoding='utf8') as out:
    while offset<len(audio):
        end=len(audio)
        if end-offset>sr*42:
            low=offset+sr*24
            sample=audio[low:offset+sr*40]
            energy=np.mean(sample.reshape(-1,320)**2,axis=1)
            end=low+320*(int(np.argmin(np.convolve(energy,np.ones(14),mode='valid')))+7)
        stream=model.create_stream()
        stream.accept_waveform(sr,audio[offset:end])
        model.decode_stream(stream)
        r=stream.result
        assert len(r.tokens)==len(r.timestamps)
        row=[]
        for token,t in zip(r.tokens,r.timestamps):
            token=token.replace(chr(9601),' ')
            start=offset/sr+t
            if not row or token.startswith(' '):
                if row:row[-1][1]=min(row[-1][1]+0.18,start)
                row.append([start,start,' '+token.strip(),1])
            else:
                row[-1][2]+=token
                row[-1][1]=start
        if row:
            row[-1][1]+=0.16
            out.write(json.dumps(row)+'\n')
            out.flush()
        offset=end
        print(int(offset/sr),flush=True)
