from PIL import Image,ImageChops
import subprocess
W='storage/footer-work/'
open(W+'photo.gray','wb').write(Image.open(W+'photo.png').convert('L').tobytes())
open(W+'beauty.rgba','wb').write(Image.open(W+'beauty.png').convert('RGBA').tobytes())
ps=[subprocess.Popen(['node',W+'engrave.mjs',m]) for m in('genis','mobil')]
assert not any(p.wait() for p in ps)
for ad,ek,sz in(('genis','',(2600,1080)),('mobil','-mobil',(1400,1900))):
    a,b=[Image.frombytes('L',sz,open(W+f'ink{k}{ek}.gray','rb').read()) for k in(0,1)]
    im=Image.new('RGB',sz,'#17352a'); im.paste('#c2165a',mask=b.point(lambda v:255 if v>8 else 0)); im.putalpha(ImageChops.lighter(a,b))
    im.save(f'src/assets/footer/tezgah-{ad}.webp',quality=72,alpha_quality=70,method=6)
    bg=Image.new('RGBA',sz,'#f8d5e0'); bg.alpha_composite(im); bg.convert('RGB').save(W+f'on-{ad}.png')
