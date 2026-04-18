import { Link, useNavigate } from '@tanstack/react-router'
import { Bell, ChevronsUpDown, LogOut, MonitorPlay, ShieldCheck, UserCog } from 'lucide-react'
import { logout as logoutRequest } from '@/lib/api/auth'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar'
import {
  canAccessAdmin,
  canAccessDisplayOperations,
  canAccessOfficer,
  canAccessTenantRegistry,
  useSessionStore,
} from '@/stores/session-store'

type NavUserProps = {
  user: { name: string; email: string; avatar: string }
}

export function NavUser({ user }: NavUserProps) {
  const { isMobile } = useSidebar()
  const navigate = useNavigate()
  const isAuthenticated = useSessionStore((state) => state.isAuthenticated)
  const role = useSessionStore((state) => state.role)
  const userEmail = useSessionStore((state) => state.userEmail)
  const userName = useSessionStore((state) => state.userName)
  const logout = useSessionStore((state) => state.logout)

  const displayName = isAuthenticated ? userName : user.name
  const displayEmail = isAuthenticated ? userEmail : user.email

  const handleKeluar = async () => {
    try {
      await logoutRequest()
    } catch {
      // Ignore logout API failure and still clear local session.
    }

    logout()
    void navigate({ to: '/login' })
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size='lg' className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'>
              <Avatar className='h-8 w-8 rounded-lg'>
                <AvatarImage src={user.avatar} alt={displayName} />
                <AvatarFallback className='rounded-lg'>QM</AvatarFallback>
              </Avatar>
              <div className='grid flex-1 text-start text-sm leading-tight'>
                <span className='truncate font-semibold'>{displayName}</span>
                <span className='truncate text-xs'>{displayEmail}</span>
              </div>
              <ChevronsUpDown className='ms-auto size-4' />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg' side={isMobile ? 'bottom' : 'right'} align='end' sideOffset={4}>
            <DropdownMenuLabel className='p-0 font-normal'>
              <div className='flex items-center gap-2 px-1 py-1.5 text-start text-sm'>
                <Avatar className='h-8 w-8 rounded-lg'>
                  <AvatarImage src={user.avatar} alt={displayName} />
                  <AvatarFallback className='rounded-lg'>QM</AvatarFallback>
                </Avatar>
                <div className='grid flex-1 text-start text-sm leading-tight'>
                  <span className='truncate font-semibold'>{displayName}</span>
                  <span className='truncate text-xs'>{displayEmail}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {canAccessAdmin(role) ? (
                <DropdownMenuItem asChild>
                  <Link to='/admin/dashboard'><ShieldCheck />Dashboard admin</Link>
                </DropdownMenuItem>
              ) : null}
              {canAccessTenantRegistry(role) ? (
                <DropdownMenuItem asChild>
                  <Link to='/admin/tenants'><ShieldCheck />Data tenant</Link>
                </DropdownMenuItem>
              ) : null}
              {canAccessAdmin(role) ? (
                <DropdownMenuItem asChild>
                  <Link to='/admin/reports'><Bell />Laporan</Link>
                </DropdownMenuItem>
              ) : null}
              {canAccessOfficer(role) ? (
                <DropdownMenuItem asChild>
                  <Link to='/officer'><UserCog />Panel petugas</Link>
                </DropdownMenuItem>
              ) : null}
              {canAccessDisplayOperations(role) ? (
                <DropdownMenuItem asChild>
                  <Link to='/display'><MonitorPlay />Layar panggilan</Link>
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void handleKeluar()}>
              <LogOut />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
