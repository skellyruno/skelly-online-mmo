"""Deterministic sagittal two-bone IK locomotion for the original 17-joint rig.
In-place clips: flat stance foot, smooth swing lift, opposing arms, pelvis bob.
Not motion capture. Native playback speed and surface IK need engine validation.
"""
import math

SAMPLES=33
L1,L2=.38,.36
X=(1,0,0);Z=(0,0,1)
def smooth(t):return t*t*(3-2*t)
def target(phase,stride,lift):
    phase=phase%1
    if phase<.60:return stride*(.5-phase/.60),.08
    q=(phase-.60)/.40
    return stride*(smooth(q)-.5),.08+lift*math.sin(math.pi*q)**2

def gait(stride,lift):
    values={j:[] for j in (2,3,5,6,8,9,10,11,12,14,15,16)}
    translations=[]
    for i in range(SAMPLES):
        p=(i%(SAMPLES-1))/(SAMPLES-1)
        pelvis=.747+.012*math.cos(4*math.pi*p)
        translations.append((0,pelvis,0))
        values[2].append(.035*math.sin(2*math.pi*p));values[3].append(-.045*math.sin(2*math.pi*p))
        for base,offset in ((5,0),(11,.5)):
            q=(p+offset)%1
            z,y=target(q,stride,lift)
            down=pelvis-y
            cosine=(down*down+z*z-L1*L1-L2*L2)/(2*L1*L2)
            knee=math.acos(max(-1,min(1,cosine)))
            hip=math.atan2(-z,down)-math.atan2(L2*math.sin(knee),L1+L2*math.cos(knee))
            values[base+3].append(hip);values[base+4].append(knee);values[base+5].append(-hip-knee)
            arm=.40*math.cos(2*math.pi*q)
            values[base].append(arm);values[base+1].append(-.20-.12*math.sin(2*math.pi*q))
    return [(j,Z if j in (2,3) else X,angles) for j,angles in values.items()],translations
