import { ArrowRight } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

type FeaturePlaceholderProps = {
  title: string
  description: string
  checklist: string[]
  ctaLabel?: string
}

export function FeaturePlaceholder({ title, description, checklist, ctaLabel = 'Lanjutkan' }: FeaturePlaceholderProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <ul className='space-y-2 text-sm text-muted-foreground'>
          {checklist.map((item) => (
            <li key={item} className='flex items-start gap-2'>
              <span className='mt-1 size-2 rounded-full bg-primary/70' />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <Button variant='outline' className='gap-2'>{ctaLabel}<ArrowRight className='size-4' /></Button>
      </CardContent>
    </Card>
  )
}
