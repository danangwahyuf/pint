import { FeaturePlaceholder } from '@/components/feature-placeholder'
import { PageShell } from '@/components/page-shell'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type AdminPlaceholderPageProps = { title: string; description: string; checklist: string[] }

export function AdminPlaceholderPage({ title, description, checklist }: AdminPlaceholderPageProps) {
  return (
    <PageShell title={title} description={description}>
      <div className='grid gap-4 xl:grid-cols-[1.25fr,0.75fr]'>
        <Card>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3 text-sm text-muted-foreground'>
            <p>Halaman ini sudah terhubung ke route dan layout final sehingga pengembangan berikutnya cukup mengisi tabel, form, dan query layer tanpa membongkar shell aplikasi.</p>
            <p>Pattern yang akan dipakai tetap mengikuti template Satnaing: page container, header actions, data table, filter toolbar, dan form layout berbasis shadcn/ui.</p>
          </CardContent>
        </Card>
        <FeaturePlaceholder title='Next build slice' description='Checklist implementasi halaman ini pada fase berikutnya.' checklist={checklist} />
      </div>
    </PageShell>
  )
}
