import { Link } from '@tanstack/react-router'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { canAccessAdmin, canAccessDisplayOperations, canAccessOfficer, useSessionStore } from '@/stores/session-store'

export function ProfileDropdown() {
  const role = useSessionStore((state) => state.role)
  const userEmail = useSessionStore((state) => state.userEmail)
  const userName = useSessionStore((state) => state.userName)

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='relative h-8 w-8 rounded-full'>
          <Avatar className='h-8 w-8'>
            <AvatarImage src='/avatars/01.png' alt={userName || 'Queue Management'} />
            <AvatarFallback>QM</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className='w-56' align='end' forceMount>
        <DropdownMenuLabel className='font-normal'>
          <div className='flex flex-col gap-1.5'>
            <p className='text-sm leading-none font-medium'>{userName || 'Queue Platform'}</p>
            <p className='text-xs leading-none text-muted-foreground'>{userEmail || 'guest@queue.test'}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {canAccessAdmin(role) ? <DropdownMenuItem asChild><Link to='/admin/dashboard'>Admin dashboard</Link></DropdownMenuItem> : null}
          {canAccessOfficer(role) ? <DropdownMenuItem asChild><Link to='/officer'>Officer console</Link></DropdownMenuItem> : null}
          {canAccessDisplayOperations(role) ? <DropdownMenuItem asChild><Link to='/display'>Display monitor</Link></DropdownMenuItem> : null}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
