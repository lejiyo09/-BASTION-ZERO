# 의뢰 2·3·4 원문(main_source.md) → js/storydata.js  (글은 한 글자도 바꾸지 않는다)
import json, re, os
D = os.path.dirname(os.path.abspath(__file__)); t = open(D + '/main_source.md', encoding='utf-8').read()
a, b, c = t.index('의뢰 2.'), t.index('의뢰 3.'), t.index('의뢰 4.')
WHO = {'LUMEN': 'lumen', '해린': 'harin', '서진': 'seojin', '이벨': 'ivel', '태오': 'taeo', '지휘관': 'cmd', 'ORPHEUS': 'orpheus'}
talk, doc, cur = {}, {}, None
for ln in t[a:b].split('\n')[1:]:
    ln = ln.strip()
    if not ln: continue
    if ln.startswith('추가:'): break
    if re.fullmatch(r'[a-z0-9_]+', ln): cur = ln; talk[cur] = []; continue
    k, v = [x.strip() for x in ln.split('|', 1)]
    if k.startswith('기록:'): doc[cur] = {'t': k[3:].strip(), 'b': v}
    else: talk[cur].append([WHO[k], v])
epi, cur = {}, None
for ln in t[b:c].split('\n')[1:]:
    ln = ln.strip()
    if not ln: continue
    if re.fullmatch(r'[A-Za-z_]+', ln) and ln != 'LUMEN': cur = ln; continue
    epi[cur] = ln.split('|', 1)[1].strip() if ln.startswith('LUMEN |') else ln
tr, cur = {}, None
for ln in t[c:].split('\n')[1:]:
    ln = ln.strip()
    if not ln: continue
    if ln.startswith('*'): tr[cur].append(ln[1:].strip())
    else: cur = ln; tr[cur] = []
assert len(talk) == 11 and len(epi) == 18 and len(tr) == 16 and all(len(v) == 4 for v in tr.values()), (len(talk), len(epi), len(tr))
J = lambda o: json.dumps(o, ensure_ascii=False, indent=1)
open(D + '/../../js/storydata.js', 'w', encoding='utf-8').write("'use strict';\n// 본편 대화 · 결말 후일담 · 지역 흔적 — tools/story/build_main.py 가 main_source.md 에서 만든다 (직접 고치지 말 것)\nconst MAIN_TALK = " + J(talk) + ";\nconst MAIN_DOC = " + J(doc) + ";\nconst EPILOGUE = " + J(epi) + ";\nconst TRACES = " + J(tr) + ";\n")
print(list(talk), list(doc), list(epi), list(tr))
