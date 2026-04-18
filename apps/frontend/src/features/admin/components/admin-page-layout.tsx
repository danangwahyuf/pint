import { type ReactNode } from 'react'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'

type AdminPageLayoutProps = {
  children: ReactNode
}

export function AdminPageLayout({ children }: AdminPageLayoutProps) {
  return (
    <>
      <Header fixed />
      <Main>{children}</Main>
    </>
  )
}

