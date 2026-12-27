"""Cuts the shopkeeper illustration into layers that can move on their own.

    python tools/make-keeper.py keeper.png isnet-anime.onnx

The picture comes from cover-outfits.py, which also widens it by PAD on both sides.

Needs opencv-python-headless, onnxruntime and the isnet-anime model from the
rembg project. The positions below fit the current picture only. Not a build step.
"""
import json
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort

ART = os.path.join(os.path.dirname(__file__), '..', 'art')
SCALE, LEFT, TOP, PAD = 0.92, 34, 159, 90  # where the picture sits in the 860 x 1520 scene
BOTTOM = 926  # everything lower is behind the counter


def matte(im):
    h, w = im.shape[:2]
    k = 1024 / max(h, w)
    hh, ww = int(h * k), int(w * k)
    box = np.zeros((1024, 1024, 3), np.float32)
    t, l = (1024 - hh) // 2, (1024 - ww) // 2
    box[t:t + hh, l:l + ww] = cv2.resize(im, (ww, hh))[:, :, ::-1] / 255.0
    net = ort.InferenceSession(sys.argv[2])
    x = (box - [0.485, 0.456, 0.406])[None].transpose(0, 3, 1, 2).astype(np.float32)
    out = net.run(None, {net.get_inputs()[0].name: x})[0][0, 0]
    return np.clip(cv2.resize(out[t:t + hh, l:l + ww], (w, h)), 0, 1)


def area(shape, points, soft):
    m = np.zeros(shape, np.float32)
    cv2.fillPoly(m, [np.array(points, np.int32)], 1.0, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), soft) if soft else m


def curve(a, b, c, n=40):
    t = np.linspace(0, 1, n)[:, None]
    a, b, c = (np.array(p, float) for p in (a, b, c))
    return (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c


def stroke(shape, pts, width):
    """A line that tapers at both ends, drawn large and shrunk so it stays smooth."""
    pts = np.array(pts, float)
    d = np.gradient(pts, axis=0)
    side = np.stack([-d[:, 1], d[:, 0]], 1) / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-6)
    half = width / 2 * np.sin(np.pi * np.linspace(0.06, 0.94, len(pts)))[:, None]
    edge = np.concatenate([pts + side * half, (pts - side * half)[::-1]])
    big = np.zeros((shape[0] * 4, shape[1] * 4), np.float32)
    cv2.fillPoly(big, [np.round(edge * 4).astype(np.int32)], 1.0)
    return cv2.resize(big, shape[::-1], interpolation=cv2.INTER_AREA)


def closed_eye(im, cover, above, below, lashes):
    """A lid over one eye: skin shaded from above to below, then the lash line."""
    shape = im.shape[:2]
    m = area(shape, np.concatenate([cover[0], cover[1][::-1]]), 1.6)
    # Skin tones come from the picture, just above and just below the eye.
    tone = lambda x, y: np.median(im[y - 3:y + 4, x - 7:x + 8].reshape(-1, 3), axis=0)
    y0, y1 = cover[0][:, 1].min(), cover[1][:, 1].max()
    ys = np.clip((np.arange(shape[0]) - y0) / (y1 - y0), 0, 1)[:, None, None]
    color = np.broadcast_to(tone(*above) * (1 - ys) + tone(*below) * ys, im.shape).astype(np.float32)
    alpha = m
    for pts, width, dark, strength in lashes:
        ink = stroke(shape, pts, width)[..., None] * strength
        color = color * (1 - ink) + np.array(dark, np.float32) * ink
        alpha = np.maximum(alpha, ink[..., 0])
    return color, alpha


def main():
    wide = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)
    wide[:8] = wide[8]
    wide, sleeves = wide[..., :3], wide[..., 3] / 255
    im = wide[:, PAD:-PAD]  # the positions below are in the picture itself
    h, w = shape = im.shape[:2]
    a = matte(im)
    # The matte loses the dark shoulder against the dark background.
    a = np.maximum(a, area(shape, [(610, 622), (680, 640), (w + 9, 676), (w + 9, h), (610, h)], 1.2))
    y = np.arange(h, dtype=np.float32)[:, None] * np.ones((1, w), np.float32)

    lock = area(shape, [(190, 470), (304, 470), (312, 520), (330, 628), (266, 628), (240, 572), (190, 556)], 4)
    neck = area(shape, [(362, 500), (541, 500), (534, 548), (530, 592), (376, 592), (369, 548)], 3)
    above = np.clip((524 - y) / 10, 0, 1)
    head = a * np.maximum(above, neck) * (1 - lock)
    # Behind the hanging lock the coat is needed again, so clear the lock from it.
    body = a * np.clip((y - 512) / 14, 0, 1)
    # The head carries most of the neck, so its edges never show twice.
    body *= 1 - area(shape, [(350, 480), (552, 480), (535, 546), (531, 574), (375, 574), (367, 546)], 3)
    off = area(shape, [(180, 500), (296, 500), (318, 560), (300, 583), (236, 590), (180, 590)], 2)
    body *= 1 - off
    lock_alpha = a * lock * np.clip((604 - y) / 26, 0, 1)

    ink, fold = (20, 17, 26), (62, 70, 100)
    c1, a1 = closed_eye(im, (curve((300, 334), (334, 308), (378, 341)), curve((300, 352), (340, 370), (378, 345))), (362, 318), (350, 364), [
        (curve((298, 349), (336, 367), (377, 342)), 5.5, ink, 1), (curve((312, 333), (342, 325), (366, 336)), 1.6, fold, 0.6),
        (curve((312, 353), (303, 355), (294, 353)), 3, ink, 1), (curve((320, 356), (311, 361), (303, 361)), 2.6, ink, 1), (curve((332, 358), (326, 364), (319, 366)), 2, ink, 0.9)])
    c2, a2 = closed_eye(im, (curve((439, 330), (466, 280), (524, 302)), curve((439, 335), (486, 346), (524, 311))), (470, 290), (478, 346), [
        (curve((440, 332), (488, 344), (522, 306)), 5.5, ink, 1), (curve((452, 314), (478, 296), (508, 300)), 1.6, fold, 0.6),
        (curve((509, 317), (519, 315), (528, 307)), 3, ink, 1), (curve((502, 323), (513, 325), (522, 319)), 2.6, ink, 1), (curve((491, 328), (500, 333), (508, 331)), 2, ink, 0.9)])
    lids = np.where((np.arange(w) < 408)[None, :, None], c1, c2)
    # Hair that falls in front of the eyes stays in front of the lids.
    dark = im.max(axis=2).astype(np.float32)
    fringe = area(shape, [(290, 300), (322, 300), (306, 345), (290, 350)], 1.5) * np.clip((64 - dark) / 20, 0, 1)
    fringe = np.maximum(fringe, area(shape, [(326, 300), (352, 300), (347, 329), (338, 331)], 1) * np.clip((74 - dark) / 20, 0, 1))
    lid_alpha = np.maximum(a1, a2) * (1 - fringe)

    places = {}
    for name, color, alpha in [('body', im, body), ('head', im, head), ('lock', im, lock_alpha), ('lids', lids, lid_alpha)]:
        if name == 'body':  # with its sleeves, past the edges of the picture
            color, alpha = wide, np.pad(alpha, ((0, 0), (PAD, PAD)), mode='edge') * sleeves
        else:
            color, alpha = (np.pad(v, ((0, 0), (PAD, PAD)) + ((0, 0),) * (v.ndim - 2)) for v in (color, alpha))
        alpha[BOTTOM:] = 0
        ys, xs = np.where(alpha > 0.01)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        out = np.dstack([np.clip(color, 0, 255), np.clip(alpha * 255, 0, 255)])[y0:y1, x0:x1].astype(np.uint8)
        cv2.imwrite(os.path.join(ART, f'keeper-{name}.webp'), out, [cv2.IMWRITE_WEBP_QUALITY, 90])
        # Percentages of the scene, for css/app.css.
        places[name] = {'left': round((LEFT + (x0 - PAD) * SCALE) / 8.6, 3), 'top': round((TOP + y0 * SCALE) / 15.2, 3), 'width': round((x1 - x0) * SCALE / 8.6, 3)}
    print(json.dumps(places))


if __name__ == "__main__":
    main()
