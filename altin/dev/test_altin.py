"""Hisar Altın - tarayıcı testleri.
Fiyat kaynakları gerçek yanıtlardan alınmış örneklerle (fixtures/) taklit edilir; ağa çıkılmaz.
Gereken: Python 3, playwright ve bir Chrome/Chromium (CHROME ortam değişkeniyle yolu verilebilir).
Kullanım: python3 test_altin.py <uygulama_klasoru> <ekran_goruntusu_klasoru>
Örnek:    python3 altin/dev/test_altin.py altin /tmp/altin-cikti
Sunucu uygulama klasörünün bir üstünü (depo kökünü) yayınlar; eski /mihenk/ yönlendirmesi de böyle denenir.
"""
import copy
import os
import http.server
import json
import socketserver
import sys
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

APP = Path(sys.argv[1]).resolve()
OUT = Path(sys.argv[2]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
FIX = Path(__file__).resolve().parent / "fixtures"
V4 = json.loads((FIX / "v4.json").read_text(encoding="utf-8"))
V3 = json.loads((FIX / "v3.json").read_text(encoding="utf-8"))
GPA = json.loads((FIX / "gp_altin.json").read_text(encoding="utf-8"))
GPD = json.loads((FIX / "gp_doviz.json").read_text(encoding="utf-8"))
IST = timezone(timedelta(hours=3))
PORT = 8765
ROOT = f"http://localhost:{PORT}/"
BASE = f"{ROOT}{APP.name}/"

results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (f"  -> {detail}" if detail and not cond else ""))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(APP.parent), **k)

    def log_message(self, *a):
        pass


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


def stamp(dt):
    return dt.astimezone(IST).strftime("%Y-%m-%d %H:%M:%S")


class Scenario:
    """Her kaynağın nasıl yanıt vereceğini tutar; test sırasında değiştirilebilir."""

    def __init__(self, now):
        self.now = now          # sayfanın saati (datetime, aware)
        self.t0 = now           # takılı kaynak bu ana göre sabit bir saat verir
        self.v4 = "ok"          # ok | fail | html | nogram | stale
        self.v3 = "ok"          # ok | fail | stale
        self.gp = "ok"          # ok | fail
        self.version = 2
        self.v4_data = copy.deepcopy(V4)
        self.v3_data = copy.deepcopy(V3)
        self.log = []           # (url, headers)

    def count(self, part):
        return sum(1 for u, _ in self.log if part in u)

    def handle(self, route):
        req = route.request
        url = req.url
        self.log.append((url, dict(req.headers)))
        cors = {"access-control-allow-origin": "*", "content-type": "application/json",
                "cache-control": "max-age=315360000"}
        if "fonts.googleapis.com" in url or "fonts.gstatic.com" in url:
            return route.abort()
        if "finans.truncgil.com/v4/" in url:
            if self.v4 == "fail":
                return route.abort()
            if self.v4 == "html":
                return route.fulfill(status=200, headers={**cors, "content-type": "text/html"}, body="<html>bakim</html>")
            d = copy.deepcopy(self.v4_data)
            if self.v4 == "nogram":
                d.pop("GRA", None)
            d["Update_Date"] = stamp(self.t0 - timedelta(hours=2) if self.v4 == "stale" else self.now - timedelta(minutes=1))
            return route.fulfill(status=200, headers=cors, body=json.dumps(d, ensure_ascii=False))
        if "finans.truncgil.com/v3/" in url:
            if self.v3 == "fail":
                return route.abort()
            d = copy.deepcopy(self.v3_data)
            d["Update_Date"] = stamp(self.t0 - timedelta(hours=2, minutes=5) if self.v3 == "stale" else self.now - timedelta(minutes=9))
            return route.fulfill(status=200, headers=cors, body=json.dumps(d, ensure_ascii=False))
        if "api.genelpara.com" in url:
            if self.gp == "fail":
                return route.abort()
            body = GPD if "list=doviz" in url else GPA
            return route.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json; charset=utf-8"},
                                 body=json.dumps(body, ensure_ascii=False))
        if "version.json" in url:
            return route.fulfill(status=200, headers={"content-type": "application/json"}, body=json.dumps({"v": self.version}))
        return route.continue_()


IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"


def new_page(browser, sc, width=375, height=812, storage=None, scale=2, user_agent=None, init=None):
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=scale,
                              locale="tr-TR", timezone_id="Europe/Istanbul", storage_state=storage,
                              has_touch=True, is_mobile=True, user_agent=user_agent)
    page = ctx.new_page()
    if init:
        page.add_init_script(init)
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "net::" not in m.text else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.clock.install(time=sc.now)
    page.add_init_script("window.__f=[];(function(){var of=window.fetch;window.fetch=function(u,o){window.__f.push([String(u),o&&o.cache]);return of.apply(this,arguments);};})();")
    page.route("**/*", sc.handle)
    return ctx, page, errors


def txt(page, sel):
    import re
    return re.sub(r"\n+", "\n", page.locator(sel).inner_text().replace(chr(160), " ")).strip()


def row(page, name):
    r = page.locator("table.liste tbody tr", has=page.locator("th", has_text=name)).first
    cells = r.locator("td")
    return r, cells.nth(0).inner_text().split("\n")[0].strip(), cells.nth(1).inner_text().split("\n")[0].strip()


def wait_status(page, text, timeout=6000):
    page.wait_for_function("t => document.getElementById('durumYazi').textContent.indexOf(t) >= 0", arg=text, timeout=timeout)


def main():
    httpd = Server(("localhost", PORT), Quiet)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    now = datetime(2026, 12, 7, 21, 58, 30, tzinfo=IST)
    with sync_playwright() as p:
        chrome = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
        browser = p.chromium.launch(executable_path=chrome, args=["--no-sandbox"]) if chrome else p.chromium.launch()

        # --- T1: olağan akış -------------------------------------------------
        sc = Scenario(now)
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        wait_status(page, "Canlı")
        check("T1 durum 'Canlı, 21:57 fiyatları'", txt(page, "#durumYazi") == "Canlı, 21:57 fiyatları", txt(page, "#durumYazi"))
        check("T1 gram satış 6.168,31", txt(page, "#gramSatis .tam") == "6.168" and txt(page, "#gramSatis .kusur") == ",31", txt(page, "#gramSatis"))
        check("T1 gram alış 6.167,37 ₺", txt(page, "#gramAlis") == "6.167,37 ₺", txt(page, "#gramAlis"))
        check("T1 gram değişim ▼ %0,65", txt(page, "#gramDegisim") == "▼ %0,65", txt(page, "#gramDegisim"))
        check("T1 dolar 51,0156 / alış 51,0020", txt(page, "#usdSatis") == "51,0156" and txt(page, "#usdAlis") == "51,0020", txt(page, "#usdSatis") + " | " + txt(page, "#usdAlis"))
        check("T1 euro 55,5382 ▲ %0,48", txt(page, "#eurSatis") == "55,5382" and txt(page, "#eurDegisim") == "▲ %0,48", txt(page, "#eurSatis") + " | " + txt(page, "#eurDegisim"))
        _, a, s = row(page, "Çeyrek altın")
        check("T1 çeyrek 10.082,00 / 10.248,00", (a, s) == ("10.082,00", "10.248,00"), f"{a} / {s}")
        _, a, s = row(page, "22 ayar bilezik")
        check("T1 bilezik 5.626,79 / 5.833,34", (a, s) == ("5.626,79", "5.833,34"), f"{a} / {s}")
        _, a, s = row(page, "Ons altın")
        check("T1 ons v3'ten ($3.766,62 / $3.767,23)", (a, s) == ("$3.766,62", "$3.767,23"), f"{a} / {s}")
        _, a, s = row(page, "Gümüş")
        check("T1 gümüş 73,70 / 73,78", (a, s) == ("73,70", "73,78"), f"{a} / {s}")
        r, _, _ = row(page, "Gremse altın")
        check("T1 diğer ziynet satırları kapalı", not r.is_visible())
        page.click("#digerDugme")
        r, a, s = row(page, "Beşli altın")
        check("T1 düğmeyle diğer ziynet açılır", r.is_visible() and (a, s) == ("200.839,18", "204.807,70"), f"{a} / {s}")
        check("T1 düğme yazısı 'gizle' olur", "gizle" in txt(page, "#digerDugme"))
        check("T1 dipnot kaynağı söyler", "Trunçgil Finans" in txt(page, "#dipnot"))
        check("T1 dipnot yatırım tavsiyesi olmadığını söyler", "Yatırım tavsiyesi değildir." in txt(page, "#dipnot"))
        check("T1 ad Hisar Altın", page.title() == "Hisar Altın" and txt(page, ".marka").startswith("Hisar Altın"), page.title() + " | " + txt(page, ".marka"))
        check("T1 masaüstü tarayıcıda kurulum ipucu yok", not page.locator("#ipucu").is_visible())
        v4req = [(u, h) for u, h in sc.log if "truncgil.com/v4/" in u]
        check("T1 v4 isteği bellek atlatma damgalı", len(v4req) == 1 and "_=" in v4req[0][0], str([u for u, _ in v4req]))
        modes = page.evaluate("window.__f.filter(x => x[0].indexOf('truncgil') >= 0 || x[0].indexOf('genelpara') >= 0 || x[0].indexOf('version.json') >= 0).map(x => x[1])")
        check("T1 bütün veri istekleri tarayıcı belleğini atlıyor (no-store)", len(modes) >= 3 and all(m == "no-store" for m in modes), str(modes))
        check("T1 GenelPara'ya gereksiz istek yok", sc.count("genelpara") == 0)
        check("T1 uyarı kutusu gizli", not page.locator("#uyari").is_visible())
        sw = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("T1 yatay kayma yok (375)", sw <= 0, str(sw))
        page.screenshot(path=str(OUT / "fiyatlar-375.png"), full_page=True)
        page.screenshot(path=str(OUT / "fiyatlar-375-ilk-ekran.png"))

        # --- T7: kendiliğinden yenileme + değişen fiyatın parlaması -----------
        sc.v4_data["GRA"]["Selling"] = 6171.02
        sc.v4_data["GRA"]["Buying"] = 6170.11
        sc.v4_data["CEYREKALTIN"]["Selling"] = 10240
        sc.now = now + timedelta(seconds=65)
        before = sc.count("truncgil.com/v4/")
        page.clock.fast_forward(65000)
        page.wait_for_function("document.querySelector('#gramSatis .tam').textContent === '6.171'", timeout=6000)
        check("T7 65 sn sonra kendiliğinden yeni istek", sc.count("truncgil.com/v4/") == before + 1, str(sc.count("truncgil.com/v4/") - before))
        check("T7 yeni fiyat ekranda (6.171,02)", txt(page, "#gramSatis .kusur") == ",02")
        check("T7 artan fiyat yeşil parlıyor", "artti" in (page.get_attribute("#gramSatis", "class") or ""))
        r, _, s = row(page, "Çeyrek altın")
        check("T7 düşen fiyat kızıl parlıyor", s == "10.240,00" and "azaldi" in (r.locator("td").nth(1).get_attribute("class") or ""), s)
        check("T7 durum saati ilerledi (21:58)", txt(page, "#durumYazi") == "Canlı, 21:58 fiyatları", txt(page, "#durumYazi"))

        # --- T8: arka plandan dönünce yenileme --------------------------------
        sc.now = sc.now + timedelta(seconds=30)
        page.clock.fast_forward(30000)
        before = sc.count("truncgil.com/v4/")
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_timeout(300)
        check("T8 uygulamaya dönünce hemen yenilenir", sc.count("truncgil.com/v4/") == before + 1, str(sc.count("truncgil.com/v4/") - before))

        # --- T9: hesaplayıcı --------------------------------------------------
        sc.v4_data = copy.deepcopy(V4)
        page.click("#yenile")
        page.wait_for_function("document.querySelector('#gramSatis .tam').textContent === '6.168'", timeout=6000)
        page.click("#sekmeHesap")
        check("T9 hesap sekmesi açılır", page.locator("#panelHesap").is_visible() and not page.locator("#panelFiyat").is_visible())
        check("T9 boşken yönlendirme yazısı", "Miktarı yazınca" in txt(page, "#sonuc"), txt(page, "#sonuc"))
        page.fill("#miktar", "10")
        t = txt(page, "#sonuc")
        check("T9 10 gram: bozdur 61.673,70 ₺", "Bozdurursan\n61.673,70 ₺" in t, t)
        check("T9 10 gram: satın al 61.683,10 ₺", "Satın alırsan\n61.683,10 ₺" in t, t)
        check("T9 hesap notu fiyat saatini söyler", "fiyatlarıyla yapıldı" in txt(page, "#hesapNot"), txt(page, "#hesapNot"))
        page.select_option("#tur", "ceyrek")
        page.fill("#miktar", "2,5")
        t = txt(page, "#sonuc")
        check("T9 2,5 çeyrek: 25.205,00 / 25.620,00", "25.205,00 ₺" in t and "25.620,00 ₺" in t and txt(page, "#birim") == "adet", t)
        page.fill("#miktar", "2.5")
        check("T9 nokta da ondalık sayılır", "25.205,00 ₺" in txt(page, "#sonuc") and "2,5 adet × alış fiyatı 10.082,00 ₺" in txt(page, "#sonuc"), txt(page, "#sonuc"))
        page.select_option("#tur", "usd")
        page.fill("#miktar", "100")
        t = txt(page, "#sonuc")
        check("T9 100 dolar: 5.100,20 / 5.101,56", "5.100,20 ₺" in t and "5.101,56 ₺" in t and "100 dolar × alış fiyatı 51,0020 ₺" in t, t)
        page.fill("#miktar", "abc")
        check("T9 harf yazılınca uyarı", "Yalnızca rakam yaz" in txt(page, "#sonuc"), txt(page, "#sonuc"))
        page.click(".ikili button[data-yon=miktar]")
        check("T9 TL yönünde etiket 'Tutar', birim ₺", txt(page, "#miktarEtiket") == "Tutar" and txt(page, "#birim") == "₺")
        page.select_option("#tur", "ceyrek")
        page.fill("#miktar", "50.000")
        t = txt(page, "#sonuc")
        check("T9 50.000 TL: 4 adet çeyrek, 9.008,00 ₺ artar", "4 adet" in t and "50.000 ₺ ÷ satış fiyatı 10.248,00 ₺. 9.008,00 ₺ artar." in t, t)
        page.select_option("#tur", "gram")
        t = txt(page, "#sonuc")
        check("T9 50.000 TL: 8,11 gram", "8,11 gram" in t, t)
        page.fill("#miktar", "5000")
        page.select_option("#tur", "tam")
        t = txt(page, "#sonuc")
        check("T9 yetmeyen tutar açıklanır", "0 adet" in t and "yetmiyor" in t, t)
        page.select_option("#tur", "gram")
        page.fill("#miktar", "1.250,75")
        page.click(".ikili button[data-yon=tl]")
        t = txt(page, "#sonuc")
        check("T9 binlik ayraçlı giriş (1.250,75 gram)", "7.713.838,03 ₺" in t, t)   # 1250.75 * 6167.37
        sw = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("T9 hesap sekmesinde yatay kayma yok", sw <= 0, str(sw))
        page.fill("#miktar", "10")
        page.screenshot(path=str(OUT / "hesap-375.png"), full_page=True)
        opts = page.locator("#tur option").all_inner_texts()
        check("T9 ons hesaplayıcıda yok, 18 tür var", "Ons altın" not in opts and len(opts) == 18, str(len(opts)))
        state = ctx.storage_state()
        son_saat = (sc.now - timedelta(minutes=1)).strftime("%H:%M")
        check("T1-9 konsol hatası yok", not errors, str(errors))
        ctx.close()

        # --- kalıcılık: hesap seçimi ve son fiyatlar ---------------------------
        sc5 = Scenario(now + timedelta(minutes=10))
        sc5.v4 = sc5.v3 = sc5.gp = "fail"
        ctx, page, errors = new_page(browser, sc5, storage=state)
        page.goto(BASE)
        wait_status(page, "Bağlantı yok")
        check("T5 bağlantı yokken son fiyatlar gösterilir", txt(page, "#gramSatis .tam") == "6.168", txt(page, "#gramSatis"))
        check("T5 uyarı nedeni ve saati söyler", f"Fiyat kaynaklarına ulaşılamıyor. {son_saat} fiyatları gösteriliyor." == txt(page, "#uyariYazi"), txt(page, "#uyariYazi"))
        check("T5 durum satırı uyarıyı tekrarlamaz", not page.locator("#durum").is_visible())
        check("T5 eski fiyatlar soluk", page.evaluate("document.body.classList.contains('bayat')"))
        check("T5 'Yeniden dene' düğmesi görünür", page.locator("#tekrar").is_visible())
        page.click("#sekmeHesap")
        check("T5 hesap seçimi hatırlanır (gram, 10)", page.input_value("#tur") == "gram" and page.input_value("#miktar") == "10")
        check("T5 hesap notu eskimiş fiyatı söyler", "eskimiş olabilir" in txt(page, "#hesapNot"), txt(page, "#hesapNot"))
        page.click("#sekmeFiyat")
        page.screenshot(path=str(OUT / "baglanti-yok-375.png"))
        # bağlantı geri gelir
        sc5.v4 = sc5.v3 = sc5.gp = "ok"
        page.click("#tekrar")
        wait_status(page, "Canlı")
        check("T6 bağlantı gelince canlıya döner", not page.evaluate("document.body.classList.contains('bayat')") and not page.locator("#uyari").is_visible())
        check("T5-6 konsol hatası yok", not errors, str(errors))
        ctx.close()

        # --- T2: v4 düşerse v3 ------------------------------------------------
        for mode in ("fail", "html", "nogram"):
            sc = Scenario(now)
            sc.v4 = mode
            ctx, page, errors = new_page(browser, sc)
            page.goto(BASE)
            wait_status(page, "Canlı")
            check(f"T2 v4 {mode}: v3 fiyatı (6.178,18)", txt(page, "#gramSatis .tam") == "6.178" and txt(page, "#gramSatis .kusur") == ",18", txt(page, "#gramSatis"))
            check(f"T2 v4 {mode}: saat v3'ün (21:49)", txt(page, "#durumYazi") == "Canlı, 21:49 fiyatları", txt(page, "#durumYazi"))
            check(f"T2 v4 {mode}: konsol hatası yok", not errors, str(errors))
            ctx.close()

        # --- T3: Trunçgil tümden düşerse GenelPara -----------------------------
        sc = Scenario(now)
        sc.v4 = sc.v3 = "fail"
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        wait_status(page, "Canlı")
        check("T3 GenelPara fiyatı (6.175,81)", txt(page, "#gramSatis .tam") == "6.175" and txt(page, "#gramSatis .kusur") == ",81", txt(page, "#gramSatis"))
        check("T3 dipnot GenelPara der", "GenelPara" in txt(page, "#dipnot"), txt(page, "#dipnot"))
        _, a, s = row(page, "Ons altın")
        check("T3 ons GenelPara'dan", (a, s) == ("$3.762,92", "$3.763,54"), f"{a} / {s}")
        check("T3 dolar GenelPara'dan", txt(page, "#usdSatis") == "51,0132", txt(page, "#usdSatis"))
        check("T3 değişim işareti doğru (▼ %0,53)", txt(page, "#gramDegisim") == "▼ %0,53", txt(page, "#gramDegisim"))
        # yedek kaynakta yenileme 2 dakikada bir
        b = sc.count("genelpara.com/json/?list=altin")
        sc.now = now + timedelta(seconds=70)
        page.clock.fast_forward(70000)
        page.wait_for_timeout(200)
        check("T3 yedek kaynakta 70 sn'de yeni GenelPara isteği yok", sc.count("genelpara.com/json/?list=altin") == b, str(sc.count("genelpara.com/json/?list=altin") - b))
        check("T3 konsol hatası yok", not errors, str(errors))
        ctx.close()

        # --- T4: hiç veri yok, bağlantı yok ------------------------------------
        sc = Scenario(now)
        sc.v4 = sc.v3 = sc.gp = "fail"
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        wait_status(page, "Bağlantı yok")
        check("T4 açıklayıcı hata yazısı", "Fiyat kaynaklarına ulaşılamıyor. Kendiliğinden yeniden denenecek." == txt(page, "#uyariYazi"), txt(page, "#uyariYazi"))
        check("T4 fiyat yerine çizgi", txt(page, "#gramSatis .tam") == "—")
        check("T4 veri yokken boş tablo ve açma düğmesi görünmez", page.locator("table.liste:visible").count() == 0 and not page.locator("#digerDugme").is_visible())
        page.screenshot(path=str(OUT / "veri-yok-375.png"))
        # kendiliğinden yeniden deneme (8 sn sonra)
        b = sc.count("truncgil.com/v4/")
        sc.v4 = sc.v3 = "ok"
        page.clock.fast_forward(10000)
        wait_status(page, "Canlı")
        check("T4 kendiliğinden yeniden dener ve düzelir", sc.count("truncgil.com/v4/") == b + 1 and txt(page, "#gramSatis .tam") == "6.168")
        check("T4 konsol hatası yok", not errors, str(errors))
        ctx.close()

        # --- T12: internet kesilir ve geri gelir --------------------------------
        sc = Scenario(now)
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        wait_status(page, "Canlı")
        ctx.set_offline(True)
        sc.v4 = sc.v3 = sc.gp = "fail"      # taklit yanıtlar çevrimdışıyken de dönerdi; gerçekteki gibi kes
        page.click("#yenile")
        wait_status(page, "Bağlantı yok")
        check("T12 internet yokken nedenini söyler", txt(page, "#uyariYazi") == "İnternet bağlantısı yok. 21:57 fiyatları gösteriliyor.", txt(page, "#uyariYazi"))
        sc.v4 = sc.v3 = sc.gp = "ok"
        ctx.set_offline(False)
        wait_status(page, "Canlı")
        check("T12 internet gelince kendiliğinden canlıya döner", not page.locator("#uyari").is_visible() and page.locator("#durum").is_visible())
        page.wait_for_timeout(900)
        check("T12 yenile oku dönmeyi bırakır", "doner" not in (page.get_attribute("#yenile", "class") or ""), page.get_attribute("#yenile", "class"))
        page.click("#yenile")
        check("T12 dokununca ok döner", "doner" in (page.get_attribute("#yenile", "class") or ""))
        page.wait_for_timeout(900)
        check("T12 istek bitince ok durur", "doner" not in (page.get_attribute("#yenile", "class") or ""))
        page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
        gap = page.evaluate("document.querySelector('.sekmeler').getBoundingClientRect().top - document.getElementById('dipnot').getBoundingClientRect().bottom")
        check("T12 sayfa sonunda yazı sekmelerin altında kalmaz", gap >= 12, str(gap))
        ctx.close()

        # --- T6: Trunçgil takılı kalırsa GenelPara -----------------------------
        sc = Scenario(now)
        sc.v4 = sc.v3 = "stale"
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        wait_status(page, "Canlı")
        check("T6 takılı kaynakta GenelPara'ya geçer", txt(page, "#gramSatis .tam") == "6.175" and "GenelPara" in txt(page, "#dipnot"), txt(page, "#gramSatis"))
        b = sc.count("genelpara.com/json/?list=altin")
        sc.now = now + timedelta(seconds=125)
        page.clock.fast_forward(125000)
        page.wait_for_timeout(200)
        check("T6 GenelPara'ya 5 dakikada birden sık sorulmaz", sc.count("genelpara.com/json/?list=altin") == b, str(sc.count("genelpara.com/json/?list=altin") - b))
        sc.gp = "fail"
        sc.now = now + timedelta(seconds=430)
        page.clock.fast_forward(305000)
        page.wait_for_timeout(300)
        t = txt(page, "#durumYazi")
        check("T6 ikisi de yoksa eski fiyat dürüstçe söylenir", t.startswith("Son fiyat 19:58.") and "yeni fiyat göndermedi" in t, t)
        check("T6 konsol hatası yok", not errors, str(errors))
        ctx.close()

        # --- T10: dar ve geniş ekranlar ----------------------------------------
        for w, h in ((320, 568), (430, 932), (768, 1024)):
            sc = Scenario(now)
            ctx, page, errors = new_page(browser, sc, width=w, height=h)
            page.goto(BASE)
            wait_status(page, "Canlı")
            page.click("#digerDugme")
            sw = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"T10 {w}px fiyatlarda yatay kayma yok", sw <= 0, str(sw))
            clipped = page.evaluate("""() => [...document.querySelectorAll('.liste td, .buyuk, .doviz .deger')].filter(e => e.scrollWidth > e.clientWidth + 1).length""")
            check(f"T10 {w}px kesilen rakam yok", clipped == 0, str(clipped))
            if w == 320:
                page.screenshot(path=str(OUT / "fiyatlar-320.png"), full_page=True)
            page.click("#sekmeHesap")
            page.select_option("#tur", "besli")
            page.fill("#miktar", "999999")
            sw = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"T10 {w}px büyük sonuçta yatay kayma yok", sw <= 0, str(sw) + " " + txt(page, "#sonuc")[:60])
            if w == 320:
                page.screenshot(path=str(OUT / "hesap-320.png"), full_page=True)
            ctx.close()

        # --- T11: uygulamanın kendini güncellemesi -----------------------------
        sc = Scenario(now)
        sc.version = 99
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        page.wait_for_url("**/?v=99", timeout=6000)
        wait_status(page, "Canlı")
        page.wait_for_timeout(500)
        check("T11 yeni sürümde sayfa bir kez yenilenir", page.url.endswith("/?v=99") and sc.count("version.json") == 2, f"{page.url} {sc.count('version.json')}")
        ctx.close()
        sc = Scenario(now)
        sc.version = 2
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        wait_status(page, "Canlı")
        page.wait_for_timeout(300)
        check("T11 aynı sürümde yenileme yok", page.url == BASE, page.url)
        ctx.close()

        # --- T15: ana ekrana ekleme ipucu ---------------------------------------
        sc = Scenario(now)
        ctx, page, errors = new_page(browser, sc, user_agent=IPHONE)
        page.goto(BASE)
        wait_status(page, "Canlı")
        check("T15 iPhone tarayıcısında ipucu görünür", page.locator("#ipucu").is_visible() and "Ana Ekrana Ekle" in txt(page, "#ipucuYazi") and not page.locator("#ipucuYukle").is_visible(), txt(page, "#ipucuYazi"))
        sw = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("T15 ipucu yatay kayma yapmaz", sw <= 0, str(sw))
        page.screenshot(path=str(OUT / "ipucu-iphone-375.png"))
        page.click("#ipucuKapat")
        check("T15 kapatınca gizlenir", not page.locator("#ipucu").is_visible())
        page.reload()
        wait_status(page, "Canlı")
        check("T15 kapatılan ipucu yeniden çıkmaz", not page.locator("#ipucu").is_visible())
        check("T15 konsol hatası yok", not errors, str(errors))
        ctx.close()
        sc = Scenario(now)
        ctx, page, errors = new_page(browser, sc, user_agent=IPHONE, init="Object.defineProperty(Navigator.prototype, 'standalone', {get: function () { return true; }});")
        page.goto(BASE)
        wait_status(page, "Canlı")
        check("T15 ana ekrandan açılınca ipucu yok", not page.locator("#ipucu").is_visible())
        ctx.close()
        sc = Scenario(now)
        ctx, page, errors = new_page(browser, sc, user_agent=ANDROID)
        page.goto(BASE)
        wait_status(page, "Canlı")
        check("T15 Android'de menü ipucu", page.locator("#ipucu").is_visible() and "tarayıcı menüsünden" in txt(page, "#ipucuYazi"), txt(page, "#ipucuYazi"))
        page.evaluate("(() => { const e = new Event('beforeinstallprompt', {cancelable: true}); e.prompt = () => { window.__soruldu = true; }; window.dispatchEvent(e); })()")
        check("T15 tarayıcı kurulum sunarsa Yükle düğmesi çıkar", page.locator("#ipucuYukle").is_visible() and "yükleyebilirsin" in txt(page, "#ipucuYazi"), txt(page, "#ipucuYazi"))
        page.click("#ipucuYukle")
        check("T15 Yükle tarayıcının kurulum sorusunu açar", page.evaluate("window.__soruldu === true") and not page.locator("#ipucuYukle").is_visible())
        check("T15 Android konsol hatası yok", not errors, str(errors))
        ctx.close()

        # --- T16: eski adres yeni adrese yönlenir --------------------------------
        sc = Scenario(now)
        ctx, page, errors = new_page(browser, sc)
        page.goto(ROOT + "mihenk/")
        page.wait_for_url(BASE, timeout=6000)
        wait_status(page, "Canlı")
        check("T16 /mihenk/ adresi /altin/ adresine yönlenir ve uygulama açılır", page.url == BASE and txt(page, "#gramSatis .tam") == "6.168", page.url)
        eski = json.loads((APP.parent / "mihenk" / "version.json").read_text(encoding="utf-8"))
        yeni = json.loads((APP / "version.json").read_text(encoding="utf-8"))
        surum = int(__import__("re").search(r"var SURUM = (\d+);", (APP / "index.html").read_text(encoding="utf-8")).group(1))
        check("T16 sürüm numaraları tutarlı (açık eski sayfalar da yönlenir)", yeni["v"] == surum and eski["v"] > 1, f"{yeni} {surum} {eski}")
        ctx.close()

        # --- T17: paylaşım önizlemesi ---------------------------------------------
        sc = Scenario(now)
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        og = page.evaluate("Object.fromEntries([...document.querySelectorAll('meta[property^=\"og:\"]')].map(m => [m.getAttribute('property'), m.content]))")
        check("T17 önizleme başlığı ve açıklaması", og.get("og:title") == "Hisar Altın" and "altın" in og.get("og:description", ""), str(og))
        gorsel = og.get("og:image", "")
        check("T17 önizleme görseli tam adres ve dosya var", gorsel.startswith("https://") and gorsel.endswith("/altin/og.jpg") and (APP / "og.jpg").exists() and (APP / "og.jpg").stat().st_size < 300000, gorsel)
        man = json.loads((APP / "manifest.webmanifest").read_text(encoding="utf-8"))
        check("T17 uygulama bildirimi adı Hisar Altın", man["name"] == "Hisar Altın" and man["short_name"] == "Hisar Altın" and page.get_attribute('meta[name="apple-mobile-web-app-title"]', "content") == "Hisar Altın")
        ctx.close()

        # --- T14: kaynaktan gelen bozuk metin sayfaya işlenmez ------------------
        sc = Scenario(now)
        sc.v4_data["CEYREKALTIN"] = {"Buying": "<img src=x onerror=window.__xss=1>", "Selling": "<b>1</b>", "Change": "x"}
        sc.v3_data["ceyrek-altin"] = {"Buying": "<img src=x onerror=window.__xss=1>", "Selling": "abc", "Change": "<i>"}
        ctx, page, errors = new_page(browser, sc)
        page.goto(BASE)
        wait_status(page, "Canlı")
        r, _, _ = row(page, "Çeyrek altın")
        check("T14 bozuk kalem gizlenir, betik çalışmaz", not r.is_visible() and page.evaluate("window.__xss === undefined") and page.locator("#panelFiyat img").count() == 0)
        check("T14 diğer kalemler etkilenmez", txt(page, "#gramSatis .tam") == "6.168")
        ctx.close()

        browser.close()
    httpd.shutdown()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} geçti")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
