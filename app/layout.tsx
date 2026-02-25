import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Next.js 16 PPR Repro',
  description: 'Reproduce PPR RSC issue on EdgeOne Pages',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
