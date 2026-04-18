# Antrian Online

Repository ini disiapkan sebagai fondasi aplikasi antrean multi-tenant untuk pelayanan publik.

Struktur aktif saat ini:

- `apps/backend`: Laravel backend foundation
- `apps/frontend`: React frontend prototype
- `apps/backend-spring-archive`: arsip scaffold backend sebelumnya, belum dipakai
- `docs/architecture`: catatan arsitektur awal

## Backend Laravel

Fokus backend saat ini adalah fondasi yang rapi dan scalable:

- struktur Laravel standar tetap dipertahankan
- service layer tersedia di `app/Services`
- folder `app/Domain` dan `app/DTO` sudah disiapkan untuk pertumbuhan domain
- migration dasar untuk `tenants` dan `users`
- environment default diarahkan ke MySQL

## Menjalankan Backend

```powershell
cd apps/backend
copy .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve
```

Endpoint dasar:

- `GET /up`
- `GET /api/health`
