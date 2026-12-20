"""Generate a timed Manent file from local audio without a cloud API."""
import argparse, hashlib, json, subprocess, sys, tempfile
from pathlib import Path
from datetime import timedelta

def assemble(parts,turns):
    utterances=[]
    names={}
    for line in parts:
        for start,end,word,p in line:
            overlap={}
            for a,b,c in turns:
                if a>end+0.15:break
                duration=min(max(end,start+0.06),b)-max(start,a)
                if duration>0:overlap[c]=overlap.get(c,0)+duration
            nearest=max(overlap,key=overlap.get) if overlap else None
            if nearest is None and turns:
                nearest=min(turns,key=lambda s:max(s[0]-end,start-s[1],0))[2]
            name=names.setdefault(nearest,len(names)+1)
            check=(len(overlap)!=1 or p<0.42)
            if (not utterances or utterances[-1]['speaker']!=name or
                start-utterances[-1]['start']>=10 or start-utterances[-1]['end']>1.25 or
                utterances[-1]['text'].endswith(('.','!','?'))):
                utterances.append(dict(start=start,speaker=name,text='',checks=0,count=0))
            row=utterances[-1]
            row['text']+=word
            row['checks']+=int(check)
            row['count']+=1
            row['end']=end
    if not utterances or not turns:raise ValueError('No speech found')
    lines=[]
    for r in utterances:
        stamp=str(timedelta(seconds=int(r['start']))).zfill(8)
        flag='[Review audio] ' if r['checks']/r['count']>=0.35 else ''
        lines.append(f"[{stamp}] Speaker {r['speaker']}: {flag}{r['text'].strip()}")
    return '\n'.join(lines)

def pack(src,words,turns,out):
    transcript=assemble([json.loads(s) for s in words.read_text().splitlines()],sorted(json.loads(turns.read_text())))
    out.write_text(json.dumps(dict(format='manent-audio-v1',sha256=hashlib.sha256(src.read_bytes()).hexdigest(),transcript=transcript)),encoding='utf8')
    return transcript

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('file',type=Path)
    parser.add_argument('--speakers',default=-1,type=int,choices=[-1,*range(1,21)])
    args=parser.parse_args()
    src=args.file.resolve()
    if src.stat().st_size>48*1024*1024:parser.error('48 MiB maximum')
    out=src.with_suffix('.manent')
    if out.exists():parser.error('Move the existing .manent file first.')
    with tempfile.TemporaryDirectory() as folder:
        audio,words,turns=[Path(folder)/x for x in ['audio.wav','words.jsonl','turns.json']]
        subprocess.run(['ffmpeg','-v','error','-i',str(src),'-vn','-ac','1','-ar','16000','-t','7201',str(audio)],check=True)
        import wave
        with wave.open(str(audio)) as wav:
            if wav.getnframes()>7200*16000:parser.error('Recording exceeds two hours')
        import soundfile as sf
        try:
            info=sf.info(src)
            if info.samplerate==16000 and info.channels==1 and info.duration<=7200:audio=src
        except sf.LibsndfileError:pass
        for script,dest,opts in [('accurate.py',words,[]),('voices.py',turns,[str(args.speakers)])]:
            subprocess.run([sys.executable,str(Path(__file__).with_name(script)),str(audio),str(dest),*opts],check=True)
        from consensus import merge,load
        second=Path(folder)/"parakeet.jsonl"
        subprocess.run([sys.executable,str(Path(__file__).with_name("parakeet.py")),str(audio),str(second)],check=True)
        combined=Path(folder)/"combined.jsonl"
        combined.write_text(json.dumps(merge(load(words),load(second)))+"\n")
        pack(src,combined,turns,out)
    print('Upload your original audio and then import',out)


