"""Local depth projection for the West Bedroom. No remote services or audio."""
from pathlib import Path
import argparse
import gzip
import json
import struct

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

# One approximate pinhole camera for both exposures. Origin is 1.6 m above the floor.
W, H, F, EYE = 1672, 941, 950, 1.6
# Outline in the furnished reference. Keep the warm light spill at the foot of the bed.
OUTLINE = [
    (546,601),(556,567),(569,548),(591,533),(609,525),(636,521),(632,506),
    (694,514),(737,513),(777,505),(779,512),(787,511),(784,506),(845,516),
    (880,517),(921,509),(921,521),(947,528),(966,546),(983,573),(993,593),
    (1030,601),(1108,615),(1147,631),(1185,660),(1216,670),(1232,684),
    (1239,711),(1237,742),(1227,757),(1203,776),(1193,793),(1145,802),
    (1034,812),(913,820),(808,824),(776,823),(768,844),(750,854),(648,857),
    (607,849),(580,836),(592,828),(643,814),(658,794),(609,775),(579,750),
    (554,720),(546,694),(541,670),(541,639),(551,615),(553,603),
]


def inside(x, y):
    hit = np.zeros(np.broadcast_shapes(x.shape,y.shape), dtype=bool)
    a,b = OUTLINE[-1]
    for c,d in OUTLINE:
        if b != d:
            hit ^= ((y>b) != (y>d)) & (x < (c-a)*(y-b)/(d-b)+a)
        a,b = c,d
    return hit


def estimate(model, image):
    import onnxruntime as ort
    cfg = ort.SessionOptions()
    cfg.intra_op_num_threads = 4
    session = ort.InferenceSession(str(model), sess_options=cfg, providers=['CPUExecutionProvider'])
    pixels = np.asarray(image.convert('RGB').resize((924,518),Image.Resampling.BICUBIC),np.float32)/255
    x = (pixels-[.485,.456,.406])/[.229,.224,.225]
    inputs = {session.get_inputs()[0].name:x.transpose(2,0,1)[None].astype(np.float32)}
    return session.run(None,inputs)[0].squeeze()


class Layer:
    def __init__(self, name, source, model, cache):
        self.name = name
        self.source = source
        image = Image.open(source)
        assert image.size == (W,H), 'Use the supplied 1672 x 941 views'
        self.rgb = np.asarray(image.convert('RGB'))
        if cache:
            q = np.load(cache / (name+'.npy'), allow_pickle=False)
        else:
            q = estimate(model,image)
        self.disparity = gaussian_filter(q, sigma=2.1)
        self.bed = name=='west'

    def project(self, u, v):
        # Local relative depth is calibrated with the floor plane and the back wall.
        h,w = self.disparity.shape
        q = map_coordinates(self.disparity,[v*(h-1)/H,u*(w-1)/W],order=1)
        if self.bed:
            inv = 105+50*q
            # Limit the sharp dips at occlusion boundaries. Keep the foot above the rug.
            inv = np.maximum(inv,np.interp(v,[518,582,628,681,785],[211,217,248,301,329]))
            inv = np.maximum(inv, v-H/2+2.7)
        else:
            # Reduce stretching behind the narrow doorway and at the clerestory.
            inv = 104+49*np.maximum(q,1.25)
            # Hanging lamp cords run across the window and wall. Use a common
            # plane around each pendant to prevent the wire bending at that seam.
            for center in (552,971):
                lateral = np.clip((67-np.abs(u-center))/34,0,1)
                mask = lateral*np.clip((v-140)/46,0,1)*np.clip((540-v)/42,0,1)
                inv += (198-inv)*mask
            floor = np.clip((v-685)/80,0,1)
            inv = np.maximum(inv*(1-floor)+(v-H/2)*floor, v-H/2)
        z = EYE*F/inv
        return np.stack([(u-W/2)*z/F, EYE+(H/2-v)*z/F, -z],axis=-1).astype('<f4')

    def mesh(self):
        if self.bed:
            u,v = np.meshgrid(np.arange(532,1249,2),np.arange(498,865,2))
        else:
            u,v = np.meshgrid(np.linspace(0,W,305),np.linspace(0,H,172))
        width = u.shape[1]
        base = np.arange(u.size).reshape(u.shape)[:-1,:-1].ravel()
        tri = (base[:,None]+np.array([0,width,1,1,width,width+1])).reshape(-1,3)
        x,y = u.ravel(),v.ravel()
        if self.bed:
            tri = tri[inside(x[tri].mean(1),y[tri].mean(1))]
        ids,tri = np.unique(tri.ravel(),return_inverse=True)
        xyz = self.project(x[ids],y[ids])
        uv = np.column_stack([x[ids]/W,y[ids]/H]).astype('<f4')
        return xyz,tri.astype('<u2'),uv


def write_glb(path, layers):
    """glTF 2.0 binary with independent furniture and background, using intact source PNGs."""
    doc = dict(asset={'version':'2.0','generator':'Akwaaba · West Bedroom study'},scene=0,
               scenes=[{'nodes':[]}],nodes=[],meshes=[],accessors=[],buffers=[],bufferViews=[])
    data = bytearray()

    def view(blob):
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=len(blob)))
        data.extend(blob)
        data.extend(bytes(-len(data)%4))
        return len(doc['bufferViews'])-1

    def accessor(a, kind):
        acc = dict(bufferView=view(a.tobytes()),componentType=5126 if kind!='SCALAR' else 5123,
                   count=len(a),type=kind)
        if kind=='VEC3':
            acc.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        doc['accessors'].append(acc)
        return len(doc['accessors'])-1

    for i,(name,xyz,tri,uv,source) in enumerate(layers):
        assert len(xyz)<65535 and np.isfinite(xyz).all() and max(tri)<len(xyz)
        prim = {'attributes':{'POSITION':accessor(xyz,'VEC3')},'indices':accessor(tri,'SCALAR')}
        if source:
            prim['attributes']['TEXCOORD_0'] = accessor(uv,'VEC2')
            prim['material'] = i
            doc['extensionsUsed'] = ['KHR_materials_unlit']
            doc.setdefault('images',[]).append({'bufferView':view(source.read_bytes()),'mimeType':'image/png'})
            doc.setdefault('textures',[]).append({'source':i})
            doc.setdefault('materials',[]).append(dict(doubleSided=True,name=name,
                extensions={'KHR_materials_unlit':{}},
                pbrMetallicRoughness={'baseColorTexture':{'index':i},'metallicFactor':0}))
        doc['meshes'].append({'name':name,'primitives':[prim]})
        doc['nodes'].append({'name':name,'mesh':i})
        doc['scenes'][0]['nodes'].append(i)
    doc['buffers'] = [{'byteLength':len(data)}]
    meta = json.dumps(doc,separators=(',',':')).encode()
    meta += b' '*(-len(meta)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(data),len(meta),b'JSON')+
                     meta+struct.pack('<I4s',len(data),b'BIN\0')+data)


def write_spz(path, room, bed):
    """SPZ v2, degree zero, diagonal half-rate sampling. These are synthetic surfels."""
    v,u = np.indices((H,W))
    y,x = v[:,::2].ravel(),(u[:,::2]+v[:,:1]%2).ravel()
    u,v = x+.5,y+.5
    mask = inside(u,v)
    points = np.vstack([room.project(u,v),bed.project(u[mask],v[mask])])
    rgb = np.vstack([room.rgb[y,x],bed.rgb[y[mask],x[mask]]])
    # Slightly larger footprints where depth changes quickly, filling small gaps during motion.
    z = -points[:,2]
    sigma = z/F
    scales = np.column_stack([sigma,sigma,.65*sigma])
    fixed = np.rint(points*4096).astype('<i4').view(np.uint8).reshape(-1,4)[:,:3]
    colour = np.rint(127.5+(rgb.astype(float)-127.5)*(.15/.28209479177)).astype('u1')
    size = np.rint((np.log(scales)+10)*16).clip(0,255).astype('u1')
    n = len(points)
    with path.open('wb') as f, gzip.GzipFile(fileobj=f,mode='wb',compresslevel=6,mtime=0) as out:
        out.write(struct.pack('<4sII4B',b'NGSP',2,n,0,12,0,0))
        out.write(fixed.tobytes())
        out.write(bytes([255])*n)
        out.write(colour.tobytes())
        out.write(size.tobytes())
        out.write(bytes([128])*3*n)
    print(n,'synthetic splats')


def collider(path):
    # Coarse physics envelope for the original viewer, separate from the visual mesh.
    vertices,faces = [],[]
    def block(x0,x1,y0,y1,z0,z1):
        k = len(vertices)
        vertices.extend((x,y,z) for z in (z0,z1) for y in (y0,y1) for x in (x0,x1))
        for a,b,c,d in [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]:
            faces.extend([k+a,k+b,k+c,k+a,k+c,k+d])
    block(-4,4,-.16,0,-8,2)
    block(-4,4,0,4,-8,-7.7)
    block(-4,-3.4,0,4,-8,2)
    block(3.4,4,0,4,-8,2)
    block(-4,4,0,4,1.4,2)
    block(-1.2,1.6,0,.73,-7.25,-4.35)
    block(-1.25,1.35,.73,1.38,-7.25,-6.95)
    write_glb(path,[('Collision',np.array(vertices,'<f4'),np.array(faces,'<u2'),None,None)])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('images',type=Path)
    parser.add_argument('out',type=Path)
    src = parser.add_mutually_exclusive_group(required=True)
    src.add_argument('--model',type=Path)
    src.add_argument('--cache',type=Path)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    room = Layer('empty',args.images/'Empty-room.png',args.model,args.cache)
    bed = Layer('west',args.images/'West-bedroom.png',args.model,args.cache)
    write_glb(args.out/'west.glb',[(obj.name,*obj.mesh(),obj.source) for obj in (room,bed)])
    write_spz(args.out/'0-world-full_res.spz',room,bed)
    collider(args.out/'0-world.glb')
    world = {'world_id':'akwaaba-bedroom','display_name':'Akwaaba West Bedroom',
             'assets':{'mesh':{},'imagery':{},'splats':{'spz_urls':{'full_res':'0-world-full_res.spz'},
             'semantics_metadata':{'metric_scale_factor':1,'ground_plane_offset':0,'flip_y':False}},
             'caption':'Local depth projection of the West bedroom with an approximate collider.'},
             'world_marble_url':'','tags':['local','depth'],'world_prompt':None,'created_at':None,'updated_at':None}
    (args.out/'0-world.json').write_text(json.dumps(world,indent=2)+'\n')


if __name__=='__main__':
    main()
