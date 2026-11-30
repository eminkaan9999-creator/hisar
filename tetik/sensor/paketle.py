"""HISAR TETIK sensor yazilimi: derlenen uygulamadan (arduino-cli ciktisi) yayin dosyalarini uretir.

Kullanim:
  python3 paketle.py --dogrula                      depodaki en yeni surumu kendi uygulamasindan yeniden uretip karsilastirir
  python3 paketle.py --karsilastir out/build        derleme ciktisini (arduino-cli --output-dir) yayimlanan surumle karsilastirir
  python3 paketle.py --app HisarSensor.ino.bin --fw 8 --not "..." [--cikti tetik/firmware] [--yaz]
        --yaz verilmezse yalniz denetler ve ne yazacagini soyler; verilirse dosyalari, ota.json ve manifest.json'u yazar

Flash yerlesimi (4 MB, varsayilan bolumleme):
  0x1000  onyukleyici      0x8000  bolum tablosu      0x9000-0xE000  NVS (ayarlar: yazilmaz)
  0xE000  otadata (8192)   0x10000 uygulama
Dosyalar:
  hisar-sensor-vN-app.bin   yalniz uygulama: telefondan guncelleme (ota.json: boyut ve CRC32)
  hisar-sensor-vN-boot.bin  0x1000-0x9000 (onyukleyici + bolum tablosu), 32768 bayt
  hisar-sensor-vN-ota.bin   0xE000'den: otadata + uygulama
  hisar-sensor-vN.bin       0x0'dan tam goruntu (bosluklar 0xFF): bilgisayar guncelleyicisi
Onyukleyici, bolum tablosu ve otadata onceki surumden aynen alinir: degisen yalniz uygulamadir.
"""
import argparse, json, pathlib, re, sys, zlib

BURADA = pathlib.Path(__file__).resolve().parent
FW_DIR = BURADA.parent / "firmware"
BOOT_ADR, BOOT_SON, OTA_ADR, APP_ADR = 0x1000, 0x9000, 0xE000, 0x10000
APP_AZAMI = 0x140000          # varsayilan bolumlemede uygulama bolumu (1 310 720 bayt)


def surumler(d):
    out = []
    for f in d.glob("hisar-sensor-v*-app.bin"):
        m = re.fullmatch(r"hisar-sensor-v(\d+)-app\.bin", f.name)
        if m:
            out.append(int(m.group(1)))
    return sorted(out)


def uret(app, boot, otadata):
    """app + onceki surumun onyukleme bolgesi + otadata -> (ota, tam)"""
    assert len(boot) == BOOT_SON - BOOT_ADR, len(boot)
    assert len(otadata) == APP_ADR - OTA_ADR, len(otadata)
    ota = otadata + app
    tam = b"\xff" * BOOT_ADR + boot + b"\xff" * (OTA_ADR - BOOT_SON) + ota
    return ota, tam


def uygulama_denetle(app, fw):
    """ESP32 uygulama goruntusu mu, surum numarasi beklenen mi, bolume sigiyor mu."""
    hata = []
    if len(app) < 1024 or app[0] != 0xE9:
        hata.append("uygulama goruntusu degil (ilk bayt 0xE9 olmali)")
    if len(app) > APP_AZAMI:
        hata.append(f"uygulama bolume sigmiyor ({len(app)} > {APP_AZAMI})")
    if b"HISAR TETIK" not in app:
        hata.append("HISAR TETIK yazisi yok (yanlis dosya?)")
    return hata


def kaynak_surumu():
    m = re.search(r"^#define FW_VERSION (\d+)", (BURADA / "HisarSensor" / "HisarSensor.ino").read_text(encoding="utf-8"), re.M)
    return int(m.group(1)) if m else None


def karsilastir(d, kaynak, son, boot):
    """Derleme ciktisi: boyut, CRC, surum; kaynak yayimlanan surumdeyse yayimlanan dosyalarla fark."""
    import hashlib
    d = pathlib.Path(d)
    bul = lambda uz: next(iter(sorted(d.glob("*" + uz))), None)
    appf = next((f for f in sorted(d.glob("*.ino.bin"))), None)
    if not appf:
        sys.exit("derleme ciktisi yok: " + str(d))
    app = appf.read_bytes()
    fw = kaynak_surumu()
    print(f"kaynak surumu {fw}; uygulama {appf.name}: {len(app)} bayt, crc32 {zlib.crc32(app) & 0xFFFFFFFF}, sha256 {hashlib.sha256(app).hexdigest()[:16]}")
    hata = uygulama_denetle(app, fw)
    print("denetim:", "tamam" if not hata else "HATA: " + "; ".join(hata))
    bl, pt = bul(".bootloader.bin"), bul(".partitions.bin")
    if bl and pt:
        b, p = bl.read_bytes(), pt.read_bytes()
        yb = boot[: 0x8000 - BOOT_ADR].rstrip(b"\xff"); yp = boot[0x8000 - BOOT_ADR:]
        print(f"onyukleyici {len(b)} bayt: yayimlananla {'ayni' if b.rstrip(bytes([255])) == yb else 'FARKLI (' + str(len(yb)) + ' bayt)'}; "
              f"bolum tablosu {len(p)} bayt: {'ayni' if p == yp[:len(p)] else 'FARKLI'}")
    if fw == son:
        y = (kaynak / f"hisar-sensor-v{son}-app.bin").read_bytes()
        if y == app:
            print(f"yayimlanan surum {son} ile BAYT BAYT AYNI")
        else:
            n = sum(1 for i in range(min(len(y), len(app))) if y[i] != app[i])
            print(f"yayimlanan surum {son} ile farkli: boyut {len(y)} / {len(app)}, ortak kisimda {n} bayt farkli")
    sys.exit(1 if hata else 0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dogrula", action="store_true")
    ap.add_argument("--karsilastir")
    ap.add_argument("--app")
    ap.add_argument("--fw", type=int)
    ap.add_argument("--not", dest="aciklama", default="")
    ap.add_argument("--cikti", default=str(FW_DIR))
    ap.add_argument("--kaynak", default=str(FW_DIR), help="onceki surumun dosyalari")
    ap.add_argument("--yaz", action="store_true")
    a = ap.parse_args()
    kaynak = pathlib.Path(a.kaynak)
    vs = surumler(kaynak)
    if not vs:
        sys.exit("onceki surum bulunamadi: " + str(kaynak))
    son = vs[-1]
    oku = lambda ad: (kaynak / ad).read_bytes()
    boot = oku(f"hisar-sensor-v{son}-boot.bin")
    otadata = oku(f"hisar-sensor-v{son}-ota.bin")[: APP_ADR - OTA_ADR]

    if a.karsilastir:
        karsilastir(a.karsilastir, kaynak, son, boot)

    if a.dogrula:
        app = oku(f"hisar-sensor-v{son}-app.bin")
        ota, tam = uret(app, boot, otadata)
        ok = ota == oku(f"hisar-sensor-v{son}-ota.bin") and tam == oku(f"hisar-sensor-v{son}.bin")
        j = json.loads((kaynak / "ota.json").read_text(encoding="utf-8"))
        ok2 = j["fw"] == son and j["file"] == f"hisar-sensor-v{son}-app.bin" and j["size"] == len(app) and j["crc32"] == (zlib.crc32(app) & 0xFFFFFFFF)
        print(f"surum {son}: paketleme {'ayni' if ok else 'FARKLI'}; ota.json {'tutarli' if ok2 else 'TUTARSIZ'}")
        sys.exit(0 if ok and ok2 else 1)

    if not a.app or not a.fw:
        ap.error("--app ve --fw gerekli")
    app = pathlib.Path(a.app).read_bytes()
    hata = uygulama_denetle(app, a.fw)
    if a.fw <= son and pathlib.Path(a.cikti).resolve() == kaynak.resolve():
        hata.append(f"surum {a.fw} zaten var (en yeni {son})")
    if hata:
        sys.exit("HATA: " + "; ".join(hata))
    ota, tam = uret(app, boot, otadata)
    crc = zlib.crc32(app) & 0xFFFFFFFF
    bilgi = {"fw": a.fw, "file": f"hisar-sensor-v{a.fw}-app.bin", "size": len(app), "crc32": crc, "not": a.aciklama}
    print(json.dumps(bilgi, ensure_ascii=False))
    if not a.yaz:
        print("(yazilmadi: --yaz ile yazilir)")
        return
    cikti = pathlib.Path(a.cikti)
    cikti.mkdir(parents=True, exist_ok=True)
    (cikti / f"hisar-sensor-v{a.fw}-app.bin").write_bytes(app)
    (cikti / f"hisar-sensor-v{a.fw}-boot.bin").write_bytes(boot)
    (cikti / f"hisar-sensor-v{a.fw}-ota.bin").write_bytes(ota)
    (cikti / f"hisar-sensor-v{a.fw}.bin").write_bytes(tam)
    (cikti / "ota.json").write_text(json.dumps(bilgi, ensure_ascii=False), encoding="utf-8")
    mf = kaynak / "manifest.json"
    m = json.loads(mf.read_text(encoding="utf-8"))
    m["version"] = str(a.fw)
    for b in m["builds"]:
        for p in b["parts"]:
            p["path"] = re.sub(r"hisar-sensor-v\d+-", f"hisar-sensor-v{a.fw}-", p["path"])
    (cikti / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("yazildi:", cikti)


if __name__ == "__main__":
    main()
