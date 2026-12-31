from PIL import Image, ImageDraw, ImageFont
import math, subprocess, random
from pathlib import Path
W,H=960,540
path=Path('media')
path.mkdir(parents=True,exist_ok=True)
spec=[('restaurant',15, ('#351f36','#d98d56','#f4b77a')),('koffer',15,('#152b38','#76a3a7','#b7e1cf')),('orbit',15,('#101c38','#5179ab','#b7d6f7'))]
def draw(scene,t,colors):
    base,accent,light=colors
    im=Image.new('RGB',(W,H),base); d=ImageDraw.Draw(im)
    # background with composition and simple cinematic lighting
    for y in range(H):
        f=y/H; c=tuple(int(int(base[j:j+2],16)*(1-f*.28)) for j in (1,3,5))
        d.line((0,y,W,y), fill=c)
    if scene=='restaurant':
        for x in (80,480,880):
            d.rounded_rectangle((x-80,45,x+80,295),radius=56,fill='#171321',outline='#9d685b',width=5)
            d.line((x,55,x,278),fill='#9d685b',width=4)
        for x in (190,770):
            d.line((x,0,x,65),fill='#e7b86e',width=3);d.polygon([(x-35,65),(x+35,65),(x+58,108),(x-58,108)],fill='#e0a45b')
            d.ellipse((x-13,98,x+13,123),fill='#ffe5ab')
        d.rectangle((0,430,W,H),fill='#311922');d.polygon([(150,390),(810,390),(930,540),(30,540)],fill='#9e524b')
        for x in (350,610):
            d.ellipse((x-55,406,x+55,433),fill='#e9d9c0');d.ellipse((x-44,411,x+44,427),outline='#806c60',width=2)
        d.rectangle((470,370,490,432),fill='#eee3ba');d.ellipse((470,359,490,381),fill='#ffb13e')
    elif scene=='koffer':
        d.rectangle((0,100,W,310),fill='#233c48')
        for i in range(6):
            x=25+i*162; d.rounded_rectangle((x,105,x+136,273),radius=15,fill='#91aeb0',outline='#597e82',width=6)
            d.rectangle((x+10,180,x+126,263),fill='#4f707b')
            d.line((x+68,108,x+68,271),fill='#253c4c',width=4)
        d.rectangle((0,305,W,335),fill='#b6a885');d.rectangle((0,420,W,H),fill='#172b34')
        for i in range(8):d.line((i*140,520,i*100+80,430),fill='#45616a',width=2)
        d.rounded_rectangle((418,383,542,484),radius=12,fill='#b38a56',outline='#392f30',width=5);d.arc((455,360,505,407),180,360,fill='#d7b67c',width=9)
        d.line((435,390,435,477),fill='#594e43',width=4);d.line((525,390,525,477),fill='#594e43',width=4)
    else:
        for i in range(100):
            rng=random.Random(i);x=rng.randint(20,940);y=rng.randint(15,300); rr=rng.choice([1,1,2]);d.ellipse((x-rr,y-rr,x+rr,y+rr),fill='#b3d0ed')
        d.ellipse((345,-220,815,228),fill='#779ab5',outline='#afcad9',width=8)
        for i in range(5):d.arc((380+i*15,-165+i*20,825-i*10,220-i*10),15,135,fill='#496582',width=15)
        d.rounded_rectangle((25,309,935,530),radius=29,fill='#26374b',outline='#7292aa',width=6)
        for x in range(50,920,65):d.rounded_rectangle((x,482,x+36,499),radius=4, fill=['#f6b16e','#79c3bb','#6787a9'][x%3])
    # expressive, waist-up characters whose mouths animate with speech changes
    active=int(t//2.5)%2; u=(t%2.5)
    def person(x,y,side,skin,hair,shirt,other=False):
        speaking=(active==side and u>.25 and u<2.35)
        lean=3*math.sin(t*3+side)+ (5*math.sin(t*5) if speaking else 0)
        x+=lean;y+=2*math.sin(t*4+side)
        # shadow and shoulders
        d.ellipse((x-110,y+85,x+110,y+270),fill=shirt,outline='#101723',width=4)
        d.rounded_rectangle((x-32,y+52,x+32,y+110),radius=15,fill=skin)
        if scene=='orbit':
            d.rounded_rectangle((x-104,y+81,x+104,y+214),radius=28,fill=shirt,outline='#9eb2c6',width=4)
            d.rectangle((x-14,y+114,x+14,y+145),fill='#bdcbd8');d.ellipse((x-74,y+112,x-50,y+136),fill='#eeb96f')
        # ears, head, hair
        d.ellipse((x-81,y-28,x+81,y+113),fill=skin,outline='#3e2832',width=3)
        d.ellipse((x-91,y+18,x-72,y+54),fill=skin);d.ellipse((x+72,y+18,x+91,y+54),fill=skin)
        if other:
            d.pieslice((x-86,y-52,x+86,y+83),180,360,fill=hair)
            d.polygon([(x-85,y+10),(x-80,y-10),(x-62,y-34),(x-53,y+14)],fill=hair)
        else:
            d.pieslice((x-86,y-53,x+86,y+58),180,360,fill=hair)
            d.polygon([(x-78,y-4),(x-35,y-28),(x+6,y-9),(x+62,y-32),(x+78,y-4),(x+72,y-38),(x-59,y-45)],fill=hair)
        look=5 if side==0 else -5
        blink=abs((t+side*.9)%4.3-2)<.07
        for ox in [-29,29]:
            d.line((x+ox-12,y+5-(6 if speaking else 0),x+ox+12,y+2),fill=hair,width=4)
            if blink:d.line((x+ox-10,y+25,x+ox+10,y+25),fill='#362335',width=3)
            else:
                d.ellipse((x+ox-15,y+15,x+ox+15,y+39),fill='#fff4df',outline='#573a39',width=2)
                d.ellipse((x+ox+look-5,y+20,x+ox+look+6,y+35),fill='#262c39')
        d.line((x+look,y+34,x+look+5,y+53,x+look-6,y+54),fill='#92624f',width=3)
        if speaking:
            mouth=5+16*abs(math.sin(t*17+side))
            d.ellipse((x-24,y+71-mouth/2,x+24,y+71+mouth/2),fill='#462334',outline='#753b40',width=2)
            if mouth>11:d.rectangle((x-17,y+65,x+17,y+69),fill='#f6e2d4')
        else:d.arc((x-22,y+60,x+22,y+77),0,180,fill='#6d393c',width=4)
        # gesturing hand
        if speaking:
            a=math.sin(t*5);sx=x+(94 if side==0 else -94);hx=sx+(32 if side==0 else -32);hy=y+102+a*18
            d.line((sx,y+170,hx,hy), fill=shirt,width=35);d.ellipse((hx-19,hy-19,hx+19,hy+19),fill=skin)
    outfits={'restaurant':('#264054','#c57449'),'koffer':('#b07545','#526d8a'),'orbit':('#7896ac','#9b6c60')}
    a,b=outfits[scene]
    person(260,213,0,'#dca179','#442e39',a)
    person(700,213,1,'#be7958','#382e32',b,True)
    if scene=='restaurant':
        d.polygon([(150,390),(810,390),(930,540),(30,540)],fill='#9e524b')
        for x in (350,610):
            d.ellipse((x-55,406,x+55,433),fill='#e9d9c0');d.ellipse((x-44,411,x+44,427),outline='#806c60',width=2)
        d.rectangle((470,375,490,432),fill='#eee3ba');d.ellipse((470,362,490,381),fill='#ffb13e')
    elif scene=='koffer':
        d.rounded_rectangle((421,397,539,480),radius=8,fill='#b38a56',outline='#392f30',width=5)
        d.line((438,402,438,474),fill='#594e43',width=4);d.line((522,402,522,474),fill='#594e43',width=4)
    else:
        d.polygon([(0,455),(960,455),(960,540),(0,540)],fill='#26374b')
        for x in range(50,920,65):d.rounded_rectangle((x,482,x+36,499),radius=4, fill=['#f6b16e','#79c3bb','#6787a9'][x%3])
    # subtle cinematic letterbox
    d.rectangle((0,0,W,21),fill='#111017');d.rectangle((0,H-21,W,H),fill='#111017')
    return im
for scene,duration,colors in spec:
    draw(scene,1.2,colors).save(path/(scene+'.jpg'),quality=92)
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(path/(scene+'.mp4'))],stdin=subprocess.PIPE)
    for n in range(duration*24):p.stdin.write(draw(scene,n/24,colors).tobytes())
    p.stdin.close();assert p.wait()==0
