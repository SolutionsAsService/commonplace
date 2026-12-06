"""Turns the raw screenshots from tools/site-shots.cjs into the website's images: python3 tools/site-images.py [rawdir] [outdir]
Full-width WebP at 1440 px, 720 px thumbnails, and a 1200x630 JPEG for link previews."""
import sys, os
from PIL import Image
raw = sys.argv[1] if len(sys.argv) > 1 else 'site-raw'
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join('..', 'site', 'img')
os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(raw)):
    if not f.endswith('.png'): continue
    name = f[:-4]; im = Image.open(os.path.join(raw, f)).convert('RGB')
    im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=82, method=6)
    im.resize((720, round(720 * im.height / im.width)), Image.LANCZOS).save(os.path.join(out, name + '-sm.webp'), 'WEBP', quality=80, method=6)
    if name == 'town-large':
        w, h = im.size; c = im.crop((0, 60, w, 60 + round(w * 630 / 1200))).resize((1200, 630), Image.LANCZOS); c.save(os.path.join(out, 'og.jpg'), 'JPEG', quality=84, optimize=True)
print('wrote', len(os.listdir(out)), 'images to', out)
