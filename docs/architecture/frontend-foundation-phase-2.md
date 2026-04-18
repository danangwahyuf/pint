# Frontend Foundation Phase 2

## Template Analysis

Frontend admin memakai Satnaing Shadcn Admin sebagai fondasi utama yang dipertahankan, terutama pada area berikut:

- `AuthenticatedLayout` sebagai shell global admin
- `AppSidebar`, `Header`, `Main`, `SidebarProvider`, dan `LayoutProvider`
- theme system, typography, dan pola container dari template
- file-based routing TanStack Router
- shadcn/ui component library dan utility layout template

Template tidak di-redesign. Perubahan fase ini hanya merapikan fondasi aplikasi antrean di atas struktur template yang sudah ada.

## Mapping Halaman ke Layout

| Modul | Halaman | Route | Layout | Catatan |
| --- | --- | --- | --- | --- |
| admin | Admin Dashboard | `/admin/dashboard` | `admin-template` | Memakai shell Satnaing penuh |
| admin | Tenant Management | `/admin/tenants` | `admin-template` | Sidebar + header template |
| admin | Locations | `/admin/locations` | `admin-template` | Sidebar + header template |
| admin | Services | `/admin/services` | `admin-template` | Sidebar + header template |
| admin | Counters | `/admin/counters` | `admin-template` | Sidebar + header template |
| admin | Daily Quotas | `/admin/quotas` | `admin-template` | Sidebar + header template |
| admin | Today Queue Monitoring | `/admin/queues` | `admin-template` | Sidebar + header template |
| admin | Operational Reports | `/admin/reports` | `admin-template` | Sidebar + header template |
| officer | Officer Console | `/officer` | `officer-operations` | Layout khusus, tanpa sidebar admin |
| kiosk | Kiosk Intake | `/kiosk` | `kiosk-fullscreen` | Layout layar sentuh full-screen |
| public-booking | Public Booking | `/public/booking` | `public-minimal` | Layout publik sederhana |
| public-booking | Booking Check-in | `/public/check-in` | `public-minimal` | Layout publik sederhana |
| display | Display Monitor | `/display` | `display-wall` | Layout monitor realtime |
| auth | Login | `/login` | `auth-simple` | Layout auth terpisah |

## Struktur Folder Frontend Final

```text
apps/frontend/src/
  components/
    data-table/
    layout/
    ui/
    feature-placeholder.tsx
    page-shell.tsx
    stat-card.tsx
  config/
    app-shell.ts
  context/
  features/
    admin/
      components/
        admin-page-layout.tsx
      dashboard/
        index.tsx
      placeholders.tsx
    officer/
      index.tsx
    kiosk/
      index.tsx
    public-booking/
      check-in.tsx
      index.tsx
    display/
      index.tsx
    auth/
      login.tsx
    errors/
  hooks/
  lib/
    api/
    realtime/
  routes/
    _authenticated/
      admin/
    officer/
    kiosk/
    public/
    display/
    console/
  stores/
  styles/
```

Catatan:

- `console/` dipertahankan hanya sebagai alias redirect agar transisi route lama ke `officer/` aman.
- Area admin tetap menjadi satu-satunya modul yang memakai shell template Satnaing penuh.

## Daftar Komponen Reusable

- `AuthenticatedLayout`: shell admin utama
- `AppSidebar`: sidebar template dengan menu domain antrean
- `Header`: header sticky template
- `Main`: container konten template
- `AdminPageLayout`: wrapper route admin agar konsisten
- `PageShell`: judul, deskripsi, dan action bar lintas modul
- `StatCard`: kartu KPI ringan
- `FeaturePlaceholder`: placeholder implementasi bertahap
- `OperationsLayout`: layout khusus officer
- `KioskLayout`: layout layar sentuh
- `PublicLayout`: layout publik form-centric
- `DisplayLayout`: layout display monitor

## Foundation Implementation Notes

- Navigasi admin sekarang dibaca dari `src/config/app-shell.ts`.
- Route operasional utama diganti menjadi `/officer`.
- Link lama `/console` tetap ada sebagai redirect kompatibilitas.
- Wrapper `AdminPageLayout` dipakai agar semua halaman admin mempertahankan shell template dengan pola yang seragam.

