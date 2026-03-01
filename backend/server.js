const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const PizZip = require("pizzip");
const Docxtemplater = require("docxtemplater");
const ImageModule = require("docxtemplater-image-module-free");
require("dotenv").config();
const pool = require("./db");
const { runMigrations } = require("./migrate");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Create uploads directory if not exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error("Hanya file gambar yang diperbolehkan!"));
  },
});

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || "siakad_secret_key_2025";

/* ===============================
   MIDDLEWARE: Authentication
================================= */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Token tidak ditemukan" });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: "Token tidak valid" });
    }
    req.user = user;
    next();
  });
};

/* ===============================
   MIDDLEWARE: Authorization by Role
================================= */
const authorizeRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Akses ditolak. Anda tidak memiliki izin." });
    }
    next();
  };
};

/* ===============================
   HELPER: Calculate Grade Predikat
================================= */
const calculatePredikat = (nilai) => {
  if (nilai >= 90) return "A";
  if (nilai >= 80) return "B";
  if (nilai >= 70) return "C";
  if (nilai >= 60) return "D";
  return "E";
};

/* ===============================
   TEST ROUTE
================================= */
app.get("/", (req, res) => {
  res.send("Server SIAKAD SMA berjalan 🚀");
});

/* ===============================
   AUTH: Setup Initial Admin
================================= */
app.post("/auth/setup", async (req, res) => {
  try {
    // Check if any user exists
    const existingUsers = await pool.query("SELECT COUNT(*) FROM users");
    if (parseInt(existingUsers.rows[0].count) > 0) {
      return res.status(400).json({ error: "Setup sudah dilakukan sebelumnya" });
    }

    const hashedPassword = await bcrypt.hash("admin123", 10);

    // Create default users
    await pool.query(
      `INSERT INTO users (username, password, role, nama_lengkap) VALUES 
       ('kepala_sekolah', $1, 'kepala_sekolah', 'Dr. Budi Santoso, M.Pd'),
       ('sekretaris', $1, 'sekretaris', 'Siti Aminah, S.Pd'),
       ('guru1', $1, 'guru', 'Ahmad Wijaya, S.Pd')`,
      [hashedPassword]
    );

    // Create sample guru
    await pool.query(
      `INSERT INTO guru (user_id, nip, nama, jenis_kelamin, jabatan) VALUES 
       (1, '198501012010011001', 'Dr. Budi Santoso, M.Pd', 'Laki-laki', 'Kepala Sekolah'),
       (3, '199001012015011001', 'Ahmad Wijaya, S.Pd', 'Laki-laki', 'Guru Matematika')`
    );

    res.json({ 
      message: "Setup berhasil! Default login: kepala_sekolah/admin123, sekretaris/admin123, guru1/admin123" 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Setup gagal: " + err.message });
  }
});

/* ===============================
   AUTH: Login
================================= */
app.post("/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const result = await pool.query(
      "SELECT * FROM users WHERE username = $1 AND is_active = true",
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Username atau password salah" });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: "Username atau password salah" });
    }

    // Update last login
    await pool.query("UPDATE users SET last_login = NOW() WHERE id = $1", [user.id]);

    // Get guru_id if user is guru
    let guruId = null;
    if (user.role === "guru") {
      const guruResult = await pool.query("SELECT id FROM guru WHERE user_id = $1", [user.id]);
      if (guruResult.rows.length > 0) {
        guruId = guruResult.rows[0].id;
      }
    }

    const token = jwt.sign(
      { 
        id: user.id, 
        username: user.username, 
        role: user.role,
        nama: user.nama_lengkap,
        guruId: guruId
      },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        nama: user.nama_lengkap,
        guruId: guruId
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login gagal" });
  }
});

/* ===============================
   AUTH: Get Current User
================================= */
app.get("/auth/me", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, username, role, nama_lengkap FROM users WHERE id = $1",
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User tidak ditemukan" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data user" });
  }
});

/* ===============================
   AUTH: Change Password
================================= */
app.put("/auth/change-password", authenticateToken, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    const result = await pool.query("SELECT password FROM users WHERE id = $1", [req.user.id]);
    const validPassword = await bcrypt.compare(oldPassword, result.rows[0].password);

    if (!validPassword) {
      return res.status(400).json({ error: "Password lama salah" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password = $1 WHERE id = $2", [hashedPassword, req.user.id]);

    res.json({ message: "Password berhasil diubah" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengubah password" });
  }
});

/* ===============================
   INFO SEKOLAH: Get
================================= */
app.get("/info-sekolah", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM info_sekolah LIMIT 1");
    res.json(result.rows[0] || {});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil info sekolah" });
  }
});

/* ===============================
   INFO SEKOLAH: Update
================================= */
app.put("/info-sekolah", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { nama_sekolah, alamat, telepon, email, website, visi, misi, kepala_sekolah, nip_kepala_sekolah, akreditasi } = req.body;

    const result = await pool.query(
      `UPDATE info_sekolah SET 
        nama_sekolah = COALESCE($1, nama_sekolah),
        alamat = COALESCE($2, alamat),
        telepon = COALESCE($3, telepon),
        email = COALESCE($4, email),
        website = COALESCE($5, website),
        visi = COALESCE($6, visi),
        misi = COALESCE($7, misi),
        kepala_sekolah = COALESCE($8, kepala_sekolah),
        nip_kepala_sekolah = COALESCE($9, nip_kepala_sekolah),
        akreditasi = COALESCE($10, akreditasi),
        updated_at = NOW()
      WHERE id = 1 RETURNING *`,
      [nama_sekolah, alamat, telepon, email, website, visi, misi, kepala_sekolah, nip_kepala_sekolah, akreditasi]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal update info sekolah" });
  }
});

/* ===============================
   TAHUN AJARAN: Get All
================================= */
app.get("/tahun-ajaran", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM tahun_ajaran ORDER BY tahun DESC, semester DESC");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data tahun ajaran" });
  }
});

/* ===============================
   TAHUN AJARAN: Get Active
================================= */
app.get("/tahun-ajaran/active", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM tahun_ajaran WHERE is_active = true LIMIT 1");
    res.json(result.rows[0] || {});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil tahun ajaran aktif" });
  }
});

/* ===============================
   TAHUN AJARAN: Set Active
================================= */
app.put("/tahun-ajaran/:id/activate", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE tahun_ajaran SET is_active = false");
    await pool.query("UPDATE tahun_ajaran SET is_active = true WHERE id = $1", [id]);
    res.json({ message: "Tahun ajaran berhasil diaktifkan" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengaktifkan tahun ajaran" });
  }
});

/* ===============================
   KELAS: Get All
================================= */
app.get("/kelas", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT k.*, g.nama as wali_kelas_nama, ta.tahun, ta.semester,
        (SELECT COUNT(*) FROM siswa s WHERE s.kelas_id = k.id) as jumlah_siswa
      FROM kelas k
      LEFT JOIN guru g ON k.wali_kelas_id = g.id
      LEFT JOIN tahun_ajaran ta ON k.tahun_ajaran_id = ta.id
      ORDER BY k.tingkat, k.nama_kelas
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data kelas" });
  }
});

/* ===============================
   KELAS: Create
================================= */
app.post("/kelas", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { nama_kelas, tingkat, wali_kelas_id, tahun_ajaran_id } = req.body;

    const result = await pool.query(
      `INSERT INTO kelas (nama_kelas, tingkat, wali_kelas_id, tahun_ajaran_id) 
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [nama_kelas, tingkat, wali_kelas_id, tahun_ajaran_id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal menambah kelas" });
  }
});

/* ===============================
   KELAS: Update
================================= */
app.put("/kelas/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    const { wali_kelas_id } = req.body;

    await pool.query(
      `UPDATE kelas SET wali_kelas_id = $1 WHERE id = $2`,
      [wali_kelas_id, id]
    );

    res.json({ message: "Wali kelas berhasil diupdate" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal update wali kelas" });
  }
});

/* ===============================
   GURU: Get All
================================= */
app.get("/guru", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT g.*, u.username, u.role
      FROM guru g
      LEFT JOIN users u ON g.user_id = u.id
      ORDER BY g.nama
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data guru" });
  }
});

/* ===============================
   GURU: Get by ID
================================= */
app.get("/guru/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT g.*, u.username
      FROM guru g
      LEFT JOIN users u ON g.user_id = u.id
      WHERE g.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Guru tidak ditemukan" });
    }

    // Get mapel yang diajar
    const mapelResult = await pool.query(`
      SELECT gm.*, m.kode_mapel, m.nama_mapel, k.nama_kelas
      FROM guru_mapel gm
      JOIN mata_pelajaran m ON gm.mapel_id = m.id
      LEFT JOIN kelas k ON gm.kelas_id = k.id
      WHERE gm.guru_id = $1
    `, [id]);

    res.json({
      ...result.rows[0],
      mapel: mapelResult.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data guru" });
  }
});

/* ===============================
   GURU: Create
================================= */
app.post("/guru", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { nip, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, telepon, email, jabatan, username, password } = req.body;

    // Create user account if username provided
    let userId = null;
    if (username && password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      const userResult = await pool.query(
        `INSERT INTO users (username, password, role, nama_lengkap) VALUES ($1, $2, 'guru', $3) RETURNING id`,
        [username, hashedPassword, nama]
      );
      userId = userResult.rows[0].id;
    }

    const result = await pool.query(
      `INSERT INTO guru (user_id, nip, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, telepon, email, jabatan)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [userId, nip, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, telepon, email, jabatan]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === "23505") {
      res.status(400).json({ error: "NIP atau username sudah terdaftar" });
    } else {
      res.status(500).json({ error: "Gagal menambah guru" });
    }
  }
});

/* ===============================
   GURU: Update
================================= */
app.put("/guru/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    const { nip, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, telepon, email, jabatan, status, username, password } = req.body;

    // Handle empty strings - convert to null for database
    const cleanData = {
      nip: nip || null,
      nama: nama || null,
      jenis_kelamin: jenis_kelamin || null,
      tempat_lahir: tempat_lahir || null,
      tanggal_lahir: tanggal_lahir || null,
      alamat: alamat || null,
      telepon: telepon || null,
      email: email || null,
      jabatan: jabatan || null,
      status: status || 'Aktif'
    };

    // Update guru data
    await pool.query(
      `UPDATE guru SET nip = $1, nama = $2, jenis_kelamin = $3, tempat_lahir = $4, 
       tanggal_lahir = $5, alamat = $6, telepon = $7, email = $8, jabatan = $9, status = $10
       WHERE id = $11`,
      [cleanData.nip, cleanData.nama, cleanData.jenis_kelamin, cleanData.tempat_lahir, 
       cleanData.tanggal_lahir, cleanData.alamat, cleanData.telepon, cleanData.email, 
       cleanData.jabatan, cleanData.status, id]
    );

    // Update username/password if provided
    if (username || password) {
      const guruResult = await pool.query("SELECT user_id FROM guru WHERE id = $1", [id]);
      const userId = guruResult.rows[0]?.user_id;

      if (userId) {
        // Update existing user
        if (username && password) {
          const hashedPassword = await bcrypt.hash(password, 10);
          await pool.query(
            "UPDATE users SET username = $1, password = $2 WHERE id = $3",
            [username, hashedPassword, userId]
          );
        } else if (username) {
          await pool.query("UPDATE users SET username = $1 WHERE id = $2", [username, userId]);
        } else if (password) {
          const hashedPassword = await bcrypt.hash(password, 10);
          await pool.query("UPDATE users SET password = $1 WHERE id = $2", [hashedPassword, userId]);
        }
      } else if (username && password) {
        // Create new user account for this guru
        const hashedPassword = await bcrypt.hash(password, 10);
        const userResult = await pool.query(
          `INSERT INTO users (username, password, role, nama_lengkap) VALUES ($1, $2, 'guru', $3) RETURNING id`,
          [username, hashedPassword, nama]
        );
        await pool.query("UPDATE guru SET user_id = $1 WHERE id = $2", [userResult.rows[0].id, id]);
      }
    }

    res.json({ message: "Guru berhasil diupdate" });
  } catch (err) {
    console.error(err);
    if (err.code === '23505') {
      res.status(400).json({ error: "Username sudah digunakan" });
    } else {
      res.status(500).json({ error: "Gagal update guru" });
    }
  }
});

/* ===============================
   GURU: Upload Foto
================================= */
app.post("/guru/:id/foto", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), upload.single("foto"), async (req, res) => {
  try {
    const { id } = req.params;
    const fotoUrl = `/uploads/${req.file.filename}`;

    await pool.query("UPDATE guru SET foto_url = $1 WHERE id = $2", [fotoUrl, id]);

    res.json({ foto_url: fotoUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal upload foto" });
  }
});

/* ===============================
   GURU: Delete
================================= */
app.delete("/guru/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;

    // Get user_id before delete
    const guru = await pool.query("SELECT user_id FROM guru WHERE id = $1", [id]);
    
    await pool.query("DELETE FROM guru WHERE id = $1", [id]);

    // Delete associated user if exists
    if (guru.rows[0]?.user_id) {
      await pool.query("DELETE FROM users WHERE id = $1", [guru.rows[0].user_id]);
    }

    res.json({ message: "Guru berhasil dihapus" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal hapus guru" });
  }
});

/* ===============================
   MATA PELAJARAN: Get All
================================= */
app.get("/mapel", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM mata_pelajaran ORDER BY kelompok, nama_mapel");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data mata pelajaran" });
  }
});

/* ===============================
   MATA PELAJARAN: Create
================================= */
app.post("/mapel", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { kode_mapel, nama_mapel, kelompok, kkm } = req.body;

    const result = await pool.query(
      `INSERT INTO mata_pelajaran (kode_mapel, nama_mapel, kelompok, kkm) VALUES ($1, $2, $3, $4) RETURNING *`,
      [kode_mapel, nama_mapel, kelompok, kkm || 75]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === "23505") {
      res.status(400).json({ error: "Kode mapel sudah ada" });
    } else {
      res.status(500).json({ error: "Gagal menambah mata pelajaran" });
    }
  }
});

/* ===============================
   MATA PELAJARAN: Update
================================= */
app.put("/mapel/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    const { kode_mapel, nama_mapel, kelompok, kkm } = req.body;

    await pool.query(
      `UPDATE mata_pelajaran SET kode_mapel = $1, nama_mapel = $2, kelompok = $3, kkm = $4 WHERE id = $5`,
      [kode_mapel, nama_mapel, kelompok, kkm, id]
    );

    res.json({ message: "Mata pelajaran berhasil diupdate" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal update mata pelajaran" });
  }
});

/* ===============================
   MATA PELAJARAN: Delete
================================= */
app.delete("/mapel/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM mata_pelajaran WHERE id = $1", [id]);
    res.json({ message: "Mata pelajaran berhasil dihapus" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal hapus mata pelajaran" });
  }
});

/* ===============================
   GURU-MAPEL: Assign Mapel to Guru
================================= */
app.post("/guru-mapel", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { guru_id, mapel_id, kelas_id, tahun_ajaran_id } = req.body;

    const result = await pool.query(
      `INSERT INTO guru_mapel (guru_id, mapel_id, kelas_id, tahun_ajaran_id) VALUES ($1, $2, $3, $4) RETURNING *`,
      [guru_id, mapel_id, kelas_id, tahun_ajaran_id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === "23505") {
      res.status(400).json({ error: "Penugasan sudah ada" });
    } else {
      res.status(500).json({ error: "Gagal menambah penugasan" });
    }
  }
});

/* ===============================
   GURU-MAPEL: Get by Guru
================================= */
app.get("/guru-mapel/guru/:guruId", authenticateToken, async (req, res) => {
  try {
    const { guruId } = req.params;
    const result = await pool.query(`
      SELECT gm.*, m.kode_mapel, m.nama_mapel, k.nama_kelas
      FROM guru_mapel gm
      JOIN mata_pelajaran m ON gm.mapel_id = m.id
      LEFT JOIN kelas k ON gm.kelas_id = k.id
      WHERE gm.guru_id = $1
    `, [guruId]);

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data penugasan" });
  }
});

/* ===============================
   GURU-MAPEL: Delete
================================= */
app.delete("/guru-mapel/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM guru_mapel WHERE id = $1", [id]);
    res.json({ message: "Penugasan berhasil dihapus" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal hapus penugasan" });
  }
});

/* ===============================
   SISWA: Get All with Pagination
================================= */
app.get("/siswa", authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const { kelas_id, search } = req.query;

    let whereClause = "WHERE 1=1";
    const params = [];

    if (kelas_id) {
      params.push(kelas_id);
      whereClause += ` AND s.kelas_id = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (s.nama ILIKE $${params.length} OR s.nis ILIKE $${params.length})`;
    }

    const dataResult = await pool.query(
      `SELECT s.*, k.nama_kelas 
       FROM siswa s
       LEFT JOIN kelas k ON s.kelas_id = k.id
       ${whereClause}
       ORDER BY s.nama ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM siswa s ${whereClause}`,
      params
    );

    const total = parseInt(countResult.rows[0].count);

    res.json({
      data: dataResult.rows,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data siswa" });
  }
});

/* ===============================
   SISWA: Get All (No Pagination)
================================= */
app.get("/siswa/all", authenticateToken, async (req, res) => {
  try {
    const { kelas_id } = req.query;
    
    let query = `
      SELECT s.*, k.nama_kelas 
      FROM siswa s
      LEFT JOIN kelas k ON s.kelas_id = k.id
    `;
    
    if (kelas_id) {
      query += ` WHERE s.kelas_id = $1`;
      const result = await pool.query(query + " ORDER BY s.nama", [kelas_id]);
      return res.json(result.rows);
    }

    const result = await pool.query(query + " ORDER BY s.nama");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data siswa" });
  }
});

/* ===============================
   SISWA: Get by ID
================================= */
app.get("/siswa/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT s.*, k.nama_kelas
      FROM siswa s
      LEFT JOIN kelas k ON s.kelas_id = k.id
      WHERE s.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Siswa tidak ditemukan" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data siswa" });
  }
});

/* ===============================
   SISWA: Create
================================= */
app.post("/siswa", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { 
      nis, nisn, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, alamat, telepon, email, 
      nama_ayah, nama_ibu, telepon_ortu, kelas_id,
      // Field tambahan untuk raport
      status_dalam_keluarga, anak_ke, sekolah_asal, tanggal_masuk,
      alamat_ortu, kelurahan_ortu, kecamatan_ortu, kabupaten_ortu, provinsi_ortu,
      pekerjaan_ayah, pekerjaan_ibu, nama_wali, alamat_wali, pekerjaan_wali
    } = req.body;

    const result = await pool.query(
      `INSERT INTO siswa (
        nis, nisn, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, alamat, telepon, email, 
        nama_ayah, nama_ibu, telepon_ortu, kelas_id,
        status_dalam_keluarga, anak_ke, sekolah_asal, tanggal_masuk,
        alamat_ortu, kelurahan_ortu, kecamatan_ortu, kabupaten_ortu, provinsi_ortu,
        pekerjaan_ayah, pekerjaan_ibu, nama_wali, alamat_wali, pekerjaan_wali
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28) RETURNING *`,
      [
        nis, nisn, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, alamat, telepon, email, 
        nama_ayah, nama_ibu, telepon_ortu, kelas_id,
        status_dalam_keluarga, anak_ke || null, sekolah_asal, tanggal_masuk || null,
        alamat_ortu, kelurahan_ortu, kecamatan_ortu, kabupaten_ortu, provinsi_ortu,
        pekerjaan_ayah, pekerjaan_ibu, nama_wali, alamat_wali, pekerjaan_wali
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === "23505") {
      res.status(400).json({ error: "NIS atau NISN sudah terdaftar" });
    } else {
      res.status(500).json({ error: "Gagal menambah siswa" });
    }
  }
});

/* ===============================
   SISWA: Update
================================= */
app.put("/siswa/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      nis, nisn, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, alamat, telepon, email, 
      nama_ayah, nama_ibu, telepon_ortu, kelas_id, status,
      // Field tambahan untuk raport
      status_dalam_keluarga, anak_ke, sekolah_asal, tanggal_masuk,
      alamat_ortu, kelurahan_ortu, kecamatan_ortu, kabupaten_ortu, provinsi_ortu,
      pekerjaan_ayah, pekerjaan_ibu, nama_wali, alamat_wali, pekerjaan_wali
    } = req.body;

    await pool.query(
      `UPDATE siswa SET 
        nis = $1, nisn = $2, nama = $3, jenis_kelamin = $4, tempat_lahir = $5, 
        tanggal_lahir = $6, agama = $7, alamat = $8, telepon = $9, email = $10, 
        nama_ayah = $11, nama_ibu = $12, telepon_ortu = $13, kelas_id = $14, status = $15,
        status_dalam_keluarga = $16, anak_ke = $17, sekolah_asal = $18, tanggal_masuk = $19,
        alamat_ortu = $20, kelurahan_ortu = $21, kecamatan_ortu = $22, kabupaten_ortu = $23, provinsi_ortu = $24,
        pekerjaan_ayah = $25, pekerjaan_ibu = $26, nama_wali = $27, alamat_wali = $28, pekerjaan_wali = $29
       WHERE id = $30`,
      [
        nis, nisn, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, alamat, telepon, email, 
        nama_ayah, nama_ibu, telepon_ortu, kelas_id, status,
        status_dalam_keluarga, anak_ke || null, sekolah_asal, tanggal_masuk || null,
        alamat_ortu, kelurahan_ortu, kecamatan_ortu, kabupaten_ortu, provinsi_ortu,
        pekerjaan_ayah, pekerjaan_ibu, nama_wali, alamat_wali, pekerjaan_wali,
        id
      ]
    );

    res.json({ message: "Siswa berhasil diupdate" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal update siswa" });
  }
});

/* ===============================
   SISWA: Upload Foto
================================= */
app.post("/siswa/:id/foto", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), upload.single("foto"), async (req, res) => {
  try {
    const { id } = req.params;
    const fotoUrl = `/uploads/${req.file.filename}`;

    await pool.query("UPDATE siswa SET foto_url = $1 WHERE id = $2", [fotoUrl, id]);

    res.json({ foto_url: fotoUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal upload foto" });
  }
});

/* ===============================
   SISWA: Delete
================================= */
app.delete("/siswa/:id", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM siswa WHERE id = $1", [id]);
    res.json({ message: "Siswa berhasil dihapus" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal hapus siswa" });
  }
});

/* ===============================
   NILAI: Get by Class & Mapel
================================= */
app.get("/nilai", authenticateToken, async (req, res) => {
  try {
    const { kelas_id, mapel_id, tahun_ajaran_id, jenis_nilai } = req.query;

    let query = `
      SELECT n.*, s.nama as siswa_nama, s.nis, m.nama_mapel, k.nama_kelas
      FROM nilai n
      JOIN siswa s ON n.siswa_id = s.id
      JOIN mata_pelajaran m ON n.mapel_id = m.id
      LEFT JOIN kelas k ON s.kelas_id = k.id
      WHERE 1=1
    `;
    const params = [];

    if (kelas_id) {
      params.push(kelas_id);
      query += ` AND s.kelas_id = $${params.length}`;
    }

    if (mapel_id) {
      params.push(mapel_id);
      query += ` AND n.mapel_id = $${params.length}`;
    }

    if (tahun_ajaran_id) {
      params.push(tahun_ajaran_id);
      query += ` AND n.tahun_ajaran_id = $${params.length}`;
    }

    if (jenis_nilai) {
      params.push(jenis_nilai);
      query += ` AND n.jenis_nilai = $${params.length}`;
    }

    query += " ORDER BY s.nama";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data nilai" });
  }
});

/* ===============================
   NILAI: Get by Siswa (for Raport)
================================= */
app.get("/nilai/siswa/:siswaId", authenticateToken, async (req, res) => {
  try {
    const { siswaId } = req.params;
    const { tahun_ajaran_id } = req.query;

    let query = `
      SELECT n.*, m.kode_mapel, m.nama_mapel, m.kelompok, m.kkm
      FROM nilai n
      JOIN mata_pelajaran m ON n.mapel_id = m.id
      WHERE n.siswa_id = $1
    `;
    const params = [siswaId];

    if (tahun_ajaran_id) {
      params.push(tahun_ajaran_id);
      query += ` AND n.tahun_ajaran_id = $${params.length}`;
    }

    query += " ORDER BY m.kelompok, m.nama_mapel";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data nilai siswa" });
  }
});

/* ===============================
   NILAI: Input/Update (Bulk)
================================= */
app.post("/nilai/bulk", authenticateToken, async (req, res) => {
  try {
    const { nilai } = req.body;

    if (!nilai || !Array.isArray(nilai) || nilai.length === 0) {
      return res.status(400).json({ error: "Data nilai tidak valid" });
    }

    // Check authorization for guru
    if (req.user.role === "guru") {
      const mapelIds = [...new Set(nilai.map(n => n.mapel_id))];
      for (const mapelId of mapelIds) {
        const guruMapel = await pool.query(
          "SELECT id FROM guru_mapel WHERE guru_id = $1 AND mapel_id = $2",
          [req.user.guruId, mapelId]
        );
        if (guruMapel.rows.length === 0) {
          return res.status(403).json({ error: "Anda tidak memiliki akses untuk mata pelajaran ini" });
        }
      }
    }

    const results = [];
    for (const n of nilai) {
      const nilaiValue = parseFloat(n.nilai) || 0;
      const predikat = calculatePredikat(nilaiValue);

      const result = await pool.query(
        `INSERT INTO nilai (siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai, nilai, predikat, input_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai) 
         DO UPDATE SET nilai = $5, predikat = $6, input_by = $7, updated_at = NOW()
         RETURNING *`,
        [n.siswa_id, n.mapel_id, n.tahun_ajaran_id, n.jenis_nilai, nilaiValue, predikat, req.user.id]
      );
      results.push(result.rows[0]);
    }

    res.json({ message: "Nilai berhasil disimpan", data: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal menyimpan nilai" });
  }
});

/* ===============================
   NILAI: Input/Update Nilai Raport (Pengetahuan & Keterampilan)
================================= */
app.post("/nilai/bulk-raport", authenticateToken, async (req, res) => {
  try {
    const { nilai } = req.body;

    if (!nilai || !Array.isArray(nilai) || nilai.length === 0) {
      return res.status(400).json({ error: "Data nilai tidak valid" });
    }

    // Check authorization for guru
    if (req.user.role === "guru") {
      const mapelIds = [...new Set(nilai.map(n => n.mapel_id))];
      for (const mapelId of mapelIds) {
        const guruMapel = await pool.query(
          "SELECT id FROM guru_mapel WHERE guru_id = $1 AND mapel_id = $2",
          [req.user.guruId, mapelId]
        );
        if (guruMapel.rows.length === 0) {
          return res.status(403).json({ error: "Anda tidak memiliki akses untuk mata pelajaran ini" });
        }
      }
    }

    const results = [];
    for (const n of nilai) {
      const nilaiPengetahuan = n.nilai_pengetahuan != null ? parseFloat(n.nilai_pengetahuan) : null;
      const nilaiKeterampilan = n.nilai_keterampilan != null ? parseFloat(n.nilai_keterampilan) : null;
      const predikatPengetahuan = nilaiPengetahuan != null ? calculatePredikat(nilaiPengetahuan) : null;
      const predikatKeterampilan = nilaiKeterampilan != null ? calculatePredikat(nilaiKeterampilan) : null;
      
      // Calculate nilai_akhir as average of pengetahuan and keterampilan
      let nilaiAkhir = null;
      if (nilaiPengetahuan != null && nilaiKeterampilan != null) {
        nilaiAkhir = (nilaiPengetahuan + nilaiKeterampilan) / 2;
      } else if (nilaiPengetahuan != null) {
        nilaiAkhir = nilaiPengetahuan;
      } else if (nilaiKeterampilan != null) {
        nilaiAkhir = nilaiKeterampilan;
      }

      const result = await pool.query(
        `INSERT INTO nilai (siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai, nilai_pengetahuan, nilai_keterampilan, 
                           predikat_pengetahuan, predikat_keterampilan, deskripsi_pengetahuan, deskripsi_keterampilan,
                           nilai_akhir, predikat, input_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (siswa_id, mapel_id, tahun_ajaran_id, jenis_nilai) 
         DO UPDATE SET nilai_pengetahuan = $5, nilai_keterampilan = $6, 
                      predikat_pengetahuan = $7, predikat_keterampilan = $8,
                      deskripsi_pengetahuan = $9, deskripsi_keterampilan = $10,
                      nilai_akhir = $11, predikat = $12, input_by = $13, updated_at = NOW()
         RETURNING *`,
        [n.siswa_id, n.mapel_id, n.tahun_ajaran_id, n.jenis_nilai || 'Nilai Raport', 
         nilaiPengetahuan, nilaiKeterampilan, predikatPengetahuan, predikatKeterampilan,
         n.deskripsi_pengetahuan, n.deskripsi_keterampilan,
         nilaiAkhir, nilaiAkhir != null ? calculatePredikat(nilaiAkhir) : null, req.user.id]
      );
      results.push(result.rows[0]);
    }

    res.json({ message: "Nilai raport berhasil disimpan", data: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal menyimpan nilai raport" });
  }
});

/* ===============================
   ABSENSI: Get by Date Range
================================= */
app.get("/absensi", authenticateToken, async (req, res) => {
  try {
    const { kelas_id, tanggal_start, tanggal_end, siswa_id } = req.query;

    let query = `
      SELECT a.*, s.nama as siswa_nama, s.nis, k.nama_kelas
      FROM absensi a
      JOIN siswa s ON a.siswa_id = s.id
      LEFT JOIN kelas k ON s.kelas_id = k.id
      WHERE 1=1
    `;
    const params = [];

    if (kelas_id) {
      params.push(kelas_id);
      query += ` AND s.kelas_id = $${params.length}`;
    }

    if (siswa_id) {
      params.push(siswa_id);
      query += ` AND a.siswa_id = $${params.length}`;
    }

    if (tanggal_start) {
      params.push(tanggal_start);
      query += ` AND a.tanggal >= $${params.length}`;
    }

    if (tanggal_end) {
      params.push(tanggal_end);
      query += ` AND a.tanggal <= $${params.length}`;
    }

    query += " ORDER BY a.tanggal DESC, s.nama";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data absensi" });
  }
});

/* ===============================
   ABSENSI: Get Rekap by Siswa
================================= */
app.get("/absensi/rekap/:siswaId", authenticateToken, async (req, res) => {
  try {
    const { siswaId } = req.params;
    const { tahun_ajaran_id } = req.query;

    // Get tahun ajaran date range
    let dateFilter = "";
    if (tahun_ajaran_id) {
      // Assume academic year starts July and ends June
      const ta = await pool.query("SELECT tahun, semester FROM tahun_ajaran WHERE id = $1", [tahun_ajaran_id]);
      if (ta.rows.length > 0) {
        const [startYear] = ta.rows[0].tahun.split("/");
        if (ta.rows[0].semester === "Ganjil") {
          dateFilter = ` AND a.tanggal BETWEEN '${startYear}-07-01' AND '${startYear}-12-31'`;
        } else {
          dateFilter = ` AND a.tanggal BETWEEN '${parseInt(startYear) + 1}-01-01' AND '${parseInt(startYear) + 1}-06-30'`;
        }
      }
    }

    const result = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'Hadir') as hadir,
        COUNT(*) FILTER (WHERE status = 'Izin') as izin,
        COUNT(*) FILTER (WHERE status = 'Sakit') as sakit,
        COUNT(*) FILTER (WHERE status = 'Alpa') as alpa,
        COUNT(*) as total
      FROM absensi a
      WHERE a.siswa_id = $1 ${dateFilter}
    `, [siswaId]);

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil rekap absensi" });
  }
});

/* ===============================
   ABSENSI: Input (Bulk by Date)
================================= */
app.post("/absensi/bulk", authenticateToken, async (req, res) => {
  try {
    const { tanggal, absensi_list, kelas_id } = req.body;

    // Authorization check: Only wali kelas of the class or sekretaris can input daily attendance
    if (kelas_id) {
      const kelasCheck = await pool.query(
        "SELECT wali_kelas_id FROM kelas WHERE id = $1",
        [kelas_id]
      );
      
      if (kelasCheck.rows.length > 0) {
        const waliKelasId = kelasCheck.rows[0].wali_kelas_id;
        const isWaliKelas = req.user.guruId && waliKelasId === req.user.guruId;
        const isAdmin = ['sekretaris', 'kepala_sekolah'].includes(req.user.role);
        
        if (!isWaliKelas && !isAdmin) {
          return res.status(403).json({ 
            error: "Hanya wali kelas atau sekretaris yang dapat mengisi absensi harian" 
          });
        }
      }
    }

    const results = [];
    for (const a of absensi_list) {
      const result = await pool.query(
        `INSERT INTO absensi (siswa_id, tanggal, status, keterangan, input_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (siswa_id, tanggal) 
         DO UPDATE SET status = $3, keterangan = $4, input_by = $5
         RETURNING *`,
        [a.siswa_id, tanggal, a.status, a.keterangan || null, req.user.id]
      );
      results.push(result.rows[0]);
    }

    res.json({ message: "Absensi berhasil disimpan", data: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal menyimpan absensi" });
  }
});

/* ===============================
   ABSENSI MAPEL: Get Subject Attendance (Table Format)
================================= */
app.get("/absensi-mapel", authenticateToken, async (req, res) => {
  try {
    const { kelas_id, mapel_id, tahun_ajaran_id } = req.query;

    if (!kelas_id || !mapel_id) {
      return res.status(400).json({ error: "kelas_id dan mapel_id harus diisi" });
    }

    // Get active tahun_ajaran if not provided
    let taId = tahun_ajaran_id;
    if (!taId) {
      const taResult = await pool.query(
        "SELECT id FROM tahun_ajaran WHERE is_active = true LIMIT 1"
      );
      if (taResult.rows.length > 0) {
        taId = taResult.rows[0].id;
      }
    }

    // Get all students in the class with their attendance
    const result = await pool.query(`
      SELECT 
        s.id as siswa_id,
        s.nis,
        s.nisn,
        s.nama,
        s.jenis_kelamin,
        am.pertemuan,
        am.status,
        am.tanggal,
        am.keterangan,
        am.id as absensi_id
      FROM siswa s
      LEFT JOIN absensi_mapel am ON s.id = am.siswa_id 
        AND am.mapel_id = $2 
        AND am.kelas_id = $1
        AND am.tahun_ajaran_id = $3
      WHERE s.kelas_id = $1 AND s.status = 'Aktif'
      ORDER BY s.nama ASC, am.pertemuan ASC
    `, [kelas_id, mapel_id, taId]);

    // Transform to grouped format by student
    const studentsMap = new Map();
    result.rows.forEach(row => {
      if (!studentsMap.has(row.siswa_id)) {
        studentsMap.set(row.siswa_id, {
          siswa_id: row.siswa_id,
          nis: row.nis,
          nisn: row.nisn,
          nama: row.nama,
          jenis_kelamin: row.jenis_kelamin,
          pertemuan: {}
        });
      }
      if (row.pertemuan) {
        studentsMap.get(row.siswa_id).pertemuan[row.pertemuan] = {
          status: row.status,
          tanggal: row.tanggal,
          keterangan: row.keterangan,
          absensi_id: row.absensi_id
        };
      }
    });

    res.json({
      data: Array.from(studentsMap.values()),
      tahun_ajaran_id: taId
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data absensi mapel" });
  }
});

/* ===============================
   ABSENSI MAPEL: Bulk Save by Meeting
================================= */
app.post("/absensi-mapel/bulk", authenticateToken, async (req, res) => {
  try {
    const { kelas_id, mapel_id, tahun_ajaran_id, pertemuan, tanggal, absensi_list } = req.body;

    if (!kelas_id || !mapel_id || !pertemuan) {
      return res.status(400).json({ error: "kelas_id, mapel_id, dan pertemuan harus diisi" });
    }

    // Authorization: Check if teacher is assigned to this mapel+kelas
    if (req.user.role === 'guru' && req.user.guruId) {
      const assignmentCheck = await pool.query(
        `SELECT id FROM guru_mapel 
         WHERE guru_id = $1 AND mapel_id = $2 AND (kelas_id = $3 OR kelas_id IS NULL)`,
        [req.user.guruId, mapel_id, kelas_id]
      );
      if (assignmentCheck.rows.length === 0) {
        return res.status(403).json({ 
          error: "Anda tidak ditugaskan untuk mengajar mata pelajaran ini di kelas ini" 
        });
      }
    }

    // Get active tahun_ajaran if not provided
    let taId = tahun_ajaran_id;
    if (!taId) {
      const taResult = await pool.query(
        "SELECT id FROM tahun_ajaran WHERE is_active = true LIMIT 1"
      );
      if (taResult.rows.length > 0) {
        taId = taResult.rows[0].id;
      }
    }

    const results = [];
    for (const a of absensi_list) {
      const result = await pool.query(
        `INSERT INTO absensi_mapel (siswa_id, mapel_id, kelas_id, tahun_ajaran_id, pertemuan, status, tanggal, keterangan, input_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (siswa_id, mapel_id, tahun_ajaran_id, pertemuan) 
         DO UPDATE SET status = $6, tanggal = $7, keterangan = $8, input_by = $9, updated_at = NOW()
         RETURNING *`,
        [a.siswa_id, mapel_id, kelas_id, taId, pertemuan, a.status, tanggal || null, a.keterangan || null, req.user.id]
      );
      results.push(result.rows[0]);
    }

    res.json({ message: "Absensi mapel berhasil disimpan", data: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal menyimpan absensi mapel" });
  }
});

/* ===============================
   ABSENSI MAPEL: Get Rekap by Siswa & Mapel
================================= */
app.get("/absensi-mapel/rekap/:siswaId", authenticateToken, async (req, res) => {
  try {
    const { siswaId } = req.params;
    const { mapel_id, tahun_ajaran_id } = req.query;

    let query = `
      SELECT 
        mapel_id,
        COUNT(*) FILTER (WHERE status = 'Hadir') as hadir,
        COUNT(*) FILTER (WHERE status = 'Izin') as izin,
        COUNT(*) FILTER (WHERE status = 'Sakit') as sakit,
        COUNT(*) FILTER (WHERE status = 'Alpa') as alpa,
        COUNT(*) as total
      FROM absensi_mapel
      WHERE siswa_id = $1
    `;
    const params = [siswaId];

    if (mapel_id) {
      params.push(mapel_id);
      query += ` AND mapel_id = $${params.length}`;
    }

    if (tahun_ajaran_id) {
      params.push(tahun_ajaran_id);
      query += ` AND tahun_ajaran_id = $${params.length}`;
    }

    query += " GROUP BY mapel_id";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil rekap absensi mapel" });
  }
});

/* ===============================
   GURU: Get Assigned Kelas & Mapel (for attendance filter)
================================= */
app.get("/guru/:guruId/kelas-mapel", authenticateToken, async (req, res) => {
  try {
    const { guruId } = req.params;
    
    // Get all mapel-kelas assignments for this guru
    const result = await pool.query(`
      SELECT DISTINCT
        gm.mapel_id,
        m.kode_mapel,
        m.nama_mapel,
        gm.kelas_id,
        k.nama_kelas,
        k.tingkat
      FROM guru_mapel gm
      JOIN mata_pelajaran m ON gm.mapel_id = m.id
      LEFT JOIN kelas k ON gm.kelas_id = k.id
      WHERE gm.guru_id = $1
      ORDER BY k.tingkat, k.nama_kelas, m.nama_mapel
    `, [guruId]);

    // Also get classes where this guru is wali kelas
    const waliKelasResult = await pool.query(`
      SELECT id as kelas_id, nama_kelas, tingkat
      FROM kelas
      WHERE wali_kelas_id = $1
    `, [guruId]);

    res.json({
      mapel_kelas: result.rows,
      wali_kelas: waliKelasResult.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data penugasan guru" });
  }
});

/* ===============================
   RAPORT: Get Complete Data
================================= */
app.get("/raport/:siswaId", authenticateToken, async (req, res) => {
  try {
    const { siswaId } = req.params;
    const { tahun_ajaran_id } = req.query;

    // Get student data
    const siswaResult = await pool.query(`
      SELECT s.*, k.nama_kelas, k.tingkat, g.nama as wali_kelas_nama
      FROM siswa s
      LEFT JOIN kelas k ON s.kelas_id = k.id
      LEFT JOIN guru g ON k.wali_kelas_id = g.id
      WHERE s.id = $1
    `, [siswaId]);

    if (siswaResult.rows.length === 0) {
      return res.status(404).json({ error: "Siswa tidak ditemukan" });
    }

    // Get tahun ajaran
    const taResult = await pool.query(
      "SELECT * FROM tahun_ajaran WHERE id = $1",
      [tahun_ajaran_id]
    );

    // Get nilai
    const nilaiResult = await pool.query(`
      SELECT n.*, m.kode_mapel, m.nama_mapel, m.kelompok, m.kkm
      FROM nilai n
      JOIN mata_pelajaran m ON n.mapel_id = m.id
      WHERE n.siswa_id = $1 AND n.tahun_ajaran_id = $2
      ORDER BY m.kelompok, m.nama_mapel
    `, [siswaId, tahun_ajaran_id]);

    // Get absensi rekap
    const absensiResult = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'Hadir') as hadir,
        COUNT(*) FILTER (WHERE status = 'Izin') as izin,
        COUNT(*) FILTER (WHERE status = 'Sakit') as sakit,
        COUNT(*) FILTER (WHERE status = 'Alpa') as alpa
      FROM absensi
      WHERE siswa_id = $1
    `, [siswaId]);

    // Get school info
    const sekolahResult = await pool.query("SELECT * FROM info_sekolah LIMIT 1");

    res.json({
      siswa: siswaResult.rows[0],
      tahun_ajaran: taResult.rows[0],
      nilai: nilaiResult.rows,
      absensi: absensiResult.rows[0],
      sekolah: sekolahResult.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data raport" });
  }
});

/* ===============================
   RAPORT: Download DOCX
================================= */
app.get("/raport/:siswaId/download", authenticateToken, async (req, res) => {
  try {
    const { siswaId } = req.params;
    const { tahun_ajaran_id } = req.query;

    // Get student data
    const siswaResult = await pool.query(`
      SELECT s.*, k.nama_kelas, k.tingkat, g.nama as wali_kelas_nama, g.nip as wali_kelas_nip
      FROM siswa s
      LEFT JOIN kelas k ON s.kelas_id = k.id
      LEFT JOIN guru g ON k.wali_kelas_id = g.id
      WHERE s.id = $1
    `, [siswaId]);

    if (siswaResult.rows.length === 0) {
      return res.status(404).json({ error: "Siswa tidak ditemukan" });
    }

    // Get tahun ajaran
    const taResult = await pool.query(
      "SELECT * FROM tahun_ajaran WHERE id = $1",
      [tahun_ajaran_id]
    );

    // Get nilai grouped by kelompok with guru info (unique per mapel)
    // Prioritas: jenis_nilai = 'Nilai Raport', jika tidak ada ambil yang terbaru
    const nilaiResult = await pool.query(`
      WITH nilai_raport AS (
        SELECT DISTINCT ON (n.mapel_id)
               n.*, m.kode_mapel, m.nama_mapel, m.kelompok, m.kkm,
               COALESCE(g.nama, '-') as guru_nama
        FROM nilai n
        JOIN mata_pelajaran m ON n.mapel_id = m.id
        LEFT JOIN siswa s2 ON s2.id = n.siswa_id
        LEFT JOIN guru_mapel gm ON gm.mapel_id = m.id 
                                AND gm.tahun_ajaran_id = n.tahun_ajaran_id
                                AND gm.kelas_id = s2.kelas_id
        LEFT JOIN guru g ON g.id = gm.guru_id
        WHERE n.siswa_id = $1 AND n.tahun_ajaran_id = $2
        ORDER BY n.mapel_id, 
                 CASE WHEN n.jenis_nilai = 'Nilai Raport' THEN 0 ELSE 1 END,
                 n.updated_at DESC NULLS LAST
      )
      SELECT * FROM nilai_raport
      ORDER BY kelompok NULLS LAST, nama_mapel
    `, [siswaId, tahun_ajaran_id]);

    // Get absensi rekap
    const absensiResult = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'Hadir') as hadir,
        COUNT(*) FILTER (WHERE status = 'Izin') as izin,
        COUNT(*) FILTER (WHERE status = 'Sakit') as sakit,
        COUNT(*) FILTER (WHERE status = 'Alpa') as alpa
      FROM absensi
      WHERE siswa_id = $1
    `, [siswaId]);

    // Get school info
    const sekolahResult = await pool.query("SELECT * FROM info_sekolah LIMIT 1");

    const siswa = siswaResult.rows[0];
    const tahunAjaran = taResult.rows[0];
    const absensi = absensiResult.rows[0];
    const sekolah = sekolahResult.rows[0];
    const nilaiList = nilaiResult.rows;

    // Helper function untuk format satu nilai
    const formatNilai = (n, no) => {
      const nilaiPengetahuan = n.nilai_pengetahuan != null ? Number(n.nilai_pengetahuan) : (n.nilai_akhir != null ? Number(n.nilai_akhir) : null);
      const nilaiKeterampilan = n.nilai_keterampilan != null ? Number(n.nilai_keterampilan) : null;
      
      const predikatP = n.predikat_pengetahuan || (nilaiPengetahuan != null ? calculatePredikat(nilaiPengetahuan) : '-');
      const predikatK = n.predikat_keterampilan || (nilaiKeterampilan != null ? calculatePredikat(nilaiKeterampilan) : '-');
      
      return {
        No: no,
        NamaMapel: n.nama_mapel || '-',
        NamaGuru: n.guru_nama || '-',
        KKMPengetahuan: n.kkm || 75,
        AngkaPengetahuan: nilaiPengetahuan != null ? nilaiPengetahuan.toFixed(0) : '-',
        PredikatPengetahuan: predikatP,
        DeskripsiPengetahuan: n.deskripsi_pengetahuan || n.deskripsi || '-',
        KKMKeterampilan: n.kkm || 75,
        AngkaKeterampilan: nilaiKeterampilan != null ? nilaiKeterampilan.toFixed(0) : '-',
        PredikatKeterampilan: predikatK,
        DeskripsiKeterampilan: n.deskripsi_keterampilan || '-'
      };
    };

    // Group nilai by kelompok (A, B, C1, C2, C3)
    const nilaiByKelompok = { A: [], B: [], C1: [], C2: [], C3: [] };
    nilaiList.forEach(n => {
      const kelompok = n.kelompok || 'A';
      if (nilaiByKelompok[kelompok]) {
        nilaiByKelompok[kelompok].push(n);
      } else {
        nilaiByKelompok['A'].push(n); // Default ke A jika kelompok tidak dikenal
      }
    });

    // Format nilai per kelompok untuk template looping
    const NilaiKelompokA = nilaiByKelompok.A.map((n, idx) => formatNilai(n, idx + 1));
    const NilaiKelompokB = nilaiByKelompok.B.map((n, idx) => formatNilai(n, idx + 1));
    const NilaiKelompokC1 = nilaiByKelompok.C1.map((n, idx) => formatNilai(n, idx + 1));
    const NilaiKelompokC2 = nilaiByKelompok.C2.map((n, idx) => formatNilai(n, idx + 1));
    const NilaiKelompokC3 = nilaiByKelompok.C3.map((n, idx) => formatNilai(n, idx + 1));

    // Gabungkan semua nilai untuk hitung jumlah dan rata-rata
    const semuaNilai = [...NilaiKelompokA, ...NilaiKelompokB, ...NilaiKelompokC1, ...NilaiKelompokC2, ...NilaiKelompokC3];
    
    // Hitung jumlah dan rata-rata Pengetahuan
    const nilaiPengetahuanArr = semuaNilai
      .map(n => n.AngkaPengetahuan)
      .filter(v => v !== '-' && v !== '' && v !== null && v !== undefined)
      .map(v => parseFloat(v));
    
    const jumlahPengetahuan = nilaiPengetahuanArr.length > 0 
      ? nilaiPengetahuanArr.reduce((a, b) => a + b, 0) 
      : 0;
    const rataRataPengetahuan = nilaiPengetahuanArr.length > 0 
      ? (jumlahPengetahuan / nilaiPengetahuanArr.length).toFixed(2) 
      : '-';
    
    // Hitung jumlah dan rata-rata Keterampilan
    const nilaiKeterampilanArr = semuaNilai
      .map(n => n.AngkaKeterampilan)
      .filter(v => v !== '-' && v !== '' && v !== null && v !== undefined)
      .map(v => parseFloat(v));
    
    const jumlahKeterampilan = nilaiKeterampilanArr.length > 0 
      ? nilaiKeterampilanArr.reduce((a, b) => a + b, 0) 
      : 0;
    const rataRataKeterampilan = nilaiKeterampilanArr.length > 0 
      ? (jumlahKeterampilan / nilaiKeterampilanArr.length).toFixed(2) 
      : '-';

    // Load template
    const templatePath = path.join(__dirname, 'raport', 'template_raport.docx');
    if (!fs.existsSync(templatePath)) {
      return res.status(404).json({ error: "Template raport tidak ditemukan" });
    }

    const content = fs.readFileSync(templatePath, 'binary');
    const zip = new PizZip(content);

    // Setup image module for student photo
    const imageOpts = {
      centered: false,
      getImage: function(tagValue) {
        // tagValue is the path to the image
        if (!tagValue || tagValue === '-') return null;
        const imagePath = path.join(__dirname, tagValue);
        if (fs.existsSync(imagePath)) {
          return fs.readFileSync(imagePath);
        }
        return null;
      },
      getSize: function(img) {
        // Return fixed size for student photo 3x4 cm (pas foto)
        // 3cm x 4cm at 96 DPI: width = 3/2.54*96 ≈ 113px, height = 4/2.54*96 ≈ 151px
        return [113, 151];
      }
    };

    const imageModule = new ImageModule(imageOpts);

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      modules: [imageModule]
    });

    // Prepare data for template - flat placeholder format {PlaceholderName}
    const data = {
      // Sekolah
      SekolahNama: sekolah?.nama_sekolah || 'SMK TEKNOLOGI TALIABU',
      SekolahAlamat: sekolah?.alamat || '-',
      SekolahYayasan: sekolah?.yayasan || '-',
      // Siswa
      SiswaNama: siswa.nama || '-',
      SiswaNIS: siswa.nis || '-',
      SiswaNISN: siswa.nisn || '-',
      SiswaTempatLahir: siswa.tempat_lahir || '-',
      SiswaTanggalLahir: siswa.tanggal_lahir ? new Date(siswa.tanggal_lahir).toLocaleDateString('id-ID') : '-',
      SiswaJenisKelamin: siswa.jenis_kelamin || '-',
      SiswaAgama: siswa.agama || '-',
      SiswaStatusKeluarga: siswa.status_dalam_keluarga || '-',
      SiswaAnakKe: siswa.anak_ke || '-',
      SiswaAlamat: siswa.alamat || '-',
      SiswaSekolahAsal: siswa.sekolah_asal || '-',
      SiswaKelas: siswa.nama_kelas || '-',
      SiswaTanggalMasuk: siswa.tanggal_masuk ? new Date(siswa.tanggal_masuk).toLocaleDateString('id-ID') : '-',
      // Foto Siswa - use %image tag for docxtemplater-image-module
      SiswaFoto: siswa.foto_url ? siswa.foto_url.replace(/^\//, '') : '-',
      // Orang Tua
      AyahNama: siswa.nama_ayah || '-',
      AyahPekerjaan: siswa.pekerjaan_ayah || '-',
      IbuNama: siswa.nama_ibu || '-',
      IbuPekerjaan: siswa.pekerjaan_ibu || '-',
      // Alamat Orang Tua
      AlamatJalan: siswa.alamat_ortu || siswa.alamat || '-',
      AlamatDesa: siswa.kelurahan_ortu || '-',
      AlamatKecamatan: siswa.kecamatan_ortu || '-',
      AlamatKabupaten: siswa.kabupaten_ortu || '-',
      AlamatProvinsi: siswa.provinsi_ortu || '-',
      // Wali
      WaliNama: siswa.nama_wali || '-',
      WaliAlamat: siswa.alamat_wali || '-',
      WaliPekerjaan: siswa.pekerjaan_wali || '-',
      // Wali Kelas
      WaliKelasNama: siswa.wali_kelas_nama || '-',
      WaliKelasNIP: siswa.wali_kelas_nip || '-',
      // Kepala Sekolah
      KepalaSekolahNama: sekolah?.kepala_sekolah || '-',
      KepalaSekolahNIP: sekolah?.nip_kepala_sekolah || '-',
      // Tahun Ajaran
      TahunAjaran: tahunAjaran?.tahun || '-',
      Semester: tahunAjaran?.semester || '-',
      // Kelas dan Tingkat
      NamaKelas: siswa.nama_kelas || '-',
      TingkatKelas: siswa.tingkat || '-',
      // Absensi
      AbsensiSakit: absensi?.sakit || 0,
      AbsensiIzin: absensi?.izin || 0,
      AbsensiAlpa: absensi?.alpa || 0,
      // Nilai per Kelompok untuk looping tabel
      NilaiKelompokA: NilaiKelompokA,
      NilaiKelompokB: NilaiKelompokB,
      NilaiKelompokC1: NilaiKelompokC1,
      NilaiKelompokC2: NilaiKelompokC2,
      NilaiKelompokC3: NilaiKelompokC3,
      // Jumlah dan Rata-rata Nilai
      JumlahNilaiPengetahuan: jumlahPengetahuan > 0 ? jumlahPengetahuan.toFixed(0) : '-',
      JumlahNilaiKeterampilan: jumlahKeterampilan > 0 ? jumlahKeterampilan.toFixed(0) : '-',
      RataRataPengetahuan: rataRataPengetahuan,
      RataRataKeterampilan: rataRataKeterampilan,
      // Tanggal Cetak
      TanggalCetak: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }),
    };

    // Render template
    doc.render(data);

    // Generate output
    const buf = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE',
    });

    // Send file
    const filename = `Raport_${siswa.nama.replace(/\s+/g, '_')}_${tahunAjaran?.tahun || ''}_Sem${tahunAjaran?.semester || ''}.docx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buf);

  } catch (err) {
    console.error('Error generating raport DOCX:', err);
    res.status(500).json({ error: "Gagal generate raport DOCX" });
  }
});

/* ===============================
   DASHBOARD: Statistics
================================= */
app.get("/dashboard/stats", authenticateToken, async (req, res) => {
  try {
    const stats = {};

    // Total siswa aktif
    const siswaCount = await pool.query("SELECT COUNT(*) FROM siswa WHERE status = 'Aktif'");
    stats.totalSiswa = parseInt(siswaCount.rows[0].count);

    // Total guru aktif
    const guruCount = await pool.query("SELECT COUNT(*) FROM guru WHERE status = 'Aktif'");
    stats.totalGuru = parseInt(guruCount.rows[0].count);

    // Total kelas
    const kelasCount = await pool.query("SELECT COUNT(*) FROM kelas");
    stats.totalKelas = parseInt(kelasCount.rows[0].count);

    // Total mapel
    const mapelCount = await pool.query("SELECT COUNT(*) FROM mata_pelajaran");
    stats.totalMapel = parseInt(mapelCount.rows[0].count);

    // Siswa per kelas
    const siswaPerKelas = await pool.query(`
      SELECT k.nama_kelas, COUNT(s.id) as jumlah
      FROM kelas k
      LEFT JOIN siswa s ON k.id = s.kelas_id AND s.status = 'Aktif'
      GROUP BY k.id, k.nama_kelas
      ORDER BY k.tingkat, k.nama_kelas
    `);
    stats.siswaPerKelas = siswaPerKelas.rows;

    // Rata-rata nilai per mapel (current tahun ajaran)
    const rataPerMapel = await pool.query(`
      SELECT m.nama_mapel, ROUND(AVG(n.nilai_akhir)::numeric, 2) as rata_rata
      FROM nilai n
      JOIN mata_pelajaran m ON n.mapel_id = m.id
      JOIN tahun_ajaran ta ON n.tahun_ajaran_id = ta.id AND ta.is_active = true
      GROUP BY m.id, m.nama_mapel
      ORDER BY m.nama_mapel
    `);
    stats.rataPerMapel = rataPerMapel.rows;

    // Absensi hari ini
    const today = new Date().toISOString().split("T")[0];
    const absensiHariIni = await pool.query(`
      SELECT status, COUNT(*) as jumlah
      FROM absensi
      WHERE tanggal = $1
      GROUP BY status
    `, [today]);
    stats.absensiHariIni = absensiHariIni.rows;

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil statistik" });
  }
});

/* ===============================
   USERS: Get All (Admin only)
================================= */
app.get("/users", authenticateToken, authorizeRole("kepala_sekolah"), async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, username, role, nama_lengkap, is_active, last_login, created_at FROM users ORDER BY role, nama_lengkap"
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gagal mengambil data users" });
  }
});

/* ===============================
   USERS: Create
================================= */
app.post("/users", authenticateToken, authorizeRole("sekretaris", "kepala_sekolah"), async (req, res) => {
  try {
    const { username, password, role, nama_lengkap } = req.body;

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (username, password, role, nama_lengkap) VALUES ($1, $2, $3, $4) RETURNING id, username, role, nama_lengkap`,
      [username, hashedPassword, role, nama_lengkap]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === "23505") {
      res.status(400).json({ error: "Username sudah digunakan" });
    } else {
      res.status(500).json({ error: "Gagal membuat user" });
    }
  }
});

/* ===============================
   START SERVER
================================= */
const PORT = process.env.PORT || 5000;

// Jalankan migrasi otomatis lalu start server
runMigrations()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server SIAKAD berjalan di http://localhost:${PORT}`);
      console.log(`📚 Database: ${process.env.DB_NAME}`);
    });
  })
  .catch((err) => {
    console.error('❌ Gagal memulai server:', err.message);
    process.exit(1);
  });
