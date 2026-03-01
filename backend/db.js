const { Pool } = require("pg");
require("dotenv").config();

let pool;

const databaseUrl = process.env.DATABASE_URL;

if (databaseUrl) {
  // Check if it's a remote database (not localhost)
  const isRemote = !databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1');
  
  pool = new Pool({
    connectionString: databaseUrl,
    ssl: isRemote ? { rejectUnauthorized: false } : false
  });
} else {
  // Development - use individual env vars
  pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'siakad_db'
  });
}

// Test connection
pool.on('connect', () => {
  console.log('📦 Database connected');
});

pool.on('error', (err) => {
  console.error('❌ Database error:', err.message);
});

module.exports = pool;