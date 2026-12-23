import re, colorsys, sys
css=open(sys.argv[1]).read()
end_marker='/* ===== LIGHT THEME (auto) ===== */'
if end_marker in css: css=css[:css.index(end_marker)]
src=re.sub(r'/\*.*?\*/',lambda m:' '*len(m.group()),css,flags=re.S)

SKIP=re.compile(r'spc-promo|\.sp-|\.card\b|category-card|category-label|collection-card|hero|slide|shade|overlay|\.lb|lb-|mc-fs|qv-count|pg-count|pc-section|pc-play|mc-count|soon-badge|\.dots|dot\b|arrow|deck-media|about-photo|banner-img|caption|\.mc-new|mc-stock|badge|hp-tile\.cutout|hp-slide|hp-cut|mc-zoom|whatsapp|wa-|qv-back|lb-back',re.I)
def hex2rgb(h):
    h=h.lstrip('#')
    if len(h) in(3,4): h=''.join(c*2 for c in h)
    a=int(h[6:8],16)/255 if len(h)==8 else None
    return tuple(int(h[i:i+2],16) for i in (0,2,4)),a
def lum(rgb): return (0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255
def fmt(rgb,a):
    if a is None or a>=0.999: return '#%02x%02x%02x'%rgb
    return 'rgba(%d,%d,%d,%s)'%(rgb+(round(a,3),))
CREAMS=[(0.00,(232,224,210)),(0.06,(227,218,203)),(0.10,(221,211,194)),(0.16,(213,202,183)),(0.25,(204,191,170))]
def dark_to_cream(rgb):
    L=lum(rgb); best=CREAMS[0][1]
    for t,c in CREAMS:
        if L>=t: best=c
    return best
def light_to_text(rgb):
    L=lum(rgb)
    if L>0.85: return (28,40,32)
    if L>0.7: return (52,62,55)
    return (88,94,86)
GOLD=(197,163,106)
def conv(val,prop):
    def rep(rgb,a):
        L=lum(rgb)
        is_gold=abs(rgb[0]-197)<30 and abs(rgb[1]-163)<30 and abs(rgb[2]-106)<35
        if prop=='color':
            if is_gold: return fmt((150,113,52),a)
            if L>0.55: return fmt(light_to_text(rgb),a)
            if L<0.2: return fmt((246,241,233),a) if False else None
            return None
        if prop.startswith('border') or prop=='outline' or prop=='box-shadow':
            if is_gold: return fmt((176,140,80),a)
            if prop=='box-shadow': return None
            if L<0.25: return fmt((214,202,184),a)
            return None
        # background
        if is_gold: return None
        if L<0.25: return fmt(dark_to_cream(rgb),a)
        return None
    changed=[False]
    def hx(m):
        rgb,a=hex2rgb(m.group())
        r=rep(rgb,a)
        if r: changed[0]=True; return r
        return m.group()
    def rg(m):
        p=[x.strip() for x in m.group(1).split(',')]
        try: rgb=tuple(int(float(x)) for x in p[:3]); a=float(p[3]) if len(p)>3 else None
        except: return m.group()
        r=rep(rgb,a)
        if r: changed[0]=True; return r
        return m.group()
    v=re.sub(r'#[0-9a-fA-F]{3,8}\b',hx,val)
    v=re.sub(r'rgba?\(([^)]*)\)',rg,v)
    # css vars
    return v if changed[0] else None
out=[]
def walk(text,wrap):
    i=0;n=len(text)
    while i<n:
        j=text.find('{',i)
        if j<0: break
        head=text[i:j].strip().split(';')[-1].strip()
        # find matching brace
        d=1;k=j+1
        while k<n and d:
            if text[k]=='{': d+=1
            elif text[k]=='}': d-=1
            k+=1
        body=text[j+1:k-1]
        if head.startswith('@media') or head.startswith('@supports'):
            walk(body,wrap+[head])
        elif head.startswith('@'):
            pass
        else:
            sels=[s.strip() for s in head.split(',') if s.strip()]
            sels=[s for s in sels if not SKIP.search(s) and not s.startswith(':root') and s not in('html',)]
            if sels:
                decls=[]
                for dcl in body.split(';'):
                    if ':' not in dcl: continue
                    p,v=dcl.split(':',1); p=p.strip().lower(); v=v.strip()
                    if p in('color','background','background-color','background-image','border','border-color','border-top','border-bottom','border-left','border-right','border-top-color','border-bottom-color','outline'):
                        nv=conv(v,'color' if p=='color' else ('background' if p.startswith('background') else 'border'))
                        if nv: decls.append('%s:%s!important'%(p,nv) if False else '%s:%s'%(p,nv))
                if decls:
                    pre=[('html.theme-light '+s if not s.startswith('body') else 'html.theme-light '+s) for s in sels]
                    rule=','.join(pre)+'{'+';'.join(decls)+'}'
                    for w in reversed(wrap): rule=w+'{'+rule+'}'
                    out.append(rule)
        i=k
walk(src,[])
manual='''
html.theme-light{--bg:#e8e0d2;--panel:#e0d6c5;--cream:#1c2820;--muted:#5d645b;--gold-text:#96713a}
html.theme-light body{background:#e8e0d2;color:#1c2820}
html.theme-light{--gold:#ab8545}
/* Şəkil üstündəki yazılar (yuxarı slayd, kateqoriya kartları) açıq rəngdə qalır */
html.theme-light .hero,html.theme-light .category-card,html.theme-light .collection-card,html.theme-light .page-parket .card,html.theme-light .page-laminat .card,html.theme-light .mc-fs,html.theme-light .lb{--cream:#eee6d8;--muted:#cfc8ba;--gold:#c5a36a;color:#eee6d8}
html.theme-light header .logo img,html.theme-light .site-logo img{border-radius:6px}
'''
tail='''
/* Kartların aşağısındakı "duman" azaldılıb: qısa, yüngül kölgə; yazı açıq rəngdə */
html.theme-light .category-card:after,html.theme-light .page-decking .collection-card:after,html.theme-light .page-parket .card:after,html.theme-light .page-laminat .card:after{inset:55% 0 0;background:linear-gradient(transparent,rgba(10,16,12,.62))}
html.theme-light .category-label,html.theme-light .collection-info,html.theme-light .page-parket .card .card-label,html.theme-light .page-laminat .card .card-label{text-shadow:0 1px 10px rgba(0,0,0,.45)}
html.theme-light .page-mebel .category:after{inset:48% 0 0;background:linear-gradient(rgba(227,218,203,0),rgba(227,218,203,.55) 45%,rgba(227,218,203,.8))}
/* Yuxarı menyu: fondan bir az tünd, ayrıca seçilsin */
html.theme-light .topbar{background:#b9c09c;color:#25301f}
html.theme-light header{background:#f4eee4;border-bottom:1px solid rgba(171,133,69,.35);box-shadow:0 4px 18px rgba(70,50,25,.08)}
/* Aşağı hissə (əlaqə + footer): bir az tünd */
html.theme-light .contact-section{background:#d6dbc2}
html.theme-light .site-footer,html.theme-light footer{background:#c3c9a7}
html.theme-light .site-footer .footer-bottom{border-top-color:rgba(70,85,40,.25)}
html.theme-light .site-footer,html.theme-light .topbar,html.theme-light .contact-section{--gold:#80612c}
/* Kartlar fondan "qalxmış" kimi: yumşaq qat-qat kölgə, üstünə gələndə bir az yuxarı qalxır */
html.theme-light .category-card,html.theme-light .page-decking .collection-card,html.theme-light .page-parket .card,html.theme-light .page-laminat .card,html.theme-light .mc-card,html.theme-light .project-card,html.theme-light .pg-item,html.theme-light .pc-item{box-shadow:0 2px 4px rgba(60,42,20,.14),0 12px 24px rgba(60,42,20,.18),0 30px 60px rgba(60,42,20,.24);transition:transform .35s ease,box-shadow .35s ease}
html.theme-light .category-card:hover,html.theme-light .page-decking .collection-card:hover,html.theme-light .page-parket .card:hover,html.theme-light .page-laminat .card:hover,html.theme-light .mc-card:hover,html.theme-light .project-card:hover,html.theme-light .pg-item:hover,html.theme-light .pc-item:hover{transform:translateY(-8px);box-shadow:0 4px 8px rgba(60,42,20,.14),0 20px 36px rgba(60,42,20,.22),0 44px 80px rgba(60,42,20,.30)}
html.theme-light .category-card{border:4px solid #f3ede2;border-radius:14px}
/* Yuxarı slaydlar: qara kölgə əvəzinə ağ (krem) duman, yazılar tünd */
html.theme-light .hero{--cream:#1c2820;--muted:#3a4238;--gold:#8a6424;color:#1c2820}
html.theme-light .hero-shade{background:linear-gradient(90deg,rgba(247,242,234,.93) 0%,rgba(247,242,234,.78) 30%,rgba(247,242,234,.35) 58%,rgba(247,242,234,0) 82%)!important}
html.theme-light .page-mebel .shade,html.theme-light .mc-hshade,html.theme-light .page-spc .hero:after,html.theme-light .page-wall-panels .hero:after,html.theme-light .page-parket .hero:after,html.theme-light .page-laminat .hero:after{background:linear-gradient(90deg,rgba(247,242,234,.94) 0%,rgba(247,242,234,.80) 30%,rgba(247,242,234,.35) 58%,rgba(247,242,234,0) 82%)!important}
html.theme-light .page-decking .hero{background-image:linear-gradient(90deg,rgba(247,242,234,.94) 0%,rgba(247,242,234,.80) 30%,rgba(247,242,234,.35) 58%,rgba(247,242,234,0) 82%),url("https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1900&q=85")}
html.theme-light .hero h1,html.theme-light .hero h2,html.theme-light .hero .hero-title{color:#1c2820!important;text-shadow:none!important}
html.theme-light .hero p,html.theme-light .hero .hero-text,html.theme-light .hero .hero-desc{color:#2f3a2f!important;text-shadow:none!important}
html.theme-light .hero .kicker,html.theme-light .hero .eyebrow,html.theme-light .hero .hero-kicker,html.theme-light .hero .breadcrumb a{color:#8a6424!important}
html.theme-light .hero .btn:not(.primary):not(.gold){color:#1c2820!important;border-color:rgba(28,40,32,.55)!important;background:rgba(255,255,255,.35)!important}
html.theme-light .site-footer .social-icons a{color:#80612c;border-color:rgba(128,97,44,.55);background:rgba(255,255,255,.25)}
html.theme-light .site-footer .social-icons a:hover{background:#80612c;color:#fff}
html.theme-light section#projects{background:#ddd3c2;border-color:rgba(176,140,80,.45);box-shadow:0 24px 60px rgba(70,50,25,.22),0 6px 16px rgba(70,50,25,.10)}
html.theme-light section#projects:before{border-color:rgba(176,140,80,.16)}
html.theme-light .page-spc .about#melumat{background:#ddd3c2;border-color:rgba(176,140,80,.45);box-shadow:0 24px 60px rgba(70,50,25,.22),0 6px 16px rgba(70,50,25,.10)}
html.theme-light #siteHeader.scrolled header{background:rgba(244,238,228,.95);border-color:rgba(171,133,69,.4);box-shadow:0 10px 30px rgba(70,50,25,.18);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
html.theme-light #siteHeader.scrolled .subbar{background:rgba(238,230,216,.96);border-color:rgba(171,133,69,.35);box-shadow:0 8px 22px rgba(70,50,25,.14);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
html.theme-light .mc-fs{background:#f6f1e9}
html.theme-light .mc-fs img{background:#fff;mix-blend-mode:multiply}
html.theme-light .mc-fs-close,html.theme-light .mc-fs-arrow{background:rgba(255,255,255,.9);color:#5a4420;border-color:rgba(171,133,69,.6);box-shadow:0 4px 14px rgba(60,42,20,.15)}
html.theme-light .mc-fs-close:hover,html.theme-light .mc-fs-arrow:hover{background:#ab8545;color:#fff}
html.theme-light .mc-fs-count{background:rgba(255,255,255,.9);color:#5a4420}
html.theme-light #mainNav a:hover,html.theme-light #mainNav a.active{color:#8a6424}
html.theme-light .subbar{background:#eee6d8;border-bottom:1px solid rgba(171,133,69,.28)}
html.theme-light .subbar a{color:#2c3a2c}
html.theme-light .subbar a:hover,html.theme-light .subbar a.active{color:#8a6424}
html.theme-light .mc-card,html.theme-light .mc-main{isolation:isolate}
html.theme-light .mc-card,html.theme-light .mc-main,html.theme-light .qv-main{isolation:isolate}
html.theme-light .mc-card img,html.theme-light .mc-main img,html.theme-light .qv-main>img,html.theme-light .qv-thumbs img,html.theme-light .mc-thumbs img{background:#fff;mix-blend-mode:multiply}
html.theme-light .hp-tile{background:#f7f2e9;border:1px solid rgba(171,133,69,.55);box-shadow:0 0 0 5px #f3ede2,0 0 0 6px rgba(171,133,69,.25),0 14px 28px rgba(60,42,20,.22)}
html.theme-light .hp-tile.cutout{background:radial-gradient(circle at 50% 45%,#fffdf9 0,#f1e9db 85%)}
html.theme-light .hp-tile:hover{box-shadow:0 0 0 5px #f3ede2,0 0 0 6px rgba(171,133,69,.6),0 18px 34px rgba(60,42,20,.28)}
'''
open(sys.argv[2],'w').write(end_marker+'\n'+manual+'\n'.join(out)+'\n'+tail)
print(len(out),'rules')
