# Frontend Feature Status Matrix

Tanggal audit: 2026-04-10

## Status Legend

- `Live`: sudah terhubung ke backend dan bisa dipakai untuk flow utama
- `Partial`: fondasi sudah ada, tapi belum lengkap secara fungsi atau operasional
- `Placeholder`: masih shell/placeholder, belum ada implementasi halaman nyata
- `Blocked`: belum layak diselesaikan penuh karena kontrak backend atau auth belum tersedia

## Matrix

| Modul | Halaman/Fitur | Route | Status | Catatan |
| --- | --- | --- | --- | --- |
| admin | Dashboard | `/admin/dashboard` | `Partial` | Sudah memakai report API harian dan service snapshot, tapi masih dashboard fondasi, belum rich analytics. |
| admin | Tenant Management | `/admin/tenants` | `Placeholder` | Masih `AdminPlaceholderPage`. Belum ada CRUD tenant frontend maupun API tenant management untuk area super admin. |
| admin | Locations | `/admin/locations` | `Live` | CRUD live ke backend. Search, form dialog, edit, delete sudah aktif. |
| admin | Services | `/admin/services` | `Live` | CRUD live ke backend. Selector lokasi sudah reusable dan aktif. |
| admin | Counters | `/admin/counters` | `Live` | CRUD live ke backend. Selector lokasi dan petugas sudah aktif. |
| admin | Daily Quotas | `/admin/quotas` | `Placeholder` | Belum ada UI maupun API quota management. |
| admin | Today Queue Monitoring | `/admin/queues` | `Placeholder` | Queue API sudah ada, tapi halaman admin monitoring belum dibuat. |
| admin | Operational Reports | `/admin/reports` | `Placeholder` | Backend report API sudah tersedia, frontend report builder belum dibuat. |
| auth | Login | `/login` | `Placeholder` | Masih demo shell. Belum ada autentikasi nyata, session, atau route guard. |
| officer | Officer Console | `/officer` | `Partial` | Flow inti live: call, start, finish, skip, transfer. Belum ada repeat-call khusus, auth role, atau session petugas. |
| kiosk | Kiosk Intake | `/kiosk` | `Partial` | Ambil nomor antrean onsite sudah live. Belum ada print ticket, branding lokasi, atau device flow lengkap. |
| public-booking | Public Booking | `/public/booking` | `Partial` | Booking live ke backend. Belum ada slot availability, kapasitas/kuota harian, atau UX booking wizard. |
| public-booking | Public Check-in | `/public/check-in` | `Partial` | Lookup dan check-in live. Belum ada validasi waktu kedatangan/slot policy yang kaya. |
| display | Display Monitor | `/display` | `Partial` | Queue board live, stream refresh, audio announcement, repeat, dan settings tenant-level sudah ada. Belum ada scope settings per location dan fallback audio asset. |

## Reusable Components Status

| Komponen | Status | Catatan |
| --- | --- | --- |
| `AuthenticatedLayout` | `Live` | Shell admin utama stabil. |
| `AdminPageLayout` | `Live` | Konsisten dipakai route admin. |
| `PageShell` | `Live` | Dipakai lintas modul. |
| `StatCard` | `Live` | Dipakai dashboard dan operasi. |
| `LocationSelect` | `Live` | Dipakai admin forms. |
| `ServiceSelect` | `Live` | Dipakai admin, officer, booking. |
| `CounterSelect` | `Live` | Dipakai officer dan admin. |
| `OfficerUserSelect` | `Live` | Dipakai untuk assignment counter. |
| `FeaturePlaceholder` | `Active-use` | Masih dipakai untuk halaman yang belum diimplementasi penuh. |

## Backend Readiness Summary

| Area | Status | Catatan |
| --- | --- | --- |
| locations CRUD | `Ready` | Sudah dipakai frontend. |
| services CRUD | `Ready` | Sudah dipakai frontend. |
| counters CRUD | `Ready` | Sudah dipakai frontend. |
| queue operations | `Ready` | Officer, kiosk, booking check-in sudah memakai. |
| queue event stream | `Ready` | Sudah dipakai display/officer via stream endpoint. |
| reports API | `Ready` | Belum dipakai halaman reports admin. |
| display settings API | `Ready` | Sudah dipakai display. |
| quota API | `Missing` | Belum ada endpoint quota. |
| tenant management API | `Missing/unclear` | Belum ada slice super-admin yang siap dipakai frontend. |
| auth API | `Missing` | Belum ada login/session/token flow nyata untuk frontend. |

## Gap Prioritas Tinggi

1. `admin/reports`
   Karena backend sudah siap, effort frontend relatif paling langsung memberi nilai.

2. `admin/queues`
   Karena queue API dan stream sudah ada, halaman monitoring admin bisa dibangun tanpa menunggu kontrak baru besar.

3. `auth/login + route guard`
   Karena seluruh area admin/officer saat ini belum benar-benar dibatasi role dan session nyata.

4. `admin/quotas`
   Karena ini masih butuh backend contract baru sebelum frontend bisa final.

5. `admin/tenants`
   Karena ini lebih dekat ke area super-admin platform dan belum punya kontrak yang jelas di codebase sekarang.

## Rekomendasi Fase Berikutnya

1. Selesaikan `admin/reports` end-to-end memakai API yang sudah ada.
2. Selesaikan `admin/queues` sebagai monitoring admin tenant.
3. Tambahkan auth minimal dan route guard berbasis session/token.
4. Setelah itu baru buka slice baru untuk quotas.
