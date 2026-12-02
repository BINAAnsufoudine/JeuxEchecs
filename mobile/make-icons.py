# Icônes et écran de démarrage Android à partir du logo du site (cavalier doré sur fond bleu).
# À relancer si le logo change : python make-icons.py
from pathlib import Path
from PIL import Image

here = Path(__file__).parent
logo = here.parent / 'logo'
res = here / 'android' / 'app' / 'src' / 'main' / 'res'
full = Image.open(logo / 'logo-512.png').convert('RGBA')
mask = Image.open(logo / 'logo-maskable-512.png').convert('RGBA')
bg = mask.getpixel((4, 4))[:3]

DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for d, k in DENS.items():
    folder = res / f'mipmap-{d}'
    size = round(48 * k)
    # icône classique (anciens Android) : le logo complet ; ronde : le logo complet dans un disque
    full.resize((size, size), Image.LANCZOS).save(folder / 'ic_launcher.png')
    round_icon = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    disc = Image.new('L', (size * 4, size * 4), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(disc).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    round_icon.paste(mask.resize((size, size), Image.LANCZOS), (0, 0), disc.resize((size, size), Image.LANCZOS))
    round_icon.save(folder / 'ic_launcher_round.png')
    # icône adaptative : le logo « maskable » (prévu pour être rogné) sur toute la surface de 108 dp
    fsize = round(108 * k)
    mask.resize((fsize, fsize), Image.LANCZOS).save(folder / 'ic_launcher_foreground.png')

(res / 'values' / 'ic_launcher_background.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#%02X%02X%02X</color>\n</resources>\n' % bg,
    encoding='utf-8')

# écran de démarrage : le logo au centre sur le fond sombre de l'appli
dark = (15, 26, 22)
for path in res.glob('drawable*/splash.png'):
    w, h = Image.open(path).size
    canvas = Image.new('RGB', (w, h), dark)
    side = round(min(w, h) * 0.42)
    canvas.paste(full.resize((side, side), Image.LANCZOS), ((w - side) // 2, (h - side) // 2), full.resize((side, side), Image.LANCZOS))
    canvas.save(path)
print('icônes et écrans de démarrage générés, fond', '#%02X%02X%02X' % bg)
