"""Pack the ENZO WORKS head90 VRM for guide.js. Requires NumPy and Pillow.

Run with the path to the registered mouthfix-v1 VRM as the only argument.
Only the compact mesh and texture atlas are needed at runtime.
"""
import gzip
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUTPUT = Path(__file__).resolve().parents[1] / "images"
# This order is the animation rig in guide.js, independent of VRM joint IDs.
BONES = """
hips spine chest neck head Ahoge_01
upper_arm.L lower_arm.L hand.L upper_arm.R lower_arm.R hand.R
upper_leg.L lower_leg.L foot.L upper_leg.R lower_leg.R foot.R
shoulder.L shoulder.R eye.L eye.R
Hair_Side_L_01 Hair_Side_L_02 Hair_Side_R_01 Hair_Side_R_02
Hair_Back_C_02 Hair_Back_L_02 Hair_Back_R_02 Hair_Bangs_C_01
Drawstring_left_01 Drawstring_right_01
""".split() + [
    f"{finger}_{segment}.{side}"
    for side in ("L", "R")
    for finger in ("index", "middle", "ring", "little", "thumb")
    for segment in ("proximal", "intermediate", "distal")
]
EXPRESSIONS = [
    ("blink", 2550), ("blink_smile", 3300), ("happy_eye", 14300),
    ("relaxed_eye", 15700), ("surprised_eye", 11600), ("brow_happy", 11500),
    ("brow_sad", 10700), ("brow_surprised", 4600), ("relaxed_mouth", 12700),
    ("happy_mouth", 1100), ("surprised_mouth", 1100),
]


def pack(source):
    glb = source.read_bytes()
    length = struct.unpack_from("<I", glb, 12)[0]
    doc = json.loads(glb[20:20 + length])
    data = memoryview(glb)[28 + length:]

    def read(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        dtype = {5126: "<f4", 5121: "u1", 5123: "<u2", 5125: "<u4"}[a["componentType"]]
        width = {"VEC3": 3, "VEC4": 4, "MAT4": 16, "VEC2": 2, "SCALAR": 1}[a["type"]]
        offset = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        assert "sparse" not in a and "byteStride" not in view
        return np.frombuffer(data, dtype, width * a["count"], offset).reshape(-1, width)

    skin, = doc["skins"]
    joints = skin["joints"]
    nodes = doc["nodes"]
    names = [nodes[j]["name"] for j in joints]
    selected = [names.index(name) for name in BONES]
    bind = read(skin["inverseBindMatrices"])[selected].reshape(-1, 4, 4)
    pivots = np.linalg.inv(bind.transpose(0, 2, 1))[:, :3, 3]
    parents = {child: i for i, node in enumerate(nodes) for child in node.get("children", [])}
    retained = {joints[j]: i for i, j in enumerate(selected)}

    def nearest(node):
        while node not in retained:
            if node not in parents:
                return 0
            node = parents[node]
        return retained[node]

    remap = np.array([nearest(j) for j in joints])
    # Reserve a bottom strip for the solid mouth and cord materials. Each
    # samples its centre so mipmaps do not pull colours from the face texture.
    tile = 768
    width, height = 2 * tile, 2 * tile + 64
    atlas = Image.new("RGB", (width, height))
    assert len(doc["textures"]) == 4
    for i, texture in enumerate(doc["textures"]):
        image = doc["images"][texture["source"]]
        view = doc["bufferViews"][image["bufferView"]]
        offset = view.get("byteOffset", 0)
        original = Image.open(io.BytesIO(data[offset:offset + view["byteLength"]]))
        tile_image = original.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS)
        atlas.paste(tile_image, (i % 2 * tile, i // 2 * tile))

    solids = {}
    for i, material in enumerate(doc["materials"]):
        props = material["pbrMetallicRoughness"]
        if "baseColorTexture" in props:
            continue
        x = len(solids) * 128
        linear = np.array(props["baseColorFactor"][:3])
        rgb = np.where(linear <= .0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - .055)
        atlas.paste(tuple(np.rint(rgb * 255).astype(int)), (x, width, x + 128, height))
        solids[i] = (x + 64, width + 32)

    vertices, indices, count = [], [], 0
    for mesh in doc["meshes"]:
        targets = mesh.get("extras", {}).get("targetNames", [])
        for primitive in mesh["primitives"]:
            # Face, tongue and teeth share accessors. Compact each draw range
            # before merging, keeping independent UVs without repeating the face.
            used, local = np.unique(read(primitive["indices"]).ravel(), return_inverse=True)
            attr = {k: read(v)[used] for k, v in primitive["attributes"].items()}
            n = len(used)
            packed = np.zeros((n, 56), dtype="u1")
            xyz = np.rint((attr["POSITION"] - [0, .68, 0]) * 42000)
            assert np.abs(xyz).max() <= 32767
            packed[:, :6] = xyz.astype("<i2").view("u1")
            mat = primitive["material"]
            if mat in solids:
                uv = np.tile(solids[mat], (n, 1))
            else:
                texture = doc["materials"][mat]["pbrMetallicRoughness"]["baseColorTexture"]["index"]
                uv = (attr["TEXCOORD_0"] + [texture % 2, texture // 2]) * tile
            packed[:, 6:10] = np.rint(uv / [width, height] * 65535).astype("<u2").view("u1")
            packed[:, 10:13] = np.rint(attr["NORMAL"] * 127).astype("i1").view("u1")
            weights = np.zeros((n, len(BONES)))
            np.add.at(weights, (np.arange(n)[:, None], remap[attr["JOINTS_0"]]), attr["WEIGHTS_0"])
            best = np.argsort(-weights, axis=1)[:, :4]
            packed[:, 13:17] = best
            packed[:, 17:21] = np.rint(np.take_along_axis(weights, best, 1) * 255)
            if targets:
                for slot, (name, scale) in enumerate(EXPRESSIONS):
                    target = primitive["targets"][targets.index("EA_" + name)]
                    delta = np.rint(read(target["POSITION"])[used] * scale)
                    assert np.abs(delta).max() <= 127
                    start = 21 + 3 * slot
                    packed[:, start:start + 3] = delta.astype("i1").view("u1")
            vertices.append(packed.tobytes())
            indices.append((local + count).astype("<u2").tobytes())
            count += n

    assert count < 65536 and len(pivots) == 62
    payload = struct.pack("<I", count) + pivots.astype("<f4").tobytes() + b"".join(vertices + indices)
    atlas.save(OUTPUT / "enzo-atlas.webp", quality=86, method=6)
    (OUTPUT / "enzo-mesh.bin").write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
    print(count, "vertices,", sum(map(len, indices)) // 6, "triangles")


if __name__ == "__main__":
    pack(Path(sys.argv[1]))
