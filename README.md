# SIAGA: Sistem Darurat Pribadi & Pencari Bantuan Terdekat

Web app berbasis lokasi: lacak GPS, cari fasilitas darurat terdekat (rumah sakit, polisi, pemadam, apotek), hitung rute jalan, dan siapkan pesan SOS berisi koordinat.

## Cara menjalankan
Geolocation browser hanya jalan di `localhost` atau HTTPS, jadi jangan buka lewat `file://`.

    cd siaga
    python3 -m http.server 8000      # atau: npx serve .

Buka http://localhost:8000 lalu izinkan akses lokasi. Butuh internet (tile peta, data, rute).

## Sumber data
- Peta: OpenStreetMap (Leaflet, disimpan lokal di `vendor/leaflet`)
- Fasilitas: Overpass API (OSM), fallback ke mirror kedua
- Rute jalan: OSRM demo server
- Kontak darurat: localStorage browser

## Catatan
- Server publik (tile OSM, Overpass, OSRM) hanya untuk pemakaian ringan. Untuk produksi, pakai provider sendiri/berbayar.
- Data OSM bisa tidak lengkap di beberapa daerah.
- Ini proyek demo, bukan pengganti layanan darurat resmi. Telepon 112 untuk keadaan darurat.

## Struktur
index.html · siaga.css · siaga.js · vendor/leaflet/ · vendor/fonts/

## Arah desain (antislop)
Dial: ENERGY 1 / RHYTHM 2 / MOTION 1. Gaya papan dispatch dan rambu jalan: permukaan datar, garis tipis,
angka kondensed (Barlow Condensed) untuk jarak dan waktu, huruf Atkinson Hyperlegible untuk teks agar tetap
terbaca saat panik atau berpenglihatan rendah. Jenis fasilitas dibedakan kode huruf (R, P, D, A), bukan warna.
Satu aksen merah dipakai hanya untuk SOS, rute, dan item terpilih. Font disimpan lokal di `vendor/fonts`.

## Jika tampilan terlihat salah atau hanya peta yang muncul
Biasanya itu cache browser dari versi lama. Ekstrak zip ke folder baru yang kosong, jalankan ulang server,
lalu muat ulang paksa (Ctrl+Shift+R, atau buka di jendela incognito). Berkas CSS dan JS sudah diganti nama
(`siaga.css`, `siaga.js`) supaya cache lama tidak terpakai.
