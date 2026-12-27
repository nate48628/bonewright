"""Cuts opponent pictures into a figure, a filled-in background and closed eyes.

    python tools/make-opponents.py <folder of id.jpg or id.png files> isnet-anime.onnx [id ...]

Run cover-outfits.py first: fighter, oracle and knight use its results.

js/ui/portrait.js moves the layers. Frames and eye positions fit the current
pictures only. Needs the same packages as make-keeper.py. Not a build step.
"""
import importlib.util
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('keeper', os.path.join(HERE, 'make-keeper.py'))
k = importlib.util.module_from_spec(spec)
spec.loader.exec_module(k)
ART = os.path.join(HERE, '..', 'art')
SIZE = 840

# frame: left, top, size. face: left, top, size of the small picture.
# eyes: three curves (top of the lid, bottom, lash line), then where to sample
# the skin color above and below.
PEOPLE = {
    'baker': dict(frame=(0, 0, 595), face=(250, 95, 180), eyes=[
        (((281, 196), (295, 178), (320, 202)), ((281, 200), (298, 217), (320, 203)), ((282, 199), (298, 212), (318, 202)), (322, 208), (298, 214)),
        (((362, 199), (378, 180), (394, 191)), ((362, 202), (378, 216), (394, 201)), ((364, 200), (378, 212), (393, 199)), (354, 206), (375, 214))]),
    'countess': dict(frame=(60, 0, 760), face=(325, 175, 220), eyes=[
        (((360, 266), (382, 250), (408, 284)), ((360, 273), (378, 295), (408, 286)), ((361, 272), (380, 288), (406, 283)), (412, 270), (380, 297)),
        (((448, 290), (478, 268), (503, 288)), ((448, 292), (478, 312), (503, 292)), ((450, 291), (478, 305), (502, 290)), (452, 276), (462, 310))]),
    'fighter': dict(frame=(120, 0, 640), face=(345, 110, 210), eyes=[
        (((396, 206), (412, 192), (439, 226)), ((396, 212), (412, 238), (439, 228)), ((397, 211), (412, 233), (438, 226)), (436, 236), (412, 240)),
        (((478, 227), (494, 210), (518, 222)), ((478, 232), (496, 252), (518, 227)), ((479, 231), (496, 247), (518, 225)), (464, 240), (486, 249))]),
    'oracle': dict(frame=(100, 0, 690), face=(325, 130, 230), eyes=[
        (((342, 243), (370, 226), (410, 262)), ((342, 249), (372, 280), (410, 265)), ((344, 247), (372, 274), (408, 262)), (378, 281), (375, 281)),
        (((465, 266), (492, 234), (528, 248)), ((465, 269), (500, 283), (528, 252)), ((467, 267), (500, 276), (527, 249)), (478, 282), (490, 282))]),
    'knight': dict(frame=(228, 0, 580), face=(440, 165, 210), eyes=[
        (((486, 262), (500, 252), (517, 274)), ((486, 268), (502, 292), (517, 277)), ((488, 267), (502, 284), (515, 274)), (500, 256), (506, 290)),
        (((549, 270), (570, 250), (590, 262)), ((549, 274), (572, 288), (590, 267)), ((551, 271), (572, 284), (589, 264)), (555, 262), (566, 288))]),
}


def save(name, color, alpha, frame, size, quality):
    x, y, n = frame
    layers = [color] if alpha is None else [color, alpha * 255]
    out = np.dstack(layers).astype(np.float32)[y:y + n, x:x + n]
    if alpha is not None:  # shrink colors with their alpha, so edges stay clean
        out[..., :3] *= out[..., 3:] / 255
    out = cv2.resize(out, (size, size), interpolation=cv2.INTER_AREA if size < n else cv2.INTER_CUBIC)
    if alpha is not None:
        out[..., :3] /= np.maximum(out[..., 3:] / 255, 1e-3)
    cv2.imwrite(os.path.join(ART, f'{name}.webp'), np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])


for who, p in PEOPLE.items():
    if sys.argv[3:] and who not in sys.argv[3:]:
        continue
    painted = os.path.join(sys.argv[1], f'{who}.png')  # from cover-outfits.py
    im = cv2.imread(painted if os.path.exists(painted) else painted[:-3] + 'jpg')
    a = k.matte(im)
    hole = cv2.dilate((a > 0.03).astype(np.uint8), np.ones((13, 13)))
    # Fill behind the figure at low resolution, then keep the real background.
    small = cv2.resize(im, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    gap = (cv2.resize(hole.astype(np.float32), small.shape[1::-1]) > 0.01).astype(np.uint8)
    fill = cv2.GaussianBlur(cv2.resize(cv2.inpaint(small, gap, 5, cv2.INPAINT_TELEA), im.shape[1::-1], interpolation=cv2.INTER_CUBIC), (0, 0), 5)
    soft = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 3)[..., None]
    save(f'foe-{who}-bg', im * (1 - soft) + fill * soft, None, p['frame'], SIZE, 82)
    save(f'foe-{who}', im, a, p['frame'], SIZE, 88)
    save(f'foe-{who}-face', im, None, p['face'], 168, 84)
    color, alpha = None, 0
    ink, fold = (20, 17, 26), None
    for top, low, lash, above, below in p['eyes']:
        s = (lash[2][0] - lash[0][0]) / 42
        c, m = k.closed_eye(im, (k.curve(*top), k.curve(*low)), above, below, [(k.curve(*lash), 3.6 * s + 1.2, ink, 1)])
        color = c if color is None else np.where((m > np.max(alpha, axis=0) if np.ndim(alpha) == 3 else m > alpha)[..., None], c, color)
        alpha = np.maximum(alpha, m)
    save(f'foe-{who}-lids', color, alpha * a, p['frame'], SIZE, 88)
