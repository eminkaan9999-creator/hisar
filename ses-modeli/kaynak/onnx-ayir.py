# Üç ONNX modelini telefona uygun biçime getirir. Ağırlık değerleri DEĞİŞMEZ; yalnız grafikte aşağıdaki düzenlemeler yapılır.
#   python -I onnx-ayir.py <özgün model klasörü> <çıkış klasörü>
# 1) Ağırlıklar ayrı dosyada: çalışma zamanı onları doğrudan kendi belleğine alır, telefonda yükleme zirvesi düşer.
# 2) Ana modelin durum giriş/çıkışlarındaki sabit 512 kare değişken yapılır (yalnız tanım; grafik zaten dolu kısmı kullanır): kısa sözde
#    her adımda kopyalanan durum küçülür. Çıktı özgün modelle örnek örnek aynıdır.
# 3) Çözücü (sesi üreten model): çarpımlar ondalık yapılır. Özgün dosyada her çarpımın girişi çalışırken 8 bite indiriliyordu
#    (DynamicQuantizeLinear + MatMulInteger); bu, sese −21 dB düzeyinde pürüz katıyordu ve parça boyuna göre değişiyordu. Aynı 8 bitlik
#    ağırlıklar yükleme sırasında ondalığa çevrilir (dosya büyümez), giriş olduğu gibi çarpılır.
# 4) Çözücünün hiç kullanmadan geri verdiği durumlar (kodlayıcıdan kalma, Identity) giriş ve çıkıştan çıkarılır: boşuna kopyalanmaz.
# 5) Grafikteki ara boy bilgileri (value_info) silinir (çalışma zamanı kendisi çıkarır).
import os
import sys

import numpy as np
import onnx
from onnx import external_data_helper as dis
from onnx import helper, numpy_helper

ADLAR = {"flow_lm_main_int8.onnx": "ana", "flow_lm_flow_int8.onnx": "akis", "mimi_decoder_int8.onnx": "coz"}


def esnek_durum(g):
    for v in list(g.input) + list(g.output):
        boy = v.type.tensor_type.shape.dim
        if "state_" in v.name and len(boy) == 4 and boy[1].dim_value == 512:
            boy[1].ClearField("dim_value")
            boy[1].dim_param = "durum_boyu"


def ondalik_carpim(g):
    """DynamicQuantizeLinear + MatMulInteger + Cast + Mul → Cast(ağırlık) + Mul(ölçek) + MatMul."""
    agirlik = {i.name: i for i in g.initializer}
    ureten = {o: n for n in g.node for o in n.output}
    tuketen = {}
    for n in g.node:
        for x in n.input:
            tuketen.setdefault(x, []).append(n)
    yerine, sil, sayi = {}, set(), 0
    for n in g.node:
        if n.op_type != "MatMulInteger":
            continue
        giris = ureten[n.input[0]].input[0]
        assert ureten[n.input[0]].op_type == "DynamicQuantizeLinear"
        assert int(numpy_helper.to_array(agirlik[n.input[3]])) == 0  # ağırlık simetrik nicemlenmiş
        cevir = tuketen[n.output[0]][0]
        carp = tuketen[cevir.output[0]][0]
        olcek = [x for x in carp.input if x != cevir.output[0]][0]
        olcek = [x for x in ureten[olcek].input if x in agirlik][0]
        w = n.input[1]
        yerine[id(carp)] = [
            helper.make_node("Cast", [w], [w + "_o"], to=onnx.TensorProto.FLOAT, name=w + "_o"),
            helper.make_node("Mul", [w + "_o", olcek], [w + "_f"], name=w + "_f"),
            helper.make_node("MatMul", [giris, w + "_f"], [carp.output[0]], name=n.name + "_f"),
        ]
        sil |= {id(n), id(cevir), id(carp)}
        sayi += 1
    yeni = []
    for n in g.node:
        yeni += yerine.get(id(n), [] if id(n) in sil else [n])
    del g.node[:]
    g.node.extend(yeni)
    return sayi


def bos_durumlar(g):
    """Yalnız Identity ile geri verilen durumları giriş ve çıkıştan çıkarır."""
    tuketen = {}
    for n in g.node:
        for x in n.input:
            tuketen.setdefault(x, []).append(n)
    bos = {v.name for v in g.input if [n.op_type for n in tuketen.get(v.name, [])] == ["Identity"]}
    cikis = {o for n in g.node if n.op_type == "Identity" and n.input[0] in bos for o in n.output}
    for alan, adlar in ((g.input, bos), (g.output, cikis)):
        kalan = [v for v in alan if v.name not in adlar]
        del alan[:]
        alan.extend(kalan)
    kalan = [n for n in g.node if not (n.op_type == "Identity" and n.input[0] in bos)]
    del g.node[:]
    g.node.extend(kalan)
    return sorted(bos, key=lambda x: int(x.split("_")[1]))


def buda(g):
    """Kullanılmayan düğüm ve ağırlıkları atar."""
    while True:
        gerek = {x for n in g.node for x in n.input} | {o.name for o in g.output}
        kalan = [n for n in g.node if any(o in gerek for o in n.output)]
        if len(kalan) == len(g.node):
            break
        del g.node[:]
        g.node.extend(kalan)
    gerek = {x for n in g.node for x in n.input}
    kalan = [i for i in g.initializer if i.name in gerek]
    del g.initializer[:]
    g.initializer.extend(kalan)


kaynak, cikis = sys.argv[1:3]
os.makedirs(cikis, exist_ok=True)
for dosya, ad in ADLAR.items():
    m = onnx.load(os.path.join(kaynak, dosya))
    g = m.graph
    if ad == "ana":
        esnek_durum(g)
    if ad == "coz":
        print("ondalığa çevrilen çarpım:", ondalik_carpim(g), "· çıkarılan boş durum:", len(bos_durumlar(g)))
        buda(g)
    del g.value_info[:]
    onnx.checker.check_model(m)
    veri = ad + ".agirlik"
    if os.path.exists(os.path.join(cikis, veri)):
        os.remove(os.path.join(cikis, veri))
    dis.convert_model_to_external_data(m, all_tensors_to_one_file=True, location=veri, size_threshold=1024, convert_attribute=False)
    onnx.save(m, os.path.join(cikis, ad + ".onnx"))
    print(ad, os.path.getsize(os.path.join(cikis, ad + ".onnx")), os.path.getsize(os.path.join(cikis, veri)))
