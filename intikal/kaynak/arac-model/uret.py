# Araç resimlerini ve giriş sahnesini üretir. Blender'ın Python kitaplığı gerekir: python3 -m venv b && b/bin/pip install bpy pillow
#   b/bin/python uret.py modeller.py <ad,ad…> <png klasörü> 2 24 2      araç başına üç resim: -ust, -capraz, -maske
#   b/bin/python paketle.py <png klasörü> ../../gorsel/arac-<n>          uygulamanın resimleri (webp); yenisi yeni numaralı klasöre
#   b/bin/python uret.py sahne.py <png> 1560 820 28 2                    giriş ekranının sahnesi
#   b/bin/python sahne-isle.py <png> ../../gorsel/kapak-<n>.webp 1560 820
# bpy önce yüklenir (bmesh, mathutils onunla gelir), sonra betik koşar
import os
import runpy
import sys

import bpy  # noqa: F401

BURA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BURA)
b = os.path.join(BURA, sys.argv[1])
sys.argv = [b, '--'] + sys.argv[2:]
runpy.run_path(b, run_name='__main__')
