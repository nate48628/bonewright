"""Paints fuller outfits onto copies of four character pictures.

    python tools/cover-outfits.py <folder of originals> <folder for the results>

Reads fighter, oracle, knight and keeper (.jpg) and writes them as .png. The
originals are not changed. make-opponents.py and make-keeper.py then use the
results. Positions fit the current pictures only. Not a build step.
"""
import os
import sys

import cv2
import numpy as np

PAD = 90  # the keeper's picture is widened by this much, to finish her sleeves


class Paint:
    """A picture and simple painting tools. Points are x, y in the picture."""

    def __init__(self, im):
        self.im = im.astype(np.float32)
        self.shape = im.shape[:2]
        self.y, self.x = np.mgrid[:self.shape[0], :self.shape[1]].astype(np.float32)

    def curve(self, pts, closed=False, n=14):
        """A smooth line through every point."""
        p = np.array(pts, np.float32)
        p = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p, p[1:], p[2:], p[3:])]
        return np.vstack(out + [p[-2:-1]])

    def area(self, pts, blur=0.6):
        big = np.zeros((self.shape[0] * 4, self.shape[1] * 4), np.uint8)
        cv2.fillPoly(big, [np.round(np.array(pts, np.float32) * 4).astype(np.int32)], 255)
        out = cv2.resize(big, self.shape[::-1], interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        return cv2.GaussianBlur(out, (0, 0), blur) if blur else out

    def line(self, pts, width, taper=True, blur=0.5):
        """A brush stroke. With taper it is thin at both ends."""
        p = self.curve(pts)
        d = np.gradient(p, axis=0)
        side = np.stack([-d[:, 1], d[:, 0]], 1) / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-6)
        t = np.linspace(0, 1, len(p))[:, None]
        half = width / 2 * (np.sin(np.pi * np.clip(t, 0.04, 0.96)) ** 0.7 if taper else np.ones_like(t))
        return self.area(np.vstack([p + side * half, (p - side * half)[::-1]]), blur)

    def spot(self, x, y, rx, ry, angle=0):
        """A soft round light or shadow."""
        c, s = np.cos(np.radians(angle)), np.sin(np.radians(angle))
        dx, dy = self.x - x, self.y - y
        return np.exp(-(((dx * c + dy * s) / rx) ** 2 + ((dy * c - dx * s) / ry) ** 2))


def blend(under, color, mask):
    mask = mask[..., None]
    return under * (1 - mask) + np.array(color, np.float32) * mask


def shift(mask, dx, dy, blur):
    moved = cv2.warpAffine(mask, np.float32([[1, 0, dx], [0, 1, dy]]), mask.shape[::-1])
    return cv2.GaussianBlur(moved, (0, 0), blur)


def fighter(im):
    """Her white wrap, closed up to the neck."""
    p = Paint(im)
    blue, _, red = cv2.split(cv2.GaussianBlur(p.im, (0, 0), 0.8))
    # Her skin is the only warm color here, so it finds the edges of her hair.
    skin = np.clip((red - blue - 5) / 7, 0, 1)
    collar = p.curve([(384, 333), (404, 342), (428, 345), (450, 334), (458, 326)])
    # The edges of the wrap, which stay in front of the shirt.
    wrap = p.curve([(389, 374), (414, 403), (440, 435), (461, 480), (483, 531), (500, 577), (512, 595), (532, 603), (553, 612)])
    strap = p.curve([(449, 346), (468, 363), (490, 381), (518, 401), (545, 415), (577, 426), (608, 449), (621, 477), (616, 506), (600, 536), (582, 566), (566, 594), (554, 612)])
    back = p.curve([(338, 455), (350, 477), (361, 528), (370, 580), (375, 620), (374, 648)])
    hole = p.curve([(343, 346), (333, 385), (320, 420), (305, 455), (289, 496)])
    front = p.area(np.vstack([collar, strap, wrap[::-1]]), 0.5)
    side = p.area(np.vstack([hole, [(330, 575), (370, 652), (374, 648)], back[::-1], [(352, 400)]]), 0.5)
    clear = p.area([(402, 330), (444, 330), (450, 350), (640, 420), (640, 640), (500, 640), (402, 386)], 1)
    low = p.area([(300, 482), (400, 482), (400, 640), (374, 652), (352, 600)], 1)
    pale = np.clip((red - blue - 1) / 4, 0, 1)  # her shoulder is almost white in the sun
    arm = p.area([(343, 346), (344, 392), (334, 402), (329, 440), (336, 462), (346, 484), (280, 500), (300, 420)], 0.6)
    # Slivers of skin between her hair, the wrap and the shadow at her back.
    rest = p.area([(343, 350), (356, 400), (358, 480), (372, 540), (384, 600), (384, 652), (362, 652), (325, 590), (296, 512), (330, 440)], 1) * np.clip((cv2.dilate(red - blue, np.ones((3, 3))) - 5) / 5, 0, 1)
    where = np.maximum(front * np.maximum(skin, clear), side * np.maximum(np.maximum(pale, arm), low * p.area(np.vstack([[(306, 482), (352, 480)], back[14:], [(362, 632), (322, 540)]]), 1)))
    where = np.maximum(where, rest)
    c = np.ones_like(p.im) * np.array((238, 231, 229), np.float32)
    c = blend(c, (253, 251, 250), 0.9 * p.spot(450, 392, 74, 40, 24))
    c = blend(c, (206, 191, 187), 0.85 * np.clip((p.y - 430) / 170, 0, 1))
    c = blend(c, (178, 162, 158), 0.75 * p.spot(562, 600, 80, 60, -30))
    c = blend(c, (196, 180, 176), 0.9 * side)
    c = blend(c, (164, 148, 144), 0.8 * p.spot(356, 610, 36, 90, -20))
    # The inner layer crosses the other way, with folds that run to the belt.
    under = [(458, 344), (440, 366), (420, 388), (404, 402)]
    c = blend(c, (222, 211, 208), 0.8 * p.area([(384, 330), (460, 326), (456, 348), (404, 404), (384, 392)], 0.6))
    c = blend(c, (150, 136, 132), 0.9 * p.line(under, 2, False))
    c = blend(c, (190, 176, 172), 0.8 * p.line([(x + 7, y + 7) for x, y in under], 1.6, False))
    for pts, w, a in [([(556, 606), (536, 540), (508, 470)], 5, 0.6), ([(560, 604), (560, 540), (548, 476)], 5, 0.5), ([(566, 598), (586, 548), (600, 496)], 4, 0.45), ([(520, 594), (496, 540), (474, 480)], 4, 0.4), ([(366, 640), (346, 580), (324, 520)], 5, 0.5), ([(370, 600), (350, 540), (336, 480)], 4, 0.4)]:
        c = blend(c, (160, 144, 140), a * p.line(pts, w, blur=1.3))
        c = blend(c, (252, 249, 248), a * 0.7 * p.line([(x + 5, y) for x, y in pts], w * 0.6, blur=1.2))
    c = blend(c, (150, 135, 132), 0.5 * shift(1 - front, -4, 6, 4) * front)
    c = blend(c, (158, 143, 139), 0.8 * p.line([(x, y + 9) for x, y in collar[::14]], 1.6, False))
    c = blend(c, (120, 106, 103), 0.7 * p.line([(x, y + 1) for x, y in collar[::14]], 1.6, False))
    c = blend(c, (120, 106, 103), 0.7 * p.line([(x + 1, y) for x, y in hole[::14]], 1.8, False))
    c = p.im * (1 - where[..., None]) + c * where[..., None]
    for edge, w in ((wrap[::14], 2.4), (strap[::14], 2.6), (back[14::14], 2.2)):
        c = blend(c, (128, 116, 112), 0.9 * p.line(edge, w, False, 0.45))
    return c


def oracle(im):
    """Her white and gold dress, extended up to the collar."""
    p = Paint(im)
    hand = p.area([(296, 490), (335, 462), (372, 440), (400, 410), (440, 385), (470, 370), (500, 352), (823, 352), (823, 492), (660, 455), (610, 441), (560, 421), (530, 416), (509, 415), (492, 437), (478, 451), (465, 470), (453, 475), (446, 471), (444, 456), (454, 439), (430, 451), (406, 463), (392, 479), (391, 500), (387, 516), (378, 530), (370, 532), (364, 528), (372, 510), (374, 498), (360, 513), (344, 524), (335, 524), (330, 520), (345, 499), (360, 483), (376, 470), (350, 479), (327, 491), (309, 498), (300, 498)], 0.5)
    collar = p.area([(335, 330), (350, 376), (420, 398), (470, 372), (470, 430), (446, 462), (434, 478), (403, 463), (372, 435), (350, 418), (339, 396)], 0.5)
    stone = p.area([(431, 474), (437, 474), (450, 488), (461, 494), (463, 501), (456, 516), (450, 551), (446, 549), (429, 520), (410, 507), (425, 496), (429, 484)], 0.5)
    front = np.maximum(np.maximum(hand, collar), stone)
    left = p.curve([(326, 418), (327, 450), (324, 482), (316, 512), (300, 534), (282, 560), (266, 590), (254, 625), (249, 660), (250, 690), (256, 720), (266, 760)])
    right = p.curve([(640, 760), (668, 725), (680, 680), (679, 645), (668, 605), (655, 578), (641, 550), (622, 520), (596, 497), (566, 480), (541, 462), (531, 440), (529, 416)])
    body = p.area(np.vstack([left, right, [(470, 400), (380, 420), (350, 412)]]), 0.6)
    where = body * (1 - front)
    c = np.ones_like(p.im) * np.array((226, 217, 219), np.float32)
    c = blend(c, (250, 247, 247), 0.8 * p.spot(350, 610, 70, 130, 8))
    c = blend(c, (248, 244, 245), 0.7 * p.spot(560, 590, 62, 120, -14))
    c = blend(c, (176, 154, 160), 0.85 * p.spot(690, 690, 62, 170, -6))
    c = blend(c, (184, 164, 169), 0.8 * p.spot(246, 700, 34, 130, 0))
    c = blend(c, (196, 178, 184), 0.7 * p.spot(455, 700, 62, 160, 0))
    # Panel seams and long folds, all running down to the waist.
    for pts, w, a in [([(372, 440), (352, 540), (350, 640), (372, 750)], 3, 0.75), ([(520, 430), (562, 530), (570, 640), (546, 750)], 3, 0.75), ([(300, 560), (290, 650), (312, 750)], 7, 0.35), ([(622, 550), (636, 640), (610, 750)], 7, 0.35), ([(420, 600), (418, 680), (428, 750)], 6, 0.3), ([(492, 600), (500, 680), (490, 750)], 6, 0.3)]:
        c = blend(c, (150, 132, 140), a * p.line(pts, w, blur=0.6 if w < 4 else 2))
        c = blend(c, (255, 253, 253), a * 0.55 * p.line([(x + w * 0.8 + 1, y) for x, y in pts], w * 0.6, blur=0.6 if w < 4 else 1.6))
    gold, dark, bright = (92, 146, 186), (40, 62, 92), (176, 222, 246)
    trims = [([(449, 540), (455, 600), (457, 680), (456, 765)], 13), (left[::14] + [6, 0], 7), (right[::14] - [6, 0], 7)]
    for pts, w in trims:
        c = blend(c, dark, p.line(pts, w + 2.5, False))
        c = blend(c, gold, p.line(pts, w - 0.5, False))
        c = blend(c, bright, 0.75 * p.line([(x - w * 0.18, y) for x, y in pts], w * 0.24, False))
    for y in range(566, 760, 24):
        c = blend(c, dark, p.area(p.curve([(455, y - 9), (464, y), (455, y + 9), (446, y)], True), 0.5))
        c = blend(c, bright, 0.85 * p.spot(453.5, y - 1.5, 4, 5))
    c = blend(c, (166, 134, 150), 0.7 * shift(front, 7, 13, 5))
    c += np.array((-10, -70, -34), np.float32) * (0.9 * p.spot(438, 512, 66, 58))[..., None]
    c = np.clip(c, 0, 255)
    return p.im * (1 - where[..., None]) + c * where[..., None]


def knight(im):
    """One solid breastplate in place of the shaped armor."""
    p = Paint(im)
    top = [(436, 463), (456, 452), (478, 440), (500, 446), (524, 458), (552, 448), (580, 438), (598, 440)]
    left = p.curve([(400, 600), (394, 566), (393, 530), (404, 500), (420, 478), (436, 463)])
    where = p.area(np.vstack([left, top, [(607, 470), (613, 500), (616, 530), (617, 600)]]), 0.6)
    ridge = [(524, 458), (505, 500), (488, 548), (478, 604)]
    facing = p.area(np.vstack([p.curve(ridge), [(640, 604), (640, 420), (524, 420)]]), 1.2)  # the side turned to the light
    c = np.ones_like(p.im) * np.array((40, 35, 33), np.float32)
    c = blend(c, (62, 55, 52), facing)
    c = blend(c, (124, 114, 108), 0.75 * facing * p.spot(566, 486, 30, 58, 12))
    c = blend(c, (24, 21, 20), 0.8 * facing * p.spot(570, 590, 80, 32, -8))
    c = blend(c, (84, 76, 72), 0.6 * (1 - facing) * p.spot(446, 500, 22, 50, 18))
    c = blend(c, (20, 17, 17), 0.75 * (1 - facing) * p.spot(420, 590, 60, 34, 0))
    c = blend(c, (225, 220, 216), 0.85 * p.line([(584, 462), (578, 490), (566, 518)], 6, blur=1.4))
    c = blend(c, (150, 140, 134), 0.8 * p.line([(424, 494), (418, 520), (420, 548)], 4, blur=1.2))
    # Two overlapping plates below the chest.
    for lower in ([(390, 556), (440, 566), (486, 552), (552, 566), (620, 552)], [(390, 588), (440, 597), (481, 585), (552, 598), (620, 586)]):
        c = blend(c, (12, 10, 11), p.line(lower, 4, False, 0.8))
        c = blend(c, (118, 108, 103), 0.7 * p.line([(x, y + 3.5) for x, y in lower], 1.8, False))
    c = blend(c, (246, 244, 243), 0.9 * p.area(p.curve([(560, 470), (574, 466), (586, 472), (576, 486), (562, 490)], True), 1.6))
    c = blend(c, (52, 48, 128), 0.55 * p.spot(536, 556, 46, 12, -4))  # red light from below
    red, deep = (44, 40, 190), (24, 20, 92)
    for pts, w in [(ridge[:3] + [(486, 552)], 6), ([(x + 1, y + 5) for x, y in top], 7), ([(392, 574), (440, 582), (483, 568), (552, 582), (620, 569)], 6)]:
        c = blend(c, (14, 11, 14), p.line(pts, w + 3.5, False))
        c = blend(c, red, p.line(pts, w, False))
        c = blend(c, deep, 0.7 * p.line([(x + 1.4, y + 1.4) for x, y in pts], w * 0.35, False))
        c = blend(c, (130, 130, 240), 0.6 * p.line([(x - 1.2, y - 1.4) for x, y in pts], w * 0.25, False))
    for x, y in [(462, 470), (440, 484), (545, 472), (590, 458)]:
        c = blend(c, (14, 12, 12), p.area(p.curve([(x - 4, y), (x, y - 4), (x + 4, y), (x, y + 4)], True)))
        c = blend(c, (150, 142, 138), 0.9 * p.spot(x - 1, y - 1, 2.2, 2.2))
    c = blend(c, (12, 10, 11), 0.8 * p.line(left[::14], 2.6, False))
    c = blend(c, (14, 12, 12), 0.55 * p.line([(612, 446), (616, 500), (620, 560), (620, 604)], 16, False, 4))  # shadow of her hair
    return p.im * (1 - where[..., None]) + c * where[..., None]


def keeper(im):
    """A navy shirt under the open jacket, and sleeves finished past both edges."""
    p = Paint(im)
    chain = p.line([(347, 620), (352, 640), (378, 682), (412, 714), (442, 732), (459, 742), (478, 730), (510, 710), (538, 676), (554, 640), (557, 612)], 9, False, 0.6)
    chain = np.maximum(chain, p.area(p.curve([(437, 748), (459, 729), (481, 748), (459, 769)], True), 0.6))
    neck = p.curve([(340, 622), (366, 654), (408, 677), (456, 684), (504, 677), (546, 654), (575, 622)])
    left = p.curve([(462, 936), (430, 893), (400, 846), (376, 794), (360, 740), (352, 690), (345, 640)])
    right = p.curve([(570, 640), (573, 690), (567, 738), (554, 790), (532, 838), (502, 886), (470, 936)])
    opening = p.area(np.vstack([left, [(346, 600), (568, 600)], right]), 0.7)
    where = opening * p.area(np.vstack([neck, [(600, 960), (320, 960)]]), 0.6) * (1 - chain)
    c = np.ones_like(p.im) * np.array((70, 46, 32), np.float32)
    c = blend(c, (104, 72, 52), 0.8 * p.spot(452, 706, 84, 34))
    c = blend(c, (38, 25, 18), 0.75 * np.clip((p.y - 760) / 170, 0, 1))
    for pts, w, a in [([(380, 720), (412, 790), (452, 850)], 9, 0.5), ([(540, 720), (514, 790), (478, 850)], 9, 0.5), ([(424, 780), (444, 840), (462, 900)], 7, 0.45), ([(500, 786), (486, 840), (470, 900)], 7, 0.45)]:
        c = blend(c, (36, 23, 17), a * p.line(pts, w, blur=2.6))
        c = blend(c, (122, 88, 66), a * 0.5 * p.line([(x, y - 8) for x, y in pts], w * 0.6, blur=2.2))
    c = blend(c, (24, 15, 11), 0.8 * cv2.GaussianBlur(1 - opening, (0, 0), 9) * (p.y > 640))
    for dy, w, color, a in [(14, 2, (34, 22, 16), 0.9), (1.5, 3, (136, 100, 76), 0.9), (7, 1.2, (48, 32, 24), 0.5)]:
        c = blend(c, color, a * p.line([(x, y + dy) for x, y in neck[::14]], w, False))
    c = blend(c, (22, 14, 10), 0.55 * shift(chain, 3, 6, 2.5))
    out = p.im * (1 - where[..., None]) + c * where[..., None]

    # Past the edges: continue the cloth, then shape the arms.
    wide = Paint(cv2.copyMakeBorder(np.clip(out, 0, 255).astype(np.uint8), 0, 0, PAD, PAD, cv2.BORDER_REPLICATE))
    h, w = wide.shape
    cloth = np.ones_like(wide.im) * np.array((44, 28, 18), np.float32)
    x1 = w - PAD
    arm = wide.curve([(x1 - 8, 672), (x1 + 20, 688), (x1 + 44, 718), (x1 + 58, 762), (x1 + 66, 830), (x1 + 72, 960)])
    cloth = blend(cloth, (92, 62, 42), 0.8 * wide.spot(x1 + 26, 770, 16, 80, -8))
    cloth = blend(cloth, (235, 205, 176), 0.85 * wide.line(arm[::14] - [4, -3], 6, False, 1.6))
    sleeve = wide.area(np.vstack([arm, [(x1 - 4, 960), (x1 - 4, 672)]]), 0.8)
    side = np.clip((wide.x - (x1 - 14)) / 12, 0, 1)
    mask = np.maximum(sleeve * side, 0)
    image = blend(wide.im, (40, 26, 18), side * (wide.x >= x1))
    image = image * (1 - mask[..., None]) + cloth * mask[..., None]
    alpha = np.where((wide.x >= x1), sleeve, 1) * np.where(wide.x < PAD, wide.area([(PAD + 2, 862), (PAD - 16, 890), (PAD - 34, 930), (PAD - 46, 980), (PAD + 2, 980)], 0.8), 1)
    return image, alpha


if __name__ == '__main__':
    for paint in (fighter, oracle, knight, keeper):
        name = paint.__name__
        done = paint(cv2.imread(os.path.join(sys.argv[1], f'{name}.jpg')))
        if name == 'keeper':
            done = np.dstack([done[0], done[1] * 255])
        cv2.imwrite(os.path.join(sys.argv[2], f'{name}.png'), np.clip(done, 0, 255).astype(np.uint8))
