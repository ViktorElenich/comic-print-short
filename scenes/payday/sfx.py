import numpy as np, wave, sys
SR=48000; N=SR*10; out=np.zeros(N)
rng=np.random.default_rng(3)
def add(t,sig,g=1.0):
    i=int(t*SR); j=min(N,i+len(sig)); out[i:j]+=sig[:j-i]*g
def env(n,a=0.003,d=0.1):
    t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def tone(f,dur,d=0.1,a=0.002,fend=None):
    n=int(dur*SR); t=np.arange(n)/SR; ff=f if fend is None else f*(fend/f)**(t/dur)
    return np.sin(2*np.pi*np.cumsum(ff)/SR)*env(n,a,d)
def noise(dur,d=0.05,lp=0.3):
    n=int(dur*SR); x=rng.standard_normal(n); y=np.zeros(n); k=lp
    for i in range(1,n): y[i]=y[i-1]+k*(x[i]-y[i-1])
    return y*env(n,0.002,d)
def clink(f): return sum(tone(f*m,0.5,0.12/m**0.5)*w for m,w in [(1,1),(2.76,.5),(5.4,.3)])
def flap(dur,rate):
    n=int(dur*SR); t=np.arange(n)/SR; am=(0.5+0.5*np.sin(2*np.pi*rate*t))**3
    return noise(dur,10,0.25)*am*np.minimum(1,t/0.1)*np.minimum(1,(dur-t)/0.3)
def pop(f=520):
    a=tone(f,0.18,0.05,0.001,f*1.8)*0.6; b=noise(0.05,0.01,0.6)*0.3; a[:len(b)]+=b; return a
# caption pops
add(0.25,pop(480),0.5); add(6.1,pop(560),0.6); add(8.3,pop(620),0.6)
# wallet flips open: leather snap
add(1.27,noise(0.08,0.02,0.5),0.7); add(1.42,noise(0.06,0.015,0.7),0.6)
# bills burst, flutter away
for t0 in (1.42,1.55,1.7): add(t0,flap(2.4,14),0.22)
# moth flutter out & back
add(1.5,flap(2.4,24),0.12); add(8.2,flap(1.25,24),0.14)
# coin: drop & bounces
for t,g in [(1.88,0.55),(2.13,0.35),(2.24,0.2)]: add(t,clink(2300),g)
add(2.3,noise(1.4,0.6,0.05)*0.1)  # roll rumble
# shock sting at 1.6: rising slide whistle

# window creaks open
n=int(0.8*SR); tt=np.arange(n)/SR; cr=np.sign(np.sin(2*np.pi*(180+60*np.sin(tt*9))*tt))*np.exp(-((tt-0.4)/0.3)**2)
add(2.4,np.convolve(cr,np.ones(30)/30,'same'),0.08)
# whip pan to calendar
add(4.25,noise(0.6,0.25,0.08)*np.hanning(int(0.6*SR)),0.5)
# marker squeaks (two strokes per X)
for t0 in (5.1,5.45,5.8):
    for k in (0,0.12):
        n=int(0.12*SR); tt=np.arange(n)/SR; add(t0+k,np.sin(2*np.pi*(1400+300*tt/0.12)*tt)*np.hanning(n)*0.25+noise(0.12,0.1,0.4)*np.hanning(n)*0.3,0.5)
# moth lands: tiny boing
add(9.4,tone(300,0.35,0.15,0.002,700)*(1+0.5*np.sin(2*np.pi*18*np.arange(int(0.35*SR))/SR)),0.25)
out/=max(1e-9,np.abs(out).max())/0.8
w=wave.open(sys.argv[1],'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
