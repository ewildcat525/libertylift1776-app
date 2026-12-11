'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { canUseCompanySpaces } from '@/lib/flags'

interface MyCompany {
  slug: string
  name: string
}

// Joins the signed-in patriot to their company (by verified work email) and
// points them at its members-only page. Renders nothing for everyone else.
export default function CompanyCard({ userId }: { userId: string }) {
  const [companies, setCompanies] = useState<MyCompany[]>([])

  useEffect(() => {
    if (!canUseCompanySpaces()) return
    let cancelled = false

    const load = async () => {
      const { data, error } = await createClient().rpc('claim_org_memberships')
      if (!cancelled && !error && data) {
        setCompanies(data.map(({ slug, name }) => ({ slug, name })))
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [userId])

  if (companies.length === 0) return null

  return (
    <div className="card p-6 mb-8">
      <div className="app-eyebrow mb-2">Your company</div>
      <div className="flex flex-wrap gap-3">
        {companies.map((company) => (
          <Link key={company.slug} href={`/co/${company.slug}`} className="btn-gold text-sm py-2">
            {company.name} board →
          </Link>
        ))}
      </div>
    </div>
  )
}
