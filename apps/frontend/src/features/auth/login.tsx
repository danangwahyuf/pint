import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { login } from '@/lib/api/auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getDefaultRouteForRole, useSessionStore } from '@/stores/session-store'

export function LoginPage() {
  const navigate = useNavigate()
  const completeLogin = useSessionStore((state) => state.completeLogin)
  const [email, setEmail] = useState('tenant.admin@demo.test')
  const [password, setPassword] = useState('password')

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: (payload) => {
      completeLogin({ accessToken: payload.access_token, user: payload.user })
      void navigate({ to: getDefaultRouteForRole(mapRole(payload.user.role)) })
    },
  })

  return (
    <div className='flex min-h-svh items-center justify-center bg-muted/30 px-4 py-10'>
      <Card className='w-full max-w-md'>
        <CardHeader className='space-y-3'>
          <div className='flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'><ShieldCheck className='size-6' /></div>
          <div>
            <CardTitle>Masuk ke Antreo</CardTitle>
            <CardDescription>Masuk menggunakan akun yang tersedia. Setelah login, Antreo akan menyesuaikan menu dan halaman sesuai peran Anda.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='space-y-2'>
            <Label htmlFor='email'>Email</Label>
            <Input id='email' value={email} onChange={(event) => setEmail(event.target.value)} placeholder='tenant.admin@demo.test' />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='password'>Password</Label>
            <Input id='password' type='password' value={password} onChange={(event) => setPassword(event.target.value)} placeholder='password' />
          </div>
          <Button className='w-full' disabled={loginMutation.isPending} onClick={() => loginMutation.mutate({ email, password })}>
            {loginMutation.isPending ? 'Masuk...' : 'Masuk'}
          </Button>
          <div className='rounded-xl border bg-muted/30 p-3 text-sm text-muted-foreground'>
            <p className='font-medium text-foreground'>Akun demo</p>
            <p className='mt-2'>`super.admin@demo.test` / `password`</p>
            <p>`tenant.admin@demo.test` / `password`</p>
            <p>`officer.one@demo.test` / `password`</p>
            <p>`display.operator@demo.test` / `password`</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function mapRole(role: string) {
  if (role === 'SUPER_ADMIN') return 'super_admin'
  if (role === 'TENANT_ADMIN') return 'tenant_admin'
  if (role === 'COUNTER_OFFICER') return 'officer'
  if (role === 'DISPLAY_OPERATOR') return 'display_operator'
  return 'visitor'
}
