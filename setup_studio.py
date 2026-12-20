"""Run inside a fresh Python 3.12 virtual environment."""
from pathlib import Path
import hashlib, urllib.request, tarfile, subprocess, sys
root=Path(__file__).parent/'film'
root.mkdir(exist_ok=True)
subprocess.run([sys.executable,'-m','pip','install','numpy','scipy','soundfile','faster-whisper==1.2.1','sherpa-onnx==2.0.4'],check=True)
base='https://github.com/k2-fsa/sherpa-onnx/releases/download/'
folder='sherpa-onnx-pyannote-segmentation-3-0'
def download(path,expected,dest,archive=False):
    with urllib.request.urlopen(base+path,timeout=120) as response:
        if archive:
            with tarfile.open(fileobj=response,mode='r|bz2') as stream:
                for member in stream:
                    if member.name.endswith('/model.onnx') and member.isfile():
                        data=stream.extractfile(member).read()
                        break
                else:raise ValueError("Missing segmentation model")
        else:data=response.read()
    if hashlib.sha256(data).hexdigest()!=expected:raise ValueError("Unexpected model checksum")
    dest.parent.mkdir(exist_ok=True)
    dest.write_bytes(data)
download('speaker-segmentation-models/'+folder+'.tar.bz2','220ad67ca923bef2fa91f2390c786097bf305bceb5e261d4af67b38e938e1079',root/folder/'model.onnx',True)
download('speaker-recongition-models/wespeaker_en_voxceleb_resnet34.onnx','6928c40c3b5c695352998c261cb6f2250c4e52a991e324c0f63c2e10fe7c31f8',root/'embed.onnx')


import tempfile, shutil
folder='sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8'
with tempfile.TemporaryDirectory() as temp:
    bundle=Path(temp)/'model.tar.bz2'
    urllib.request.urlretrieve(base+'asr-models/'+folder+'.tar.bz2',bundle)
    with bundle.open('rb') as data:
        if hashlib.file_digest(data,'sha256').hexdigest()!='1495e91b59d7fc53ddca91f3431758ec99f8fa253fdb0e1e851be0f72b14b0f9':
            raise ValueError('Unexpected Parakeet archive')
    target=root/folder
    target.mkdir(exist_ok=True)
    required={'encoder.int8.onnx','decoder.int8.onnx','joiner.int8.onnx','tokens.txt'}
    with tarfile.open(bundle,mode='r|bz2') as archive:
        for member in archive:
            name=Path(member.name).name
            if name in required and member.isfile():
                with (target/name).open('wb') as out:
                    shutil.copyfileobj(archive.extractfile(member),out)
                required.remove(name)
    if required:raise ValueError('Incomplete model archive')
print('Ready. The first transcription also downloads Whisper small.en.')
