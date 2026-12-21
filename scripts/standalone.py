"""Package an offline edition with embedded fonts, data and Python templates."""
from pathlib import Path
from base64 import b64encode
import re
import sys

dist = Path(__file__).resolve().parents[1] / "public/classic"
styles = (dist/'theme.css').read_text()
for font in (dist/'fonts').glob('*.woff'):
    styles=styles.replace("fonts/"+font.name, 'data:font/woff;base64,'+b64encode(font.read_bytes()).decode())
for license in sorted((dist/'fonts').glob('*OFL.txt')):
    styles+='\n/* '+license.name+'\n'+license.read_text().replace("*/","* /")+' */'
page=(dist/'index.html').read_text()
page=re.sub(r'<link rel="stylesheet" href="theme.css"\s*/?>',lambda m:'<style>'+styles+'</style>',page)
def inline(m):
    source=(dist/m.group(1)).read_text()
    assert '</script' not in source.lower()
    return '<script>'+source+'</script>'
page=re.sub(r'<script src="([a-z]+\.js)"></script>',inline,page)
assert '<script src' not in page and 'href="theme.css"' not in page and 'url(fonts/' not in page
Path(sys.argv[1]).write_text(page)
