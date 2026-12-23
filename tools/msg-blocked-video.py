# Vidéo du refus en mode « enforce » du jeton du proxy (worker.js,
# blockedShowsVideo) : public/assets/msg/blocked.ts, un segment HLS de 10 s
# (MPEG-TS, 1280x720, H.264 Main 3.1 + AAC muet), que le Worker et les relais
# font tourner en boucle à la place de la vidéo demandée.
# Lancer (Windows, polices Segoe UI ; Pillow, PyAV et NumPy installés) :
#   python tools/msg-blocked-video.py public/assets/msg/blocked.ts [image.png]
# Avec un 2e chemin, l'image fixe y est aussi écrite, pour la relire (hors de
# public/ : elle n'a pas à être servie).
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import av

out = sys.argv[1]
W, H, FPS, SECS = 1280, 720, 25, 10
img = Image.new('RGB', (W, H), (14, 14, 16))
d = ImageDraw.Draw(img)
F = 'C:/Windows/Fonts/'
f_big = ImageFont.truetype(F + 'segoeuib.ttf', 58)
f_txt = ImageFont.truetype(F + 'segoeui.ttf', 36)
f_lnk = ImageFont.truetype(F + 'segoeuib.ttf', 54)
grey = (210, 210, 218)
lines = [
    ("This video can't play here", f_big, (255, 255, 255)),
    ('My servers only work with the TwitchUnblock website and apps.', f_txt, grey),
    ('Using one of them? Update it to the latest version.', f_txt, grey),
    ('Think this is a mistake? Tell me on Discord:', f_txt, grey),
    ('discord.gg/cEsMRdxsVq', f_lnk, (145, 120, 255)),
]
gaps = [0, 44, 16, 44, 18]
sizes = [d.textbbox((0, 0), t, font=f) for t, f, _ in lines]
heights = [b[3] - b[1] for b in sizes]
y = (H - (sum(heights) + sum(gaps))) // 2
for (t, f, c), b, h, g in zip(lines, sizes, heights, gaps):
    y += g
    d.text(((W - (b[2] - b[0])) // 2 - b[0], y - b[1]), t, font=f, fill=c)
    y += h
if len(sys.argv) > 2:
    img.save(sys.argv[2])

frame = np.asarray(img)
c = av.open(out, 'w', format='mpegts')
v = c.add_stream('libx264', rate=FPS)
v.width, v.height, v.pix_fmt = W, H, 'yuv420p'
v.options = {'profile': 'main', 'level': '3.1', 'preset': 'veryslow', 'tune': 'stillimage', 'crf': '30',
             'g': str(FPS * 2), 'keyint_min': str(FPS * 2), 'sc_threshold': '0'}
a = c.add_stream('aac', rate=48000)
a.layout = 'stereo'
for i in range(FPS * SECS):
    vf = av.VideoFrame.from_ndarray(frame, format='rgb24')
    vf.pts = i
    for p in v.encode(vf):
        c.mux(p)
spf = 1024
for i in range(48000 * SECS // spf):
    af = av.AudioFrame.from_ndarray(np.zeros((1, spf * 2), dtype=np.int16), format='s16', layout='stereo')
    af.sample_rate = 48000
    af.pts = i * spf
    for p in a.encode(af):
        c.mux(p)
for p in v.encode():
    c.mux(p)
for p in a.encode():
    c.mux(p)
c.close()
print('ok', out)
