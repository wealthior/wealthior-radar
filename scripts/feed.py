"""Generate a static public feed. All network I/O is read-only. No X credentials."""
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlsplit, urlencode
import json
import re
import subprocess
import time

ROOT=Path(__file__).resolve().parents[1]
OUTPUT=ROOT/'public/feed.json'
TOPICS=['ai-agents','llm','developer-tools','react','self-hosted','automation']
D=86400

def api(query, **variables):
    body=json.dumps(dict(query=query,variables=variables))
    result=subprocess.run(['gh','api','graphql','--input','-'],text=True,input=body,capture_output=True,timeout=80)
    if result.returncode and not result.stdout.startswith('{'):raise RuntimeError('GitHub query failed. Check gh login and rate limit.')
    r=json.loads(result.stdout)
    if r.get('errors') and not all(e.get('type')=='NOT_FOUND' for e in r['errors']):raise RuntimeError('Incomplete GitHub response: '+r['errors'][0]['message'][:150])
    return r['data']

def discover(now):
    # Two streams per topic. New candidates need two actual readings to enter a growth ranking.
    day=datetime.fromtimestamp(now,timezone.utc).date()
    queries=[]
    for i,tag in enumerate(TOPICS):
        for k,window,stars in [('small',45,'25..900'),('new',14,'>=100')]:
            q=f'topic:{tag} created:{day-timedelta(days=window)}..{day-timedelta(days=2)} stars:{stars} archived:false fork:false sort:stars-desc'
            queries.append(f'{k}{i}: search(query:"{q}",type: REPOSITORY,first:4) {{nodes {{... on Repository {{id databaseId nameWithOwner}}}}}}')
    found={}
    for key,items in api('query {'+' '.join(queries)+'}').items():
        for r in items['nodes']:
            if not r or not r.get('databaseId'):continue
            p=found.setdefault(r['id'],dict(nid=r['id'],uid=r['databaseId'],name=r['nameWithOwner'],tags=[],history=[]))
            p['tags'].append(TOPICS[int(key[-1])])
    return found

def story_repo(url):
    try:
        u=urlsplit(url)
        if u.scheme not in ('https','http') or u.hostname not in ('github.com','www.github.com'):return ''
        parts=u.path.strip('/').split('/')
        if len(parts)<2:return ''
        return (parts[0]+'/'+parts[1].removesuffix('.git')).lower()
    except (ValueError,TypeError):return ''

def hn(now):
    url='https://hn.algolia.com/api/v1/search_by_date?'+urlencode(dict(tags='story',query='github.com',restrictSearchableAttributes='url',hitsPerPage=1000,numericFilters='created_at_i>'+str(now-7*D)))
    result=subprocess.run(['curl','-qfsS','--max-time','25',url],capture_output=True,check=True)
    stories={}
    for item in json.loads(result.stdout)['hits']:
        key=story_repo(item.get('url') or '')
        if not key or not str(item['objectID']).isdigit():continue
        stories.setdefault(key,[]).append({'id':str(item['objectID']),'points':item.get('points') or 0,'comments':item.get('num_comments') or 0,'time':item['created_at_i']})
    return stories

def observe(history,now,stars,forks):
    assert type(stars) is int and type(forks) is int and min(stars,forks)>=0
    if history and now<=history[-1][0]:raise ValueError('Clock is behind latest observation')
    # Retain 35 days at full resolution. Do not make up missing observations.
    return [h for h in history if now-h[0] < 35*D]+[[now,stars,forks]]

def collect():
    now=int(time.time())
    old=json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    seed=json.loads((ROOT/'data/seed.json').read_text())
    original={p['nid'] for p in seed}
    by_id={p['nid']:p for p in seed}
    for p in old.get('rows',[]):
        if p['nid'] in original or now-p['history'][0][0] < 34*D:
            by_id[p['nid']]=p
    if 'discovery' not in old or now-old['discovery']>=23*3600:
        try:
            for nid,p in discover(now).items():
                by_id.setdefault(nid,p)
            old['discovery']=now
        except Exception as err:print('No new candidates:',type(err).__name__)
    # Keep the original study and rotate in newer, smaller projects.
    ids=sorted(by_id,key=lambda n:(n not in original,-(by_id[n]['history'] or [[now]])[0][0],n))[:240]
    readings={}
    for j in range(0,len(ids),60):
        nodes=api('''query($ids:[ID!]!) {nodes(ids:$ids){... on Repository {
            id databaseId nameWithOwner description createdAt pushedAt isFork isArchived
            stargazerCount forkCount primaryLanguage{name} owner{avatarUrl(size:80)}
            licenseInfo{spdxId} latestRelease {tagName publishedAt}
        }}}''',ids=ids[j:j+60])['nodes']
        for repo in nodes:
            if repo and repo.get('id') and not repo['isFork'] and not repo['isArchived']:
                readings[repo['id']]=repo
    if len(readings)<len(ids)*.85:raise ValueError('Incomplete result. Keeping the last good feed.')
    stamp=int(time.time())
    try:stories=hn(stamp);hn_at=stamp
    except Exception:
        stories={p['name'].lower():p.get('hn',[]) for p in old.get('rows',[])}
        hn_at=old.get('hnAt')
        print('HN offline, keeping timestamped results.')
    rows=[]
    for nid,r in readings.items():
        before=by_id[nid]
        if before['uid']!=r['databaseId']:raise ValueError('Different ID')
        name=r['nameWithOwner']
        if not re.fullmatch(r'[a-zA-Z0-9-]+/[a-zA-Z0-9._-]+',name):continue
        rows.append(dict(nid=nid,uid=before['uid'],name=name,seed=nid in original,
            tags=list(dict.fromkeys(before['tags'])),language=(r['primaryLanguage'] or {}).get('name',''),
            avatar=int(re.search(r'/u/([0-9]+)',r['owner']['avatarUrl']).group(1)) if '/u/' in r['owner']['avatarUrl'] else 0,created=r['createdAt'][:10],pushed=(r['pushedAt'] or '')[:10],
            license=(r['licenseInfo'] or {}).get('spdxId',''),release=r['latestRelease'],
            description=(r['description'] or '')[:260],
            history=observe(before['history'],stamp,r['stargazerCount'],r['forkCount']),
            hn=stories.get(name.lower(),[])))
    out=dict(version=3,stamp=stamp,discovery=old.get('discovery',0),hnAt=hn_at,rows=sorted(rows,key=lambda r:r['uid']))
    tmp=OUTPUT.with_suffix('.tmp')
    tmp.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
    tmp.replace(OUTPUT)
    print(len(rows),'projects,',sum(len(p['history'])>=2 for p in rows),'with history,',sum(bool(p['hn']) for p in rows),'on HN')

if __name__=='__main__':collect()
