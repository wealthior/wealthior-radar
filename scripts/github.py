"""Optional local GitHub search snapshot for Wealthior Radar. Python 3.10+."""
import datetime as dt
import json
import getpass
import warnings
import re
import sys
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError


class SameHost(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def request(path, starred=False, token=None):
    headers = {
        'Accept': 'application/vnd.github.star+json' if starred else 'application/vnd.github+json',
        'User-Agent': 'Wealthior-Radar/1.0',
    }
    if token:
        headers['Authorization'] = 'Bearer ' + token
    req = Request('https://api.github.com/' + path, headers=headers)
    with build_opener(SameHost()).open(req, timeout=30) as response:
        return json.load(response)


def search(query, today, get=request):
    if not re.fullmatch(r'[\w .+#/-]{1,80}', query) or not query.strip():
        raise ValueError('Einfaches Stichwort eingeben.')
    end = today - dt.timedelta(days=1)
    start = today - dt.timedelta(days=112)
    params = urlencode(dict(q=f'{query} created:{start}..{end} archived:false fork:false stars:1..300',
                            sort='stars', order='desc', per_page=12))
    data = get('search/repositories?' + params)
    projects = []
    for item in data['items'][:12]:
        name, n = item['full_name'], item['stargazers_count']
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}', name):
            continue
        if name.split('/')[-1] in ('.','..') or not 1 <= n <= 300:
            continue
        print(name, n)
        records, series = [], [0]*112
        for page in range(1, (n + 99) // 100 + 1):
            records.extend(get(f'repos/{name}/stargazers?per_page=100&page={page}', True))
        if len(records) != n or len({s['user']['id'] for s in records}) != n:
            continue
        for r in records:
            day = dt.datetime.fromisoformat(r['starred_at'].replace('Z','+00:00'))
            index = (day.astimezone(dt.timezone.utc).date() - start).days
            if 0 <= index < 112:
                series[index] += 1
        if sum(series):
            projects.append(dict(id=name, gh=series))
    if not projects:
        raise ValueError('Keine vollständigen Projekte gefunden. Suchbegriff ändern.')
    return dict(kind='github', start=start.isoformat(), query=query, rows=projects)


if __name__ == '__main__':
    try:
        token = None
        if '--auth' in sys.argv:
            if not sys.stdin.isatty():sys.exit('Nur im Terminal ausführen.')
            with warnings.catch_warnings():
                warnings.simplefilter('error', getpass.GetPassWarning)
                token = getpass.getpass('Optionaler GitHub-Token für öffentliche Leserechte > ').strip()
            if not re.fullmatch('[A-Za-z0-9_]+',token):sys.exit('Token prüfen.')
        term = ' '.join(arg for arg in sys.argv[1:] if arg != '--auth') or input('GitHub-Suchbegriff eingeben > ').strip()
        now = dt.datetime.now(dt.timezone.utc)
        result = search(term, now.date(), lambda path,star=False: request(path, star, token))
        path = Path(__file__).resolve().with_name('Radar-GitHub-'+now.strftime('%Y%m%d-%H%M%S')+'.json')
        with path.open('x', encoding='utf-8') as f:
            json.dump(result, f, ensure_ascii=False)
        print('Im Radar unter Datenquellen > GitHub-JSON laden öffnen:', path)
    except getpass.GetPassWarning:
        sys.exit('Verdeckte Eingabe nicht verfügbar.')
    except HTTPError as err:
        sys.exit(f'GitHub HTTP {err.code}. Zugriff oder Abfragelimit prüfen.')
    except (URLError, OSError, ValueError, KeyError) as err:
        sys.exit(f'Abruf gestoppt. {err}')
