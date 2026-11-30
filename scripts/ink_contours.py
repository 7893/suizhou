"""Pack OpenCV contours into the brush path format used by the Temple scroll."""

import base64

import cv2
import numpy as np


def write_varint(data, value):
    while value >= 128:
        data.append((value & 127) | 128)
        value >>= 7
    data.append(value)


def pack_contours(mask, tolerance, min_area):
    contours, _ = cv2.findContours(mask, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    paths = bytearray()
    for contour in contours:
        if cv2.contourArea(contour) < min_area:
            continue
        points = cv2.approxPolyDP(contour, tolerance, True).reshape(-1, 2)
        if len(points) < 3:
            continue
        write_varint(paths, len(points))
        write_varint(paths, int(points[0, 0]))
        write_varint(paths, int(points[0, 1]))
        for dx, dy in np.diff(points, axis=0).tolist():
            if -5 <= dx <= 5 and -5 <= dy <= 5:
                paths.append((dx + 5) * 11 + dy + 5)
            else:
                paths.append(255)
                write_varint(paths, 2 * abs(dx) - (dx < 0))
                write_varint(paths, 2 * abs(dy) - (dy < 0))
    return base64.b64encode(paths).decode("ascii")
