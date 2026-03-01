# SIAKAD - Sistem Informasi Akademik Sekolah

Aplikasi Sistem Informasi Akademik (SIAKAD) untuk SMA dengan fitur manajemen data siswa, guru, kelas, mata pelajaran, nilai, absensi, dan raport.

## Fitur Utama

- **Dashboard** - Statistik dan ringkasan data sekolah
- **Manajemen Siswa** - CRUD data siswa
- **Manajemen Guru** - CRUD data guru dan penugasan mata pelajaran
- **Manajemen Kelas** - CRUD kelas dan wali kelas
- **Manajemen Mata Pelajaran** - CRUD mata pelajaran
- **Input Nilai** - Input nilai siswa per mata pelajaran
- **Input Absensi** - Input kehadiran siswa harian
- **Raport** - Generate dan cetak raport siswa

## Role Pengguna

| Role | Akses |
|------|-------|
| **Kepala Sekolah** | Full akses semua fitur |
| **Sekretaris** | CRUD siswa, guru, kelas, mapel, nilai, absensi |
| **Guru** | Input nilai dan absensi (mapel yang diampu) |

## Tech Stack

**Frontend:**
- React 19
- Vite
- Tailwind CSS v4
- React Router DOM
- Recharts
- Axios

**Backend:**
- Express.js
- PostgreSQL
- JWT Authentication
- Bcrypt
- Multer

## Instalasi

### Prasyarat
- Node.js v18+
- PostgreSQL

### Setup Database
1. Buat database PostgreSQL:
```sql
CREATE DATABASE siakad_sekolah;
```

2. Konfigurasi koneksi database di `backend/db.js`

### Install Dependencies
```bash
npm run install:all
```

Atau install manual:
```bash
# Root
npm install

# Backend
cd backend && npm install

# Frontend
cd frontend && npm install
```

## Menjalankan Aplikasi

### Development (Backend + Frontend)
```bash
npm run dev
```

### Hanya Backend
```bash
npm run server
```

### Hanya Frontend
```bash
npm run client
```

### Build Production
```bash
npm run build
```

## Akses Aplikasi

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000

## Login Default

| Username | Password | Role |
|----------|----------|------|
| kepala_sekolah | admin123 | Kepala Sekolah |
| sekretaris | admin123 | Sekretaris |

> Untuk login sebagai Guru, tambahkan data guru melalui menu Manajemen Guru dengan mengisi username dan password.

## Struktur Folder

```
siakad-app/
├── backend/
│   ├── db.js           # Koneksi database
│   ├── migrate.js      # Auto-migration
│   ├── server.js       # Express server & API
│   └── uploads/        # File uploads
├── frontend/
│   ├── src/
│   │   ├── components/ # Reusable components
│   │   ├── context/    # React context (Auth)
│   │   ├── layouts/    # Layout components
│   │   ├── pages/      # Page components
│   │   └── services/   # API services
│   └── ...
├── package.json        # Root package.json
└── README.md
```

## API Endpoints

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | /api/auth/login | Login |
| GET | /api/siswa | Get all siswa |
| POST | /api/siswa | Create siswa |
| PUT | /api/siswa/:id | Update siswa |
| DELETE | /api/siswa/:id | Delete siswa |
| GET | /api/guru | Get all guru |
| GET | /api/kelas | Get all kelas |
| GET | /api/mapel | Get all mapel |
| GET | /api/nilai | Get nilai |
| POST | /api/nilai/bulk | Bulk insert nilai |
| GET | /api/absensi | Get absensi |
| POST | /api/absensi/bulk | Bulk insert absensi |
| GET | /api/raport/:siswa_id | Get raport siswa |
| GET | /api/dashboard/stats | Get dashboard stats |

## License

ISC
