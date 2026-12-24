// BASTION ZERO 서비스 워커 — 오프라인 실행용 캐시
// 배포할 때마다 VERSION 을 올리면 새 파일로 교체된다 (저장 데이터는 localStorage 라 영향 없음)
const VERSION = 'bz-2026-12-24d5';
importScripts('./js/spritedata.js', './js/sounddata.js'); // 구운 그림 목록 (SPRITE_META)
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  './js/data.js', './js/util.js', './js/atlas.js', './js/nav.js', './js/projcol.js', './js/art.js', './js/art2.js', './js/art3.js', './js/human.js', './js/spritedata.js', './js/sprart.js',
  './js/world.js', './js/openworld.js', './js/ground.js', './js/story.js', './js/regiondata.js', './js/cine.js', './js/cine_regions.js', './js/storydata.js', './js/cine_main.js', './js/regions.js', './js/cine_scenes.js', './js/mainstory.js', './js/regart.js', './js/colony.js', './js/entities.js', './js/industry.js', './js/items.js', './js/balance.js', './js/magicout.js', './js/equip.js', './js/loot.js', './js/craft.js', './js/lab.js', './js/research2.js', './js/firearms.js', './js/turrets2.js', './js/art4.js', './js/armory.js', './js/invui.js', './js/tutor.js',
  './js/command.js', './js/merchant.js', './js/dungeon.js', './js/dungeon2.js', './js/bldgart.js', './js/interior.js', './js/underpass.js', './js/worldui.js', './js/foes.js', './js/foes2.js', './js/bosses2.js', './js/threat2.js', './js/queen.js', './js/bases.js', './js/recruit.js', './js/tcmd.js', './js/beacons.js', './js/pace.js', './js/foescale.js', './js/wevents.js', './js/links.js', './js/civ.js', './js/railart.js', './js/landuse.js', './js/cabin.js', './js/cabplay.js', './js/bastion.js', './js/deepsea.js', './js/deepart.js', './js/arcs.js', './js/arcboss.js', './js/facilities.js', './js/prologue.js', './js/terrain.js', './js/ui.js', './js/sounddata.js', './js/musicdata.js', './js/sound.js', './js/main.js', './js/admin.js',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE).then(() => Promise.allSettled([...Object.keys(SPRITE_META).map(k => `./img/s/${k}.webp`), './snd/sfx.mp3', ...AMBIENT_LIST.map(k => `./snd/a_${k}.mp3`)].map(f => c.add(f)) /* 음악은 처음 들을 때 받는다 */))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'bz-fonts').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 웹 글꼴: 한 번 받으면 캐시에서
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('bz-fonts').then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit))));
    return;
  }
  if (url.origin !== location.origin) return;
  // 게임 파일: 네트워크 우선(최신 배포 반영), 오프라인이면 캐시
  e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
