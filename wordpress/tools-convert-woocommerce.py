import csv, json, re, html, sys, collections
rows=list(csv.DictReader(open(sys.argv[1],encoding='utf-8-sig')))
def clean(t):
    t=t or ''
    t=t.replace('\\n','\n')
    t=re.sub(r'<li[^>]*>','\n',t); t=re.sub(r'<[^>]+>','',t); t=html.unescape(t).replace('\xa0',' ')
    fixes=[(r'\b[Iİ]nda?neziya\b','İndoneziya'),(r'\b[Iİ]ndoneziya\b','İndoneziya'),(r'\bindaneziya\b','İndoneziya'),(r'\bistehsali\b','istehsalı'),
           (r'ağacınan','ağacından'),(r'\bTİK\b','tik'),(r'\bTIK\b','tik'),(r'[Kk]ampazit','kompozit'),(r'Uzunuluq','Uzunluq'),(r'Dərinlik','Dərinlik')]
    for a,b in fixes: t=re.sub(a,b,t)
    t=re.sub(r'[ \t]+',' ',t)
    lines=[l.strip() for l in t.split('\n')]
    out=[];
    for l in lines:
        if l or (out and out[-1]): out.append(l)
    return '\n'.join(out).strip()
def title(n):
    n=n.strip()
    for a,b in [(r'[Kk]ampazit','Kompozit'),(r'\bTaple\b','Table'),(r'\bLaha?nia\b','Lahaina'),(r'\bLahina\b','Lahaina'),(r'\bCoffe\b','Coffee'),(r'\bHonolulo\b','Honolulu'),(r'^dekinq$','Dekinq')]:
        n=re.sub(a,b,n)
    w=[]
    for i,x in enumerate(n.split()):
        if x.isupper() and len(x)>5: x=x.capitalize()
        elif x[:1].islower() and not (i>0 and x.lower() in ('dekinq','decking','mebel','dəst','masa','skamya','stul','set')): x=x[:1].upper()+x[1:]
        elif i>0 and x.lower() in ('dekinq','mebel','dəst','masa','skamya','stul'): x=x.lower()
        w.append(x)
    return ' '.join(w)
def dims(t):
    d={}
    for key,pat in [('length',r'Uzunluq'),('width',r'(?:En|Eni)'),('height',r'Hündürlük')]:
        m=re.search(pat+r'\s*:?\s*(\d+(?:[.,]\d+)?)\s*(sm|cm)?\b',t)
        if m: d[key]=m.group(1).replace(',','.')
    return d
def cat(r,name):
    c=r['Kateqoriyalar']; n=name.lower()
    if 'Dekinq' in c:
        return 'decking/elite' if re.search(r'kompozit|kampazit|composite',n+r['Short description'].lower()) else 'decking/natural'
    if 'Bağ' in c or 'Çöl' in c: return 'mebel/bag-mebeli'
    if re.search(r'bed|yataq|drawer|chest|mirror|dresser',n) : return 'mebel/yataq-otagi'
    if re.search(r'desk',n): return 'mebel/ofis-mebeli'
    if re.search(r'pedestal|ladder|bookcase|display|mirror|lamp',n): return 'mebel/dekorativ-mebel'
    if re.search(r'stool|bar',n) and 'foot' not in n: return 'mebel/yemek-otagi'
    return 'mebel/qonaq-otagi'
def material(t,name):
    tl=(t+' '+name).lower()
    if 'mindy' in tl or 'mindi' in tl: return 'Mindi ağacı'
    if 'mahogany' in tl: return 'Mahogany ağacı'
    if re.search(r'\btik\b|teak',tl): return 'Tik ağacı'
    if 'bankirai' in tl: return 'Bankirai ağacı'
    if 'kumea' in tl: return 'Kumea ağacı'
    if 'kompozit' in tl or 'composite' in tl: return 'Kompozit (WPC)'
    return ''
def num(v):
    v=(v or '').strip()
    try: f=float(v)
    except: return ''
    return '' if f<=0 else (str(int(f)) if f==int(f) else str(f))
out=[]; skipped=[]
for r in rows:
    if r['Published']!='1': skipped.append(r['Name']); continue
    name=title(r['Name'])
    short=clean(r['Short description']); long=clean(r['Təsvir'])
    if long.lower() in ('montcada',) : long=''
    desc=short
    if long and long not in short: desc=(short+'\n\n'+long).strip() if short else long
    imgs=[]
    for u in [x.strip() for x in (r['Images'] or '').split(',') if x.strip()]:
        if u not in imgs: imgs.append(u)
    reg=num(r['Regular price']); sale=num(r['Sale price'])
    if not reg and sale: reg,sale=sale,''
    d=dims(desc)
    out.append(dict(old_id=int(r['ID']),old_slug=re.sub(r'[^a-z0-9]+','-',r['Name'].lower()).strip('-'),
        name=name,desc=desc,material=material(desc,name),category=cat(r,name),price=reg,sale_price=sale,
        images=imgs,**d))
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
print(len(out),'products; skipped drafts:',skipped)
print(collections.Counter(p['category'] for p in out))
print('no price:',sum(1 for p in out if not p['price']),' imgs total:',len({u for p in out for u in p['images']}))
for p in out: print(p['category'][:18].ljust(18),p['name'][:30].ljust(30),p['price'].rjust(5),p['sale_price'].rjust(5),len(p['images']),p['material'][:12],p.get('length',''),p.get('width',''),p.get('height',''))
