from PIL import Image, ImageDraw
from pathlib import Path
import math
S=1024
img=Image.new('RGB',(S,S)); px=img.load()
for y in range(S):
 for x in range(S):
  u=((x-340)**2+(y-290)**2)**.5/900
  f=max(0,1-u)
  px[x,y]=(int(12+19*f),int(19+28*f),int(32+39*f))
# A subtle, modern light field around the mark, not a badge.
glow=Image.new('RGBA',(S,S)); gd=ImageDraw.Draw(glow)
gd.ellipse((146,146,878,878),outline=(255,185,91,20),width=3)
img=Image.alpha_composite(img.convert('RGBA'),glow)
d=ImageDraw.Draw(img)
# Cinematic clapperboard, golden body, dark microphone glyph.
d.rounded_rectangle((227,407,797,786),radius=74,fill='#090f1c')
d.rounded_rectangle((233,394,791,774),radius=69,fill='#ffbd65')
# shallow second tone at top gives the object a distinct clapper hinge
d.rounded_rectangle((233,394,791,490),radius=42,fill='#ffd18a')
d.rectangle((233,445,791,480),fill='#ffd18a')
# Open top: make a clean diagonal slating bar with high contrast stripe pattern.
bar=Image.new('RGBA',(588,100),(0,0,0,0)); mask=Image.new('L',bar.size,0);md=ImageDraw.Draw(mask);md.rounded_rectangle((0,0,587,99),radius=24,fill=255)
bd=ImageDraw.Draw(bar);bd.rectangle((0,0,588,100),fill='#ffbd65')
for start in range(-150,700,145):
 bd.polygon([(start,0),(start+55,0),(start+125,100),(start+70,100)],fill='#1d2a3d')
bar.putalpha(mask)
bar=bar.rotate(13,resample=Image.Resampling.BICUBIC,expand=True)
img.alpha_composite(bar,(210,225))
d=ImageDraw.Draw(img)
# hinge pin
d.ellipse((253,395,285,427),fill='#5c432b')
d.ellipse((261,403,277,419),fill='#fce1a8')
# microphone silhouette with generous negative space and unmistakable sound waves.
ink='#182337'
d.rounded_rectangle((466,482,558,632),radius=46,fill=ink)
d.arc((438,514,586,662),0,180,fill=ink,width=25)
d.rounded_rectangle((438,553,463,604),radius=12,fill=ink)
d.rounded_rectangle((560,553,585,604),radius=12,fill=ink)
d.rounded_rectangle((500,650,524,701),radius=10,fill=ink)
d.rounded_rectangle((469,691,554,716),radius=12,fill=ink)
# small arcs flank the microphone without cluttering the mark.
d.arc((368,523,426,617),275,85,fill=ink,width=16)
d.arc((598,523,656,617),95,265,fill=ink,width=16)
# a small positive glint on the top face
d.rounded_rectangle((289,451,350,463),radius=6,fill='#ffe8bd')
out=Path('icons');out.mkdir(parents=True,exist_ok=True)
img=img.convert('RGB')
for n,name in [(1024,'logo-1024.png'),(512,'icon-512.png'),(192,'icon-192.png'),(180,'apple-touch-icon.png'),(48,'favicon-48.png')]:
 img.resize((n,n),Image.Resampling.LANCZOS).save(out/name,optimize=True)
