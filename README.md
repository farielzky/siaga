# SIAGA Rantau Jogja — Asisten Darurat Mahasiswa & Pendatang DIY

Aplikasi web berbasis lokasi (**GPS / Location-Based Service**) yang dirancang untuk **mahasiswa rantau dan anak kos di Daerah Istimewa Yogyakarta (DIY)**. Aplikasi membantu mencari Rumah Sakit IGD 24 jam, Kantor Polisi, dan Pos Pemadam Kebakaran terdekat dari data lokal `data.json`, menghitung rute jalan terpendek via OSRM, membuka navigasi Google Maps, serta menyiapkan pesan WhatsApp darurat berisi titik koordinat untuk wali atau teman kos.

---

## Tim Pengembang
Proyek ini dikembangkan oleh:
1. **Muhammad Fariel Zaky Faheza** - 123240077
2. **Wildan Rifqi Prambudi** - 123240060
3. **Shafiq Shidqi Azizi** - 123240085

---

## Pembaruan Data Fasilitas
- **Tanggal pembaruan data:** `2026-11-27` (27 November 2026)
- **Cakupan wilayah:** Daerah Istimewa Yogyakarta (Kota Yogyakarta, Sleman, Bantul, Kulon Progo, dan Gunungkidul)
- **Jumlah data:** 39 fasilitas dalam `data.json` (16 Rumah Sakit IGD, 13 Kantor Polisi, 10 Pos Pemadam Kebakaran) dengan titik koordinat diarahkan ke gerbang depan / akses jalan utama masing-masing fasilitas (terverifikasi dari OpenStreetMap & Maptons).

> **Catatan kesegaran data:** Nomor telepon dan status IGD 24 jam dapat berubah sewaktu-waktu. Selalu verifikasi ke layanan darurat resmi (`112`, `110`, `113`, `119`) saat kondisi mendesak.

---

## Fitur Utama
- **Konteks Mahasiswa & Anak Kos DIY:** Jenis kejadian disesuaikan dengan skenario rantau (sakit mendadak/laka, gangguan keamanan/jalan sepi, korsleting/kebakaran kos) serta daftar kontak wali, ibu kos, dan teman dekat.
- **Data Lokal (`data.json`) Tanpa Overpass & Nominatim:** Seluruh 39 titik fasilitas dimuat instan dari `data.json` tanpa kueri pencarian eksternal yang lambat.
- **Jarak Rute Jalan Terpendek (OSRM + Haversine Fallback):** Mengambil matriks jarak/waktu via `router.project-osrm.org/table` dan memilih rute alternatif terpendek (`alternatives=true`) di peta Leaflet, dengan cadangan perhitungan Haversine (`≈`) jika OSRM sedang tidak merespons.
- **Simulasi Area Kampus & Mode Ketuk Peta:** Tersedia tombol **Ketuk peta** serta pilihan area cepat (*UGM/Pogung, UPN/Condongcatur, UMY/Kasihan, UII/Jakal Km 14, Tugu Jogja, dan uji luar DIY Klaten*) untuk pengujian tanpa tergantung sinyal GPS laptop.
- **Peringatan di Luar Cakupan DIY:** Jika posisi pengguna berjarak lebih dari **30 km** dari fasilitas terdekat di `data.json`, aplikasi menampilkan peringatan **"Di luar area cakupan DIY"**.
- **Tombol SOS Tahan 1,5 Detik + WhatsApp:** Menahan tombol SOS otomatis memilih fasilitas rujukan sesuai jenis kejadian dan menyiapkan draf pesan WhatsApp berisi tautan Google Maps koordinat Anda.

## Privasi
Data fasilitas disimpan secara lokal di `data.json` (Overpass dan Nominatim telah dihapus). Koordinat lokasi dikirim ke layanan rute **OSRM** untuk menghitung jarak jalan dan menggambar jalur rute, serta aplikasi memuat ubin peta **OpenStreetMap**. Tautan WhatsApp dan Google Maps hanya dibuka ketika Anda menekan tombolnya. Kontak wali/teman kos disimpan di `localStorage` browser Anda.

## Cara Menjalankan (Local Setup)
Browser modern membatasi akses **Geolocation API** dan `fetch("data.json")` jika dibuka langsung lewat `file://`. Jalankan menggunakan *local server* atau HTTPS:

1. Buka Terminal/Command Prompt dan masuk ke direktori `siaga`.
2. Jalankan *local server*:
   ```bash
   # Menggunakan Python
   python3 -m http.server 8000

   # ATAU menggunakan Node.js (npx)
   npx serve .
   ```
3. Buka `http://localhost:8000` di browser, lalu izinkan akses lokasi (atau gunakan **Ketuk peta** / dropdown area kampus untuk simulasi).

## Deploy (HTTPS gratis dengan GitHub Pages)
1. Di GitHub, buka **Settings > Pages**.
2. Pada **Build and deployment**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Buka URL `https://<username>.github.io/siaga/` melalui HTTPS agar GPS berjalan penuh.

## Catatan Keterbatasan
- Cakupan fasilitas terbatas pada 3 kategori awal (Rumah Sakit, Polisi, Pemadam) di wilayah Daerah Istimewa Yogyakarta yang tersimpan di `data.json`.
- Jarak rute jalan menggunakan profil mobil dari server publik OSRM (`router.project-osrm.org`); gunakan tombol **Buka rute di Google Maps** untuk jalur motor dan kondisi lalu lintas terkini.
- Memerlukan koneksi internet untuk memuat ubin peta OpenStreetMap, menghitung rute OSRM, dan membuka tautan Google Maps/WhatsApp, serta tidak menggantikan layanan darurat resmi (`112`).
