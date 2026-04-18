# Frontend Foundation Phase 1

## Architecture Summary

Frontend memakai React + Vite + TypeScript dengan foundation dari template Satnaing Shadcn Admin. Admin panel tetap memakai shell template asli: TanStack Router file-based routing, sidebar layout, header, page container, shadcn/ui component library, Tailwind CSS v4, React Query, dan Zustand untuk state ringan.

Area non-admin tidak memakai sidebar admin, tetapi tetap memakai design system dan utility yang sama supaya konsisten:
- `/console` untuk petugas loket dengan operations layout
- `/kiosk` untuk intake layar sentuh full-screen
- `/public/*` untuk booking dan check-in publik
- `/display` untuk monitor realtime layar penuh

## Recommended Frontend Structure

- `src/components`
  - `layout`: shell admin template, plus layout operasional tambahan
  - `ui`: komponen shadcn bawaan template
  - shared atoms seperti `page-shell`, `stat-card`, `feature-placeholder`
- `src/features`
  - `admin`: dashboard dan halaman domain admin
  - `console`: console petugas
  - `kiosk`: intake onsite
  - `public-booking`: booking dan check-in publik
  - `display`: display monitor
  - `auth`: shell login admin
- `src/lib`
  - `api`: axios client dan service modules
  - `realtime`: adapter subscription supaya nanti mudah dipindah ke Laravel Echo
  - utility template bawaan
- `src/stores`
  - `session-store`: tenant id, user id, role untuk inject header API
- `src/routes`
  - `_authenticated/admin/*`: admin pages dengan shell template
  - `console/*`, `kiosk/*`, `public/*`, `display/*`, `login`

## Routing Strategy

- Tetap gunakan TanStack Router karena itu fondasi template.
- `_authenticated` dipakai untuk admin shell utama.
- Area console, kiosk, public, dan display punya layout route sendiri agar UX-nya tidak dipaksa mengikuti admin sidebar.
- Redirect root `/` langsung ke `/admin/dashboard` untuk demo foundation.

## API Client Strategy

- Gunakan satu `axios` instance tenant-aware di `src/lib/api/client.ts`.
- Header `X-Tenant-Id` dan `X-User-Id` diambil dari Zustand store supaya semua query dan mutation konsisten.
- Service module dipisah per domain ringan, misalnya `services.ts`, `counters.ts`, `reports.ts`.

## State Management

- Server state: React Query.
- Session/runtime config ringan: Zustand.
- Tidak perlu Redux atau layering kompleks pada fase awal.

## Realtime Strategy

- Boundary realtime ada di `src/lib/realtime/realtime-client.ts`.
- Saat ini masih mock driver agar display layout bisa dikembangkan tanpa menunggu Echo penuh.
- Jalur final yang direncanakan: Laravel Event -> Broadcasting -> Echo client -> feature hook (`useQueueFeed`) -> update display/console state.

## Main Pages

- Admin: dashboard, tenants, locations, services, counters, quotas, today queue monitoring, reports
- Console: home / counter selection
- Kiosk: home intake
- Public: booking, check-in
- Display: monitor
- Auth: login

## Reusable Components

- `PageShell`
- `StatCard`
- `FeaturePlaceholder`
- template native components: `Header`, `Main`, `AppSidebar`, `Card`, `Table`, `Form`, `Badge`, `Button`

## Layout Pattern by Area

- Admin panel: sidebar + sticky header + page container dari template asli.
- Console petugas: top bar operasional, konten lebar, fokus action state.
- Kiosk: full-screen, tombol besar, kontras tinggi.
- Public booking/check-in: form-centric, kontainer sempit, distraksi minimal.
- Display monitor: full-screen dark layout, hierarki visual besar, siap audio dan realtime.
