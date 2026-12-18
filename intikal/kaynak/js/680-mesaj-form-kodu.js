// ===== Mesajlaşma · form kodu ve form dosyası ile kontrol formlarının yüklenmesi (yalnız kurucu) =====
// Form kodu "HF1.<dosya>.<anahtar>": f/<dosya>.txt AES-GCM ile şifrelidir (ilk 12 bayt IV), anahtar base64url.
// Yüklenen her form ve emniyet kuralları kurulumun şifreli "f" satırlarına yazılır; formları gorev alanı okur ve çizer.

// Form verisini ({hisarFormlar, formlar, kurallar}) kurulumun satırlarına yazar; yazılan kayıt sayısını döndürür
async function formVeriYukle(d) {
  if (!kurucuMu()) {
    toast('Formları yalnız kurucu yükler');
    return 0;
  }
  if (!d || !d.hisarFormlar || !Array.isArray(d.formlar)) throw new Error('Geçersiz form verisi');
  let n = 0;
  for (const f of d.formlar) if (f && f.id && f.bolumler && (await satirYaz('f' + formId10(f.id), f))) n++;
  if (d.kurallar && (await satirYaz('f' + formId10(d.kurallar.id || 'kurallar'), { kurallar: d.kurallar }))) n++;
  await formlarOku(true);
  try {
    yonFormCiz();
  } catch (_) {}
  return n;
}
// Form kodunu çözer, form dosyasını indirip açar ve yükler
async function formKodYukle(kod) {
  kod = String(kod || '').trim();
  const m = /^HF1\.([0-9a-f]{6,20})\.([A-Za-z0-9_-]{16,})$/.exec(kod);
  if (!m) {
    toast('Form kodu geçersiz');
    return;
  }
  try {
    const r = await fetch('f/' + m[1] + '.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('Form dosyası bulunamadı');
    const b = Uint8Array.from(atob((await r.text()).trim()), c => c.charCodeAt(0));
    const ah = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((m[2].length + 3) % 4)), c => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', ah, 'AES-GCM', false, ['decrypt']);
    const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12))));
    const n = await formVeriYukle(d);
    if (n) {
      toast(d.formlar.length + ' form ve emniyet kuralları yüklendi');
      const i = $('yonFormKod');
      if (i) i.value = '';
    }
  } catch (e) {
    toast('Form kodu açılamadı: ' + (e.message || 'anahtar yanlış'));
  }
}
