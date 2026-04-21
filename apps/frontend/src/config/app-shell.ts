import {
  Building2,
  ChartColumnBig,
  Clock3,
  Command,
  Globe,
  GalleryVerticalEnd,
  LayoutDashboard,
  MapPinned,
  MonitorPlay,
  Settings2,
  Shield,
  TimerReset,
  UsersRound,
  WavesLadder,
} from 'lucide-react'
import { type SidebarData } from '@/components/layout/types'

export type AppLayoutKey =
  | 'admin-template'
  | 'officer-operations'
  | 'kiosk-fullscreen'
  | 'public-minimal'
  | 'display-wall'
  | 'auth-simple'

export type AppModuleKey =
  | 'admin'
  | 'officer'
  | 'kiosk'
  | 'public-booking'
  | 'display'
  | 'auth'

export type AppPageDefinition = {
  module: AppModuleKey
  title: string
  path: string
  layout: AppLayoutKey
  usesAdminTemplate: boolean
  notes: string
}

export type ReusableComponentDefinition = {
  name: string
  path: string
  purpose: string
}

export const appPageDefinitions: AppPageDefinition[] = [
  {
    module: 'admin',
    title: 'Dashboard Admin',
    path: '/admin/dashboard',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Memakai shell template Satnaing penuh: sidebar, header, theme switch, dan page container.',
  },
  {
    module: 'admin',
    title: 'Kelola Tenant',
    path: '/admin/tenants',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Halaman master data platform yang tetap mengikuti pola table/form admin template.',
  },
  {
    module: 'admin',
    title: 'Lokasi',
    path: '/admin/locations',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Master data lokasi memakai shell admin karena butuh navigasi dan filtering konsisten.',
  },
  {
    module: 'admin',
    title: 'Layanan',
    path: '/admin/services',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Konfigurasi layanan, mode antrean, dan prefix nomor tetap berada di template admin.',
  },
  {
    module: 'admin',
    title: 'Loket',
    path: '/admin/counters',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Assignment loket dan petugas memakai page shell admin template.',
  },
  {
    module: 'admin',
    title: 'Kuota Harian',
    path: '/admin/quotas',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Editor kuota harian tetap memakai header dan sidebar admin template.',
  },
  {
    module: 'admin',
    title: 'Layar Panggilan',
    path: '/admin/display',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Konfigurasi desain layar panggil, panel yang tampil, dan pengumuman suara display.',
  },
  {
    module: 'admin',
    title: 'Situs Publik',
    path: '/admin/public-site',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Pengaturan branding, template, dan informasi situs publik tenant.',
  },
  {
    module: 'admin',
    title: 'Monitoring Antrean Hari Ini',
    path: '/admin/queues',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Monitoring antrean admin memakai shell yang sama agar konsisten dengan area reporting.',
  },
  {
    module: 'admin',
    title: 'Laporan Operasional',
    path: '/admin/reports',
    layout: 'admin-template',
    usesAdminTemplate: true,
    notes: 'Filter, table, dan export report cocok dengan pola admin template.',
  },
  {
    module: 'officer',
    title: 'Panel Petugas',
    path: '/officer',
    layout: 'officer-operations',
    usesAdminTemplate: false,
    notes: 'Memakai layout operasional khusus, tanpa sidebar admin, untuk fokus ke aksi loket.',
  },
  {
    module: 'kiosk',
    title: 'Kiosk',
    path: '/kiosk',
    layout: 'kiosk-fullscreen',
    usesAdminTemplate: false,
    notes: 'Layar sentuh full-screen dengan tombol besar dan kontras tinggi.',
  },
  {
    module: 'public-booking',
    title: 'Reservasi Publik',
    path: '/public/booking',
    layout: 'public-minimal',
    usesAdminTemplate: false,
    notes: 'Flow publik ringan tanpa elemen admin shell.',
  },
  {
    module: 'public-booking',
    title: 'Check-in Reservasi',
    path: '/public/check-in',
    layout: 'public-minimal',
    usesAdminTemplate: false,
    notes: 'Masih satu keluarga dengan public booking, tetapi layout tetap sederhana.',
  },
  {
    module: 'display',
    title: 'Layar Panggilan',
    path: '/display',
    layout: 'display-wall',
    usesAdminTemplate: false,
    notes: 'Monitor display memakai layout layar penuh khusus dan siap realtime.',
  },
  {
    module: 'auth',
    title: 'Login',
    path: '/login',
    layout: 'auth-simple',
    usesAdminTemplate: false,
    notes: 'Halaman login tetap terpisah dari shell admin dan modul operasional.',
  },
]

export const reusableComponentRegistry: ReusableComponentDefinition[] = [
  {
    name: 'AuthenticatedLayout',
    path: 'src/components/layout/authenticated-layout.tsx',
    purpose: 'Shell utama template Satnaing untuk semua halaman admin.',
  },
  {
    name: 'AppSidebar',
    path: 'src/components/layout/app-sidebar.tsx',
    purpose: 'Sidebar template yang membaca grup navigasi admin dan entry lintas modul.',
  },
  {
    name: 'Header',
    path: 'src/components/layout/header.tsx',
    purpose: 'Header sticky bawaan template untuk halaman admin.',
  },
  {
    name: 'Main',
    path: 'src/components/layout/main.tsx',
    purpose: 'Container konten admin template dengan dukungan fixed layout.',
  },
  {
    name: 'AdminPageLayout',
    path: 'src/features/admin/components/admin-page-layout.tsx',
    purpose: 'Wrapper konsisten untuk semua route admin berbasis template.',
  },
  {
    name: 'PageShell',
    path: 'src/components/page-shell.tsx',
    purpose: 'Struktur judul, deskripsi, dan actions yang dipakai lintas modul.',
  },
  {
    name: 'StatCard',
    path: 'src/components/stat-card.tsx',
    purpose: 'Kartu KPI ringan untuk dashboard dan area operasional.',
  },
  {
    name: 'FeaturePlaceholder',
    path: 'src/components/feature-placeholder.tsx',
    purpose: 'Placeholder konsisten untuk foundation page yang belum diperdalam.',
  },
  {
    name: 'OperationsLayout',
    path: 'src/components/layout/operations-layout.tsx',
    purpose: 'Layout khusus officer untuk flow loket tanpa sidebar admin.',
  },
  {
    name: 'KioskLayout',
    path: 'src/components/layout/kiosk-layout.tsx',
    purpose: 'Layout layar penuh untuk intake kiosk.',
  },
  {
    name: 'PublicLayout',
    path: 'src/components/layout/public-layout.tsx',
    purpose: 'Layout form-centric untuk booking dan check-in publik.',
  },
  {
    name: 'DisplayLayout',
    path: 'src/components/layout/display-layout.tsx',
    purpose: 'Layout layar monitor realtime untuk area display.',
  },
]

export const sidebarData: SidebarData = {
  user: {
    name: 'Admin Antreo',
    email: 'tenant.admin@demo.test',
    avatar: '/avatars/shadcn.jpg',
  },
  teams: [
    { name: 'Antreo', logo: Command, plan: 'Platform Ops' },
    { name: 'Demo City', logo: GalleryVerticalEnd, plan: 'Public Service' },
  ],
  navGroups: [
    {
      title: 'Ringkasan',
      items: [
        { title: 'Dashboard', url: '/admin/dashboard', icon: LayoutDashboard },
        { title: 'Antrean Hari Ini', url: '/admin/queues', icon: TimerReset },
        { title: 'Laporan Operasional', url: '/admin/reports', icon: ChartColumnBig },
      ],
    },
    {
      title: 'Data Utama',
      items: [
        { title: 'Tenants', url: '/admin/tenants', icon: Shield },
        { title: 'Lokasi', url: '/admin/locations', icon: MapPinned },
        { title: 'Layanan', url: '/admin/services', icon: Building2 },
        { title: 'Loket', url: '/admin/counters', icon: UsersRound },
        { title: 'Kuota Harian', url: '/admin/quotas', icon: Clock3 },
        { title: 'Situs Publik', url: '/admin/public-site', icon: Globe },
      ],
    },
    {
      title: 'Area Operasional',
      items: [
        { title: 'Panel Petugas', url: '/officer', icon: Settings2 },
        { title: 'Kiosk', url: '/kiosk', icon: WavesLadder },
        { title: 'Layar Panggilan', url: '/admin/display', icon: MonitorPlay },
      ],
    },
  ],
}

