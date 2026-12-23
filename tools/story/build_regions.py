#!/usr/bin/env python3
"""regions_source.md (지역 이야기 원문) -> js/regiondata.js. 글은 한 글자도 바꾸지 않는다."""
import re, json, os
R = os.path.dirname(os.path.abspath(__file__))
WHO = {'LUMEN': 'lumen', '해린': 'harin', '이벨': 'ivel', '잔불 연합': 'ember', 'ORPHEUS': 'orpheus'}
REW = {'지역 군락 약화': 'calm', '근처 도시 치안 상승': 'sec', '주민 1명 합류': 'join', '주변 지도 공개': 'map', '고철': 'scrap', '합금': 'alloy', '공명 결정': 'crystal', '생체 시료': 'bio', '고대 부품': 'parts'}
t = re.sub(r'<!--.*?-->', '', open(R + '/regions_source.md', encoding='utf-8').read(), flags=re.S)
out = {}
sp = lambda s: [x.strip() for x in s.split(' | ')]
for blk in re.split(r'^## ', t, flags=re.M)[1:]:
    L = [x.strip() for x in blk.split('\n') if x.strip()]
    d = {'arr': []}; mode = None; rid = L[0]
    for x in L[1:]:
        k, _, v = x.partition(':'); v = v.strip()
        if k == '제목': d['title'] = v
        elif k == '도착 무전': mode = 'arr'
        elif k == '장면1 기록': d['rec'] = dict(zip('tb', sp(v))); mode = None
        elif k == '장면2 현장':
            a = sp(v); assert len(a) == 4 and a[2].startswith('기록:'), a
            d['site'] = {'name': a[0], 'todo': a[1], 't': a[2][3:].strip(), 'b': a[3]}
        elif k == '장면3 인물': d['man'] = {'who': v, 'say': []}; mode = 'man'
        elif k in ('선택A', '선택B'):
            a = sp(v); assert len(a) == 5, a
            d[k[-1]] = {'btn': a[0], 'desc': a[1], 'who': WHO[a[2]], 'say': a[3], 'rew': REW[a[4]]}; mode = None
        elif k == '지역 특전': mode = None
        elif k == '일지 마무리A': d['endA'] = v
        elif k == '일지 마무리B': d['endB'] = v
        elif mode == 'arr': a = sp(x); d['arr'].append([WHO[a[0]], a[1]])
        elif mode == 'man': a = sp(x); d['man']['sp'] = a[0]; d['man']['say'].append(a[1])
        else: raise SystemExit('모르는 줄: ' + x)
    for k in ('title', 'rec', 'site', 'man', 'A', 'B', 'endA', 'endB'): assert k in d, (rid, k)
    out[rid] = d
assert len(out) == 16, len(out)
js = "'use strict';\n// tools/story/build_regions.py 가 만든 파일 — 글은 tools/story/regions_source.md 에서 고친다\nconst REG_STORY = {\n" + ''.join(f'  {k}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in out.items()) + '};\n'
open(R + '/../../js/regiondata.js', 'w', encoding='utf-8').write(js); print(len(out), len(js))
