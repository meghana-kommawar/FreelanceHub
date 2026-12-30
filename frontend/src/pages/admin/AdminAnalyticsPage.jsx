import { useEffect, useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import adminApi from '../../services/adminApi.js'
import './AdminModulePage.css'

const ranges = [
  { value: 3, label: 'Last 3 Months' },
  { value: 6, label: 'Last 6 Months' },
  { value: 12, label: 'Last 12 Months' },
]

export default function AdminAnalyticsPage() {
  const [summary, setSummary] = useState(null)
  const [metrics, setMetrics] = useState(null)
  const [trends, setTrends] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [days, setDays] = useState(30)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      const results = await Promise.allSettled([
        adminApi.get('/dashboard', { signal: controller.signal }),
        adminApi.get('/dashboard/metrics', { signal: controller.signal }),
        adminApi.get('/analytics', { params: { months: days }, signal: controller.signal }),
      ])
      if (!active) return
      const [summaryResult, metricsResult, analyticsResult] = results
      if (summaryResult.status === 'fulfilled' && summaryResult.value.data?.success === true) {
        setSummary(summaryResult.value.data.summary)
      } else {
        setSummary(null)
        setError(summaryResult.reason?.response?.data?.message || 'Admin summary is unavailable.')
      }
      setMetrics(metricsResult.status === 'fulfilled' && metricsResult.value.data?.success === true ? metricsResult.value.data.metrics : null)
      setTrends(analyticsResult.status === 'fulfilled' && analyticsResult.value.data?.success === true ? analyticsResult.value.data.trends : null)
      if (metricsResult.status === 'rejected' || analyticsResult.status === 'rejected') {
        setError((current) => current || 'One or more analytics APIs could not be loaded.')
      }
      setLoading(false)
    }
    void load()
    return () => {
      active = false
      controller.abort()
    }
  }, [days])

  const trend = useMemo(() => {
    const months = new Map()
    for (const [key, values] of Object.entries(trends || {})) {
      for (const value of values) {
        if (!months.has(value._id)) months.set(value._id, { month: value._id, clients: 0, freelancers: 0, projects: 0, contracts: 0 })
        months.get(value._id)[key] = value.count
      }
    }
    return [...months.values()].sort((left, right) => left.month.localeCompare(right.month))
  }, [trends])

  return (
    <section className="admin-module">
      <header className="admin-module__heading">
        <div><p className="admin-module__eyebrow">ADMINISTRATION / SYSTEM</p><h2>Analytics</h2><p>Platform performance overview</p></div>
      </header>
      {error && <div className="admin-module__alert" role="alert">{error}</div>}
      <div className="admin-module__metric-grid">
        {[
          ['Clients', summary?.clients?.total],
          ['Freelancers', summary?.freelancers?.total],
          ['Pending freelancer approvals', summary?.freelancers?.pending],
          ['Approved freelancers', summary?.freelancers?.approved],
          ['Projects', metrics?.projects],
          ['Contracts', metrics?.contracts],
          ['Complaints', metrics?.complaints],
          ['Website feedback', metrics?.feedback],
        ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{loading ? '…' : Number.isFinite(value) ? value : 'Unavailable'}</strong></article>)}
      </div>
      <article className="admin-module__panel">
        <div className="admin-module__panel-heading">
          <div><h3>Registration trend</h3><p>Client and freelancer growth</p></div>
          <select aria-label="Registration trend date range" value={days} onChange={(event) => setDays(Number(event.target.value))}>
            {ranges.map((range) => <option key={range.value} value={range.value}>{range.label}</option>)}
          </select>
        </div>
        {loading ? <p className="admin-module__empty">Loading account records...</p> : trend.length ? (
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip />
                <Area type="monotone" dataKey="clients" name="Clients" stroke="#3B82F6" fill="#DBEAFE" />
                <Area type="monotone" dataKey="freelancers" name="Freelancers" stroke="#04765F" fill="#D1FAE5" />
                <Area type="monotone" dataKey="projects" name="Projects" stroke="#D97706" fill="#FEF3C7" />
                <Area type="monotone" dataKey="contracts" name="Contracts" stroke="#7C3AED" fill="#EDE9FE" />
            </AreaChart>
          </ResponsiveContainer>
        ) : <p className="admin-module__empty">No registrations in this date range or registration records are unavailable.</p>}
      </article>
    </section>
  )
}
