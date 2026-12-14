"""Original, deterministic tileable material maps for the Returned candidate.
Pure Python; no licensed texture inputs. RGB color is sRGB; ORM is linear.
"""
import math
import struct
import zlib


def png_rgb(size, pixels):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    stride = size * 3
    assert len(pixels) == size * stride
    rows = b''.join(b'\0' + pixels[i:i+stride] for i in range(0, len(pixels), stride))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b'')


def material_maps(kind, size=128):
    if kind not in ('cloth', 'bone', 'metal', 'stone') or size not in (64, 128, 256):
        raise ValueError('Unsupported material or resolution')
    colors = {'cloth': (48, 57, 57), 'bone': (172, 155, 124), 'metal': (91, 101, 97), 'stone': (105, 112, 105)}
    roughness = {'cloth': 221, 'bone': 190, 'metal': 125, 'stone': 205}
    height=[]
    # Integer-frequency waves wrap at the texture boundary. No PRNG or runtime dependency.
    for y in range(size):
        for x in range(size):
            u,v=2*math.pi*x/size,2*math.pi*y/size
            broad=.5*math.sin(3*u+2*v)+.27*math.sin(7*u-5*v)+.14*math.sin(13*u+11*v)
            if kind=='cloth': detail=.26*math.sin(32*u)*math.sin(32*v)+.12*math.cos(16*u+16*v)
            elif kind=='metal': detail=.18*math.sin(31*u+3*math.sin(4*v))
            elif kind=='bone': detail=.23*math.sin(23*u+13*v)*math.cos(7*u-19*v)
            else: detail=.32*math.sin(18*u+17*v)*math.cos(21*v-9*u)
            height.append(broad+detail)
    def byte(n):return max(0,min(255,round(n)))
    color=bytearray();orm=bytearray();normal=bytearray()
    for y in range(size):
        for x in range(size):
            h=height[y*size+x];color.extend(byte(c*(1+.22*h)) for c in colors[kind]);orm.extend((byte(238+12*h),byte(roughness[kind]+18*h),205 if kind=='metal' else 0))
            dx=(height[y*size+(x+1)%size]-height[y*size+(x-1)%size])*.42
            dy=(height[((y+1)%size)*size+x]-height[((y-1)%size)*size+x])*.42
            norm=math.sqrt(dx*dx+dy*dy+1);normal.extend(byte(127.5*(1+k/norm)) for k in (-dx,-dy,1))
    return {name:png_rgb(size,bytes(data)) for name,data in [('baseColor',color),('orm',orm),('normal',normal)]}
