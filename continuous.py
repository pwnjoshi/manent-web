"""Manent optional English transcription worker. Input is audio only."""
import sys,json, time
from faster_whisper import WhisperModel
import soundfile as sf
from scipy.signal import sosfilt, butter
import numpy as np
audio,rate=sf.read(sys.argv[1],dtype='float32')
assert rate==16000 and audio.ndim==1
audio=sosfilt(butter(2,85,fs=16000,btype='highpass',output='sos'),audio).astype('float32')
model=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=5)
segments,info=model.transcribe(audio,language='en',beam_size=4,temperature=0,condition_on_previous_text=False,word_timestamps=True,chunk_length=14,vad_filter=False,vad_parameters={'min_silence_duration_ms':500},no_repeat_ngram_size=6)
with open(sys.argv[2],'w',encoding='utf8') as out:
    for s in segments:
        if s.words:
            out.write(json.dumps([[round(w.start,2),round(w.end,2),w.word,round(w.probability,3)] for w in s.words])+'\n')
            out.flush()
            print(int(100*s.end/info.duration),flush=True)


