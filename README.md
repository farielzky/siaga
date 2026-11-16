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
- **Pelacakan Lokasi (GPS):** Mengambil titik koordinat pengguna secara otomatis menggunakan Geolocation API.
- **Pencarian Fasilitas Terdekat:** Menemukan Rumah Sakit, Kantor Polisi, Pemadam Kebakaran, dan Apotek dalam radius tertentu menggunakan data OpenStreetMap.
- **Rute Pintar:** Menghitung estimasi jarak dan waktu tempuh rute jalan menuju fasilitas yang dipilih.
- **Sistem Cepat Darurat (SOS):** Menyiapkan draf pesan darurat otomatis yang berisi kondisi dan tautan Google Maps (koordinat terkini) untuk dibagikan via WhatsApp atau SMS.

## Cara Menjalankan (Local Setup)
Mengingat aplikasi ini membutuhkan akses GPS (HTML5 Geolocation API), browser modern mengharuskan aplikasi berjalan pada protokol **HTTPS** atau `localhost`. Aplikasi tidak akan berfungsi penuh jika dibuka langsung melalui path `file://`.

1. Buka Terminal/Command Prompt, lalu arahkan ke dalam direktori proyek `siaga`.
2. Jalankan *local server* (pilih salah satu cara di bawah):
   ```bash
   # Menggunakan Python
   python3 -m http.server 8000
   
   # ATAU menggunakan Node.js (npx)
   npx serve .