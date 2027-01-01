"""Build the portable archive from versioned inputs. No saves, settings or generated test files."""
from pathlib import Path
import subprocess, zipfile, os, tempfile
os.chdir(Path(__file__).resolve().parent)
subprocess.run(['node','build.cjs'],check=True)
archive=Path('BranchWars-Core-IIII.zip')
names=set(filter(None,subprocess.check_output(['git','ls-files','-z','.']).decode().split('\0')))
names.discard(archive.name)
assert {'BranchWars-Core-IIII.html','README.md','src/core.js'} <= names
with tempfile.TemporaryDirectory(dir='.') as temp:
    target=Path(temp)/archive.name
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        for item in sorted(names):
            if Path(item).is_file():
                info=zipfile.ZipInfo(item, (2027,1,1,0,0,0))
                z.writestr(info,Path(item).read_bytes(),zipfile.ZIP_DEFLATED,compresslevel=5)
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        assert all(z.read(item)==Path(item).read_bytes() for item in names)
        print(len(names),'files verified')
    target.replace(archive)
