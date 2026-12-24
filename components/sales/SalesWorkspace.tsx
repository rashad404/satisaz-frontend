'use client'

import { useEffect, useRef } from 'react'
import { useParams } from 'next/navigation'
import { mountSales } from '@/components/sales/dashboard.mjs'
import { mountOffers } from '@/components/sales/offers.mjs'
import '@/components/sales/dashboard.css'
import '@/components/sales/offers.css'

export default function SalesWorkspace({section='sales'}: {section?:'sales'|'review'|'growth'|'automations'|'offers'}) {
  const { tenantId } = useParams()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!root.current || !/^\d+$/.test(String(tenantId))) return
    const token = localStorage.getItem('token')
    const sessionChanged = () => !token || token !== localStorage.getItem('token')
    const request = async (path: string, options: RequestInit) => {
      if (sessionChanged()) return new Response(null, { status: 401 })
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/tenants/${tenantId}/sales${path}`, {
        ...options, redirect: 'error', cache: 'no-store',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' }
      })
      return sessionChanged() ? new Response(null, {status:401}) : response
    }
    const salesPath = location.pathname.replace(/\/offers\/?$/, '').replace(/\/$/, '')
    const unmount = section === 'offers'
      ? mountOffers(root.current, async (payload: unknown) => {
          const response = await request('/outreach', {method:'POST',body:JSON.stringify(payload)})
          if (!response.ok) throw Error(String(response.status))
          return response.json()
        }, salesPath, String(tenantId))
      : mountSales(root.current, request, {section, standalone:false})
    const clear = () => { if (sessionChanged()) unmount() }
    window.addEventListener('storage', clear)
    return () => { window.removeEventListener('storage', clear); unmount() }
  }, [tenantId,section])
  return <div className="h-full overflow-auto" key={String(tenantId)} ref={root} />
}
