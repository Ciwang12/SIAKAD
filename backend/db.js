const { Pool, Client } = require("pg");
require("dotenv").config();

const databaseUrl = process.env.DATABASE_URL;

/**
 * Parse koneksi database dari DATABASE_URL atau env vars individual.
 * Mengembalikan object { user, password, host, port, database }.
 */
function parseDbConfig() {
  if (databaseUrl) {
    // Parse postgresql://user:password@host:port/database
    const url = new URL(databaseUrl);
    return {
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      host: url.hostname,
      port: parseInt(url.port, 10) || 5432,
      database: url.pathname.replace(/^\//, ""), // remove leading slash
    };
  }

  return {
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    database: process.env.DB_NAME || "siakad_db",
  };
}

const dbConfig = parseDbConfig();

/**
 * Cek apakah database sudah ada di PostgreSQL, jika belum maka buat otomatis.
 * Koneksi dilakukan ke database default 'postgres' untuk menjalankan CREATE DATABASE.
 */
async function ensureDatabase() {
  const targetDb = dbConfig.database;

  // Buat client yang terhubung ke database default 'postgres'
  const adminClient = new Client({
    user: dbConfig.user,
    password: dbConfig.password,
    host: dbConfig.host,
    port: dbConfig.port,
    database: "postgres", // selalu koneksi ke db default
  });

  try {
    await adminClient.connect();

    // Cek apakah database target sudah ada
    const result = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [targetDb]
    );

    if (result.rowCount === 0) {
      // Database belum ada, buat otomatis
      // Catatan: CREATE DATABASE tidak bisa dijalankan dalam transaction,
      // dan nama database tidak bisa di-parameterize, jadi kita escape manual.
      const safeName = targetDb.replace(/[^a-zA-Z0-9_]/g, "");
      console.log(`🗄️  Database "${safeName}" belum ada, membuat otomatis...`);
      await adminClient.query(`CREATE DATABASE "${safeName}"`);
      console.log(`✅ Database "${safeName}" berhasil dibuat!`);
    } else {
      console.log(`🗄️  Database "${targetDb}" sudah ada.`);
    }
  } catch (err) {
    // Jika error karena database sudah ada (race condition), abaikan
    if (err.code === "42P04") {
      console.log(`🗄️  Database "${targetDb}" sudah ada.`);
    } else {
      console.error(`❌ Gagal memastikan database "${targetDb}":`, err.message);
      throw err;
    }
  } finally {
    await adminClient.end();
  }
}

// Buat pool koneksi ke database target
let pool;

const isRemote =
  databaseUrl &&
  !databaseUrl.includes("localhost") &&
  !databaseUrl.includes("127.0.0.1");

if (databaseUrl) {
  pool = new Pool({
    connectionString: databaseUrl,
    ssl: isRemote ? { rejectUnauthorized: false } : false,
  });
} else {
  pool = new Pool({
    user: dbConfig.user,
    password: dbConfig.password,
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
  });
}

// Test connection
pool.on("connect", () => {
  console.log("📦 Database connected");
});

pool.on("error", (err) => {
  console.error("❌ Database error:", err.message);
});

module.exports = pool;
module.exports.ensureDatabase = ensureDatabase;