import sys
W,H,name=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
port=H>W
# image, origine paysage, origine portrait, (echelle depart, arrivee)
S=[("gal-lag-large.jpg","56% 46%","58% 46%",(1.0,1.22)),
   ("gal-lag-bateau.jpg","45% 55%","44% 55%",(1.0,1.24)),
   ("gal-dom-enseigne.jpg","50% 48%","52% 48%",(1.0,1.22)),
   ("gal-dom-fontaine.jpg","50% 38%","50% 38%",(1.0,1.26)),
   ("gal-art-salon.jpg","58% 42%","60% 42%",(1.0,1.22)),
   ("gal-dom-piscine.jpg","40% 58%","42% 58%",(1.0,1.22)),
   ("r-dbal1.jpg","72% 42%","62% 45%",(1.0,1.24)),
   ("gal-ch-wax.jpg","62% 48%","66% 48%",(1.16,1.0))]
D,STEP=3.0,2.6
T=round(STEP*(len(S)-1)+D+0.8,2)
html=f'''<!doctype html>
<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width={W}, height={H}">
<script src="gsap.min.js"></script>
<style>
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:{W}px;height:{H}px;overflow:hidden;background:#17100a}}
#root{{position:relative;width:100%;height:100%;overflow:hidden}}
.shot{{position:absolute;inset:0;overflow:hidden;opacity:0}}
.shot img{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;will-change:transform}}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{T}" data-width="{W}" data-height="{H}">
'''
js=["const tl=gsap.timeline({paused:true});"]
for i,(img,ol,op,(a,b)) in enumerate(S):
  st=round(i*STEP,2); last=i==len(S)-1
  du=round(T-st,2) if last else D+0.6
  o=op if port else ol
  html+=f'<div class="shot clip" id="s{i}" data-start="{st}" data-duration="{du}" data-track-index="{i}"><img id="i{i}" src="assets/{img}" alt="" style="object-position:{o};transform-origin:{o}"></div>\n'
  if last:
    js.append(f'tl.fromTo("#i{i}",{{scale:{a}}},{{scale:{b},duration:{D+0.2},ease:"power2.out"}},{st});')
    js.append(f'tl.fromTo("#s{i}",{{opacity:0}},{{opacity:1,duration:0.4,ease:"power1.out"}},{st+0.2});')
    js.append(f'tl.fromTo("#i{i}",{{filter:"blur(10px) brightness(1.1)"}},{{filter:"blur(0px) brightness(1)",duration:0.6,ease:"power2.out"}},{st+0.2});')
  else:
    # avance reguliere, puis acceleration dans les 0,6 s de passage
    a0=a if i==0 else a+0.1
    js.append(f'tl.fromTo("#i{i}",{{scale:{a0}}},{{scale:{b},duration:{D},ease:"power1.inOut"}},{st});')
    js.append(f'tl.fromTo("#i{i}",{{filter:"blur(0px) brightness(1)"}},{{filter:"blur(3px) brightness(1.18)",duration:0.6,ease:"power2.in",immediateRender:false}},{st+D-0.4});')
    js.append(f'tl.to("#i{i}",{{scale:{b+0.3},duration:0.6,ease:"power2.in"}},{st+D-0.4});')
  if i==0: js.append('tl.set("#s0",{opacity:1},0);')
  else:
    js.append(f'tl.fromTo("#s{i}",{{opacity:0}},{{opacity:1,duration:0.4,ease:"power1.out"}},{st+0.2});')
    js.append(f'tl.fromTo("#i{i}",{{filter:"blur(10px) brightness(1.1)"}},{{filter:"blur(0px) brightness(1)",duration:0.6,ease:"power2.out"}},{st+0.2});')
html+='</div>\n<script>\n'+"\n".join(js)+'\nwindow.__timelines=window.__timelines||{};window.__timelines["main"]=tl;tl.seek(0);\n</script></body></html>\n'
open(name,'w').write(html)
print(T)
