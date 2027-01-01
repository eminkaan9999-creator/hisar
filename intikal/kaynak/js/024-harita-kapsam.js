/* ---- Kendi haritamızın kapsadığı yerler (v256) ----
   TR_KAPSAM: harita-tr/ paketindeki 13. kademe parçaların (≈3,8 km) listesi. Satır satır (güneye doğru, '.' ile ayrılır) dolu aralıkların ilk ve
   son sütunu, ikişer harfle (64'lük; 4676. sütundan, 3007. satırdan başlar). Denizde ve sınır dışında olmayan parça sunucudan boşuna istenmez
   (030 trIstek). Paket yenilenince bu liste de yenilenir: sinama/yol-verisi.mjs ikisini karşılaştırır, `--kapsam` ile yeni yazıyı üretir.
   Ülke sınırının dışında kalan kara haritamızda boştur: orada ülke ve şehir adları, uydu görüntüsü ve güzergah görünür */
// prettier-ignore
const TR_KAPSAM = '0T5u.0S5u.0S5v.0S5y.0S5y.0S5z.0S5z.0S5z.0S5A.0S5D.0S5G.0S5H.0O5H.0O5I.0M5I.0M5I.0K5I.0J5J.0I5J.0I5J.0I5J.0N5J.0E0H0L0L0O5K.0z0L0O5K.0w0w0z0N0P5L.0s0t0w0x0A0N0P5L.0r0s0w0x0z5L.0r0r0x5L.0r0r0w5L.0r0s0w0x0B5M.0s0s0x5M.0r0s0w5N.0r0s0x5N.0m0n0r5O.0n5O.0n5O.0m5O.0l0l0n5O.0k5O.0j5O6d6d.0i5O5_5_62636c6d.0g5O5-5_63636c6c.0g5N5Z5-62636c6c.0i5N5Z5Z63636c6c6i6k.0j5M5W5W5Z5Z636468696b6c6h6i6n6o.0k5K5W5W5Z5-646b6g6h6m6n.0n5L5Q5X5Z5-646c6g6h6m6m.0n5U5W5X5-60626c6g6h6m6m.0n5-606f6h6h6m6m6t6u.0j0k0n6h6m6n6t6u.0k6g6l6m6t6u.0n6g6l6m6t6u.0l0l0p6g6k6m6r6u.0i0i0l6i6k6l6p6r.0i6l6o6r.0h6m6o6o.0h6o6q6q.0f6q.0e6p.0e6q.0d6r.0a0b0d6s.0b6s.0c6u.0c6u.0f6u.0g6v.00000g6v.000c0e6v.006v.006v.006w.006w.006x.006x.006w.006v.006v.006u.006u.046u.0001046v.006t6v6w.006x.006t6v6x.006t6v6x.006y.006u6y6z.006u.006v.006u.006z.006K.006L6N6N.006N.006O.006w6y6P.002o2q6w6y6R.006Q.006R.006S.006S.006U.006T.006N6R6U.006N6R6U.006N6R6R6T6U.004X4Z6N6Q6R6U6U.006O6Q6Q6U6U.004O4S5c5e6O.004O4Q6O.004N4Q6M.004N4P6L6N6O.000f0j6N.000f0k6I.000d0k6I.00080k6D.00080f0h0l6D6H6J.00080f0i0m6H.000a0e0i0n6H.000g0l6I.000f0l6I.000e0m0n0p6L.000i0n6I6K6M.006I.006I.006I.006J.006I.006J.006J.006J.006J.006K.006K.006L.00080d25276J6O6O.00080e6K6N6O.00090e2n2p6K6M6N.000a0e6K6M6M.000a0e6N.000b0e2y2A6N.000b0e2w2y6Q.000b0e6O.000a0d6O.00090d6Q.000a0c6M6P6Q.006M.006L.006K.006K.006M.006J.006J.006J.006J.006O.006Q.006Q.000r0v6Q.000p0x6Q.000s0w6Q.000t0v6R6T6U.006T.000c0g6T.000b0d6P.006P6S6U.006U.006Q.006U.006U.006U.006T.006U.0033366a6c6U.002R2T30333436686a6a6c6c6f6U.00686c6c6g6j6r6T.025W5Z696b6c6g6g6r6U.022h2j34375T5W5W5Z63686g6t6U.0231335R5_62696d6t6U.0133355O5Q5R60606t6U.012_31333657595t5z5z5C5C5F5G5K5N5Q5R60636w6U.005n5r5t5y5z5F5F5L5M5R5R61636y6U.005k5r5r5y5y5F5F5L5M61636A6U.0050525j5q5r5y5y63636B6T.000B0F50525g5i5i5q5r5y5y62646m6w6B6T.000A0C4y4C5f5i5j5q5r5y5y62676m6S.000z0B4u4w4y4F51545e5j5j5q5r63686a6a6m6S.002G2I4u4x4y4F5b5d5d5r5r666a6n6p6y6S.0040434p4s4z4G57686d6z6S.003-4040434m4p4p4s4y4H55686e6F6U.003-404l4p4p4s4z4K4_52546a6e6F6M6O6U.003-4343454l4u4z4P4R4T4V4-4-696d6B6F6H6U.003-464649494c4c4e4j4l4l4w4A4P4Q4-4_686a6A6E6K6U.003Z49494b4c4j4l4x4A4_5468696y6A6K6U.003-49494j4k4x4A5355686d6x6z6L6U.003-4j4j4w4z555569696b6d6w6y6M6U.003Z4i4j4v4z6d6d6w6x6M6P6R6U.003-4v4z6d6h6w6x6M6U.000V0Z3_4v4y6g6h6u6w6O6U.000U0Z404v4x6h6i6u6w6P6U.000S0Z3_6i6i6t6w6Q6U.000R0Y406i6j6s6t.000Q0Y406i6j6r6s.000Q0X3_6j6k6r6r.000P0W3-6k6l6q6r.000P0W3W3-3-6k6l6q6q.000P0V3V6l6l6p6q.000P0T3V6l6l6o6p.000P0T3V6l6o.000P0S3V6m6m.000P0R3U6m6m.003U6m6m.003T6l6m.003H3K3S6l6l.003H3J3R6l6l.003H3M3Q6k6l.003H3M3M6l6l';
const KPS = {
  a: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_',
  L: null
};
// Bu parça paketimizde var mı: 13. kademe (14. kademede içinde kaldığı parçaya bakılır); uzak kademelerde hep evet
function trVar(z, x, y) {
  if (z < 13) return true;
  if (z > 13) {
    x = Math.floor(x / 2 ** (z - 13));
    y = Math.floor(y / 2 ** (z - 13));
  }
  if (!KPS.L) {
    const s = (t, i) => 4676 + KPS.a.indexOf(t[i]) * 64 + KPS.a.indexOf(t[i + 1]);
    KPS.L = TR_KAPSAM.split('.').map(t => {
      const r = [];
      for (let i = 0; i < t.length; i += 4) r.push([s(t, i), s(t, i + 2)]);
      return r;
    });
  }
  return (KPS.L[y - 3007] || []).some(a => a[0] <= x && a[1] >= x);
}
