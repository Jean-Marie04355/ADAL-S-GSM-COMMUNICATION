import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { Icon, Loading } from '../components/SharedUI'
import { formatPrice } from '../utils/format'
import { useDebouncedValue } from '../utils/hooks'

function isoDateOffset(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function startOfMonthIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function downloadCsv(filename, headers, rows) {
  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
  const csv = [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function PeriodControls({ from, to, setFrom, setTo, search, setSearch, status, setStatus, statusOptions, defaultStatusLabel }) {
  const today = isoDateOffset(0)
  const monthStart = startOfMonthIso()
  const weekStart = isoDateOffset(-6)

  const preset =
    from === today && to === today
      ? 'today'
      : from === weekStart && to === today
        ? 'week'
        : from === monthStart && to === today
          ? 'month'
          : !from && !to
            ? 'all'
            : 'custom'

  return (
    <div className="report-filters no-print">
      <div className="period-presets">
        <button type="button" className={preset === 'today' ? 'period-btn active' : 'period-btn'} onClick={() => { setFrom(today); setTo(today) }}>
          Aujourd&apos;hui
        </button>
        <button type="button" className={preset === 'week' ? 'period-btn active' : 'period-btn'} onClick={() => { setFrom(weekStart); setTo(today) }}>
          7 derniers jours
        </button>
        <button type="button" className={preset === 'month' ? 'period-btn active' : 'period-btn'} onClick={() => { setFrom(monthStart); setTo(today) }}>
          Ce mois
        </button>
        <button type="button" className={preset === 'all' ? 'period-btn active' : 'period-btn'} onClick={() => { setFrom(''); setTo('') }}>
          Tout l&apos;historique
        </button>
      </div>

      <div className="admin-toolbar wrap">
        <label className="search-box">
          <Icon name="search" size={17} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Référence, client ou téléphone..." />
        </label>
        <label className="date-input-pill">
          <span>Du</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="date-input-pill">
          <span>Au</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{defaultStatusLabel}</option>
          {(statusOptions || []).map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
    </div>
  )
}

function SheetHeader({ title, subtitle, from, to, settings }) {
  const periodLabel = from && to
    ? `Période du ${new Date(from).toLocaleDateString('fr-FR')} au ${new Date(to).toLocaleDateString('fr-FR')}`
    : from
      ? `À partir du ${new Date(from).toLocaleDateString('fr-FR')}`
      : to
        ? `Jusqu'au ${new Date(to).toLocaleDateString('fr-FR')}`
        : 'Toutes les périodes'

  return (
    <div className="sheet-letterhead">
      <div>
        <strong>{settings?.company_name || "ADAIS'S GSM Communication"}</strong>
        <span>{settings?.address || 'Lokokoukome Vodoun-honto'} • Tél. {settings?.phone || '96 84 22 27'}</span>
      </div>
      <div className="sheet-letterhead-right">
        <b>{title}</b>
        <span>{subtitle} • {periodLabel}</span>
      </div>
    </div>
  )
}

export function AdminSalesReport({ settings }) {
  const [data, setData] = useState(null)
  const [generatedAt, setGeneratedAt] = useState('')
  const [metaData, setMetaData] = useState(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (status) params.set('status', status)
    if (debouncedSearch) params.set('q', debouncedSearch)
    api.get(`/admin/reports/sales?${params}`).then((res) => {
      setData(res)
      setGeneratedAt(new Date().toLocaleString('fr-FR'))
    }).catch(() => {})
  }, [from, to, status, debouncedSearch])

  useEffect(() => { load() }, [load])
  useEffect(() => { api.get('/meta').then(setMetaData).catch(() => {}) }, [])

  const summary = data?.summary || {}
  const orders = data?.orders || []

  const exportCsv = () => {
    downloadCsv(
      `fiche-ventes-${isoDateOffset(0)}.csv`,
      ['Référence', 'Date', 'Client', 'Téléphone', 'Produits', 'Paiement', 'Statut', 'Sous-total', 'Livraison', 'Total (FCFA)'],
      orders.map((o) => [
        o.reference,
        new Date(o.created_at).toLocaleString('fr-FR'),
        o.customer?.full_name || '',
        o.customer?.phone || '',
        (o.items || []).map((i) => `${i.name}${i.brand ? ` (${i.brand})` : ''} x${i.quantity}`).join(' | '),
        `${o.payment_method?.label || ''} (${o.payment_status?.label || ''})`,
        o.status?.label || '',
        o.subtotal,
        o.delivery_fee,
        o.total,
      ]),
    )
  }

  return (
    <div className="report-page">
      <div className="admin-heading no-print">
        <div>
          <span>Comptabilité &amp; Bilan</span>
          <h1>Fiche de vente</h1>
        </div>
        <div className="admin-quick-links">
          <button type="button" className="btn secondary" onClick={exportCsv} disabled={!orders.length}>
            <Icon name="download" size={16} />
            <span>Exporter CSV</span>
          </button>
          <button type="button" className="btn primary" onClick={() => window.print()}>
            <Icon name="printer" size={16} />
            <span>Générer / Imprimer la fiche</span>
          </button>
        </div>
      </div>

      <PeriodControls
        from={from}
        to={to}
        setFrom={setFrom}
        setTo={setTo}
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        statusOptions={metaData?.order_statuses}
        defaultStatusLabel="Toutes ventes (hors annulées)"
      />

      {!data ? (
        <Loading />
      ) : (
        <div className="printable-sheet">
          <SheetHeader
            title="FICHE RÉCAPITULATIVE DES VENTES"
            subtitle={`${summary.orders_count || 0} vente(s)`}
            from={from}
            to={to}
            settings={settings}
          />

          <div className="report-kpi-grid">
            <article className="report-kpi highlight">
              <span>Somme totale des ventes</span>
              <strong>{formatPrice(summary.total_sum)}</strong>
              <small>Dont {formatPrice(summary.completed_total_sum)} sur commandes terminées</small>
            </article>
            <article className="report-kpi">
              <span>Montant encaissé (payé)</span>
              <strong>{formatPrice(summary.paid_total_sum)}</strong>
              <small>Sous-total produits : {formatPrice(summary.subtotal_sum)}</small>
            </article>
            <article className="report-kpi">
              <span>Nombre de commandes</span>
              <strong>{summary.orders_count || 0}</strong>
              <small>{summary.items_count || 0} unité(s) vendue(s)</small>
            </article>
            <article className="report-kpi">
              <span>Frais de livraison</span>
              <strong>{formatPrice(summary.delivery_fee_sum)}</strong>
              <small>Inclus dans la somme totale</small>
            </article>
          </div>

          <div className="table-wrap sheet-table">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Référence</th>
                  <th>Client</th>
                  <th>Produits vendus</th>
                  <th>Paiement</th>
                  <th>Statut</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>{new Date(order.created_at).toLocaleDateString('fr-FR')}</td>
                    <td><b>{order.reference}</b></td>
                    <td>
                      <b>{order.customer?.full_name}</b>
                      <small>{order.customer?.phone}</small>
                    </td>
                    <td className="sheet-products-cell">
                      {(order.items || []).map((line) => (
                        <div key={line.id}>
                          {line.name}{line.brand ? ` (${line.brand})` : ''} × {line.quantity} — <b>{formatPrice(line.line_total)}</b>
                        </div>
                      ))}
                    </td>
                    <td>
                      <span>{order.payment_method?.label}</span>
                      <small>{order.payment_status?.label}</small>
                    </td>
                    <td>{order.status?.label}</td>
                    <td><b>{formatPrice(order.total)}</b></td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr><td colSpan="7" className="empty-cell">Aucune vente enregistrée sur cette période.</td></tr>
                )}
              </tbody>
              {orders.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan="6"><b>SOMME TOTALE DES VENTES ({summary.orders_count} commande(s), {summary.items_count} article(s))</b></td>
                    <td><strong className="sheet-grand-total">{formatPrice(summary.total_sum)}</strong></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <div className="sheet-signature">
            <span>Édité le {generatedAt}</span>
            <span>Cachet &amp; Signature Responsable</span>
          </div>
        </div>
      )}
    </div>
  )
}

export function AdminRepairsReport({ settings }) {
  const [data, setData] = useState(null)
  const [generatedAt, setGeneratedAt] = useState('')
  const [metaData, setMetaData] = useState(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (status) params.set('status', status)
    if (debouncedSearch) params.set('q', debouncedSearch)
    api.get(`/admin/reports/repairs?${params}`).then((res) => {
      setData(res)
      setGeneratedAt(new Date().toLocaleString('fr-FR'))
    }).catch(() => {})
  }, [from, to, status, debouncedSearch])

  useEffect(() => { load() }, [load])
  useEffect(() => { api.get('/meta').then(setMetaData).catch(() => {}) }, [])

  const summary = data?.summary || {}
  const repairs = data?.repairs || []

  const exportCsv = () => {
    downloadCsv(
      `fiche-reparations-${isoDateOffset(0)}.csv`,
      ['Référence', 'Date', 'Client', 'Téléphone', 'Appareil', 'Panne', 'Diagnostic', 'Devis (FCFA)', 'Coût final (FCFA)', 'Statut'],
      repairs.map((r) => [
        r.reference,
        new Date(r.created_at).toLocaleString('fr-FR'),
        r.customer?.full_name || '',
        r.customer?.phone || '',
        `${r.device_brand} ${r.device_model}`,
        r.fault_type?.label || '',
        r.diagnosis || '',
        r.quote_amount ?? '',
        r.cost ?? '',
        r.status?.label || '',
      ]),
    )
  }

  return (
    <div className="report-page">
      <div className="admin-heading no-print">
        <div>
          <span>Atelier &amp; Bilan</span>
          <h1>Fiche de réparation</h1>
        </div>
        <div className="admin-quick-links">
          <button type="button" className="btn secondary" onClick={exportCsv} disabled={!repairs.length}>
            <Icon name="download" size={16} />
            <span>Exporter CSV</span>
          </button>
          <button type="button" className="btn primary" onClick={() => window.print()}>
            <Icon name="printer" size={16} />
            <span>Générer / Imprimer la fiche</span>
          </button>
        </div>
      </div>

      <PeriodControls
        from={from}
        to={to}
        setFrom={setFrom}
        setTo={setTo}
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        statusOptions={metaData?.repair_statuses}
        defaultStatusLabel="Toutes réparations (hors annulées)"
      />

      {!data ? (
        <Loading />
      ) : (
        <div className="printable-sheet">
          <SheetHeader
            title="FICHE RÉCAPITULATIVE DES RÉPARATIONS"
            subtitle={`${summary.repairs_count || 0} dossier(s)`}
            from={from}
            to={to}
            settings={settings}
          />

          <div className="report-kpi-grid">
            <article className="report-kpi highlight">
              <span>Somme totale des réparations</span>
              <strong>{formatPrice(summary.total_sum)}</strong>
              <small>Coût final ou devis retenu sur la période</small>
            </article>
            <article className="report-kpi">
              <span>Montant final facturé</span>
              <strong>{formatPrice(summary.final_cost_sum)}</strong>
              <small>Total des devis : {formatPrice(summary.quote_amount_sum)}</small>
            </article>
            <article className="report-kpi">
              <span>Dossiers réparés / restitués</span>
              <strong>{summary.completed_count || 0}</strong>
              <small>Sur {summary.repairs_count || 0} dossier(s)</small>
            </article>
            <article className="report-kpi">
              <span>Dossiers en cours</span>
              <strong>{summary.in_progress_count || 0}</strong>
              <small>En examen, diagnostic ou atelier</small>
            </article>
          </div>

          <div className="table-wrap sheet-table">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Référence</th>
                  <th>Client</th>
                  <th>Appareil &amp; Panne</th>
                  <th>Diagnostic</th>
                  <th>Devis</th>
                  <th>Coût final</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {repairs.map((repair) => (
                  <tr key={repair.id}>
                    <td>{new Date(repair.created_at).toLocaleDateString('fr-FR')}</td>
                    <td><b>{repair.reference}</b></td>
                    <td>
                      <b>{repair.customer?.full_name}</b>
                      <small>{repair.customer?.phone}</small>
                    </td>
                    <td>
                      <b>{repair.device_brand} {repair.device_model}</b>
                      <small>{repair.fault_type?.label}</small>
                    </td>
                    <td className="sheet-products-cell">{repair.diagnosis || '—'}</td>
                    <td>{repair.quote_amount != null ? formatPrice(repair.quote_amount) : '—'}</td>
                    <td><b>{repair.cost != null ? formatPrice(repair.cost) : (repair.quote_amount != null ? formatPrice(repair.quote_amount) : '—')}</b></td>
                    <td>{repair.status?.label}</td>
                  </tr>
                ))}
                {repairs.length === 0 && (
                  <tr><td colSpan="8" className="empty-cell">Aucune réparation enregistrée sur cette période.</td></tr>
                )}
              </tbody>
              {repairs.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan="6"><b>SOMME TOTALE DES RÉPARATIONS ({summary.repairs_count} dossier(s))</b></td>
                    <td colSpan="2"><strong className="sheet-grand-total">{formatPrice(summary.total_sum)}</strong></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <div className="sheet-signature">
            <span>Édité le {generatedAt}</span>
            <span>Cachet &amp; Signature Atelier</span>
          </div>
        </div>
      )}
    </div>
  )
}
