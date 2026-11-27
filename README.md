# SIAGA: Sistem Darurat Pribadi & Pencari Bantuan Terdekat

Aplikasi web berbasis lokasi (GPS) untuk melacak posisi secara *real-time*, mencari fasilitas darurat terdekat, menghitung rute jalan, dan mengirim pesan SOS berisi titik koordinat.

---

## Tim Pengembang
Proyek ini dikembangkan oleh:
1. **Muhammad Fariel Zaky Faheza** - 123240077
2. **Wildan Rifqi Prambudi** - 123240060
3. **Shafiq Shidqi Azizi** - 123240085

---

## Fitur Utama
- **Pelacakan Lokasi (GPS):** Mengambil titik koordinat pengguna menggunakan Geolocation API. Jika sinyal hilang, aplikasi memakai posisi terakhir dan menampilkan berapa lama posisi itu sudah lewat.
- **Lokasi Manual:** Jika izin GPS ditolak atau sinyal tidak ada, ketuk peta untuk menandai lokasi Anda.
- **Pencarian Fasilitas Terdekat:** Menemukan Rumah Sakit, Klinik, Kantor Polisi, Pemadam Kebakaran, dan Apotek dalam radius tertentu menggunakan data OpenStreetMap. Jam buka dan penanda IGD ditampilkan jika tersedia di data OSM.
- **Rute Pintar:** Menghitung estimasi jarak dan waktu tempuh rute jalan menuju fasilitas yang dipilih.
- **Sistem Cepat Darurat (SOS):** Pilih jenis darurat (medis, kriminal, kebakaran, lainnya), lalu tahan tombol SOS. Rute dibuka ke fasilitas yang sesuai jenis darurat, dan draf pesan berisi kondisi serta tautan Google Maps disiapkan untuk dibagikan via WhatsApp, SMS, atau menu bagikan. Jika lokasi belum diketahui, pesan menyatakannya dengan jelas dan tidak memakai koordinat cadangan.

## Privasi
Koordinat Anda dikirim ke layanan pihak ketiga untuk mencari fasilitas dan rute (Overpass API, Nominatim, OSRM) dan untuk memuat peta (tile OpenStreetMap). Kontak darurat disimpan di `localStorage` browser Anda dan tidak dikirim ke server mana pun.

## Cara Menjalankan (Local Setup)
Mengingat aplikasi ini membutuhkan akses GPS (HTML5 Geolocation API), browser modern mengharuskan aplikasi berjalan pada protokol **HTTPS** atau `localhost`. Aplikasi tidak akan berfungsi penuh jika dibuka langsung melalui path `file://`.

1. Buka Terminal/Command Prompt, lalu arahkan ke dalam direktori proyek `siaga`.
2. Jalankan *local server* (pilih salah satu cara di bawah):
   ```bash
   # Menggunakan Python
   python3 -m http.server 8000
   
   # ATAU menggunakan Node.js (npx)
   npx serve .
   ```
3. Buka `http://localhost:8000` (atau alamat yang ditampilkan `serve`) di browser, lalu izinkan akses lokasi.

## Deploy (HTTPS gratis dengan GitHub Pages)
1. Di GitHub, buka **Settings > Pages**.
2. Pada **Build and deployment**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Setelah selesai, aplikasi bisa dibuka lewat `https://<username>.github.io/siaga/` dengan HTTPS, sehingga Geolocation API berfungsi.

## Catatan Keterbatasan
- Kelengkapan data fasilitas bergantung pada OpenStreetMap, jadi sebagian fasilitas bisa belum terdata atau jam bukanya tidak tersedia.
- Server demo OSRM dan Nominatim tidak dimaksudkan untuk penggunaan produksi.
- Aplikasi memerlukan internet dan tidak menggantikan layanan darurat resmi (112).
