-- =========================================
-- Migration: Add Raport Fields
-- Menambahkan field untuk data raport lengkap
-- =========================================

-- Tambah kolom ke tabel siswa untuk data raport
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS status_dalam_keluarga VARCHAR(50);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS anak_ke INTEGER;
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS sekolah_asal VARCHAR(100);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS tanggal_masuk DATE;

-- Data Orang Tua lebih lengkap
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS alamat_ortu TEXT;
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS kelurahan_ortu VARCHAR(100);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS kecamatan_ortu VARCHAR(100);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS kabupaten_ortu VARCHAR(100);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS provinsi_ortu VARCHAR(100);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS pekerjaan_ayah VARCHAR(100);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS pekerjaan_ibu VARCHAR(100);

-- Data Wali
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS nama_wali VARCHAR(100);
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS alamat_wali TEXT;
ALTER TABLE siswa ADD COLUMN IF NOT EXISTS pekerjaan_wali VARCHAR(100);

-- Tambah kolom ke tabel info_sekolah
ALTER TABLE info_sekolah ADD COLUMN IF NOT EXISTS yayasan VARCHAR(255);

-- Tampilkan struktur tabel siswa setelah migrasi
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'siswa';
