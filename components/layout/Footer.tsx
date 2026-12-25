'use client'

import { useTranslations } from 'next-intl'
import { Link } from '@/lib/navigation'
import SatisBrand from './SatisBrand'

export default function Footer() {
  const t = useTranslations()
  return <footer className="border-t border-gray-200 dark:border-gray-800">
    <nav className="mx-auto max-w-7xl flex items-center flex-wrap gap-6 px-6 py-8 text-sm">
      <Link href="/" className="mr-auto"><SatisBrand /></Link>
      <Link href="/#demo">{t('landing.demo.label')}</Link>
      <Link href="/#pricing">{t('landing.pricing.label')}</Link>
    </nav>
  </footer>
}
