"""Saves the two rendered shop pictures as WebP:  python tools/pack-shop.py <folder>"""
import os
import sys

import cv2
import numpy as np

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art')
back = cv2.imread(os.path.join(sys.argv[1], 'shop.png'))
# A shade behind the shopkeeper's head, so she stands out from the shelves.
h, w = back.shape[:2]
y, x = np.mgrid[0:h, 0:w].astype(np.float32)
shade = 1 - 0.38 * np.exp(-(((x - 445) / 330) ** 2 + ((y - 520) / 420) ** 2))
cv2.imwrite(os.path.join(ART, 'shop.webp'), np.clip(back * shade[..., None], 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
cv2.imwrite(os.path.join(ART, 'shop-counter.webp'), cv2.imread(os.path.join(sys.argv[1], 'shop-counter.png'), cv2.IMREAD_UNCHANGED), [cv2.IMWRITE_WEBP_QUALITY, 86])
