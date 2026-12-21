"""Crea en img/tiras/ una copia ligera (720 px de alto) de cada still, para las tiras de la portada.
Los originales no se tocan. Uso, desde la carpeta de la web:  python3 herramientas/tiras.py
Necesita Pillow (pip install pillow)."""
import json
from pathlib import Path
from PIL import Image

ALTO = 720
usadas = set()
for proyecto in json.loads(Path("content/projects.json").read_text(encoding="utf-8"))["projects"]:
    for src in proyecto.get("stills") or []:
        destino = Path("img/tiras") / Path(src).relative_to("img")
        usadas.add(destino)
        if destino.exists() and destino.stat().st_mtime >= Path(src).stat().st_mtime:
            continue
        with Image.open(src) as im:
            icc = im.info.get("icc_profile")
            copia = im.convert("RGB")
            if copia.height > ALTO:
                copia = copia.resize((round(copia.width * ALTO / copia.height), ALTO), Image.LANCZOS)
            destino.parent.mkdir(parents=True, exist_ok=True)
            # 4:4:4 y calidad alta para no alterar el color
            copia.save(destino, "JPEG", quality=88, subsampling=0, progressive=True, icc_profile=icc)
            print(destino)
for vieja in Path("img/tiras").rglob("*.jpg"):
    if vieja not in usadas:
        vieja.unlink()
        print("borrada", vieja)
