"""Trim and mix the original 13-second dry foley session from Sound.
Usage: python training/cues.py session.wav src/sounds
"""
from pathlib import Path
import sys
import numpy as np
from scipy.io.wavfile import read,write
from scipy.signal import resample_poly,butter,sosfilt
rate, raw=read(sys.argv[1])
raw=raw.astype(float)
if raw.ndim>1: raw=raw.mean(1)
target=Path(sys.argv[2])
def tap(t,speed,duration=78):
    start=round((t-.05)*rate)
    x=raw[start:start+round(.2*rate)]
    first=np.flatnonzero(abs(x)>abs(x).max()*.09)[0]
    x=resample_poly(x[max(0,first-int(.002*rate)):],4410000,rate*speed)[:round(44.1*duration)]
    x=sosfilt(butter(2,[145,4200],fs=44100,btype='bandpass',output='sos'),x)
    u=np.linspace(0,1,len(x))
    x*=np.sin(np.minimum(1,u*22)*np.pi/2)**2*np.cos(np.maximum(0,(u-.32)/.68)*np.pi/2)**2
    return x*min(.78/abs(x).max(),.139/np.sqrt(np.mean(x*x)))
def save(name,*hits):
    x=np.concatenate(hits)
    write(target/(name+'.wav'),44100,np.round(x*32767).astype('<i2'))
for i,t in enumerate([10.05,10.42,11.7]):save('tile'+str(i),tap(t,[64,68,70][i],[48,46,51][i]))
save('checking',tap(12.4,78,38))
save('clock',tap(1.89,89,66))
for name,t,n in [('Book',.82,102),('Forced',3.51,85),('Good',4.70,105),('Inaccuracy',.82,79),('Tricky',7.65,109)]:
    save(name,tap(t,n,70))
for name,a,b in [('Excellent',87,107),('Best',95,121),('Great',107,145),('Brilliant',125,161),('Mistake',96,73),('Miss',118,78),('Blunder',87,58)]:
    save(name,tap(4.7,a,81)*.78,tap(6.81,b,92))
