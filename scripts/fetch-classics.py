"""КЛАССИКА ИЗ ОБЩЕСТВЕННОГО ДОСТОЯНИЯ (src/audio/classics.js, music/CLASSICS.md). Запускается в GitHub Actions
(.github/workflows/classics.yml): Wikimedia Commons ограничивает адреса облачных серверов, а у раннера свой адрес.

Для каждой записи из music/classics-pick.json — точное имя файла на Commons (file) или поиск (search + слова, которые
должны быть в названии все — must, или хоть одно — must_any). Берётся только запись, у которой и музыка, и исполнение — общественное достояние: на странице
файла — шаблон, по которому исполнитель сам отдал запись всем (PD-author, PD-self, cc-zero, Cc-pd; так у записей Musopen).
Старые записи с пометкой «Public domain» по сроку (PD-US, PD-old, European Archive) — мимо: свободны не во всех странах.
С --check — только напечатать шаблоны лицензии и исполнителя со страниц уже взятых записей (music/CLASSICS.md).

Подошла — скачивается оригинал, перекодируется в public/music/<track>.mp3 (128 кбит/с, громкость −16 LUFS, длиннее
8 минут — с плавным затуханием на 8-й), в src/audio/classics.js у записи ставится ready: true, в music/CLASSICS.md — строка с
источником, лицензией и исполнителем. Без зависимостей: Python 3 и ffmpeg."""
import json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

API = 'https://commons.wikimedia.org/w/api.php'
UA = {'User-Agent': 'PDClassicsFetch/1.0 (GitHub Actions; low-volume, public-domain recordings only)'}
AUDIO = ('.flac', '.ogg', '.oga', '.opus', '.wav', '.mp3')
MAX_SECONDS = 8 * 60
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def get(url, binary=False):
    for k in range(6):
        try:
            time.sleep(2)
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                return r.read() if binary else json.load(r)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503):
                raise
            time.sleep(20 * (k + 1))
    raise RuntimeError(f'Commons отвечает «слишком много запросов»: {url[:80]}')


def api(**params):
    return get(API + '?' + urllib.parse.urlencode({**params, 'format': 'json'}))


def strip(h):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', h or '')).strip()


def infos(titles):
    d = api(action='query', titles='|'.join(titles), prop='imageinfo|revisions', iiprop='url|size|extmetadata', rvprop='content', rvslots='main')
    out = {}
    for p in d['query']['pages'].values():
        ii = (p.get('imageinfo') or [{}])[0]
        em = ii.get('extmetadata', {})
        wiki = (p.get('revisions') or [{}])[0].get('slots', {}).get('main', {}).get('*', '')
        out[p['title']] = {'url': ii.get('url'), 'license': strip(em.get('LicenseShortName', {}).get('value')),
                           'artist': strip(em.get('Artist', {}).get('value'))[:160], 'credit': strip(em.get('Credit', {}).get('value'))[:160],
                           'desc': strip(em.get('ImageDescription', {}).get('value'))[:300], 'wiki': wiki}
    return out


# права на САМУ запись: исполнитель отдал её всем — {{PD-author}}, {{PD-self}}, {{cc-zero}}, {{Cc-pd}} (в том числе внутри
# {{self|…}} и {{Copyright information|recording=…}}). «Public domain» без такого шаблона (PD-US, PD-old, PDMark) — мимо:
# так помечают старые записи, свободные по сроку прав не во всех странах.
RELEASED = re.compile(r'\{\{\s*(PD-author|PD-self|cc-zero|cc0|cc-pd)\b|\{\{\s*self\s*\|[^}]*\b(cc-zero|cc0|pd-self)\b', re.I)


def free(title, i):
    lic = i['license'].lower()
    if not (lic.startswith('public domain') or lic.startswith('cc0')):
        return False
    text = f"{title} {i['artist']} {i['credit']} {i['desc']} {i['wiki']}".lower()
    # European Archive — оцифровки старых пластинок: свободны по сроку прав на запись в Европе, но не везде
    if 'european archive' in text or re.search(r'\{\{\s*pd-us\b', i['wiki'], re.I) and not RELEASED.search(i['wiki']):
        return False
    return bool(RELEASED.search(i['wiki']))


def pick_file(it):
    if it.get('file'):
        i = infos([it['file']]).get(it['file'])
        if i and i['url'] and free(it['file'], i):
            return it['file'], i
        if not it.get('search'):
            return None, i
    queries = it['search'] if isinstance(it['search'], list) else [it['search']]
    must = [w.lower() for w in it.get('must', [])]
    titles = []
    for q in queries:
        d = api(action='query', list='search', srsearch=q, srnamespace=6, srlimit=20)
        titles += [x['title'] for x in d['query']['search'] if x['title'].lower().endswith(AUDIO) and x['title'] not in titles]
    anyw = [w.lower() for w in it.get('must_any', [])]
    titles = [t for t in titles if all(w in t.lower() for w in must) and (not anyw or any(w in t.lower() for w in anyw))][:40]
    if not titles:
        return None, None
    found = infos(titles)
    for t in titles:
        i = found.get(t)
        if i and i['url'] and free(t, i):
            return t, i
    return None, None


def encode(src, out):
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip() or 0)
    af = 'loudnorm=I=-16:TP=-1.5:LRA=18'
    cut = []
    if dur > MAX_SECONDS:
        cut = ['-t', str(MAX_SECONDS)]
        af = f'afade=t=out:st={MAX_SECONDS - 6}:d=6,{af}'
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, *cut, '-af', af, '-ar', '44100', '-ac', '2',
                    '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', out], check=True)
    return min(dur, MAX_SECONDS)


def check(md):
    """--check: что написано на страницах уже взятых записей — шаблоны лицензии и исполнитель (в журнал, без коммита)."""
    titles = [urllib.parse.unquote(m).replace('_', ' ') for m in re.findall(r'commons\.wikimedia\.org/wiki/(File:[^ |]+)', md)]
    for k in range(0, len(titles), 20):
        d = api(action='query', titles='|'.join(titles[k:k + 20]), prop='revisions', rvprop='content', rvslots='main')
        for p in d['query']['pages'].values():
            text = ((p.get('revisions') or [{}])[0].get('slots', {}).get('main', {}).get('*', ''))
            keep = [l.strip()[:300] for l in text.split('\n') if re.search(r'\{\{\s*(PD|CC|Cc-|cc-|self|Musopen|LicenseReview)|perform|musopen|european archive|source\s*=|author\s*=|artist\s*=', l, re.I)]
            ok = bool(RELEASED.search(text)) and 'european archive' not in text.lower()
            print(f"== {'ЗАПИСЬ СВОБОДНА' if ok else 'НЕТ ШАБЛОНА ОТКАЗА ОТ ПРАВ НА ЗАПИСЬ'}: {p['title']}")
            for l in keep[:14]:
                print('   ', l)


def main():
    if '--check' in sys.argv:
        check(open(os.path.join(ROOT, 'music/CLASSICS.md')).read())
        return
    pick = json.load(open(os.path.join(ROOT, 'music/classics-pick.json')))
    js_path = os.path.join(ROOT, 'src/audio/classics.js')
    md_path = os.path.join(ROOT, 'music/CLASSICS.md')
    js = open(js_path).read()
    md = open(md_path).read()
    rows = {}
    for it in pick:
        out = os.path.join(ROOT, 'public/music', f"{it['track']}.mp3")
        if os.path.exists(out) and re.search(r"\{ track: '" + re.escape(it['track']) + r"', ready: true", js):
            print(f"HAVE {it['track']}")
            continue
        try:
            title, info = pick_file(it)
        except Exception as e:  # noqa: BLE001 — одна запись не мешает остальным
            print(f"SKIP {it['track']}: {e}")
            continue
        if not title:
            print(f"SKIP {it['track']}: нет записи в общественном достоянии ({(info or {}).get('license', 'не найдена')})")
            continue
        try:
            raw = get(info['url'], binary=True)
        except Exception as e:  # noqa: BLE001
            print(f"SKIP {it['track']}: не скачалось ({e})")
            continue
        with tempfile.NamedTemporaryFile(suffix=os.path.splitext(info['url'])[1], delete=False) as f:
            f.write(raw)
            tmp = f.name
        try:
            secs = encode(tmp, out)
        finally:
            os.unlink(tmp)
        page = 'https://commons.wikimedia.org/wiki/' + urllib.parse.quote(title.replace(' ', '_'), safe=':/()_,.-\'')
        who = info['artist'] or info['credit'] or 'Musopen'
        rows[it['track']] = f"| `{it['track']}.mp3` | {it['title']} | {page} | {info['license']} | {who.replace('|', '/')} |"
        js = re.sub(r"(\{ track: '" + re.escape(it['track']) + r"', ready: )false", r'\1true', js)
        print(f"OK {it['track']}: {title} — {info['license']}, {round(secs)} с, {round(os.path.getsize(out) / 1e6, 1)} МБ")
    # строки источников: новые записи — в таблицу (прежние строки тех же файлов — заменить)
    lines = md.rstrip('\n').split('\n')
    lines = [l for l in lines if not any(l.startswith(f'| `{t}.mp3`') for t in rows)]
    lines += list(rows.values())
    open(md_path, 'w').write('\n'.join(lines) + '\n')
    open(js_path, 'w').write(js)
    print(f'готово: {len(rows)} из {len(pick)}')


main()
