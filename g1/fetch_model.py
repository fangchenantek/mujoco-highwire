"""Fetch only the files referenced by Unitree's pinned 29-axis G1 model."""
import hashlib, json, time, urllib.request, xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
REV='247d4bb35c692b82bd83e39a9ef710d6747c9c53'
ROOT=Path(__file__).resolve().parent/'unitree'
BASE=f'https://raw.githubusercontent.com/unitreerobotics/unitree_ros/{REV}/'
XML='g1_29dof_rev_1_0.xml'
def get(path):
    out=ROOT/path
    out.parent.mkdir(parents=True,exist_ok=True)
    if not out.exists():
        url=BASE+('' if path=='LICENSE' else 'robots/g1_description/')+path
        for i in range(4):
            try:
                data=urllib.request.urlopen(url,timeout=45).read()
                assert len(data)>256 and not data.startswith(b'<!DOCTYPE')
                out.write_bytes(data)
                break
            except Exception:
                if i==3: raise
                time.sleep(1+i)
    return path,hashlib.sha256(out.read_bytes()).hexdigest()
if __name__=='__main__':
    get(XML)
    files=['LICENSE',XML]+['meshes/'+n.get('file') for n in ET.parse(ROOT/XML).findall('asset/mesh')]
    with ThreadPoolExecutor(8) as pool:
        hashes=dict(pool.map(get,files))
    manifest=ROOT.parent/'sources.json'
    if manifest.exists():
        assert json.loads(manifest.read_text())==hashes, 'model checksum mismatch'
    else: manifest.write_text(json.dumps(hashes,indent=2)+'\n')
    print(REV,len(files),sum((ROOT/p).stat().st_size for p in hashes))
