-- =========================================
-- SIAKAD SMA - Database Schema
-- Sistem Administrasi Sekolah
-- =========================================

-- Drop existing tables if they exist (be careful in production!)
DROP TABLE IF EXISTS absensi_mapel CASCADE;
DROP TABLE IF EXISTS absensi CASCADE;
DROP TABLE IF EXISTS nilai CASCADE;
DROP TABLE IF EXISTS guru_mapel CASCADE;
DROP TABLE IF EXISTS mata_pelajaran CASCADE;
DROP TABLE IF EXISTS siswa CASCADE;
DROP TABLE IF EXISTS kelas CASCADE;
DROP TABLE IF EXISTS guru CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS tahun_ajaran CASCADE;
DROP TABLE IF EXISTS info_sekolah CASCADE;

-- =========================================
-- TAHUN AJARAN
-- =========================================
CREATE TABLE tahun_ajaran (
    id SERIAL PRIMARY KEY,
    tahun VARCHAR(20) NOT NULL,  -- e.g., "2025/2026"
    semester VARCHAR(10) NOT NULL CHECK (semester IN ('Ganjil', 'Genap')),
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- INFO SEKOLAH (untuk landing page)
-- =========================================
CREATE TABLE info_sekolah (
    id SERIAL PRIMARY KEY,
    nama_sekolah VARCHAR(255) NOT NULL,
    alamat TEXT,
    telepon VARCHAR(20),
    email VARCHAR(100),
    website VARCHAR(100),
    logo_url VARCHAR(255),
    visi TEXT,
    misi TEXT,
    kepala_sekolah VARCHAR(100),
    nip_kepala_sekolah VARCHAR(30),
    akreditasi VARCHAR(5),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- USERS (untuk login)
-- =========================================
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('guru', 'sekretaris', 'kepala_sekolah')),
    nama_lengkap VARCHAR(100) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP
);

-- =========================================
-- GURU
-- =========================================
CREATE TABLE guru (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    nip VARCHAR(30) UNIQUE,
    nama VARCHAR(100) NOT NULL,
    jenis_kelamin VARCHAR(10) CHECK (jenis_kelamin IN ('Laki-laki', 'Perempuan')),
    tempat_lahir VARCHAR(50),
    tanggal_lahir DATE,
    alamat TEXT,
    telepon VARCHAR(20),
    email VARCHAR(100),
    foto_url VARCHAR(255),
    jabatan VARCHAR(50),
    status VARCHAR(20) DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Tidak Aktif')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- KELAS
-- =========================================
CREATE TABLE kelas (
    id SERIAL PRIMARY KEY,
    nama_kelas VARCHAR(20) NOT NULL UNIQUE,  -- X, XI, XII
    tingkat INTEGER NOT NULL UNIQUE CHECK (tingkat IN (10, 11, 12)),
    wali_kelas_id INTEGER REFERENCES guru(id) ON DELETE SET NULL,
    tahun_ajaran_id INTEGER REFERENCES tahun_ajaran(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- SISWA
-- =========================================
CREATE TABLE siswa (
    id SERIAL PRIMARY KEY,
    nis VARCHAR(20) UNIQUE NOT NULL,
    nisn VARCHAR(20) UNIQUE,
    nama VARCHAR(100) NOT NULL,
    jenis_kelamin VARCHAR(10) CHECK (jenis_kelamin IN ('Laki-laki', 'Perempuan')),
    tempat_lahir VARCHAR(50),
    tanggal_lahir DATE,
    agama VARCHAR(20),
    alamat TEXT,
    telepon VARCHAR(20),
    email VARCHAR(100),
    nama_ayah VARCHAR(100),
    nama_ibu VARCHAR(100),
    telepon_ortu VARCHAR(20),
    foto_url VARCHAR(255),
    kelas_id INTEGER REFERENCES kelas(id) ON DELETE SET NULL,
    status VARCHAR(20) DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Tidak Aktif', 'Lulus', 'Pindah')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- MATA PELAJARAN
-- =========================================
CREATE TABLE mata_pelajaran (
    id SERIAL PRIMARY KEY,
    kode_mapel VARCHAR(10) UNIQUE NOT NULL,
    nama_mapel VARCHAR(100) NOT NULL,
    kelompok VARCHAR(50),  -- e.g., "Wajib", "Peminatan", "Lintas Minat"
    kkm INTEGER DEFAULT 75,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- GURU - MATA PELAJARAN (Many to Many)
-- =========================================
CREATE TABLE guru_mapel (
    id SERIAL PRIMARY KEY,
    guru_id INTEGER NOT NULL REFERENCES guru(id) ON DELETE CASCADE,
    mapel_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE CASCADE,
    kelas_id INTEGER REFERENCES kelas(id) ON DELETE CASCADE,  -- guru mengajar mapel di kelas tertentu
    tahun_ajaran_id INTEGER REFERENCES tahun_ajaran(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(guru_id, mapel_id, kelas_id, tahun_ajaran_id)
);

-- =========================================
-- NILAI
-- =========================================
CREATE TABLE nilai (
    id SERIAL PRIMARY KEY,
    siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
    mapel_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE CASCADE,
    tahun_ajaran_id INTEGER NOT NULL REFERENCES tahun_ajaran(id),
    jenis_nilai VARCHAR(50) DEFAULT 'Ulangan Harian',
    nilai DECIMAL(5,2) DEFAULT 0,
    nilai_akhir DECIMAL(5,2) DEFAULT 0,
    predikat VARCHAR(1),  -- A, B, C, D, E
    deskripsi TEXT,
    input_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai)
);

-- =========================================
-- ABSENSI HARIAN (untuk Raport, di-manage oleh Wali Kelas / Sekretaris)
-- =========================================
CREATE TABLE absensi (
    id SERIAL PRIMARY KEY,
    siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL,
    status VARCHAR(10) NOT NULL CHECK (status IN ('Hadir', 'Izin', 'Sakit', 'Alpa')),
    keterangan TEXT,
    input_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(siswa_id, tanggal)
);

-- =========================================
-- ABSENSI MAPEL (per pertemuan, di-manage oleh Guru Mapel)
-- =========================================
CREATE TABLE absensi_mapel (
    id SERIAL PRIMARY KEY,
    siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
    mapel_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE CASCADE,
    kelas_id INTEGER NOT NULL REFERENCES kelas(id) ON DELETE CASCADE,
    tahun_ajaran_id INTEGER NOT NULL REFERENCES tahun_ajaran(id) ON DELETE CASCADE,
    pertemuan INTEGER NOT NULL CHECK (pertemuan >= 1 AND pertemuan <= 16),
    status VARCHAR(10) NOT NULL CHECK (status IN ('Hadir', 'Izin', 'Sakit', 'Alpa')),
    tanggal DATE,
    keterangan TEXT,
    input_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(siswa_id, mapel_id, tahun_ajaran_id, pertemuan)
);

-- =========================================
-- INDEX untuk performance
-- =========================================
CREATE INDEX idx_siswa_kelas ON siswa(kelas_id);
CREATE INDEX idx_siswa_nis ON siswa(nis);
CREATE INDEX idx_nilai_siswa ON nilai(siswa_id);
CREATE INDEX idx_nilai_mapel ON nilai(mapel_id);
CREATE INDEX idx_nilai_tahun ON nilai(tahun_ajaran_id);
CREATE INDEX idx_absensi_siswa ON absensi(siswa_id);
CREATE INDEX idx_absensi_tanggal ON absensi(tanggal);
CREATE INDEX idx_absensi_mapel_siswa ON absensi_mapel(siswa_id);
CREATE INDEX idx_absensi_mapel_mapel ON absensi_mapel(mapel_id);
CREATE INDEX idx_absensi_mapel_kelas ON absensi_mapel(kelas_id);
CREATE INDEX idx_absensi_mapel_tahun ON absensi_mapel(tahun_ajaran_id);
CREATE INDEX idx_guru_mapel_guru ON guru_mapel(guru_id);
CREATE INDEX idx_guru_mapel_kelas ON guru_mapel(kelas_id);

-- =========================================
-- SEED DATA
-- =========================================

-- Tahun Ajaran
INSERT INTO tahun_ajaran (tahun, semester, is_active) VALUES
('2025/2026', 'Ganjil', FALSE),
('2025/2026', 'Genap', TRUE);

-- Info Sekolah (sample)
INSERT INTO info_sekolah (nama_sekolah, alamat, telepon, email, visi, misi, kepala_sekolah, akreditasi) VALUES
('SMK Teknologi Taliabu', 
 'Nggele, kec. Taliabu Barat Laut, Maluku Utara', 
 '+62 812-4701-2309', 
 'smkteknologitaliabu@gmail.com',
 'Berprestasi, Berbudi Pekerti Luhur dan Terampil.',
 '1. Meningkatkan pembinaan terhadap penghayatan dan pengamalan nilai-nilai keagamaan\n2. Taat beribadah dan berakhlakul karimah\n3. Melaksanakan pembelajaran secara secara efektif dan inovatif\n4. Melaksanakan pengembangan kompetensi kelulusan dibidang IT\n5. Melaksanakan pengembangan kualifikasi tenaga pendidik dan tenaga kependidikan',
 'Alumia, S.Pd., Gr',
 'A');

-- Default Admin Users (password: admin123 - akan di-hash saat create)
-- Note: Password harus di-hash dengan bcrypt sebelum insert
-- Ini hanya placeholder, gunakan endpoint /auth/setup atau hash manual

-- Kelas
INSERT INTO kelas (nama_kelas, tingkat, jurusan, tahun_ajaran_id) VALUES
('X IPA 1', 10, 'IPA', 2),
('X IPA 2', 10, 'IPA', 2),
('X IPS 1', 10, 'IPS', 2),
('X IPS 2', 10, 'IPS', 2),
('XI IPA 1', 11, 'IPA', 2),
('XI IPA 2', 11, 'IPA', 2),
('XI IPS 1', 11, 'IPS', 2),
('XI IPS 2', 11, 'IPS', 2),
('XII IPA 1', 12, 'IPA', 2),
('XII IPA 2', 12, 'IPA', 2),
('XII IPS 1', 12, 'IPS', 2),
('XII IPS 2', 12, 'IPS', 2);

-- Mata Pelajaran
INSERT INTO mata_pelajaran (kode_mapel, nama_mapel, kelompok, kkm) VALUES
-- Kelompok Wajib
('PAI', 'Pendidikan Agama Islam', 'Wajib', 75),
('PKN', 'Pendidikan Kewarganegaraan', 'Wajib', 75),
('BIN', 'Bahasa Indonesia', 'Wajib', 75),
('MTK', 'Matematika', 'Wajib', 75),
('SEJ', 'Sejarah Indonesia', 'Wajib', 75),
('BIG', 'Bahasa Inggris', 'Wajib', 75),
('SBD', 'Seni Budaya', 'Wajib', 75),
('PJK', 'Pendidikan Jasmani', 'Wajib', 75),
('PKW', 'Prakarya dan Kewirausahaan', 'Wajib', 75),
-- Peminatan IPA
('FIS', 'Fisika', 'Peminatan IPA', 75),
('KIM', 'Kimia', 'Peminatan IPA', 75),
('BIO', 'Biologi', 'Peminatan IPA', 75),
('MTK-P', 'Matematika Peminatan', 'Peminatan IPA', 75),
-- Peminatan IPS
('GEO', 'Geografi', 'Peminatan IPS', 75),
('EKO', 'Ekonomi', 'Peminatan IPS', 75),
('SOS', 'Sosiologi', 'Peminatan IPS', 75),
('SEJ-P', 'Sejarah Peminatan', 'Peminatan IPS', 75);

-- Create initial admin user (password will be hashed by setup endpoint)
-- Run this after the server is started using the /auth/setup endpoint

SELECT 'Database initialized successfully!' AS status;
