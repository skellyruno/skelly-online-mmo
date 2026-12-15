"""Original 'Vigil of the Returned' 32-second composition. Editable MIDI and synthesized preview.
No sample libraries or third-party recordings; this is an audition candidate, not a live orchestra.
"""
import math,struct,sys,wave
from pathlib import Path
import numpy as np

BPM=120; SR=44100; BEATS=64; DURATION=BEATS*60/BPM
# Note start and duration in beats, MIDI note, velocity, instrument group.
CHORDS=[(38,41,45),(38,41,45),(34,38,41),(36,40,43),(38,41,45),(38,41,45),(34,38,41),(33,37,40),(38,41,45),(41,45,48),(43,46,50),(36,40,43),(34,38,41),(36,40,43),(33,37,40),(38,41,45)]
PROGRAMS=[48,42,60,11,47,52] # strings, cello, French horn, vibraphone, timpani, choir
PAN=[-.28,.28,.12,-.38,0,.20]
EVENTS=[]
def note(t,d,n,v,k):EVENTS.append((t,d,n,v,k))
for bar,ch in enumerate(CHORDS):
    t=bar*4;r,a,b=ch;lift=1 if 8<=bar<14 else 0
    # Sustained strings voice independently; cello and timpani create space for spell cues.
    for j,n in enumerate([r+24,a+24,b+24,r+36]):note(t+.07*j,3.76-.07*j,n,51+8*lift+(j%2)*4,0)
    for j in range(4):note(t+j,r and .76 if j%2==0 else .40,r+(12 if j%2 else 0),63+7*lift,1)
    for j in [0,2] if bar<8 or bar>=14 else [0,1.5,3]:note(t+j,.72,r,66+12*lift,4)
    if bar%2==0:note(t+.25,2.6,b+12,49+11*lift,2)
    if 8<=bar<14:
        for j,n in enumerate([r+12,a+12,b+12]):note(t+.10*j,3.55-.10*j,n,39+5*j,5)
    for j,n in enumerate([b+36,a+36,r+36,b+24]):note(t+j+.25,.35,n,48+10*lift,3)
# Independent main theme: rise, answer, intensify, cadence.
THEME=[(0,62,1.5),(1.5,65,.5),(2,69,1.5),(4,67,1),(5,65,1),(6,64,1.5),(8,62,2),(10,69,1),(11,70,1),(12,69,2),(14,65,1.5),
       (16,62,1.5),(17.5,65,.5),(18,69,1.5),(20,72,1),(21,70,1),(22,69,1.5),(24,67,2),(26,65,1),(27,64,1),(28,69,2),(30,73,1.5),
       (32,74,1.5),(33.5,77,.5),(34,81,1.5),(36,79,1),(37,77,1),(38,76,1.5),(40,74,2),(42,81,1),(43,82,1),(44,81,2),(46,77,1.5),
       (48,74,1.5),(49.5,77,.5),(50,81,1.5),(52,79,1),(53,77,1),(54,76,1.5),(56,73,2),(58,69,1),(59,65,1),(60,62,3.7)]
for t,n,d in THEME:note(t,d,n,76 if 32<=t<56 else 67,2)

def vlq(n):
    q=[n&127];n>>=7
    while n:q.insert(0,(n&127)|128);n>>=7
    return bytes(q)
def midi(path):
    messages=[(0,0,b'\xff\x51\x03'+int(60000000/BPM).to_bytes(3,'big'))]
    for i,program in enumerate(PROGRAMS):messages.append((0,1,bytes([0xc0|i,program])))
    for t,d,n,v,k in EVENTS:messages.extend([(round(t*480),3,bytes([0x90|k,n,v])),(round((t+d)*480),2,bytes([0x80|k,n,0]))])
    out=bytearray();prev=0
    for t,_,event in sorted(messages):out+=vlq(t-prev)+event;prev=t
    out+=vlq(BEATS*480-prev)+b'\xff\x2f\x00';path.write_bytes(b'MThd'+struct.pack('>IHHH',6,0,1,480)+b'MTrk'+struct.pack('>I',len(out))+out)
def render(path):
    n=int(SR*DURATION);audio=np.zeros((n,2),np.float64);tau=2*np.pi
    for start,dur,pitch,vel,k in EVENTS:
        first=round(start*.5*SR);length=min(n-first,round((dur*.5+.16)*SR));t=np.arange(length)/SR;f=440*2**((pitch-69)/12);end=dur*.5;v=vel/127
        attack=[.11,.048,.07,.007,.006,.17][k];release=[.16,.12,.15,.15,.13,.16][k]
        env=np.clip(t/attack,0,1)*np.clip((end+release-t)/release,0,1);env=env*env*(3-2*env)
        phase=tau*f*t
        if k==0:
            sig=sum(w*np.sin(phase*h+.17*np.sin(tau*(5.1+.12*h)*t)) for h,w in enumerate([0,.58,.18,.12,.055,.038,.028],0) if h);sig=.8*sig+.2*np.sin(phase*1.003)
        elif k==1:sig=.76*np.sin(phase)+.16*np.sin(2*phase)+.06*np.sin(3*phase)+.025*np.sin(5*phase)
        elif k==2:sig=.58*np.sin(phase+.06*np.sin(tau*4.8*t))+.22*np.sin(phase*2)+.11*np.sin(phase*3)+.05*np.sin(phase*4)
        elif k==3:sig=(np.sin(phase)+.25*np.sin(phase*2.756)+.13*np.sin(phase*5.4))*np.exp(-t*5.0)
        elif k==4:sig=(np.sin(phase+1.7*(1-np.exp(-t*30)))+.28*np.sin(phase*1.48))*np.exp(-t*6.0)
        else:sig=.52*np.sin(phase)+.23*np.sin(phase*2+.25*np.sin(tau*4.6*t))+.14*np.sin(phase*3)+.05*np.sin(phase*5)
        sig*=env*v*[.083,.095,.066,.038,.12,.045][k];angle=(PAN[k]+1)*math.pi/4
        audio[first:first+length,0]+=sig*math.cos(angle);audio[first:first+length,1]+=sig*math.sin(angle)
    # Short deterministic stereo cross-channel hall reflections, no convolution asset.
    dry=audio.copy()
    for ms,gain in [(47,.12),(83,.075),(139,.045),(211,.025)]:
        i=round(ms*SR/1000);audio[i:]+=dry[:-i,::-1]*gain
    fade=int(.14*SR);w=np.sin(np.linspace(0,math.pi/2,fade))**2;audio[:fade]*=w[:,None];audio[-fade:]*=w[::-1,None]
    peak=float(np.max(np.abs(audio)));audio*=.65/max(.65,peak);assert np.isfinite(audio).all() and abs(audio[0]).max()<1e-9 and abs(audio[-1]).max()<1e-9
    with wave.open(str(path),'wb') as out:out.setnchannels(2);out.setsampwidth(2);out.setframerate(SR);out.writeframes(np.rint(audio*32767).astype('<i2').tobytes())
    print(f'{len(EVENTS)} notes, {DURATION:.0f}s stereo, peak {np.abs(audio).max():.4f}, RMS {np.sqrt(np.mean(audio**2)):.4f}, zero loop endpoints')
if __name__=='__main__':
    dest=Path(sys.argv[1]);dest.mkdir(parents=True,exist_ok=True);midi(dest/'Vigil_of_the_Returned.mid');render(dest/'Vigil_of_the_Returned.wav')
