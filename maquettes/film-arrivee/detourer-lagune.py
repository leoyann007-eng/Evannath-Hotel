from PIL import Image, ImageFilter
import numpy as np, scipy.ndimage as nd, sys
f,ymax,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
src=Image.open(f'/home/user/Evannath-Hotel/site/img/opt/{f}.jpg').convert('RGB')
im=np.asarray(src).astype(int);H,W,_=im.shape
r,g,b=im[...,0],im[...,1],im[...,2]
br=(r+g+b)/3
sky=((br>150)&((b-r)>20))|(br>195)
sky|= np.arange(H)[:,None]<int(sys.argv[4])
sky&= np.arange(H)[:,None]<ymax
lab,n=nd.label(sky)
top=set(np.unique(lab[0]))-{0}
sk=np.isin(lab,list(top))
sk=nd.binary_opening(sk,iterations=1)
# fill columns solid below first fg pixel
fg=~sk
first=np.argmax(fg,axis=0)
col=np.arange(H)[:,None]>=first[None,:]
fg=fg|col
a=Image.fromarray(fg.astype(np.uint8)*255).filter(ImageFilter.GaussianBlur(1.0))
rgba=src.copy();rgba.putalpha(a);rgba.save(out)
bg=Image.new('RGB',src.size,(255,0,255));bg.paste(rgba,(0,0),rgba)
bg.resize((W//2,H//2)).save(out.replace('.png','-chk.png'))
print(W,H,first.min(),first.max())
