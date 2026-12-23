// ===== Uygulamanın sesi · inecek dosyalar (ÜRETİLİR: ses-modeli/kaynak/paketle.mjs, hazir-ek.mjs; elle düzenlemeyin) =====
// Ses modeli: Pocket TTS Türkçe (WiteTech / Kyutai, CC-BY-4.0). dosya: [adres (SES_TABAN'a göre), boy, sha256]; ic: açılmış dosya → [boy, parçaları];
// hazir: sık geçen sözlerin ses dosyaları (dosya'daki sırası; sonradan eklenenler varsa dizi).
// Sınama kendi küçük paketini window.__sesPaket ile verir.
const SES_PAKET = window.__sesPaket || {
  surum: '1a3c4b73',
  boy: 89543356,
  dosya: [
    ['motor.mjs', 76129, 'a3b104ca7f4b04584b44482b6925d402d8dc84cca40619f28d1e16a8fbc38f38'],
    ['parca/model-json.bin', 13738, '9c37344bd07246d359f95a9f52cd91daf9598e8fb4f3dcaed9232ae27da092a4'],
    ['parca/male_1-f32.bin', 239541, 'a73827ed3b4552099fd638028d487789e2bf84be84796902a225c86267a38a83'],
    ['parca/female_2-f32.bin', 232023, 'c8386be1c2bc7ef3910ddad9979ec384cb5c61b339ef052aecfd57fece67aafb'],
    ['parca/ort-wasm-00.bin', 1725097, '1062e7533c3a5c27bcae9f9a6766b036899f3ea52b976b8d70814834008f9abc'],
    ['parca/ort-wasm-01.bin', 1377975, '1066dbf4ceb0107b634426542f112c34ab492db155e410faeb02ddf88b6a3301'],
    ['parca/tablo-f16-00.bin', 5808917, '88b8bee47d8b10067324b17eef3c8aa14e361a2aee37ee2027e9981216f30e6d'],
    ['parca/tablo-f16-01.bin', 1757688, 'fc4b24dcf7d08cf7ede3f967f17c179c1f0efbcac9197f7ed0b671e6269a07f2'],
    ['parca/coz-onnx.bin', 18790, '86b2dbb3f63c1cf6b896fbfd86f2cfec135f1737a5152aab0afd8cfcabd04dd4'],
    ['parca/coz-agirlik-00.bin', 2843936, 'd4dad670238a7dc133c3c57a1b935243af053c9e04fd5502d15d0db1539f1c58'],
    ['parca/coz-agirlik-01.bin', 2842821, '409ff706725d6899e1b3c5293abbd6315e906a4cbb752e2609ca4d759bd1074e'],
    ['parca/coz-agirlik-02.bin', 3578762, 'a8b958efdb63d4d7624368bd82e7945acf34df7acab9b44b75a39488bf191204'],
    ['parca/coz-agirlik-03.bin', 2223405, 'd1a299dc7d5877a189696e0db47141e16b083c82f2883c359f1a2c31fe521085'],
    ['parca/akis-onnx.bin', 9042, '3c386a925456ff3ea7303879deb916903ab1157fd7ecb1b90e602d0f7052238e'],
    ['parca/akis-agirlik-00.bin', 3879422, 'd18aa48f0bdc60e573b8b5483011ca51ba623cc5c09bc2bb1993324c6e03d341'],
    ['parca/akis-agirlik-01.bin', 2332235, '3dbb7004171d44148790dde7aa368309acf8ede18ccfa17e798da68f6436e069'],
    ['parca/ana-onnx.bin', 22143, 'c7f2502bfbb17908d6c25863c2c926ef6f5dda3172b9af2b781b5f9cf4e82b70'],
    ['parca/ana-agirlik-00.bin', 2547356, 'fb59c2c5e744f9184aba072fc6639e841d9ade79545a57e347b4668653d19bf5'],
    ['parca/ana-agirlik-01.bin', 837405, 'dfafd47f623d8a11b49ce063690cbe3e4a224160543dea6df721ea21411a920b'],
    ['parca/ana-agirlik-02.bin', 4063054, '3937d024e1a05b37ba4a9a07380ebc6b6cfb185098c32d2723c401907453640b'],
    ['parca/ana-agirlik-03.bin', 4077658, 'a528a35adf6cfe921fbe4bfc07ee03ae142cd1f1651533206f0455ebd1afd24a'],
    ['parca/ana-agirlik-04.bin', 4129736, '4d03927c02e8c8626b020f0ecd7367979a5d33cda47cd751f37ed8f78fcdbc0a'],
    ['parca/ana-agirlik-05.bin', 3642573, '25bede0eb272d854471e3ce2fcdb4aafaeee9790facfdbc896aaba1c7ded1011'],
    ['parca/ana-agirlik-06.bin', 4126156, 'a2ae34db54ac92674395c5aa879ecae4acb1ba60c8c040b3dcdc182fca25e97f'],
    ['parca/ana-agirlik-07.bin', 3980474, 'd8a0926cc86bf4489af43183fe22dc68157e34a7be0619ff1e11b74a42e471c0'],
    ['parca/ana-agirlik-08.bin', 4283672, '1d98fefdfb85e1bfdbde305e3a0d035e4476e83e2635b2b85d45dfd624b50c38'],
    ['parca/ana-agirlik-09.bin', 3858477, '8994fdc62967d438fe93aaf1cb372a79e04fe6414feda6c73db90e84cd538cac'],
    ['parca/ana-agirlik-10.bin', 4166064, '42592d755e1c0d0c28d5542ecfec06bd28e95867774653d61280441c8afd3139'],
    ['parca/ana-agirlik-11.bin', 3563337, '019515567ed45ab91480ddb76810a2532f93943ba32f231dc802d563aca76945'],
    ['parca/ana-agirlik-12.bin', 73173, 'd1d995d619179fc3c7d22f78da6b0c24c5c1770c51b555c5e67291f6f7bf5a90'],
    ['parca/hazir-erkek.bin', 5876454, '3e8ab5aa5f6115e83527aadd165312ae12801917e49be39f0da3b22977b60a25'],
    ['parca/hazir-kadin.bin', 5470507, '33617b8945c0fc9ab33005dfdc5b7fd21efc85b677c41ad924f52dd222324590'],
    ['parca/hazir-erkek-2.bin', 3020425, '0af9e638bbfa78c3a875d089ed60c59e543a57dc3c1a00ea80bf14e3b5d66406'],
    ['parca/hazir-kadin-2.bin', 2845171, '45c9bca83a537b1389d1de42ff9b2504dce403d7143e2657d5b495cbda15f0bf']
  ],
  hazir: { erkek: [30, 32], kadin: [31, 33] },
  ic: {
    'model.json': [42652, [1]],
    'male_1.f32': [258048, [2]],
    'female_2.f32': [249856, [3]],
    'ort.wasm': [11905541, [4, 5]],
    'tablo.f16': [8194048, [6, 7]],
    'coz.onnx': [203943, [8]],
    'coz.agirlik': [22344704, [9, 10, 11, 12]],
    'akis.onnx': [81520, [13]],
    'akis.agirlik': [9838592, [14, 15]],
    'ana.onnx': [161640, [16]],
    'ana.agirlik': [75637760, [17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]]
  }
};
