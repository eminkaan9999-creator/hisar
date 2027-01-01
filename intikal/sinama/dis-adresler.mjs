// Dış servislerin adresleri: yalnız sınamadaki eski yolda (window.__GUV_KAPALI) kullanılır ve hep taklitleri yanıt verir. Uygulamanın kodunda bu
// adresler yazmaz (v276): js/001 disAdres onları buradan alır, yayındaki uygulamada hiçbir yere gitmeyen bir ad döner.
export const DIS_ADRES = {
  esri: 'https://server.arcgisonline.com/ArcGIS/rest/services/',
  osm: 'https://tile.openstreetmap.org/',
  carto: 'https://basemaps.cartocdn.com/',
  yol: 'https://router.project-osrm.org/',
  ara: 'https://photon.komoot.io/',
  adres: 'https://nominatim.openstreetmap.org/',
  hava: 'https://api.open-meteo.com/',
  bildirim: 'https://ntfy.sh/'
};
