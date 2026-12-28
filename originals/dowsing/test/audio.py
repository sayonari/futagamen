#!/usr/bin/env python3
"""曲が鳴っているかを波形で確かめる：音の大きさと，旋律の高さが譜面どおりか"""
import sys,ctypes as C,json,wave
from pathlib import Path
import numpy as np
P=Path(__file__).resolve().parents[1];sys.path[:0]=[str(P.parents[1]/'tools'),str(P/'tools'),str(P/'test')]
import nesrun,music
from hdlib import lab
def main():
    n=nesrun.Nes(rom=str(P/'dist/horidashi.nes'));buf=[]
    def cb(d,k):buf.append(np.ctypeslib.as_array(C.cast(d,C.POINTER(C.c_int16)),(k*2,))[::2].copy());return k
    n._audiob=nesrun.AUDIOB_CB(cb);n.lib.retro_set_audio_sample_batch(n._audiob)
    out=P/'test/results';out.mkdir(exist_ok=True);rep=[]
    n.run(60);L=lab();rate=None
    for i,(name,bpm,tr,intro,loop) in enumerate(music.SONGS):
        # 曲番号を直接差し替える（題名の画面のまま聞く）
        buf.clear();n.poke(L['s_on'],0);n.run(4)
        ptr=n.peek(L['songptr']+i*8,8);n.poke(L['s_song'],i+1);n.poke(L['s_bank'],int(n.peek(L['songbank']+i)[0]));n.poke(L['s_tmp'],int(n.peek(L['songtempo']+i)[0]));n.poke(L['s_acc'],0)
        for c in range(4):
            for k,v in(('ch_pl',ptr[c*2]),('ch_ph',ptr[c*2+1]),('ch_cnt',0),('ch_age',0),('ch_ins',0),('ch_note',255),('ch_hi',255),('ch_len',4)):n.poke(L[k]+c,int(v))
        buf.clear();n.poke(L['s_on'],1);n.run(60*16)
        a=np.concatenate(buf).astype(float);rate=len(a)/(960/60.0988)
        rms=float(np.sqrt((a**2).mean()));ok=tot=0
        t=0;frames=bpm and 256/round(bpm*4*256/3600)
        for x in tr[0]:
            if x[0]=='i':continue
            d=x[1]*frames
            if x[0] is not None and d>9 and (t+d)<900:
                s0=int((t+3)/60.0988*rate);w=a[s0:s0+int(min(d-3,16)/60.0988*rate)];w=(w-w.mean())*np.hanning(len(w))
                f=np.abs(np.fft.rfft(w,65536));hz=440*2**((x[0]-69)/12);b=lambda h:f[int(h*.985*65536/rate):int(h*1.015*65536/rate)+2].max()
                tot+=1;ok+=b(hz)> .08*f[int(60*65536/rate):].max()
            t+=d
        w=wave.open(str(out/('song_%s.wav'%name)),'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(int(rate));w.writeframes(np.clip(a*1.6,-32767,32767).astype('<i2').tobytes());w.close()
        rep.append(dict(song=name,rms=round(rms),peak=int(abs(a).max()),melody='%d/%d'%(ok,tot)));print(rep[-1])
        assert rms>200 and ok>=tot*.8,(name,ok,tot)
    json.dump(rep,open(out/'audio.json','w'),ensure_ascii=False,indent=1)
if __name__=='__main__':main()
