#!/usr/bin/env python3
"""Convert embedded fixed-view PNGs to encrypted, per-level RHD1 packs."""
import argparse, base64, hashlib, json, pathlib, secrets, struct
import yaml
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("input", type=pathlib.Path, help="HA dashboard or card YAML/JSON")
p.add_argument("output", type=pathlib.Path, help="New private output directory (outside Git)")
p.add_argument("--www", type=pathlib.Path, help="Optional source directory for /local/*.png")
a = p.parse_args()
cfg = yaml.safe_load(a.input.read_text(encoding="utf-8"))
hosts = []

def find(obj):
    if isinstance(obj, dict):
        if isinstance(obj.get("floors"), list):
            hosts.append(obj)
        else:
            for v in obj.values():
                find(v)
    elif isinstance(obj, list):
        for v in obj:
            find(v)

find(cfg)
if not hosts:
    p.error("No multi-floor card found")
if a.output.exists():
    p.error("Output directory must not exist")
a.output.mkdir(mode=0o700, parents=True)
(a.output / "www").mkdir(mode=0o700)
count = 0
for host in hosts:
    for floor in host["floors"]:
        card = floor.get("card", {})
        project = card.get("project", {})
        fixed = project.get("fixedView")
        if not fixed:
            continue
        images = bytearray()
        refs = {}

        def encode(obj):
            if isinstance(obj, str):
                if obj.startswith("data:image/png;base64,"):
                    data = base64.b64decode(obj.split(",", 1)[1], validate=True)
                elif obj.startswith("/local/") and obj.lower().endswith(".png"):
                    if not a.www:
                        raise ValueError("Provide --www for local PNG assets")
                    root = a.www.resolve()
                    path = (root / obj[len("/local/"):]).resolve()
                    if root not in path.parents:
                        raise ValueError("Invalid local PNG path")
                    data = path.read_bytes()
                else:
                    return obj
                if not data.startswith(b"\x89PNG\r\n\x1a\n"):
                    raise ValueError("Invalid PNG asset")
                digest = hashlib.sha256(data).digest()
                if digest not in refs:
                    refs[digest] = [len(images), len(data)]
                    images.extend(data)
                return {"rhdImage": refs[digest]}
            if isinstance(obj, dict):
                return {k: encode(v) for k, v in obj.items()}
            if isinstance(obj, list):
                return [encode(v) for v in obj]
            return obj

        header = json.dumps(encode(fixed), ensure_ascii=False, separators=(",", ":")).encode()
        payload = b"RHD1" + struct.pack(">I", len(header)) + header + images
        key, iv = AESGCM.generate_key(256), secrets.token_bytes(12)
        encrypted = AESGCM(key).encrypt(iv, payload, b"RaptorHome HD 1")
        name = "raptorhome-private-" + secrets.token_hex(8) + ".bin"
        path = a.output / "www" / name
        path.write_bytes(encrypted)
        assert AESGCM(key).decrypt(iv, path.read_bytes(), b"RaptorHome HD 1") == payload
        floor["imagePack"] = {"url": "/local/" + name, "key": base64.b64encode(key).decode(),
                              "iv": base64.b64encode(iv).decode(), "bytes": len(encrypted)}
        del project["fixedView"]
        count += 1
        print(f"Level {count}: {len(refs)} unique PNGs, {len(encrypted)} encrypted bytes")
if not count:
    p.error("No embedded fixed views found")
dest = a.output / "dashboard.yaml"
dest.write_text(yaml.safe_dump(cfg, allow_unicode=True, sort_keys=False), encoding="utf-8")
dest.chmod(0o600)
print("Private output created. Do not commit the dashboard configuration or encryption keys.")
