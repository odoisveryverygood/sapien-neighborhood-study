"""Edits 'Allada' (Kevin MacLeod, CC BY 4.0) to the v5 cut. 100.00 BPM, first downbeat 0.131 s, bar 2.4 s.
cues.json: {"dur":40,"pause":[8.0,12.0],"diverge":12.0,"outro":33.6,"hits":[[t,kind],...]}
Structure: groove from the top; at the pause the band is lowpassed and drops to a held tail (near silence);
re-entry exactly at the divergence on downbeat 28 (67.33 s), where the full groove returns after the sparse
middle section; the ending is the full band's own last downbeat (192.13 s) ringing out. Contact sounds are synthesised, quiet."""
import json, subprocess, sys, numpy as np
SR=48000; SRC=__import__('os').path.join(__import__('os').path.dirname(__file__),'..','audio-src','Allada.mp3'); DB0=0.131; BAR=2.4
def load():
    b=subprocess.run(['ffmpeg','-v','quiet','-i',SRC,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(b,np.float32).reshape(-1,2).copy()
def seg(x,a,b): return x[int(a*SR):int(b*SR)].copy()
def fade(n,a,b,shape='sin'):
    t=np.clip((np.arange(n)-a)/max(1,b-a),0,1); return np.sin(t*np.pi/2)**2 if shape=='sin' else t
def lowpass(y,fc_from,fc_to):
    # one-pole sweep per sample (cheap, smooth)
    out=np.empty_like(y); s=np.zeros(2); n=len(y)
    fc=np.geomspace(fc_from,fc_to,n); a=np.exp(-2*np.pi*fc/SR)
    for i in range(n): s=a[i]*s+(1-a[i])*y[i]; out[i]=s
    return out
def hit(kind,rng):
    n=int(0.25*SR); t=np.arange(n)/SR
    if kind=='key':   # soft plastic tick
        y=rng.standard_normal(n)*np.exp(-t*140); y=np.convolve(y,np.ones(6)/6,'same'); g=0.05
    elif kind=='pack': # paper/plastic rustle on pick up / set down
        n=int(0.35*SR); t=np.arange(n)/SR; y=rng.standard_normal(n)*np.exp(-t*12)*(0.5+0.5*np.sin(t*90)); y=np.diff(y,prepend=0); g=0.06
    elif kind=='thud': # freezer door/pack against packs: low, dull
        y=np.sin(2*np.pi*(90-40*t)*t)*np.exp(-t*30)+0.3*rng.standard_normal(n)*np.exp(-t*60); g=0.18
    elif kind=='softthud':
        y=np.sin(2*np.pi*(90-40*t)*t)*np.exp(-t*30)+0.3*rng.standard_normal(n)*np.exp(-t*60); g=0.08
    elif kind=='spoon': # wooden spoon against pot, dull knock
        y=np.sin(2*np.pi*420*t)*np.exp(-t*45)+0.2*np.sin(2*np.pi*1130*t)*np.exp(-t*70); g=0.05
    else: raise ValueError(kind)
    y=y/np.max(np.abs(y))*g; return np.stack([y,y],1).astype(np.float32)
def build(c):
    x=load(); D=c['dur']; out=np.zeros((int(D*SR),2),np.float32)
    p0,p1=c['pause']; dv=c['diverge']; ob=c['outro']
    # A: groove 0..p1 from DB0; lowpass + fall into pause
    a=seg(x,DB0,DB0+p1+0.5); n=len(a); i0=int(p0*SR); i1=int((p0+1.2)*SR)
    a[i0:]=lowpass(a[i0:],9000,350)
    a*= (1-fade(n,i0,i1))[:,None]*0.94+0.06*(np.arange(n)<int((p1-0.4)*SR))[:,None]
    a*= (1-fade(n,int((p1-0.6)*SR),int((p1-0.05)*SR)))[:,None]
    out[:n]+=a[:len(out)]
    # B: re-entry at divergence on downbeat 28 (67.33 s), where the full groove returns after the sparse middle section, runs to outro crossfade
    s=DB0+28*BAR; ob=(dv+round((c['outro']-dv)/BAR)*BAR); b=seg(x,s-0.03,s+(ob-dv)+1.2); n=len(b)
    b*=fade(n,0,int(0.03*SR))[:,None]; b*=(1-fade(n,int((ob-dv)*SR),int((ob-dv+1.2)*SR)))[:,None]
    k=int((dv-0.03)*SR); out[k:k+n]+=b[:len(out)-k]
    # C: ends on the full band's own last downbeat (bar 80, 192.13 s, where the track drops to its marimba coda);
    # that downbeat lands at dur-1.5 and the coda after it is faded so the hit rings out.
    # Crossfade from B on a bar line: requires (dur-1.5-diverge) to be a whole number of bars.
    END=DB0+80*BAR; land=D-1.5; bars=round((land-ob)/BAR); ob2=land-bars*BAR
    assert abs((ob2-dv)/BAR-round((ob2-dv)/BAR))<1e-6, 'dur-1.5-diverge must be a multiple of 2.4 s'
    cl=seg(x,END-bars*BAR,END+1.5); n=len(cl)
    cl*=fade(n,0,int(1.2*SR))[:,None]; j=int(bars*BAR*SR)+int(0.25*SR); cl[j:]*=(1-fade(n-j,0,n-j))[:,None]
    k=int(ob2*SR); out[k:k+n]+=cl[:len(out)-k]
    rng=np.random.default_rng(7)
    for t,kind in c.get('hits',[]):
        h=hit(kind,rng); k=int(t*SR); out[k:k+len(h)]+=h[:len(out)-k]
    out*=0.79/np.max(np.abs(out)); return out
if __name__=='__main__':
    c=json.load(open(sys.argv[1])); y=build(c)
    subprocess.run(['ffmpeg','-y','-v','quiet','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_s16le',sys.argv[2]],input=y.tobytes())
