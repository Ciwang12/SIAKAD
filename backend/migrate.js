const pool = require('./db');
const bcrypt = require('bcryptjs');

const runMigrations = async () => {
  const client = await pool.connect();
  
  try {
    console.log('🔄 Menjalankan migrasi database...');
    
    // Create migrations tracking table
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Check if initial migration has been run
    const migrationCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'init_schema'"
    );

    if (migrationCheck.rows.length === 0) {
      console.log('📦 Membuat schema database...');
      
      // Run initial schema creation
      await client.query(`
        -- =========================================
        -- TAHUN AJARAN
        -- =========================================
        CREATE TABLE IF NOT EXISTS tahun_ajaran (
            id SERIAL PRIMARY KEY,
            tahun VARCHAR(20) NOT NULL,
            semester VARCHAR(10) NOT NULL CHECK (semester IN ('Ganjil', 'Genap')),
            is_active BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        -- =========================================
        -- INFO SEKOLAH
        -- =========================================
        CREATE TABLE IF NOT EXISTS info_sekolah (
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
        -- USERS
        -- =========================================
        CREATE TABLE IF NOT EXISTS users (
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
        CREATE TABLE IF NOT EXISTS guru (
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
        -- KELAS (Hanya 3 kelas: X, XI, XII)
        -- =========================================
        CREATE TABLE IF NOT EXISTS kelas (
            id SERIAL PRIMARY KEY,
            nama_kelas VARCHAR(20) NOT NULL UNIQUE,
            tingkat INTEGER NOT NULL UNIQUE CHECK (tingkat IN (10, 11, 12)),
            wali_kelas_id INTEGER REFERENCES guru(id) ON DELETE SET NULL,
            tahun_ajaran_id INTEGER REFERENCES tahun_ajaran(id),
            status VARCHAR(20) DEFAULT 'Aktif',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        -- =========================================
        -- SISWA
        -- =========================================
        CREATE TABLE IF NOT EXISTS siswa (
            id SERIAL PRIMARY KEY,
            nis VARCHAR(20) UNIQUE NOT NULL,
            nisn VARCHAR(20),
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
        CREATE TABLE IF NOT EXISTS mata_pelajaran (
            id SERIAL PRIMARY KEY,
            kode_mapel VARCHAR(10),
            nama_mapel VARCHAR(100) NOT NULL,
            kelompok VARCHAR(50),
            kkm INTEGER DEFAULT 75,
            status VARCHAR(20) DEFAULT 'Aktif',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        -- =========================================
        -- GURU - MATA PELAJARAN
        -- =========================================
        CREATE TABLE IF NOT EXISTS guru_mapel (
            id SERIAL PRIMARY KEY,
            guru_id INTEGER NOT NULL REFERENCES guru(id) ON DELETE CASCADE,
            mapel_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE CASCADE,
            kelas_id INTEGER REFERENCES kelas(id) ON DELETE CASCADE,
            tahun_ajaran_id INTEGER REFERENCES tahun_ajaran(id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(guru_id, mapel_id, kelas_id, tahun_ajaran_id)
        );

        -- =========================================
        -- NILAI
        -- =========================================
        CREATE TABLE IF NOT EXISTS nilai (
            id SERIAL PRIMARY KEY,
            siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
            mapel_id INTEGER NOT NULL REFERENCES mata_pelajaran(id) ON DELETE CASCADE,
            tahun_ajaran_id INTEGER NOT NULL REFERENCES tahun_ajaran(id),
            jenis_nilai VARCHAR(50) DEFAULT 'Ulangan Harian',
            nilai DECIMAL(5,2) DEFAULT 0,
            nilai_akhir DECIMAL(5,2) DEFAULT 0,
            predikat VARCHAR(1),
            deskripsi TEXT,
            input_by INTEGER REFERENCES users(id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai)
        );

        -- =========================================
        -- ABSENSI
        -- =========================================
        CREATE TABLE IF NOT EXISTS absensi (
            id SERIAL PRIMARY KEY,
            siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
            tanggal DATE NOT NULL,
            status VARCHAR(10) NOT NULL CHECK (status IN ('Hadir', 'Izin', 'Sakit', 'Alpa')),
            keterangan TEXT,
            input_by INTEGER REFERENCES users(id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(siswa_id, tanggal)
        );
      `);

      // Create indexes
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_siswa_kelas ON siswa(kelas_id);
        CREATE INDEX IF NOT EXISTS idx_siswa_nis ON siswa(nis);
        CREATE INDEX IF NOT EXISTS idx_nilai_siswa ON nilai(siswa_id);
        CREATE INDEX IF NOT EXISTS idx_nilai_mapel ON nilai(mapel_id);
        CREATE INDEX IF NOT EXISTS idx_nilai_tahun ON nilai(tahun_ajaran_id);
        CREATE INDEX IF NOT EXISTS idx_absensi_siswa ON absensi(siswa_id);
        CREATE INDEX IF NOT EXISTS idx_absensi_tanggal ON absensi(tanggal);
        CREATE INDEX IF NOT EXISTS idx_guru_mapel_guru ON guru_mapel(guru_id);
        CREATE INDEX IF NOT EXISTS idx_guru_mapel_kelas ON guru_mapel(kelas_id);
      `);

      // Record migration
      await client.query(
        "INSERT INTO migrations (name) VALUES ('init_schema')"
      );
      console.log('✅ Schema database berhasil dibuat');
    }

    // Check if seed data migration has been run
    const seedCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'seed_data'"
    );

    if (seedCheck.rows.length === 0) {
      console.log('🌱 Menambahkan data awal...');

      // Seed Tahun Ajaran
      await client.query(`
        INSERT INTO tahun_ajaran (tahun, semester, is_active) VALUES
        ('2025/2026', 'Ganjil', FALSE),
        ('2025/2026', 'Genap', TRUE)
        ON CONFLICT DO NOTHING
      `);

      // Seed Info Sekolah
      await client.query(`
        INSERT INTO info_sekolah (nama_sekolah, alamat, telepon, email, visi, misi, kepala_sekolah, akreditasi) 
        SELECT 
          'SMK Teknologi Taliabu', 
          'Nggele, kec. Taliabu Barat Laut, Maluku Utara', 
          '+62 812-4701-2309', 
          'smkteknologitaliabu@gmail.com',
          'Berprestasi, Berbudi Pekerti Luhur dan Terampil.',
          '1. Meningkatkan pembinaan terhadap penghayatan dan pengamalan nilai-nilai keagamaan\n2. Taat beribadah dan berakhlakul karimah\n3. Melaksanakan pembelajaran secara secara efektif dan inovatif\n4. Melaksanakan pengembangan kompetensi kelulusan dibidang IT\n5. Melaksanakan pengembangan kualifikasi tenaga pendidik dan tenaga kependidikan',
          'Alumia, S.Pd., Gr',
          'A'
        WHERE NOT EXISTS (SELECT 1 FROM info_sekolah LIMIT 1)
      `);

      // Hash password for default users
      const hashedPassword = await bcrypt.hash('admin123', 10);

      // Seed Default Users
      await client.query(`
        INSERT INTO users (username, password, role, nama_lengkap) VALUES
        ('kepala_sekolah', $1, 'kepala_sekolah', 'Alumia, S.Pd., Gr'),
        ('sekretaris', $1, 'sekretaris', 'Siti Rahayu, S.Pd')
        ON CONFLICT (username) DO NOTHING
      `, [hashedPassword]);

      // Seed Kelas (hanya 3 kelas: X, XI, XII)
      await client.query(`
        INSERT INTO kelas (nama_kelas, tingkat, tahun_ajaran_id) VALUES
        ('X', 10, 2),
        ('XI', 11, 2),
        ('XII', 12, 2)
        ON CONFLICT DO NOTHING
      `);

      // Seed Mata Pelajaran
      await client.query(`
        INSERT INTO mata_pelajaran (kode_mapel, nama_mapel, kelompok, kkm) VALUES
        ('PAI', 'Pendidikan Agama Islam', 'A (Wajib)', 75),
        ('PKN', 'Pendidikan Kewarganegaraan', 'A (Wajib)', 75),
        ('BIN', 'Bahasa Indonesia', 'A (Wajib)', 75),
        ('MTK', 'Matematika', 'A (Wajib)', 75),
        ('SEJ', 'Sejarah Indonesia', 'A (Wajib)', 75),
        ('BIG', 'Bahasa Inggris', 'A (Wajib)', 75),
        ('SBD', 'Seni Budaya', 'B (Wajib)', 75),
        ('PJK', 'Pendidikan Jasmani', 'B (Wajib)', 75),
        ('PKW', 'Prakarya dan Kewirausahaan', 'B (Wajib)', 75),
        ('FIS', 'Fisika', 'C (Peminatan IPA)', 75),
        ('KIM', 'Kimia', 'C (Peminatan IPA)', 75),
        ('BIO', 'Biologi', 'C (Peminatan IPA)', 75),
        ('MTK-P', 'Matematika Peminatan', 'C (Peminatan IPA)', 75),
        ('GEO', 'Geografi', 'C (Peminatan IPS)', 75),
        ('EKO', 'Ekonomi', 'C (Peminatan IPS)', 75),
        ('SOS', 'Sosiologi', 'C (Peminatan IPS)', 75),
        ('SEJ-P', 'Sejarah Peminatan', 'C (Peminatan IPS)', 75)
        ON CONFLICT DO NOTHING
      `);

      // Record migration
      await client.query(
        "INSERT INTO migrations (name) VALUES ('seed_data')"
      );
      console.log('✅ Data awal berhasil ditambahkan');
    }

    // Migration: Add absensi_mapel table for subject-based attendance
    const absensiMapelCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'add_absensi_mapel'"
    );

    if (absensiMapelCheck.rows.length === 0) {
      console.log('📦 Menambahkan tabel absensi_mapel...');

      // Create absensi_mapel table for per-meeting attendance per subject
      await client.query(`
        CREATE TABLE IF NOT EXISTS absensi_mapel (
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

        -- Create indexes for absensi_mapel
        CREATE INDEX IF NOT EXISTS idx_absensi_mapel_siswa ON absensi_mapel(siswa_id);
        CREATE INDEX IF NOT EXISTS idx_absensi_mapel_mapel ON absensi_mapel(mapel_id);
        CREATE INDEX IF NOT EXISTS idx_absensi_mapel_kelas ON absensi_mapel(kelas_id);
        CREATE INDEX IF NOT EXISTS idx_absensi_mapel_tahun ON absensi_mapel(tahun_ajaran_id);
      `);

      await client.query(
        "INSERT INTO migrations (name) VALUES ('add_absensi_mapel')"
      );
      console.log('✅ Tabel absensi_mapel berhasil dibuat');
    }

    // Migration: Add unique constraint to nilai table for jenis_nilai
    const nilaiConstraintCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'add_nilai_unique_constraint'"
    );

    if (nilaiConstraintCheck.rows.length === 0) {
      console.log('📦 Menambahkan unique constraint pada tabel nilai...');

      // Check if constraint already exists
      const constraintExists = await client.query(`
        SELECT constraint_name FROM information_schema.table_constraints 
        WHERE table_name = 'nilai' AND constraint_name = 'nilai_unique_constraint'
      `);

      if (constraintExists.rows.length === 0) {
        // Add unique constraint for siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai
        await client.query(`
          ALTER TABLE nilai 
          ADD CONSTRAINT nilai_unique_constraint 
          UNIQUE(siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai)
        `);
      }

      await client.query(
        "INSERT INTO migrations (name) VALUES ('add_nilai_unique_constraint')"
      );
      console.log('✅ Unique constraint pada tabel nilai berhasil ditambahkan');
    }

    // Migration: Simplify kelas structure (hanya 3 kelas: X, XI, XII tanpa jurusan)
    const simplifyKelasCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'simplify_kelas_structure'"
    );

    if (simplifyKelasCheck.rows.length === 0) {
      console.log('📦 Menyederhanakan struktur kelas...');

      // Check if jurusan column exists
      const jurusanExists = await client.query(`
        SELECT column_name FROM information_schema.columns 
        WHERE table_name = 'kelas' AND column_name = 'jurusan'
      `);

      if (jurusanExists.rows.length > 0) {
        // Get active tahun_ajaran
        const tahunAjaran = await client.query(`SELECT id FROM tahun_ajaran WHERE is_active = true LIMIT 1`);
        const tahunAjaranId = tahunAjaran.rows[0]?.id || 2;

        // Delete all existing kelas
        await client.query(`DELETE FROM kelas`);

        // Drop jurusan column
        await client.query(`ALTER TABLE kelas DROP COLUMN IF EXISTS jurusan`);

        // Drop status column if exists (not needed for simple structure)
        await client.query(`ALTER TABLE kelas DROP COLUMN IF EXISTS status`);

        // Add unique constraint on tingkat if not exists
        const tingkatConstraint = await client.query(`
          SELECT constraint_name FROM information_schema.table_constraints 
          WHERE table_name = 'kelas' AND constraint_name = 'kelas_tingkat_unique'
        `);
        if (tingkatConstraint.rows.length === 0) {
          await client.query(`ALTER TABLE kelas ADD CONSTRAINT kelas_tingkat_unique UNIQUE(tingkat)`);
        }

        // Add unique constraint on nama_kelas if not exists
        const namaConstraint = await client.query(`
          SELECT constraint_name FROM information_schema.table_constraints 
          WHERE table_name = 'kelas' AND constraint_name = 'kelas_nama_kelas_unique'
        `);
        if (namaConstraint.rows.length === 0) {
          await client.query(`ALTER TABLE kelas ADD CONSTRAINT kelas_nama_kelas_unique UNIQUE(nama_kelas)`);
        }

        // Insert the 3 simplified classes
        await client.query(`
          INSERT INTO kelas (nama_kelas, tingkat, tahun_ajaran_id) VALUES
          ('X', 10, $1),
          ('XI', 11, $1),
          ('XII', 12, $1)
          ON CONFLICT (tingkat) DO NOTHING
        `, [tahunAjaranId]);
      }

      await client.query(
        "INSERT INTO migrations (name) VALUES ('simplify_kelas_structure')"
      );
      console.log('✅ Struktur kelas berhasil disederhanakan (X, XI, XII)');
    }

    // Migration: Seed Guru dan Mata Pelajaran SMK Teknologi Taliabu
    const seedGuruMapelCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'seed_guru_mapel_smk'"
    );

    if (seedGuruMapelCheck.rows.length === 0) {
      console.log('📦 Menambahkan data guru dan mata pelajaran SMK...');

      // Get active tahun_ajaran
      const tahunAjaranRes = await client.query(`SELECT id FROM tahun_ajaran WHERE is_active = true LIMIT 1`);
      const tahunAjaranId = tahunAjaranRes.rows[0]?.id || 2;

      // Get kelas IDs
      const kelasRes = await client.query(`SELECT id, tingkat FROM kelas ORDER BY tingkat`);
      const kelasMap = {};
      kelasRes.rows.forEach(k => { kelasMap[k.tingkat] = k.id; });

      // Delete old mata pelajaran (ganti dengan yang baru sesuai SMK)
      await client.query(`DELETE FROM guru_mapel`);
      await client.query(`DELETE FROM mata_pelajaran`);

      // Seed Mata Pelajaran SMK
      await client.query(`
        INSERT INTO mata_pelajaran (kode_mapel, nama_mapel, kelompok, kkm) VALUES
        ('DDG', 'Dasar Desain Grafis', 'Kejuruan', 75),
        ('PPL', 'Pemodelan Perangkat Lunak', 'Kejuruan', 75),
        ('PD', 'Pemrograman Dasar', 'Kejuruan', 75),
        ('MTK', 'Matematika', 'Umum', 75),
        ('BD', 'Basis Data', 'Kejuruan', 75),
        ('PWPB', 'Pemrograman Web dan Perangkat Bergerak', 'Kejuruan', 75),
        ('SK', 'Sistem Komputer', 'Kejuruan', 75),
        ('PBO', 'Pemrograman Berorientasi Objek', 'Kejuruan', 75),
        ('KJD', 'Komputer dan Jaringan Dasar', 'Kejuruan', 75),
        ('BIN', 'Bahasa Indonesia', 'Umum', 75),
        ('BIG', 'Bahasa Inggris', 'Umum', 75),
        ('SEJ', 'Sejarah', 'Umum', 75),
        ('IPAS', 'IPAS', 'Umum', 75),
        ('PAI', 'Pendidikan Agama Islam', 'Umum', 75),
        ('PKK', 'Produk Kreatif dan Kewirausahaan', 'Kejuruan', 75),
        ('INF', 'Informatika', 'Umum', 75),
        ('PJOK', 'PJOK', 'Umum', 75),
        ('SBD', 'Seni Budaya', 'Umum', 75)
        ON CONFLICT DO NOTHING
      `);

      // Get mapel IDs
      const mapelRes = await client.query(`SELECT id, kode_mapel FROM mata_pelajaran`);
      const mapelMap = {};
      mapelRes.rows.forEach(m => { mapelMap[m.kode_mapel] = m.id; });

      // Hash password for guru users
      const hashedPassword = await bcrypt.hash('guru123', 10);

      // Seed Guru dengan user account
      const guruData = [
        { nama: 'Iin Prisilia Rusiadin, S.E', jabatan: 'Guru', role: 'guru' },
        { nama: 'Yuni Safitri, S.M', jabatan: 'Guru', role: 'guru' },
        { nama: 'Linda Hasanudin, S.Pd', jabatan: 'Guru', role: 'guru' },
        { nama: 'Rusman, S.Pd.I., M.Pd', jabatan: 'Guru', role: 'guru' },
        { nama: 'Sariani Aminudin, S.Kom', jabatan: 'Guru', role: 'guru' },
        { nama: 'Erviani La Ane MB, S.Pd., Gr', jabatan: 'Guru', role: 'guru' },
        { nama: 'Samria Sunaryo, S.S', jabatan: 'Guru', role: 'guru' },
        { nama: 'Diana Fitria Irfan, S.Pd', jabatan: 'Guru', role: 'guru' },
        { nama: 'Hidiyanti Hasrudin, S.T', jabatan: 'Guru', role: 'guru' },
        { nama: 'Rosmawati Samaludin, S.Pd', jabatan: 'Guru', role: 'guru' },
        { nama: 'Rahmat La Pou', jabatan: 'Guru', role: 'guru' },
        { nama: 'Jayanti Aludin, S.Pd', jabatan: 'Guru', role: 'guru' }
      ];

      const guruIds = {};
      for (const guru of guruData) {
        // Create username from name
        const username = guru.nama.split(',')[0].split(' ')[0].toLowerCase().replace(/[^a-z]/g, '');
        
        // Create user account
        const userRes = await client.query(`
          INSERT INTO users (username, password, role, nama_lengkap) 
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (username) DO UPDATE SET nama_lengkap = $4
          RETURNING id
        `, [username, hashedPassword, guru.role, guru.nama]);
        
        const userId = userRes.rows[0].id;

        // Create guru record
        const guruRes = await client.query(`
          INSERT INTO guru (user_id, nama, jabatan, status) 
          VALUES ($1, $2, $3, 'Aktif')
          ON CONFLICT DO NOTHING
          RETURNING id
        `, [userId, guru.nama, guru.jabatan]);
        
        if (guruRes.rows.length > 0) {
          guruIds[guru.nama] = guruRes.rows[0].id;
        } else {
          const existingGuru = await client.query(`SELECT id FROM guru WHERE nama = $1`, [guru.nama]);
          if (existingGuru.rows.length > 0) {
            guruIds[guru.nama] = existingGuru.rows[0].id;
          }
        }
      }

      // Seed guru_mapel (relasi guru-mapel-kelas)
      const guruMapelData = [
        // Iin Prisilia Rusiadin, S.E
        { guru: 'Iin Prisilia Rusiadin, S.E', mapel: 'DDG', kelas: [10] },
        { guru: 'Iin Prisilia Rusiadin, S.E', mapel: 'PPL', kelas: [11] },
        // Yuni Safitri, S.M
        { guru: 'Yuni Safitri, S.M', mapel: 'PD', kelas: [10] },
        // Linda Hasanudin, S.Pd
        { guru: 'Linda Hasanudin, S.Pd', mapel: 'MTK', kelas: [10, 11, 12] },
        // Rusman, S.Pd.I., M.Pd
        { guru: 'Rusman, S.Pd.I., M.Pd', mapel: 'BD', kelas: [11, 12] },
        { guru: 'Rusman, S.Pd.I., M.Pd', mapel: 'PWPB', kelas: [11] },
        { guru: 'Rusman, S.Pd.I., M.Pd', mapel: 'SK', kelas: [10] },
        // Sariani Aminudin, S.Kom
        { guru: 'Sariani Aminudin, S.Kom', mapel: 'PWPB', kelas: [12] },
        { guru: 'Sariani Aminudin, S.Kom', mapel: 'PBO', kelas: [11, 12] },
        { guru: 'Sariani Aminudin, S.Kom', mapel: 'KJD', kelas: [10] },
        // Erviani La Ane MB, S.Pd., Gr
        { guru: 'Erviani La Ane MB, S.Pd., Gr', mapel: 'BIN', kelas: [10, 11, 12] },
        // Samria Sunaryo, S.S
        { guru: 'Samria Sunaryo, S.S', mapel: 'BIG', kelas: [10, 11, 12] },
        { guru: 'Samria Sunaryo, S.S', mapel: 'SEJ', kelas: [10, 11] },
        // Diana Fitria Irfan, S.Pd
        { guru: 'Diana Fitria Irfan, S.Pd', mapel: 'IPAS', kelas: [10] },
        { guru: 'Diana Fitria Irfan, S.Pd', mapel: 'PAI', kelas: [11, 12] },
        // Hidiyanti Hasrudin, S.T
        { guru: 'Hidiyanti Hasrudin, S.T', mapel: 'PKK', kelas: [11, 12] },
        // Rosmawati Samaludin, S.Pd
        { guru: 'Rosmawati Samaludin, S.Pd', mapel: 'INF', kelas: [10, 11] },
        // Rahmat La Pou
        { guru: 'Rahmat La Pou', mapel: 'PJOK', kelas: [10, 11] },
        // Jayanti Aludin, S.Pd
        { guru: 'Jayanti Aludin, S.Pd', mapel: 'SBD', kelas: [10] },
        { guru: 'Jayanti Aludin, S.Pd', mapel: 'PAI', kelas: [10] }
      ];

      for (const gm of guruMapelData) {
        const guruId = guruIds[gm.guru];
        const mapelId = mapelMap[gm.mapel];
        
        if (guruId && mapelId) {
          for (const tingkat of gm.kelas) {
            const kelasId = kelasMap[tingkat];
            if (kelasId) {
              await client.query(`
                INSERT INTO guru_mapel (guru_id, mapel_id, kelas_id, tahun_ajaran_id)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT DO NOTHING
              `, [guruId, mapelId, kelasId, tahunAjaranId]);
            }
          }
        }
      }

      await client.query(
        "INSERT INTO migrations (name) VALUES ('seed_guru_mapel_smk')"
      );
      console.log('✅ Data guru dan mata pelajaran SMK berhasil ditambahkan');
    }

    // Migration: Add raport fields
    const raportFieldsCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'add_raport_fields'"
    );

    if (raportFieldsCheck.rows.length === 0) {
      console.log('📦 Menambahkan field untuk data raport...');
      
      await client.query(`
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
      `);

      await client.query(
        "INSERT INTO migrations (name) VALUES ('add_raport_fields')"
      );
      console.log('✅ Field raport berhasil ditambahkan');
    }

    // Migration: Add kelompok raport format dan nilai pengetahuan/keterampilan
    const kelompokRaportCheck = await client.query(
      "SELECT * FROM migrations WHERE name = 'add_kelompok_raport_format'"
    );

    if (kelompokRaportCheck.rows.length === 0) {
      console.log('📦 Menambahkan format kelompok raport dan nilai pengetahuan/keterampilan...');
      
      // Tambah kolom nilai pengetahuan dan keterampilan
      await client.query(`
        -- Tambah kolom nilai pengetahuan dan keterampilan
        ALTER TABLE nilai ADD COLUMN IF NOT EXISTS nilai_pengetahuan DECIMAL(5,2);
        ALTER TABLE nilai ADD COLUMN IF NOT EXISTS nilai_keterampilan DECIMAL(5,2);
        ALTER TABLE nilai ADD COLUMN IF NOT EXISTS deskripsi_pengetahuan TEXT;
        ALTER TABLE nilai ADD COLUMN IF NOT EXISTS deskripsi_keterampilan TEXT;
        ALTER TABLE nilai ADD COLUMN IF NOT EXISTS predikat_pengetahuan VARCHAR(2);
        ALTER TABLE nilai ADD COLUMN IF NOT EXISTS predikat_keterampilan VARCHAR(2);
      `);

      // Update kelompok mata pelajaran ke format baru (A, B, C1, C2)
      await client.query(`
        -- Update kelompok ke format standar raport SMK
        UPDATE mata_pelajaran SET kelompok = 'A' WHERE kelompok IN ('A (Wajib)', 'Umum', 'Normatif');
        UPDATE mata_pelajaran SET kelompok = 'B' WHERE kelompok IN ('B (Wajib)', 'Adaptif');
        UPDATE mata_pelajaran SET kelompok = 'C1' WHERE kelompok IN ('C (Peminatan IPA)', 'C (Peminatan IPS)', 'Kejuruan', 'Produktif', 'Dasar Bidang Keahlian');
        UPDATE mata_pelajaran SET kelompok = 'C2' WHERE kelompok = 'Dasar Program Keahlian';
        UPDATE mata_pelajaran SET kelompok = 'C3' WHERE kelompok = 'Kompetensi Keahlian';
      `);

      await client.query(
        "INSERT INTO migrations (name) VALUES ('add_kelompok_raport_format')"
      );
      console.log('✅ Format kelompok raport dan nilai pengetahuan/keterampilan berhasil ditambahkan');
    }

    console.log('✅ Migrasi database selesai!\n');
    return true;

  } catch (err) {
    console.error('❌ Error saat migrasi:', err.message);
    throw err;
  } finally {
    client.release();
  }
};

module.exports = { runMigrations };
