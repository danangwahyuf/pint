import { useMemo } from 'react'
import { useLayout } from '@/context/layout-provider'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui/sidebar'
import { sidebarData } from './data/sidebar-data'
import { NavGroup } from './nav-group'
import { NavUser } from './nav-user'
import { TenantContextSwitcher } from './tenant-context-switcher'
import { canAccessTenantRegistry, useSessionStore } from '@/stores/session-store'

export function AppSidebar() {
  const { collapsible, variant } = useLayout()
  const role = useSessionStore((state) => state.role)

  const navGroups = useMemo(() => {
    if (role === 'officer') {
      return [
        {
          title: 'Area Kerja Loket',
          items: [
            { title: 'Panel Petugas', url: '/officer', icon: sidebarData.navGroups[2]?.items[0]?.icon },
            { title: 'Antrean Menunggu', url: '/officer/waiting', icon: sidebarData.navGroups[0]?.items[1]?.icon },
            { title: 'Riwayat Hari Ini', url: '/officer/history', icon: sidebarData.navGroups[0]?.items[2]?.icon },
            { title: 'Cari Booking / Antrean', url: '/officer/search', icon: sidebarData.navGroups[1]?.items[3]?.icon },
          ],
        },
      ]
    }

    return sidebarData.navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if ('url' in item && item.url === '/admin/tenants') {
            return canAccessTenantRegistry(role)
          }
          return true
        }),
      }))
      .filter((group) => group.items.length > 0)
  }, [role])

  return (
    <Sidebar collapsible={collapsible} variant={variant}>
      <SidebarHeader>
        <TenantContextSwitcher />
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((props) => (
          <NavGroup key={props.title} {...props} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={sidebarData.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
