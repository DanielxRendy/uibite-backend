# Image Conversion Script

Script untuk mengkonversi gambar dari format PNG/JPG ke WebP pada database Screenboard.

## Fitur

Script ini akan mengkonversi gambar dari 4 model/table database:

1. **App** - `iconFile` dan `screenshots`
2. **Component** - `screens`
3. **GlobalComponent** - `screenshots`
4. **Screen** - `image`

## Cara Menggunakan

### 1. Pastikan Environment Variables Sudah Di-set

Pastikan file `.env` sudah berisi:
- `MONGODB_URI` atau `MONGO_URI` - Connection string MongoDB

### 2. Jalankan Script

```bash
# Cara 1: Langsung dengan ts-node (tanpa compile)
npx ts-node scripts/convertImagesToWebP.ts

# Cara 2: Compile terlebih dahulu, lalu jalankan
npm run build
node dist/scripts/convertImagesToWebP.js
```

### 3. Tambahkan Script ke package.json (Opsional)

Tambahkan script berikut ke `package.json`:

```json
{
  "scripts": {
    "convert-images": "ts-node scripts/convertImagesToWebP.ts",
    "convert-images:clean": "ts-node scripts/convertImagesToWebP.ts --delete-originals"
  }
}
```

Kemudian jalankan dengan:

```bash
# Konversi saja (gambar asli tetap ada)
npm run convert-images

# Konversi + hapus gambar asli (PNG/JPG)
npm run convert-images:clean
```

## Cara Kerja Script

1. **Cari File Asli** - Script akan mencari gambar PNG/JPG di folder `uploads/`
2. **Konversi ke WebP** - Menggunakan library `sharp` untuk konversi dengan quality 85%
3. **Simpan WebP** - File WebP akan disimpan dengan nama yang sama, hanya ekstensi yang berubah
   - Contoh: `/uploads/screenshot/1754499394601-Music_player_mobile_app.jpeg` → `/uploads/screenshot/1754499394601-Music_player_mobile_app.webp`
4. **Update Database** - Update path gambar di MongoDB dengan path baru (format .webp)
5. **Cleanup (Opsional)** - Jika menggunakan flag `--delete-originals`, file asli (PNG/JPG) akan dihapus

## Output

Script akan menampilkan:
- Progress untuk setiap gambar yang diproses
- Summary total gambar yang dikonversi, di-skip, atau gagal
- Breakdown per model

Contoh output:
```
=== Converting App Images ===
Found 15 apps to process

Processing App: Instagram - iconFile
Converting to WebP: app_673abc123def456789_icon
✓ Converted: app_673abc123def456789_icon
✓ Updated App: Instagram

Processing App: Instagram - screenshot 1/3
Converting to WebP: app_673abc123def456789_screenshot_0
✓ Converted: app_673abc123def456789_screenshot_0
...

=== CONVERSION SUMMARY ===
Total images processed: 150
✓ Successfully converted: 120
⊘ Skipped (already WebP): 25
✗ Failed: 5

Breakdown by model:
  App: 50/60 converted, 8 skipped, 2 failed
  Component: 30/35 converted, 5 skipped, 0 failed
  GlobalComponent: 20/25 converted, 5 skipped, 0 failed
  Screen: 20/30 converted, 7 skipped, 3 failed
```

## Lokasi File

Gambar disimpan di folder-folder berikut:
- `/uploads/screenshot/` - Screenshots dari App
- `/uploads/screen/` - Images dari Screen
- `/uploads/component/` - Screens dari Component
- `/uploads/global-component/` - Screenshots dari GlobalComponent

## Catatan Penting

- Script akan **skip** gambar yang sudah dalam format WebP
- Script hanya memproses data yang `deletedAt` nya `null`
- Quality WebP di-set ke 85% (bisa diubah di kode pada line 30 jika perlu)
- Gambar asli (PNG/JPG) **TIDAK** akan dihapus secara otomatis (kecuali menggunakan flag `--delete-originals`)
- File WebP akan dibuat dengan nama yang sama, hanya ekstensi yang berubah
- Jika file WebP sudah ada, script akan skip konversi dan langsung update database

## Keamanan

Script ini aman dijalankan berkali-kali karena:
- Tidak akan menimpa file yang sudah ada
- Tidak akan menghapus file asli (kecuali dengan flag `--delete-originals`)
- Bisa di-stop dan di-restart kapan saja

## Troubleshooting

### Error: File not found
Pastikan path di database sudah benar. Path harus relatif dari root project, contoh:
- `uploads/screenshot/1754499394601-Music_player_mobile_app.jpeg` ✓
- `/uploads/screenshot/1754499394601-Music_player_mobile_app.jpeg` ✓
- `1754499394601-Music_player_mobile_app.jpeg` ✗ (tidak ada folder)

### Error: MongoDB connection failed
Pastikan `MONGODB_URI` atau `MONGO_URI` sudah di-set dengan benar di `.env`

### Error: Permission denied
Pastikan folder `uploads/` dan sub-foldernya memiliki permission yang benar untuk write

## Dependencies

Script ini menggunakan:
- `mongoose` - Koneksi ke MongoDB
- `sharp` - Konversi gambar ke WebP
- `dotenv` - Load environment variables
- `fs` dan `path` (built-in) - File system operations

Semua dependencies sudah ada di `package.json`.

## Performance

- Konversi dilakukan secara sequential (satu per satu) untuk menghindari overload memory
- Untuk 1000 gambar, estimasi waktu sekitar 5-10 menit (tergantung ukuran gambar dan spesifikasi server)
- WebP biasanya 25-35% lebih kecil dari PNG/JPG dengan kualitas visual yang sama
