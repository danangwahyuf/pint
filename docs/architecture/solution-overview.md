# Queue Management System Architecture

## Ringkasan Solusi

Sistem dibangun sebagai platform Queue Management System multi-tenant untuk pelayanan publik dengan model data shared database dan shared schema. Setiap aggregate utama membawa `tenant_id` dan seluruh akses data harus dibatasi berdasarkan tenant aktif yang dipropagasikan dari request context.

Arsitektur dibagi menjadi:

- backend modular monolith pada Spring Boot
- frontend React dengan area kerja berbasis role
- PostgreSQL untuk persistence utama
- WebSocket untuk realtime display dan dashboard loket
- Redis opsional untuk cache state realtime, session broadcast, dan distributed coordination

Pendekatan ini sengaja memilih modular monolith pada fase awal agar:

- delivery lebih cepat dan reviewable
- domain queue, booking, counter, dan reporting tetap berada dalam satu boundary transaksi
- lebih mudah dipecah menjadi service terpisah jika skala sudah menuntut

## Modul Utama

- `platform`: tenant context, audit, security, shared kernel
- `tenants`: master tenant, konfigurasi tenant, branding dasar
- `services`: layanan publik, kuota harian, format nomor antrean
- `counters`: loket, assignment layanan ke loket, petugas loket
- `bookings`: booking slot, check-in, validasi slot
- `queues`: ticket antrean, state machine, transfer, call/serve/complete/skip/cancel
- `displays`: monitor display realtime, announcer payload, screen playlist/assignment
- `reporting`: metrik eksplisit dari timestamp queue ticket
- `users-access`: user platform, role, scope tenant

## Struktur Folder yang Direkomendasikan

```text
apps/
  backend/
    src/main/java/com/siap/queue/
      shared/
      tenant/
      service/
      counter/
      booking/
      queue/
      reporting/
      display/
    src/main/resources/
      db/migration/
  frontend/
    src/
      app/
      components/
      features/
        dashboard/
        queues/
        bookings/
        counters/
        display/
        tenants/
      lib/
      pages/
docs/
  architecture/
```

## Skema Entity Utama

- `tenants`
- `platform_users`
- `tenant_users`
- `services`
- `service_counters`
- `counters`
- `business_hours`
- `service_daily_quotas`
- `booking_slots`
- `bookings`
- `queue_tickets`
- `queue_transfers`
- `queue_events`
- `display_screens`
- `display_assignments`
- `announcement_templates`

`queue_tickets` menyimpan timestamp eksplisit untuk reporting:

- `created_at`
- `booked_at`
- `checked_in_at`
- `waiting_at`
- `called_at`
- `serving_started_at`
- `completed_at`
- `cancelled_at`
- `skipped_at`

## State Machine Minimum

- `CREATED`
- `BOOKED`
- `CHECKED_IN`
- `WAITING`
- `CALLED`
- `SERVING`
- `COMPLETED`
- `SKIPPED`
- `CANCELLED`

Aturan awal:

- booking yang belum check-in tidak bisa menjadi `CALLED`
- ticket onsite bisa langsung `CREATED -> WAITING`
- hybrid booking menghasilkan ticket saat booking, tetapi baru bisa dipanggil setelah `CHECKED_IN`
- transfer harus menambah histori `queue_transfers` dan `queue_events`

## Rencana Implementasi

### Fase 1

- setup monorepo backend dan frontend
- tenant context dasar via header `X-Tenant-Id`
- entity dan migration awal untuk tenant, layanan, loket, booking, queue ticket, event
- queue state enum dan service boundary awal
- frontend shell dengan dashboard arsitektur dan API client dasar

### Fase 2

- autentikasi dan otorisasi berbasis role
- CRUD tenant, layanan, loket, kuota
- generate nomor antrean per layanan per hari
- booking slot management

### Fase 3

- flow operasional loket
- state machine penuh
- transfer antrean
- realtime WebSocket untuk display dan loket

### Fase 4

- reporting operasional
- average wait time, average service time, performa petugas
- filtering dan export data

### Fase 5

- hardening production
- observability, audit enrichment, cache Redis, job scheduler, CI/CD

## Asumsi Fase 1

- autentikasi penuh belum diaktifkan
- tenant aktif dipilih via header request
- WebSocket dan Redis belum diaktifkan penuh, hanya disiapkan boundary arsitekturnya
- frontend masih berupa shell yang siap diisi fitur operasional
