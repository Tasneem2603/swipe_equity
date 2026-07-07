import sample from './sample_data.json'

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function tryFetch(path) {
  try {
    const res = await fetch(`${BASE}${path}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch (e) {
    return null // signals caller to fall back to demo data
  }
}

function qs(filters) {
  const params = new URLSearchParams()
  Object.entries(filters || {}).forEach(([k, v]) => {
    if (v) params.set(k, v)
  })
  const s = params.toString()
  return s ? `?${s}` : ''
}

export async function getSummary(filters) {
  return (await tryFetch(`/api/kpis/summary${qs(filters)}`)) ?? sample.summary
}

export async function getConcentration(filters) {
  return (await tryFetch(`/api/kpis/concentration${qs(filters)}`)) ?? sample.concentration
}

export async function getAgeGender(filters) {
  return (await tryFetch(`/api/kpis/agegender${qs(filters)}`)) ?? sample.agegender
}

export async function getAnomaly(filters) {
  return (await tryFetch(`/api/kpis/anomaly${qs(filters)}`)) ?? sample.anomaly
}

export async function getCountryDrill(ageBand, filters) {
  const result = await tryFetch(`/api/kpis/agegender/country${qs({ ...filters, age_band: ageBand })}`)
  return result ?? [] // no offline drill-down data beyond level 1 in demo mode
}

export async function getDeciles(filters) {
  return (await tryFetch(`/api/kpis/concentration/deciles${qs(filters)}`)) ?? sample.deciles
}

export async function getTrend(filters) {
  return (await tryFetch(`/api/kpis/trend${qs(filters)}`)) ?? sample.trend
}

export async function getTopCountries(filters) {
  return (await tryFetch(`/api/kpis/top_countries${qs(filters)}`)) ?? sample.top_countries
}

export async function getGenderBalance(filters) {
  return (await tryFetch(`/api/kpis/gender_balance${qs(filters)}`)) ?? sample.gender_balance
}

export async function getCountries() {
  return (await tryFetch('/api/filters/countries')) ?? []
}

export const isLiveBackend = async () => (await tryFetch('/api/health')) !== null
