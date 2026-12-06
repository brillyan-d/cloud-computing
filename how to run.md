# KLOP — Panduan Menjalankan Website

Panduan singkat untuk menyalakan aplikasi **KLOP** (Backend Express + Frontend React/Vite).

> **Prasyarat:** **MySQL di XAMPP** sudah menyala (**Start** pada XAMPP Control Panel) dan database `klop_db` sudah siap.

---

## 1. Jalankan Backend (Port 5000)

Buka terminal di folder root (`d:\projectklop`), lalu jalankan:

```bash
npm run dev
```

*(Atau `npm start` untuk mode standar.)*  
Jika berhasil, terminal akan menampilkan `Server running on port 5000`.

---

## 2. Jalankan Frontend (Port 5173)

Buka **terminal baru**, masuk ke folder `frontend` (`d:\projectklop\frontend`), lalu jalankan:

```bash
cd frontend
npm run dev
```

---

## 3. Buka Website di Browser

Akses di browser:

```text
http://localhost:5173
```

Akun default (jika menggunakan data seed):
- **Username:** `admin`
- **Password:** `admin123`
