// Yalnız sınama derlemesine (node derle.mjs --sinama) eklenir; yayınlanan index.html içinde yoktur.
// Blok kapsamındaki durumu sınamalara açar.
window.__it = {
  get CFG() {
    return CFG;
  },
  get SURUM() {
    return SURUM;
  }
};
