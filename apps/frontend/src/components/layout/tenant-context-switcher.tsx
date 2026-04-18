import * as React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Check, ChevronsUpDown, LoaderCircle } from 'lucide-react'
import { fetchTenants, type TenantRecord } from '@/lib/api/tenants'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { canAccessTenantRegistry, useSessionStore } from '@/stores/session-store'

export function TenantContextSwitcher() {
  const { isMobile } = useSidebar()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isAuthenticated = useSessionStore((state) => state.isAuthenticated)
  const role = useSessionStore((state) => state.role)
  const tenantCode = useSessionStore((state) => state.tenantCode)
  const tenantId = useSessionStore((state) => state.tenantId)
  const tenantName = useSessionStore((state) => state.tenantName)
  const setTenantContext = useSessionStore((state) => state.setTenantContext)
  const canSwitchTenant = isAuthenticated && canAccessTenantRegistry(role)

  const tenantsQuery = useQuery({
    queryKey: ['sidebar-tenant-registry'],
    queryFn: fetchTenants,
    enabled: canSwitchTenant,
  })

  const activeTenant = React.useMemo(() => {
    return (
      tenantsQuery.data?.find((tenant) => tenant.id === tenantId) ?? {
        id: tenantId,
        code: tenantCode || 'TENANT',
        name: tenantName || `Tenant ${tenantId}`,
        status: 'ACTIVE',
        timezone: 'Asia/Jakarta',
        contact_email: null,
        contact_phone: null,
        settings: {},
        created_at: null,
        updated_at: null,
      }
    )
  }, [tenantCode, tenantId, tenantName, tenantsQuery.data])

  const handleSelectTenant = async (tenant: TenantRecord) => {
    if (tenant.id === tenantId) {
      return
    }

    setTenantContext({
      tenantCode: tenant.code,
      tenantId: tenant.id,
      tenantName: tenant.name,
    })

    await queryClient.invalidateQueries()
    void navigate({ to: '/admin/dashboard' })
  }

  if (!canSwitchTenant) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size='lg'>
            <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
              <Building2 className='size-4' />
            </div>
            <div className='grid flex-1 text-start text-sm leading-tight'>
              <span className='truncate font-semibold'>{activeTenant.name}</span>
              <span className='truncate text-xs'>{activeTenant.code || 'Tenant aktif'}</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size='lg'
              className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'
            >
              <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                {tenantsQuery.isLoading ? <LoaderCircle className='size-4 animate-spin' /> : <Building2 className='size-4' />}
              </div>
              <div className='grid flex-1 text-start text-sm leading-tight'>
                <span className='truncate font-semibold'>{activeTenant.name}</span>
                <span className='truncate text-xs'>{activeTenant.code || 'Tenant aktif'}</span>
              </div>
              <ChevronsUpDown className='ms-auto' />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className='w-(--radix-dropdown-menu-trigger-width) min-w-64 rounded-lg'
            align='start'
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className='text-xs text-muted-foreground'>
              Tenant yang sedang dibuka
            </DropdownMenuLabel>
            {tenantsQuery.data?.map((tenant) => (
              <DropdownMenuItem
                key={tenant.id}
                onClick={() => void handleSelectTenant(tenant)}
                className='gap-2 p-2'
              >
                <div className='flex size-6 items-center justify-center rounded-sm border'>
                  {tenant.id === tenantId ? <Check className='size-4 shrink-0' /> : <Building2 className='size-4 shrink-0' />}
                </div>
                <div className='grid flex-1 text-start text-sm leading-tight'>
                  <span className='truncate font-medium'>{tenant.name}</span>
                  <span className='truncate text-xs text-muted-foreground'>{tenant.code} ? {tenant.status}</span>
                </div>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled className='p-2 text-xs text-muted-foreground'>
              Penggantian tenant tersedia untuk super admin.
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
