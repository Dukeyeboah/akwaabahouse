"""Unproject local RGB-D captures into a static SPZ 2 cloud. No hosted model."""
import gzip
import json
import struct
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation

root = Path(sys.argv[1])
frames = json.loads((root / "frames.json").read_text())["frames"]


def scan(index, frame):
    intr = frame["camera"]["intrinsics"]
    ext = frame["camera"]["extrinsics"]
    width, height = intr["width"], intr["height"]
    # Capture writer uses one uncompressed FLOAT scanline per Y row.
    exr = (root / frame["depthFile"]).read_bytes()
    assert exr[:4] == b"v/1\x01"
    z = np.frombuffer(exr, "<f4", offset=len(exr) - height*(width+2)*4)
    z = z.reshape(height, width+2)[:, 2:]
    rgb = np.asarray(Image.open(root / frame["imageFile"]).convert("RGB"))
    step = 2 if index in (18,19) else 3
    yy, xx = np.mgrid[0:height:step, 0:width:step]
    xx = (xx+(yy//step+index)%step).clip(0, width-1)
    # Nearer views win if two samples share a small voxel. Keep background
    # colour at a finite radius so looking through glass still reaches sky.
    depth = np.nan_to_num(z[yy,xx], nan=29.0)
    points = np.stack([(xx+.5-intr["cx"])/intr["fx"],
                       (intr["cy"]-yy-.5)/intr["fy"],-np.ones_like(depth)], axis=2)
    points = (points*depth[:,:,None]).reshape(-1,3)
    world = Rotation.from_quat(ext["quaternion"]).apply(points) + ext["position"]
    # Enlarge footprints on receding surfaces. Ignore object silhouettes
    # where one neighbour sees the object and the other sees the background.
    pixel = depth / intr["fx"]
    dx = np.minimum(abs(z[yy,(xx+1).clip(max=width-1)]-depth),
                    abs(z[yy,(xx-1).clip(min=0)]-depth))
    dy = np.minimum(abs(z[(yy+1).clip(max=height-1),xx]-depth),
                    abs(z[(yy-1).clip(min=0),xx]-depth))
    slope = np.nan_to_num(np.hypot(dx,dy)/pixel, nan=0.0)
    gain = np.where(slope<5, np.minimum(1.95,np.hypot(1,slope*.73)),1)
    sigma = (pixel * step * .55 * gain).ravel()
    return world.astype('f4'),rgb[yy,xx].reshape(-1,3),sigma


parts = [scan(i, frame) for i, frame in enumerate(frames)]
xyz, rgb, scale = [np.concatenate(group) for group in zip(*parts)]
cell = np.floor(xyz/.012).astype('i8')
code = cell[:,0]+(cell[:,1]<<16)+(cell[:,2]<<32)
near = np.argsort(scale)
# Spatial order improves compression and keeps the cloud small enough for WebGL.
_, unique = np.unique(code[near], return_index=True)
keep = near[unique]
xyz, rgb, scale = xyz[keep],rgb[keep],scale[keep]
n = len(keep)
fixed = np.rint(xyz*4096).astype('<i4').view(np.uint8).reshape(-1,4)[:,:3]
colour = np.rint(127.5+(rgb.astype('f4')-127.5)*(.15/.28209479177)).astype('u1')
radius = np.rint((np.log(np.maximum(.0054,scale))+10)*16).clip(0,255).astype('u1')
with Path(sys.argv[2]).open('wb') as f, gzip.GzipFile(fileobj=f,mode='wb',compresslevel=6,mtime=0) as out:
    out.write(struct.pack('<4sII4B',b'NGSP',2,n,0,12,0,0))
    out.write(fixed.tobytes())
    out.write(bytes([255])*n)
    out.write(colour.tobytes())
    out.write(np.repeat(radius,3).tobytes())
    out.write(bytes([128])*3*n)
print(n,'synthetic full-room splats')
