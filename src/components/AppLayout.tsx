import type { ReactNode } from 'react'
import { Footer } from './Footer'

interface AppLayoutProps {
  children: ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="appShell">
      <div className="bgBlobs" aria-hidden="true" />
      {children}
      <Footer />
    </div>
  )
}
