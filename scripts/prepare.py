"""Build the pinned 112-day archive. No network access."""
from pathlib import Path
from hashlib import sha256
import json

ROOT = Path(__file__).resolve().parents[1]
raw = (ROOT/'data/github.tsv').read_bytes()
assert sha256(raw).hexdigest() == '7922a076467590a569cc2b063632cd542549dade3991600684f59deee44326fb'
rows = raw.decode().splitlines()
# Editorial tags for the versioned archive. Projects can have multiple tags.
topics = {
 'agents': [5,9,10,17,21,26,34,35,36,37,46,47,72,84,87,89,90],
 'models': [3,6,11,18,20,22,23,26,28,35,38,40,45,48,52,63,66,67,69,70,75,77,80,81,92,93,94,95,97],
 'tools': [7,8,9,10,13,15,20,24,27,28,30,33,41,43,44,46,47,49,50,51,53,54,55,61,71,76,78,82,83,86,87,88,91,94,98,99,100],
 'web': [8,9,14,16,19,27,39,57,58,61,64,65,67,68,73,74,75,79,91,100],
 'infra': [1,2,4,8,17,24,25,29,33,43,44,54,55,59,62,70,78,79,85,96],
 'media': [6,7,11,16,23,31,45,52,56,57,58,60,68,70,74,77,92,95,97],
 'more': [12,15,18,31,32,34,40,41,42,49,51,60,65,73,76,83,90]
}
terms = {
 'deepseek-ai/DeepSeek-R1':'llm local ai reasoning china',
 'huggingface/smolagents':'python hugging face autonomous agents',
 'browser-use/web-ui':'browser automation playwright web agent',
 'bytedance/UI-TARS-desktop':'automation computer use ai agent gui',
 'bytedance/UI-TARS':'automation computer use vision',
 'RooVetGit/Roo-Code':'ai coding vscode ide assistant',
 'ggml-org/llama.vim':'ai coding local llm vim',
 'grapeot/devin.cursorrules':'ai coding cursor prompt',
 'fosrl/pangolin':'network tunnel reverse proxy self hosted',
 'zaidmukaddam/scira':'ai search engine',
 'CherryHQ/cherry-studio':'ai desktop llm client',
 'Tencent/Hunyuan3D-2':'3d generation ai model',
 'DavidHDev/react-bits':'react animation frontend components',
 'PriorLabs/TabPFN':'tabular machine learning',
 'FellouAI/eko':'automation agent browser',
 'StructuredLabs/preswald':'python analytics data visualization',
 'nautechsystems/nautilus_trader':'finance trading python rust',
 'lightpanda-io/browser':'headless browser automation',
 'langchain-ai/executive-ai-assistant':'automation email',
 'langchain-ai/social-media-agent':'automation social media',
 'emcie-co/parlant':'conversational ai',
 'ubicloud/ubicloud':'cloud compute platform',
 'NVIDIA/nv-ingest':'rag retrieval data',
 'liriliri/aya':'android adb desktop',
 'thewh1teagle/kokoro-onnx':'speech ai tts',
 'remsky/Kokoro-FastAPI':'python text to speech ai tts',
 'readest/readest':'ebook reader',
 'benbusby/whoogle-search':'self hosted search'
}
projects=[]
for i,line in enumerate(rows,1):
    name,*values=line.split('\t')
    stars=list(map(int,values))
    tags=[tag for tag,indices in topics.items() if i in indices]
    assert len(stars)==112 and min(stars)>=0
    projects.append(dict(id=name, gh=stars, tags=tags or ['more'], terms=terms.get(name,'')))
assert len(set(p['id'] for p in projects))==100
assert sum(sum(p['gh']) for p in projects)==346223
out=dict(kind='archive',start='2025-01-27',rows=projects)
(ROOT/'public/classic/archive.js').write_text('const ARCHIVE='+json.dumps(out,separators=(',',':'))+';\n')

scripts = {k:(ROOT/'scripts'/f).read_text() for k,f in [('X_SCRIPT','collector.py.in'),('GITHUB_SCRIPT','github.py')]}
(ROOT/'public/classic/collector.js').write_text(''.join(f'const {k}='+json.dumps(s)+';\n' for k,s in scripts.items()))

meta = json.loads((ROOT/'data/github-meta.json').read_text())
keys = ['full_name','created_at','language','forks_count','stargazers_count']
assert len(meta)==12
with (ROOT/'public/classic/archive.js').open('a') as f:
    f.write('const RECENT='+json.dumps([{k:p[k] for k in keys} for p in meta],separators=(',',':'))+';\n')
