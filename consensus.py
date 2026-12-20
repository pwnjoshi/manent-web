"""Merge two independent automatic passes at time-local matching words."""
import json,re,sys
from bisect import bisect_left
from pathlib import Path

def load(path):
    return [w for line in path.read_text().splitlines() for w in json.loads(line)]
def token(word):
    return re.sub(r"[^\w]","",word[2].casefold())
def merge(a,b):
    # Increasing subsequence of exact matches no more than 1.2 seconds apart
    ends,paths=[],[]
    times=[w[0] for w in b]
    for i,w in enumerate(a):
        key=token(w)
        if not key:continue
        for j in reversed(range(bisect_left(times,w[0]-1.2),bisect_left(times,w[0]+1.2))):
            if token(b[j])!=key:continue
            k=bisect_left(ends,j)
            path=(i,j,paths[k-1] if k else None)
            if k==len(ends):ends.append(j);paths.append(path)
            elif j<ends[k]:ends[k]=j;paths[k]=path
    chain=paths[-1] if paths else None
    anchors=[]
    while chain:
        i,j,chain=chain
        anchors.append((i,j))
    ia=ib=0
    result=[]
    for i,j in list(reversed(anchors))+[(len(a),len(b))]:
        left,right=a[ia:i],b[ib:j]
        # Use the more conservative recognizer only when it covers the span.
        chosen=right if len(right)>=len(left)*0.85 else left
        for w in chosen:
            x=w.copy()
            if len(left)!=len(right) or token(w).isdigit():x[3]=0.25
            result.append(x)
        if i<len(a):
            result.append([*b[j][:2],b[j][2],1])
        ia,ib=i+1,j+1
    return result
if __name__=='__main__':
    a,b,out=map(Path,sys.argv[1:])
    out.write_text(json.dumps(merge(load(a),load(b)))+'\n')
