// Çatı alanının sınama yardımcıları (ana ekran, çekmece, pencere altyapısı, sürüm, bekçi).
//
// Çekmece yardımcıları (cekmeceAc, cekmeceKapat, menuSec, dokunSurukle) birleştirmede dunya.mjs'e taşındı; burada yalnız
// çatı sınamasına özgü olanlar kaldı.
import fs from 'node:fs';
import path from 'node:path';
import { uygulamaKoku } from '../dunya.mjs';

/** Bir öğenin ortası (sayfa koordinatı). */
export async function orta(telefon, secici) {
  const k = await telefon.page.locator(secici).boundingBox();
  if (!k) throw new Error('orta: öğe görünmüyor: ' + secici);
  return [k.x + k.width / 2, k.y + k.height / 2];
}

/** Uygulamanın derlenmiş sayfası (diskten) ve ana betiğin yeri. */
export function sayfaOku() {
  const html = fs.readFileSync(path.join(uygulamaKoku(), 'intikal', 'index.html'), 'utf8');
  const m = /const SURUM=(\d+);/.exec(html);
  if (!m) throw new Error('sayfaOku: index.html içinde "const SURUM=N;" yok');
  const bas = html.lastIndexOf('<script>', m.index),
    son = html.indexOf('</script>', m.index);
  return { html, surum: +m[1], betikBas: bas, betikSon: son };
}

/** Sahte sunucunun belgeye yaptığı ana kanal yamasının aynısı (belgeyi kendimiz verdiğimizde). */
export const kanalYamasi = (html, sunucu) =>
  sunucu.anaKanal ? html.replace(/(VARS_KANAL\s*=\s*['"])[0-9a-f]{24}(['"])/, '$1' + sunucu.anaKanal + '$2') : html;

/** Uygulama belgesinin adresi mi (kök ya da index.html; sorgu dizgisi ne olursa olsun). */
export const belgeMi = (adres, url) => {
  const u = new URL(adres),
    k = new URL(url);
  return u.origin === k.origin && (u.pathname === k.pathname || u.pathname === k.pathname + 'index.html');
};
