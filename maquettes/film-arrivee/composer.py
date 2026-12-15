import sys
W,H,name=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
port=H>W
# shots: id, start, dur, layers[(img, origin, from(s,x,y), to(s,x,y))]
# x,y in % translate of the image box
if not port:
  shots=[
   ("s1",0,4.0,[("gal-lag-large.jpg","50% 70%",(1.0,0,0),(1.06,0,-1)),("lag-avant.png","50% 100%",(1.0,0,0),(1.16,0,-2.5))]),
   ("s2",3.4,4.2,[("gal-lag-bateau.jpg","46% 62%",(1.02,1.5,0),(1.14,-1,0))]),
   ("s3",7.0,4.0,[("gal-lag-ponton.jpg","60% 55%",(1.12,3,0),(1.04,-3,0))]),
   ("s4",10.4,3.6,[("gal-lag-nuit.jpg","50% 45%",(1.14,0,0),(1.0,0,0))]),
  ]
else:
  shots=[
   ("s1",0,4.0,[("gal-lag-large.jpg","40% 70%",(1.0,0,0),(1.06,0,-1)),("lag-avant.png","40% 100%",(1.0,0,0),(1.16,0,-2.5))]),
   ("s2",3.4,4.2,[("gal-lag-bateau.jpg","44% 62%",(1.02,6,0),(1.12,-6,0))]),
   ("s3",7.0,4.0,[("gal-lag-ponton.jpg","70% 55%",(1.10,8,0),(1.02,-8,0))]),
   ("s4",10.4,3.6,[("gal-lag-nuit.jpg","45% 45%",(1.14,0,0),(1.0,0,0))]),
  ]
T=14.0
html=f'''<!doctype html>
<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width={W}, height={H}">
<script src="gsap.min.js"></script>
<style>
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:{W}px;height:{H}px;overflow:hidden;background:#0e0b08}}
#root{{position:relative;width:100%;height:100%;overflow:hidden}}
.shot{{position:absolute;inset:0;overflow:hidden;opacity:0;--w:0%;-webkit-mask-image:linear-gradient(100deg,#000 calc(var(--w) - 18%),transparent var(--w));mask-image:linear-gradient(100deg,#000 calc(var(--w) - 18%),transparent var(--w))}}
.shot img{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;will-change:transform}}
.vig{{position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 90% at 50% 45%,transparent 55%,rgba(14,11,8,.38) 100%)}}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{T}" data-width="{W}" data-height="{H}">
'''
js=["window.__timelines=window.__timelines||{};","const tl=gsap.timeline({paused:true});"]
for i,(sid,st,du,layers) in enumerate(shots):
  html+=f'<div class="shot clip" id="{sid}" data-start="{st}" data-duration="{du}" data-track-index="{i}">\n'
  for j,(img,orig,f,t) in enumerate(layers):
    pos=orig  # object-position uses same focus
    html+=f'  <img id="{sid}l{j}" src="assets/{img}" alt="" style="object-position:{pos};transform-origin:{orig}">\n'
    js.append(f'tl.fromTo("#{sid}l{j}",{{scale:{f[0]},xPercent:{f[1]},yPercent:{f[2]}}},{{scale:{t[0]},xPercent:{t[1]},yPercent:{t[2]},duration:{du},ease:"none"}},{st});')
  html+='</div>\n'
  fin=0.0 if i==0 else 0.6
  if i==0: js.append(f'tl.set("#{sid}",{{opacity:1}},0);')
  if i==0: js.append(f'tl.set("#{sid}",{{"--w":"120%"}},0);')
  else: js.append(f'tl.set("#{sid}",{{opacity:1}},{st});tl.fromTo("#{sid}",{{"--w":"0%"}},{{"--w":"120%",duration:0.9,ease:"sine.inOut"}},{st});')
html+='<div class="vig clip" data-start="0" data-duration="14" data-track-index="9"></div>\n</div>\n<script>\n'+"\n".join(js)+'\nwindow.__timelines["main"]=tl;tl.seek(0);\n</script></body></html>\n'
open(name,'w').write(html)
