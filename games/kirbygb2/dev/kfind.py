import json,glob,sys; from kb import r; from multiprocessing import Pool
T={}; 
for f in glob.glob(".cache/kirbygb2/kr/c_*.json"):
    for e in json.load(open(f)): T[bytes.fromhex(e[2])]=1
T.pop(bytes(16),0); RAW={t:r.find(t) for t in T}; L=[t for t in T if RAW[t]<0]; REV=set(L)
def dec(o,end,cap=0x1800):
    out=bytearray()
    while o<end-3:
        c=r[o]
        if c==0xFF: return out,o
        k=c>>5
        if k==7: k=c>>2&7; n=((c&3)<<8|r[o+1])+1; o+=2
        else: n=(c&31)+1; o+=1
        if k==0: out+=r[o:o+n]; o+=n
        elif k==1: out+=bytes([r[o]])*n; o+=1
        elif k==2: out+=bytes([r[o],r[o+1]])*n; o+=2
        elif k==3: out+=bytes((r[o]+i)&255 for i in range(n)); o+=1
        else:
            s=r[o]<<8|r[o+1]; o+=2
            if s>=len(out) or (k!=6 and s+n>len(out)+n) or (k==6 and s-n+1<0): return None,0
            for i in range(n):
                b=out[s+i] if k!=6 else out[s-i]; out.append(int("{:08b}".format(b)[::-1],2) if k==5 else b)
        if len(out)>cap: return None,0
    return None,0
def bank(b):
    res={}; o=b*0x4000; end=o+0x4000
    while o<end:
        q,e=dec(o,end)
        if q is not None and len(q)>=64 and len(q)%16==0:
            h=[t for t in L if t in q]
            for t in h:
                i=q.find(t)
                while i>=0 and i%16: i=q.find(t,i+1)
                if i>=0: res.setdefault(t.hex(),[]).append((o,i,len(q)))
        o+=1
    return res
if __name__=="__main__":
    print(len(T),"個，そのまま",len(T)-len(L)); A={}
    with Pool(4) as p:
        for q in p.imap_unordered(bank,range(32)):
            for k,v in q.items(): A.setdefault(k,[]).extend(v)
    out={t.hex():RAW[t] for t in T if RAW[t]>=0}
    for t in L:
        v=A.get(t.hex()); 
        if v: b=max(v,key=lambda q:q[2]); out[t.hex()]=[b[0],b[1]]
        else: print("無い",t.hex())
    json.dump(out,open(".cache/kirbygb2/kr/where.json","w")); print(len(out),sorted({v[0] for v in out.values() if isinstance(v,list)}))
