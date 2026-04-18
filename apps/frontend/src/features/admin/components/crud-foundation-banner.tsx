import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type CrudFoundationBannerProps = {
  title: string
  description: string
}

export function CrudFoundationBanner({ title, description }: CrudFoundationBannerProps) {
  return (
    <Card className='border-dashed bg-muted/30'>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className='text-sm text-muted-foreground'>
        Gunakan halaman ini untuk mengelola data dan memperbarui pengaturan sesuai kebutuhan operasional.
      </CardContent>
    </Card>
  )
}

