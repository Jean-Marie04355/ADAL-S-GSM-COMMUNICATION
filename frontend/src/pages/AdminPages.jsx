import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { Empty, Field, Icon, Loading, Select } from '../components/SharedUI'
import { formatPrice, mediaUrl, normalizePhone, unwrap } from '../utils/format'
import { useDebouncedValue } from '../utils/hooks'
import { AdminRepairsReport, AdminSalesReport } from './AdminReports'

const STATUS_TONE = {
  en_attente: 'amber',
  en_cours_examen: 'amber',
  attente_depot: 'amber',
  attente_accord: 'amber',
  rembourse: 'amber',
  confirmee: 'blue',
  en_preparation: 'blue',
  en_diagnostic: 'blue',
  en_reparation: 'blue',
  prete: 'orange',
  en_livraison: 'orange',
  devis_envoye: 'orange',
  terminee: 'green',
  paye: 'green',
  payee: 'green',
  repare: 'green',
  reparee: 'green',
  restitue: 'green',
  restituee: 'green',
  annulee: 'red',
  echoue: 'red',
  non_payee: 'red',
}

function StatusBadge({ value, label }) {
  const tone = STATUS_TONE[value] || 'neutral'
  return <span className={`status-badge tone-${tone}`}>{label || value || '—'}</span>
}

function AdminPagination({ meta, page, onChange }) {
  if (!meta || meta.last_page <= 1) return null
  return (
    <div className="admin-pagination">
      <button
        type="button"
        className="btn secondary"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Précédent
      </button>
      <span>Page {meta.current_page || page} sur {meta.last_page}</span>
      <button
        type="button"
        className="btn secondary"
        disabled={page >= meta.last_page}
        onClick={() => onChange(page + 1)}
      >
        Suivant
      </button>
    </div>
  )
}

export function AdminLogin() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  if (api.token()) return <Navigate to="/admin" replace />

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      const result = await api.post('/auth/login', Object.fromEntries(form.entries()))
      localStorage.setItem('admin_token', result.token)
      localStorage.setItem('admin_user', JSON.stringify(result.user))
      navigate('/admin')
    } catch (e) {
      setError(e.errors?.email?.[0] || e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <span className="brand-mark large">A</span>
        <h1>Espace Administration</h1>
        <p>ADAIS&apos;S GSM Communication</p>
        <Field name="email" label="Adresse e-mail" type="email" placeholder="admin@exemple.com" required />
        <label className="field">
          <span>Mot de passe</span>
          <input name="password" type="password" required />
        </label>
        {error && <div className="form-error">{error}</div>}
        <button className="btn primary full" disabled={loading}>
          {loading ? 'Connexion...' : 'Se connecter'}
        </button>
        <Link className="login-back" to="/">
          ← Retour à la boutique publique
        </Link>
      </form>
    </div>
  )
}

export function ProtectedAdmin() {
  if (!api.token()) return <Navigate to="/admin/login" replace />
  return <AdminLayout />
}

function RestockModal({ product, onClose, onRestocked }) {
  const [qty, setQty] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const parsed = Number.parseInt(qty, 10)

  const submit = async (event) => {
    event.preventDefault()
    if (!Number.isFinite(parsed) || parsed < 1) return
    setSaving(true)
    setError('')
    try {
      const updated = await api.post(`/admin/products/${product.id}/restock`, {
        quantity_added: parsed,
        make_available: true,
      })
      onRestocked(updated)
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <span>Approvisionnement stock</span>
            <h2>{product.name}</h2>
            <small className="muted-line">Réf. {product.reference}</small>
          </div>
          <StatusBadge
            value={product.quantity > 0 ? 'terminee' : 'annulee'}
            label={`Actuel : ${product.quantity}`}
          />
        </div>

        {error && <div className="form-error admin-banner-msg">{error}</div>}

        <Field
          label="Quantité à ajouter *"
          type="number"
          inputMode="numeric"
          min="1"
          max="100000"
          placeholder="Saisissez le nombre d'unités (ex. 15)"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          autoFocus
          required
        />

        <div className="restock-summary">
          <div>
            <span>Stock actuel</span>
            <b>{product.quantity}</b>
          </div>
          <div>
            <span>Stock après validation</span>
            <b>
              {Number.isFinite(parsed) && parsed > 0
                ? product.quantity + parsed
                : product.quantity}
            </b>
          </div>
        </div>

        <div className="form-actions">
          <button
            className="btn primary"
            type="submit"
            disabled={saving || !Number.isFinite(parsed) || parsed < 1}
          >
            {saving ? 'Enregistrement...' : 'Valider le stock'}
          </button>
          <button type="button" className="btn secondary" onClick={onClose}>Annuler</button>
        </div>
      </form>
    </div>
  )
}

function formatNotifTime(iso, nowTs) {
  if (!iso) return ''
  const diffMin = Math.max(0, Math.floor((nowTs - new Date(iso).getTime()) / 60000))
  if (diffMin < 1) return "À l'instant"
  if (diffMin < 60) return `Il y a ${diffMin} min`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `Il y a ${diffHours} h`
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function AdminLayout() {
  const [open, setOpen] = useState(false)
  const [dashboardData, setDashboardData] = useState(null)
  const [adminSettings, setAdminSettings] = useState(null)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [notifTab, setNotifTab] = useState('all')
  const [selectedNotifId, setSelectedNotifId] = useState(null)
  const [readIds, setReadIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('adals_read_notif_ids') || '[]') } catch { return [] }
  })
  const [snoozeUntil, setSnoozeUntil] = useState(() => {
    const raw = Number(localStorage.getItem('adals_notif_snooze_until') || 0)
    return Number.isFinite(raw) ? raw : 0
  })
  const [nowTs, setNowTs] = useState(() => Date.now())
  const [notifPermission, setNotifPermission] = useState(() => (
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported'
  ))
  const navigate = useNavigate()
  const closeMenu = () => setOpen(false)

  const refreshDashboard = useCallback(() => {
    api.get('/admin/dashboard').then((data) => {
      setDashboardData(data)
      setNowTs(Date.now())

      const items = data?.notifications || []
      let seen = []
      try { seen = JSON.parse(localStorage.getItem('adals_seen_notif_ids') || '[]') } catch { seen = [] }
      const seenSet = new Set(seen)
      const fresh = items.filter((item) => !seenSet.has(item.id))

      if (fresh.length > 0) {
        // Wake up reminder if any new stock, order, or repair notification arrives
        localStorage.removeItem('adals_notif_snooze_until')
        setSnoozeUntil(0)

        if (seen.length > 0 && typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
          try {
            const first = fresh[0]
            const body = fresh.length === 1
              ? `${first.title} — ${first.summary}`
              : `${fresh.length} nouvelles notifications (commandes, réparations, stock).`
            new window.Notification("ADAIS'S GSM — Notification Admin", { body })
          } catch {
            // Some mobile browsers require ServiceWorkerRegistration.showNotification; ignore safely.
          }
        }
      }

      localStorage.setItem('adals_seen_notif_ids', JSON.stringify(items.map((item) => item.id)))
    }).catch(() => {})
  }, [])

  useEffect(() => {
    refreshDashboard()
    api.get('/admin/settings').then(setAdminSettings).catch(() => {})
    const timer = setInterval(refreshDashboard, 15000)
    return () => clearInterval(timer)
  }, [refreshDashboard])

  const markAsRead = (id) => {
    setReadIds((current) => {
      if (current.includes(id)) return current
      const next = [...current.slice(-150), id]
      localStorage.setItem('adals_read_notif_ids', JSON.stringify(next))
      return next
    })
  }

  const markAllRead = () => {
    const allIds = (dashboardData?.notifications || []).map((item) => item.id)
    localStorage.setItem('adals_read_notif_ids', JSON.stringify(allIds))
    setReadIds(allIds)
  }

  const openNotificationItem = (item) => {
    markAsRead(item.id)
    setSelectedNotifId(item.id)
  }

  const openDrawer = () => {
    setAlertsOpen(true)
    if (!selectedNotifId && notifications.length > 0) {
      setSelectedNotifId(notifications[0].id)
      markAsRead(notifications[0].id)
    }
  }

  const goToProblem = (item) => {
    markAsRead(item.id)
    setAlertsOpen(false)
    navigate(item.link)
  }

  const snoozeReminder = (hours) => {
    const target = Date.now() + hours * 3600 * 1000
    localStorage.setItem('adals_notif_snooze_until', String(target))
    setSnoozeUntil(target)
    setNowTs(Date.now())
    setAlertsOpen(false)
  }

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    try {
      const result = await window.Notification.requestPermission()
      setNotifPermission(result)
    } catch {
      // Ignore permission rejection
    }
  }

  const logout = async () => {
    try { await api.post('/admin/logout') } catch {}
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_user')
    navigate('/admin/login')
  }

  const user = (() => {
    try { return JSON.parse(localStorage.getItem('admin_user') || '{}') } catch { return {} }
  })()

  const notifications = dashboardData?.notifications || []
  const readSet = new Set(readIds)
  const unreadCount = notifications.filter((item) => !readSet.has(item.id)).length
  const badgeCount = unreadCount > 0 ? unreadCount : notifications.length

  const lowStockCount = dashboardData?.low_stock_count || 0
  const pendingOrdersCount = dashboardData?.orders_pending || 0
  const activeRepairsCount = dashboardData?.repairs_in_progress || 0

  const filteredNotifications = notifTab === 'all'
    ? notifications
    : notifications.filter((item) => item.type === notifTab)

  const selectedNotif = filteredNotifications.find((item) => item.id === selectedNotifId) || null
  const showReminderBanner = unreadCount > 0 && nowTs >= snoozeUntil

  const summaryParts = [
    lowStockCount > 0 ? `${lowStockCount} stock < 5` : null,
    pendingOrdersCount > 0 ? `${pendingOrdersCount} commande(s)` : null,
    activeRepairsCount > 0 ? `${activeRepairsCount} réparation(s)` : null,
  ].filter(Boolean)

  const navItems = [
    { to: '/admin', end: true, icon: 'dashboard', label: 'Tableau de bord' },
    { to: '/admin/produits', icon: 'package', label: 'Produits', badge: lowStockCount },
    { to: '/admin/categories', icon: 'tag', label: 'Catégories' },
    { to: '/admin/commandes', icon: 'cart', label: 'Commandes', badge: pendingOrdersCount },
    { to: '/admin/reparations', icon: 'wrench', label: 'Réparations', badge: activeRepairsCount },
    { to: '/admin/fiches-ventes', icon: 'fileText', label: 'Fiches de vente' },
    { to: '/admin/fiches-reparations', icon: 'printer', label: 'Fiches réparation' },
    { to: '/admin/clients', icon: 'users', label: 'Clients' },
    { to: '/admin/parametres', icon: 'settings', label: 'Paramètres' },
  ]

  const initials = (user.name || 'Admin')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const tabs = [
    { key: 'all', label: 'Toutes', count: notifications.length },
    { key: 'stock', label: 'Stock', count: notifications.filter((n) => n.type === 'stock').length },
    { key: 'order', label: 'Commandes', count: notifications.filter((n) => n.type === 'order').length },
    { key: 'repair', label: 'Réparations', count: notifications.filter((n) => n.type === 'repair').length },
    { key: 'other', label: 'Autres', count: notifications.filter((n) => n.type === 'other').length },
  ]

  return (
    <div className="admin-shell">
      {open && <div className="admin-backdrop" onClick={closeMenu} />}
      <aside className={open ? 'admin-sidebar open' : 'admin-sidebar'}>
        <Link className="admin-brand" to="/admin" onClick={closeMenu}>
          <span className="brand-mark">A</span>
          <div>
            <b>ADAIS’S</b>
            <small>Back-office GSM</small>
          </div>
        </Link>

        <nav>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'admin-nav-link active' : 'admin-nav-link')}
              onClick={closeMenu}
            >
              <Icon name={item.icon} size={17} />
              <span>{item.label}</span>
              {item.badge > 0 && <b className="nav-alert-badge">{item.badge}</b>}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <Link className="admin-store-link" to="/" target="_blank" rel="noreferrer">
            <Icon name="external" size={16} />
            <span>Voir le site client</span>
          </Link>
          <button type="button" className="logout" onClick={logout}>
            <Icon name="logout" size={16} />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-top">
          <button type="button" className="admin-menu-btn" onClick={() => setOpen(!open)} aria-label="Menu administration">
            <Icon name="menu" />
          </button>
          <span className="admin-top-label">Administration • ADAIS&apos;S GSM</span>
          <div className="admin-top-actions">
            <button
              type="button"
              className={badgeCount > 0 ? 'admin-bell-btn has-alerts' : 'admin-bell-btn'}
              onClick={openDrawer}
              aria-label={`Notifications (${badgeCount})`}
              title="Centre de notifications"
            >
              <Icon name="bell" size={18} />
              {badgeCount > 0 && <b>{badgeCount}</b>}
            </button>
            <Link className="admin-preview-pill" to="/" target="_blank" rel="noreferrer">
              <Icon name="external" size={14} />
              <span>Boutique</span>
            </Link>
            <div className="admin-user-chip">
              <span className="avatar-badge">{initials}</span>
              <div>
                <b>{user.name || 'Administrateur'}</b>
                {user.email && <small>{user.email}</small>}
              </div>
            </div>
          </div>
        </header>

        <div className="admin-content">
          {showReminderBanner && (
            <div className="notif-slim-strip" role="status">
              <span className="notif-slim-dot" />
              <p>
                <b>{unreadCount} non lue(s)</b>
                {summaryParts.length > 0 && <span> — {summaryParts.join(' · ')}</span>}
              </p>
              <div className="notif-slim-actions">
                <button type="button" className="slim-link primary" onClick={openDrawer}>Consulter</button>
                <button type="button" className="slim-link" onClick={() => snoozeReminder(2)}>Dans 2 h</button>
              </div>
            </div>
          )}

          <Routes>
            <Route index element={<Dashboard data={dashboardData} onStockChange={refreshDashboard} />} />
            <Route path="produits" element={<AdminProducts onStockChange={refreshDashboard} />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="commandes" element={<AdminOrders onOrderChange={refreshDashboard} />} />
            <Route path="reparations" element={<AdminRepairs onRepairChange={refreshDashboard} />} />
            <Route path="fiches-ventes" element={<AdminSalesReport settings={adminSettings} />} />
            <Route path="fiches-reparations" element={<AdminRepairsReport settings={adminSettings} />} />
            <Route path="clients" element={<AdminCustomers />} />
            <Route path="parametres" element={<AdminSettings />} />
          </Routes>
        </div>
      </section>

      {alertsOpen && (
        <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setAlertsOpen(false)}>
          <aside className="notif-drawer" aria-label="Centre de notifications">
            <header className="drawer-head">
              <div className="drawer-title">
                <h2>Notifications</h2>
                {unreadCount > 0 && <span className="drawer-unread-pill">{unreadCount} non lue(s)</span>}
              </div>
              <div className="drawer-head-actions">
                {unreadCount > 0 && (
                  <button type="button" className="drawer-text-btn" onClick={markAllRead}>
                    Tout marquer lu
                  </button>
                )}
                <button type="button" className="modal-close-btn" onClick={() => setAlertsOpen(false)} aria-label="Fermer">
                  <Icon name="close" size={18} />
                </button>
              </div>
            </header>

            <div className="drawer-tabs" role="tablist">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={notifTab === tab.key ? 'drawer-tab active' : 'drawer-tab'}
                  onClick={() => { setNotifTab(tab.key); setSelectedNotifId(null) }}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && <small>{tab.count}</small>}
                </button>
              ))}
            </div>

            {filteredNotifications.length === 0 ? (
              <div className="drawer-empty">
                <Icon name="bell" size={24} />
                <b>Aucune notification</b>
                <span>Tout est à jour dans cette catégorie.</span>
              </div>
            ) : (
              <div className={selectedNotif ? 'drawer-split has-selection' : 'drawer-split'}>
                <div className="drawer-list">
                  {filteredNotifications.map((item) => {
                    const isUnread = !readSet.has(item.id)
                    const isActive = selectedNotif?.id === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`drawer-row${isUnread ? ' unread' : ''}${isActive ? ' active' : ''}`}
                        onClick={() => openNotificationItem(item)}
                      >
                        <div className="drawer-row-top">
                          <span className={`drawer-sev sev-${item.severity}`}>{item.category_label}</span>
                          <small>{formatNotifTime(item.created_at, nowTs)}</small>
                        </div>
                        <strong>{item.title}</strong>
                        <p>{item.summary}</p>
                      </button>
                    )
                  })}
                </div>

                <div className="drawer-reader">
                  {selectedNotif ? (
                    <>
                      <button
                        type="button"
                        className="drawer-mobile-back"
                        onClick={() => setSelectedNotifId(null)}
                      >
                        ← Retour à la liste
                      </button>
                      <div className="reader-meta">
                        <span className={`drawer-sev sev-${selectedNotif.severity}`}>{selectedNotif.category_label}</span>
                        <small>{selectedNotif.created_at ? new Date(selectedNotif.created_at).toLocaleString('fr-FR') : ''}</small>
                      </div>
                      <h3>{selectedNotif.title}</h3>
                      <p className="reader-message">{selectedNotif.message}</p>
                      <div className="reader-actions">
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => goToProblem(selectedNotif)}
                        >
                          <span>{selectedNotif.link_label}</span>
                          <Icon name="arrowRight" size={16} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="reader-placeholder">
                      <Icon name="bell" size={22} />
                      <span>Sélectionnez une notification pour lire le message complet et accéder au problème.</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <footer className="drawer-foot">
              <div className="drawer-foot-left">
                {notifPermission === 'default' && (
                  <button type="button" className="drawer-text-btn" onClick={requestNotifications}>
                    Activer alertes navigateur
                  </button>
                )}
                {notifPermission === 'granted' && (
                  <span className="drawer-foot-status">Alertes navigateur activées</span>
                )}
              </div>
              {notifications.length > 0 && (
                <div className="drawer-foot-right">
                  <span>Rappeler :</span>
                  <button type="button" className="drawer-text-btn" onClick={() => snoozeReminder(2)}>2 h</button>
                  <button type="button" className="drawer-text-btn" onClick={() => snoozeReminder(24)}>Demain</button>
                </div>
              )}
            </footer>
          </aside>
        </div>
      )}
    </div>
  )
}

function Dashboard({ data, onStockChange }) {
  const [restockTarget, setRestockTarget] = useState(null)

  if (!data) return <Loading />

  const cards = [
    { label: 'Produits actifs', value: data.products_total, icon: 'package', tone: 'navy' },
    { label: 'En stock', value: data.products_available, icon: 'check', tone: 'green' },
    { label: 'Ruptures / Indispo.', value: data.products_out_of_stock, icon: 'alert', tone: 'red' },
    { label: 'Stock critique (< 5)', value: data.low_stock_count ?? 0, icon: 'bell', tone: 'orange' },
    { label: 'Total commandes', value: data.orders_total, icon: 'cart', tone: 'blue' },
    { label: 'Commandes en attente', value: data.orders_pending, icon: 'clock', tone: 'orange' },
    { label: 'Commandes terminées', value: data.orders_completed, icon: 'shield', tone: 'green' },
    { label: 'Réparations en cours', value: data.repairs_in_progress, icon: 'wrench', tone: 'navy' },
  ]

  const lowStockProducts = data.low_stock_products || []

  return (
    <>
      <div className="admin-heading">
        <div>
          <span>Vue d’ensemble</span>
          <h1>Tableau de bord</h1>
        </div>
        <div className="admin-quick-links">
          <Link className="btn secondary" to="/admin/produits">Gérer le stock</Link>
          <Link className="btn primary" to="/admin/commandes">Suivre les commandes</Link>
        </div>
      </div>

      <article className="revenue-card">
        <div>
          <span>Chiffre d’affaires (commandes terminées)</span>
          <strong>{formatPrice(data.revenue)}</strong>
        </div>
        <span className="revenue-icon"><Icon name="trending" size={26} /></span>
      </article>

      <div className="metric-grid">
        {cards.map((card) => (
          <article key={card.label} className={`metric metric-tone-${card.tone}`}>
            <div className="metric-top">
              <span>{card.label}</span>
              <span className="metric-icon"><Icon name={card.icon} size={17} /></span>
            </div>
            <strong>{card.value}</strong>
          </article>
        ))}
      </div>

      {lowStockProducts.length > 0 && (
        <section className="dashboard-alert-panel">
          <div className="panel-head">
            <h2>Alertes de stock (&lt; 5 unités)</h2>
            <Link to="/admin/produits?stock=low">Tout voir →</Link>
          </div>
          <div className="table-wrap flat">
            <table>
              <thead>
                <tr><th>Produit</th><th>Référence</th><th>Stock</th><th>Action</th></tr>
              </thead>
              <tbody>
                {lowStockProducts.slice(0, 6).map((item) => (
                  <tr key={item.id}>
                    <td><b>{item.name}</b>{item.brand && <small>{item.brand}</small>}</td>
                    <td>{item.reference}</td>
                    <td>
                      <StatusBadge
                        value={item.quantity === 0 ? 'annulee' : 'en_attente'}
                        label={item.quantity === 0 ? 'Rupture (0)' : `Critique (${item.quantity})`}
                      />
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className={item.quantity === 0 ? 'restock-btn urgent' : 'restock-btn'}
                        onClick={() => setRestockTarget(item)}
                      >
                        <Icon name="plus" size={14} /> Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="admin-panels">
        <section>
          <div className="panel-head">
            <h2>Dernières commandes</h2>
            <Link to="/admin/commandes">Tout voir →</Link>
          </div>
          <div className="table-wrap flat">
            <table>
              <thead>
                <tr><th>Référence</th><th>Client</th><th>Total</th><th>Statut</th></tr>
              </thead>
              <tbody>
                {data.latest_orders.map((order) => (
                  <tr key={order.id}>
                    <td><b>{order.reference}</b></td>
                    <td>{order.customer?.full_name || '—'}</td>
                    <td>{formatPrice(order.total)}</td>
                    <td><StatusBadge value={order.status?.value} label={order.status?.label} /></td>
                  </tr>
                ))}
                {data.latest_orders.length === 0 && (
                  <tr><td colSpan="4" className="empty-cell">Aucune commande récente.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <div className="panel-head">
            <h2>Dernières réparations</h2>
            <Link to="/admin/reparations">Tout voir →</Link>
          </div>
          <div className="table-wrap flat">
            <table>
              <thead>
                <tr><th>Référence</th><th>Appareil</th><th>Client</th><th>Statut</th></tr>
              </thead>
              <tbody>
                {data.latest_repairs.map((repair) => (
                  <tr key={repair.id}>
                    <td><b>{repair.reference}</b></td>
                    <td>{repair.device_brand} {repair.device_model}</td>
                    <td>{repair.customer?.full_name || '—'}</td>
                    <td><StatusBadge value={repair.status?.value} label={repair.status?.label} /></td>
                  </tr>
                ))}
                {data.latest_repairs.length === 0 && (
                  <tr><td colSpan="4" className="empty-cell">Aucune réparation récente.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {restockTarget && (
        <RestockModal
          product={restockTarget}
          onClose={() => setRestockTarget(null)}
          onRestocked={() => {
            setRestockTarget(null)
            onStockChange?.()
          }}
        />
      )}
    </>
  )
}

function AdminProducts({ onStockChange }) {
  const [urlParams, setUrlParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState(null)
  const [categories, setCategories] = useState([])
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [restockTarget, setRestockTarget] = useState(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)
  const [categoryId, setCategoryId] = useState('')
  const stockFilter = urlParams.get('stock') || ''
  const [archived, setArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const setStockFilter = (value) => {
    const next = new URLSearchParams(urlParams)
    if (value) next.set('stock', value)
    else next.delete('stock')
    setUrlParams(next)
  }

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (debouncedSearch) params.set('q', debouncedSearch)
    if (categoryId) params.set('category_id', categoryId)
    if (stockFilter) params.set('stock', stockFilter)
    if (archived) params.set('archived', '1')
    params.set('page', String(page))
    api.get(`/admin/products?${params}`).then((r) => {
      setItems(unwrap(r))
      setMeta(r?.meta || null)
    }).catch(() => {})
  }, [debouncedSearch, categoryId, stockFilter, archived, page])

  useEffect(() => { load() }, [load])
  useEffect(() => { api.get('/admin/categories').then(setCategories).catch(() => {}) }, [])

  const openCreate = () => {
    setFormError('')
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (item) => {
    setFormError('')
    setEditing(item)
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
    setFormError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')
    setSubmitting(true)
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      if (editing) {
        await api.uploadPost(`/admin/products/${editing.id}`, form)
        setSuccess('Produit mis à jour avec succès.')
      } else {
        await api.uploadPost('/admin/products', form)
        setSuccess('Produit ajouté au catalogue.')
      }
      closeForm()
      formElement.reset()
      load()
      onStockChange?.()
    } catch (e) {
      setFormError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    } finally {
      setSubmitting(false)
    }
  }

  const remove = async (item) => {
    if (!window.confirm(`Supprimer ou archiver ${item.name} ?`)) return
    setError('')
    try {
      const res = await api.delete(`/admin/products/${item.id}`)
      if (editing?.id === item.id) setEditing(null)
      setSuccess(res?.message || 'Produit supprimé.')
      load()
      onStockChange?.()
    } catch (e) {
      setError(e.message)
    }
  }

  const removeImage = async (imageId) => {
    setError('')
    try {
      await api.delete(`/admin/product-images/${imageId}`)
      setEditing((curr) => (curr ? { ...curr, images: curr.images.filter((img) => img.id !== imageId) } : null))
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  const openRestock = (item) => {
    setError('')
    setSuccess('')
    setRestockTarget(item)
  }

  const availableCount = items.filter((item) => item.can_order).length
  const lowStockCount = items.filter((item) => item.quantity < 5).length
  const totalCount = meta?.total ?? items.length

  return (
    <>
      <div className="admin-heading">
        <div>
          <span>Catalogue</span>
          <h1>Produits</h1>
        </div>
        <button type="button" className="btn primary" onClick={openCreate}>
          <Icon name="plus" size={17} />
          <span>Ajouter un produit</span>
        </button>
      </div>

      <div className="products-kpi-bar">
        <button
          type="button"
          className={!stockFilter && !archived ? 'kpi-pill active' : 'kpi-pill'}
          onClick={() => { setStockFilter(''); setArchived(false); setPage(1) }}
        >
          <span>Catalogue actif</span>
          <strong>{totalCount} produit(s)</strong>
        </button>
        <div className="kpi-pill static">
          <span>Disponibles (page)</span>
          <strong className="tone-green-txt">{availableCount}</strong>
        </div>
        <button
          type="button"
          className={stockFilter === 'low' ? 'kpi-pill active warn' : 'kpi-pill warn'}
          onClick={() => { setStockFilter(stockFilter === 'low' ? '' : 'low'); setArchived(false); setPage(1) }}
        >
          <span>Stock critique (&lt; 5) (page)</span>
          <strong>{lowStockCount}</strong>
        </button>
      </div>

      {success && <div className="form-success admin-banner-msg">{success}</div>}
      {error && <div className="form-error admin-banner-msg">{error}</div>}

      <section className="admin-list">
        <div className="admin-toolbar wrap">
          <label className="search-box">
            <Icon name="search" size={17} />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Rechercher par nom, marque ou référence..."
            />
          </label>
          <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1) }}>
            <option value="">Toutes catégories</option>
            {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
          </select>
          <select value={stockFilter} onChange={(e) => { setStockFilter(e.target.value); setPage(1) }}>
            <option value="">Tout le stock</option>
            <option value="low">Stock critique (&lt; 5)</option>
            <option value="rupture">En rupture (0)</option>
          </select>
          <label className="toolbar-check">
            <input
              type="checkbox"
              checked={archived}
              onChange={(e) => { setArchived(e.target.checked); setPage(1) }}
            />
            <span>Archivés</span>
          </label>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Produit</th><th>Catégorie</th><th>Prix</th><th>État du stock</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const thumb = mediaUrl(item.images?.find((img) => img.is_primary)?.url || item.images?.[0]?.url)
                const stockTone = item.quantity === 0 || !item.is_available
                  ? 'annulee'
                  : item.quantity < 5
                    ? 'en_attente'
                    : 'terminee'
                const stockLabel = item.quantity === 0
                  ? 'Rupture (0)'
                  : !item.is_available
                    ? `Masqué (${item.quantity})`
                    : item.quantity < 5
                      ? `Stock critique (${item.quantity})`
                      : `En stock (${item.quantity})`

                return (
                  <tr key={item.id}>
                    <td>
                      <div className="table-product">
                        <span className="table-thumb large">
                          {thumb ? <img src={thumb} alt="" loading="lazy" decoding="async" /> : <b>{item.brand?.slice(0, 2) || 'AG'}</b>}
                        </span>
                        <div>
                          <div className="table-product-title">
                            <b>{item.name}</b>
                            {item.is_featured && <span className="featured-tag">Populaire</span>}
                          </div>
                          <small>{item.brand ? `${item.brand} • ` : ''}{item.reference}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="cat-pill">{item.category?.name || '—'}</span>
                    </td>
                    <td><b>{formatPrice(item.price)}</b></td>
                    <td>
                      <StatusBadge value={stockTone} label={stockLabel} />
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className={item.quantity === 0 ? 'restock-btn urgent' : 'restock-btn'}
                        onClick={() => openRestock(item)}
                      >
                        <Icon name="plus" size={14} /> Stock
                      </button>
                      <button type="button" onClick={() => openEdit(item)}>
                        <Icon name="edit" size={14} /> Modifier
                      </button>
                      <button type="button" className="danger" onClick={() => remove(item)}>Supprimer</button>
                    </td>
                  </tr>
                )
              })}
              {items.length === 0 && (
                <tr><td colSpan="5" className="empty-cell">Aucun produit trouvé pour ces critères.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination meta={meta} page={page} onChange={setPage} />
      </section>

      {formOpen && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeForm()}>
          <form key={editing?.id || 'new'} className="modal modal-wide" onSubmit={submit}>
            <div className="modal-head">
              <div>
                <span>{editing ? 'Modification produit' : 'Nouveau produit'}</span>
                <h2>{editing ? editing.name : 'Ajouter un produit au catalogue'}</h2>
              </div>
              <button type="button" className="modal-close-btn" onClick={closeForm} aria-label="Fermer">
                <Icon name="close" size={18} />
              </button>
            </div>

            {formError && <div className="form-error admin-banner-msg">{formError}</div>}

            <div className="form-grid">
              <Select
                name="category_id"
                label="Catégorie *"
                options={categories.map((item) => ({ value: String(item.id), label: item.name }))}
                defaultValue={editing ? String(editing.category?.id || '') : ''}
                required
              />
              <Field name="name" label="Nom du produit *" defaultValue={editing?.name || ''} required />
              <Field name="reference" label="Référence" placeholder="Générée automatiquement si vide" defaultValue={editing?.reference || ''} />
              <Field name="brand" label="Marque" placeholder="Ex. Samsung, iPhone..." defaultValue={editing?.brand || ''} />
              <Field name="price" label="Prix (FCFA) *" type="number" min="0" defaultValue={editing?.price ?? ''} required />
              <Field name="quantity" label="Quantité en stock *" type="number" min="0" defaultValue={editing?.quantity ?? 0} required />

              <label className="field full">
                <span>Description</span>
                <textarea name="description" rows="3" defaultValue={editing?.description || ''} placeholder="Caractéristiques, compatibilité, état..." />
              </label>

              <label className="field full">
                <span>{editing ? 'Ajouter des photos' : 'Photos du produit'}</span>
                <input name="images[]" type="file" multiple accept="image/jpeg,image/png,image/webp" />
              </label>

              {editing?.images?.length > 0 && (
                <div className="field full">
                  <span>Photos actuelles</span>
                  <div className="admin-image-grid">
                    {editing.images.map((img) => (
                      <div key={img.id} className="admin-thumb-box">
                        <img src={mediaUrl(img.url)} alt="" loading="lazy" decoding="async" />
                        <button
                          type="button"
                          className="thumb-del"
                          title="Supprimer cette image"
                          onClick={() => removeImage(img.id)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <label className="check field">
                <input name="is_available" type="checkbox" defaultChecked={editing ? editing.is_available : true} value="1" />
                <span>Disponible en boutique</span>
              </label>
              <label className="check field">
                <input name="is_featured" type="checkbox" defaultChecked={editing?.is_featured || false} value="1" />
                <span>Mettre en avant (Populaire)</span>
              </label>
              {editing && (
                <label className="check field full">
                  <input name="is_archived" type="checkbox" defaultChecked={editing.is_archived} value="1" />
                  <span>Archiver ce produit</span>
                </label>
              )}
            </div>

            <div className="form-actions">
              <button className="btn primary" type="submit" disabled={submitting}>
                {submitting ? 'Enregistrement...' : (editing ? 'Enregistrer les modifications' : 'Ajouter le produit')}
              </button>
              <button className="btn secondary" type="button" onClick={closeForm}>Annuler</button>
            </div>
          </form>
        </div>
      )}

      {restockTarget && (
        <RestockModal
          product={restockTarget}
          onClose={() => setRestockTarget(null)}
          onRestocked={(updated) => {
            setSuccess(`Stock mis à jour pour ${updated.name} (${updated.quantity} en stock).`)
            if (editing?.id === updated.id) setEditing(updated)
            setRestockTarget(null)
            load()
            onStockChange?.()
          }}
        />
      )}
    </>
  )
}

function AdminCategories() {
  const [items, setItems] = useState([])
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = useCallback(() => {
    api.get('/admin/categories').then(setItems).catch(() => {})
  }, [])

  useEffect(() => { load() }, [load])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    const form = new FormData(event.currentTarget)
    const payload = {
      ...Object.fromEntries(form.entries()),
      is_active: form.has('is_active'),
      sort_order: Number(form.get('sort_order') || 0),
    }
    try {
      if (editing) {
        await api.put(`/admin/categories/${editing.id}`, payload)
        setSuccess('Catégorie mise à jour.')
      } else {
        await api.post('/admin/categories', payload)
        setSuccess('Catégorie créée.')
      }
      setEditing(null)
      event.currentTarget.reset()
      load()
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    }
  }

  const remove = async (item) => {
    if (!window.confirm(`Supprimer ${item.name} ?`)) return
    setError('')
    try {
      await api.delete(`/admin/categories/${item.id}`)
      if (editing?.id === item.id) setEditing(null)
      setSuccess('Catégorie supprimée.')
      load()
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    }
  }

  return (
    <>
      <div className="admin-heading">
        <div>
          <span>Organisation</span>
          <h1>Catégories</h1>
        </div>
      </div>

      {success && <div className="form-success admin-banner-msg">{success}</div>}
      {error && <div className="form-error admin-banner-msg">{error}</div>}

      <div className="admin-crud">
        <form key={editing?.id || 'new'} className="form-card compact" onSubmit={submit}>
          <h2>{editing ? `Modifier : ${editing.name}` : 'Nouvelle catégorie'}</h2>
          <Field name="name" label="Nom *" defaultValue={editing?.name || ''} required />
          <label className="field">
            <span>Description</span>
            <textarea name="description" rows="3" defaultValue={editing?.description || ''} />
          </label>
          <Field name="sort_order" label="Ordre d'affichage" type="number" min="0" defaultValue={editing?.sort_order ?? 0} />
          <label className="check field">
            <input name="is_active" type="checkbox" defaultChecked={editing ? editing.is_active : true} value="1" />
            <span>Catégorie active sur le site</span>
          </label>
          <div className="form-actions">
            <button className="btn primary" type="submit">{editing ? 'Enregistrer' : 'Ajouter'}</button>
            {editing && <button className="btn secondary" type="button" onClick={() => setEditing(null)}>Annuler</button>}
          </div>
        </form>

        <section className="admin-list">
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Catégorie</th><th>Ordre</th><th>Produits</th><th>Statut</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <b>{item.name}</b>
                      {item.description && <small>{item.description}</small>}
                    </td>
                    <td>{item.sort_order}</td>
                    <td>{item.products_count || 0}</td>
                    <td>
                      <StatusBadge
                        value={item.is_active ? 'terminee' : 'annulee'}
                        label={item.is_active ? 'Active' : 'Masquée'}
                      />
                    </td>
                    <td className="row-actions">
                      <button type="button" onClick={() => setEditing(item)}>Modifier</button>
                      <button type="button" className="danger" onClick={() => remove(item)}>Supprimer</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}

function AdminOrders({ onOrderChange }) {
  const [urlParams, setUrlParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [metaData, setMetaData] = useState(null)
  const [pagination, setPagination] = useState(null)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [orderSaved, setOrderSaved] = useState(false)
  const [error, setError] = useState('')
  const openParam = urlParams.get('open')

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (debouncedSearch) params.set('q', debouncedSearch)
    params.set('page', String(page))
    api.get(`/admin/orders?${params}`).then((r) => {
      setItems(unwrap(r))
      setPagination(r?.meta || null)
    }).catch(() => {})
  }, [status, debouncedSearch, page])

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000)
    return () => clearInterval(timer)
  }, [load])
  useEffect(() => { api.get('/meta').then(setMetaData).catch(() => {}) }, [])

  useEffect(() => {
    if (!openParam) return
    api.get(`/admin/orders/${openParam}`).then((full) => {
      setSelected(full)
    }).catch(() => {})
    const next = new URLSearchParams(urlParams)
    next.delete('open')
    setUrlParams(next, { replace: true })
  }, [openParam, urlParams, setUrlParams])

  const openDetail = async (id) => {
    setError('')
    setOrderSaved(false)
    try {
      const full = await api.get(`/admin/orders/${id}`)
      setSelected(full)
    } catch (e) {
      setError(e.message)
    }
  }

  const quickUpdate = async (order, statusValue) => {
    setError('')
    try {
      await api.patch(`/admin/orders/${order.id}`, { status: statusValue })
      load()
      onOrderChange?.()
    } catch (e) {
      setError(e.message)
    }
  }

  const saveOrderModal = async (event) => {
    event.preventDefault()
    setError('')
    setOrderSaved(false)
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      const updated = await api.patch(`/admin/orders/${selected.id}`, payload)
      setSelected(updated)
      setOrderSaved(true)
      load()
      onOrderChange?.()
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    }
  }

  const pendingCount = items.filter((item) => item.status?.value === 'en_attente').length
  const completedCount = items.filter((item) => item.status?.value === 'terminee').length
  const pageTotal = items.filter((item) => item.status?.value !== 'annulee').reduce((sum, item) => sum + (item.total || 0), 0)

  return (
    <>
      <div className="admin-heading no-print">
        <div>
          <span>Ventes</span>
          <h1>Commandes</h1>
        </div>
        <div className="admin-quick-links">
          <button type="button" className="btn secondary" onClick={load}>Actualiser</button>
          <Link className="btn primary" to="/admin/fiches-ventes">
            <Icon name="fileText" size={16} />
            <span>Fiche de vente</span>
          </Link>
        </div>
      </div>

      <div className="products-kpi-bar no-print">
        <button
          type="button"
          className={!status ? 'kpi-pill active' : 'kpi-pill'}
          onClick={() => { setStatus(''); setPage(1) }}
        >
          <span>Total commandes</span>
          <strong>{pagination?.total ?? items.length}</strong>
        </button>
        <button
          type="button"
          className={status === 'en_attente' ? 'kpi-pill active warn' : 'kpi-pill warn'}
          onClick={() => { setStatus(status === 'en_attente' ? '' : 'en_attente'); setPage(1) }}
        >
          <span>En attente (page)</span>
          <strong>{pendingCount}</strong>
        </button>
        <div className="kpi-pill static">
          <span>Volume affiché ({completedCount} terminée(s))</span>
          <strong className="tone-green-txt">{formatPrice(pageTotal)}</strong>
        </div>
      </div>

      <div className="admin-toolbar">
        <label className="search-box">
          <Icon name="search" size={18} />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Référence, nom ou téléphone..."
          />
        </label>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
          <option value="">Tous les statuts</option>
          {(metaData?.order_statuses || []).map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </div>

      {error && <div className="form-error admin-banner-msg">{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Référence</th><th>Client</th><th>Produits commandés</th><th>Total</th><th>Paiement</th><th>Statut</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const firstLine = item.items?.[0]
              const extraLines = Math.max(0, (item.items?.length || 0) - 1)
              return (
                <tr key={item.id}>
                  <td>
                    <b>{item.reference}</b>
                    <small>{new Date(item.created_at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</small>
                  </td>
                  <td>
                    <b>{item.customer?.full_name}</b>
                    <small>{item.customer?.phone}</small>
                  </td>
                  <td>
                    {firstLine ? (
                      <>
                        <b>{firstLine.name}{firstLine.brand ? ` — ${firstLine.brand}` : ''} × {firstLine.quantity}</b>
                        {extraLines > 0 && <small>+ {extraLines} autre(s) produit(s)</small>}
                      </>
                    ) : '—'}
                  </td>
                  <td><b>{formatPrice(item.total)}</b></td>
                  <td>
                    <StatusBadge value={item.payment_status?.value} label={item.payment_status?.label} />
                    <small>{item.fulfillment_method?.label}</small>
                  </td>
                  <td><StatusBadge value={item.status?.value} label={item.status?.label} /></td>
                  <td className="row-actions">
                    <button type="button" onClick={() => openDetail(item.id)}>
                      <Icon name="eye" size={14} /> Détails
                    </button>
                    <select value={item.status.value} onChange={(e) => quickUpdate(item, e.target.value)}>
                      {(metaData?.order_statuses || []).map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              )
            })}
            {items.length === 0 && (
              <tr><td colSpan="7" className="empty-cell">Aucune commande enregistrée.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination meta={pagination} page={page} onChange={setPage} />

      {selected && (
        <div className="modal-backdrop print-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}>
          <div className="modal order-detail-modal">
            <div className="modal-head">
              <div>
                <span>Fiche commande détaillée</span>
                <h2>{selected.reference}</h2>
                <small className="muted-line">
                  Passée le {new Date(selected.created_at).toLocaleString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </small>
              </div>
              <div className="order-head-badges">
                <StatusBadge value={selected.status?.value} label={selected.status?.label} />
                <StatusBadge value={selected.payment_status?.value} label={selected.payment_status?.label} />
                <button type="button" className="btn secondary no-print print-mini-btn" onClick={() => window.print()}>
                  <Icon name="printer" size={14} /> Imprimer
                </button>
                <button type="button" className="modal-close-btn no-print" onClick={() => setSelected(null)} aria-label="Fermer">
                  <Icon name="close" size={18} />
                </button>
              </div>
            </div>

            <div className="order-info-cards">
              <div className="order-info-box">
                <small>Client</small>
                <b>{selected.customer?.full_name || '—'}</b>
                <span>Tél. : {selected.customer?.phone || '—'}</span>
                <span>E-mail : {selected.customer?.email || 'Non renseigné'}</span>
                {selected.customer?.phone && (
                  <div className="order-contact-links">
                    <a href={`tel:+229${normalizePhone(selected.customer.phone)}`}>
                      <Icon name="phone" size={13} /> Appeler
                    </a>
                    <a
                      href={`https://wa.me/229${normalizePhone(selected.customer.phone)}?text=${encodeURIComponent(`Bonjour ${selected.customer.first_name || ''}, concernant votre commande ${selected.reference}...`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Icon name="whatsapp" size={13} /> WhatsApp
                    </a>
                  </div>
                )}
              </div>

              <div className="order-info-box">
                <small>Mode de réception &amp; adresse</small>
                <b>{selected.fulfillment_method?.label}</b>
                {selected.address?.line ? (
                  <>
                    <span>Adresse : {selected.address.line}</span>
                    <span>Ville / Commune : {selected.address.city || 'Non précisée'}</span>
                  </>
                ) : (
                  <span>Retrait direct en boutique</span>
                )}
              </div>

              <div className="order-info-box">
                <small>Paiement &amp; synthèse</small>
                <b>{selected.payment_method?.label}</b>
                <span>Statut paiement : {selected.payment_status?.label}</span>
                <span>
                  Volume : {(selected.items || []).reduce((sum, l) => sum + (l.quantity || 0), 0)} unité(s) sur {selected.items?.length || 0} ligne(s)
                </span>
              </div>
            </div>

            {selected.comment && (
              <div className="order-comment-box">
                <small>Note / instruction du client</small>
                <p>{selected.comment}</p>
              </div>
            )}

            <div className="order-section-head">
              <h3>Produits commandés ({selected.items?.length || 0})</h3>
              <span>Détail ligne par ligne</span>
            </div>

            <div className="table-wrap flat order-items-table">
              <table>
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Référence</th>
                    <th>Prix unitaire</th>
                    <th>Qté</th>
                    <th>Total ligne</th>
                  </tr>
                </thead>
                <tbody>
                  {(selected.items || []).map((line) => {
                    const thumb = mediaUrl(line.image_url)
                    return (
                      <tr key={line.id}>
                        <td>
                          <div className="table-product">
                            <span className="table-thumb">
                              {thumb ? <img src={thumb} alt="" loading="lazy" decoding="async" /> : <b>{(line.brand || line.name || 'AG').slice(0, 2).toUpperCase()}</b>}
                            </span>
                            <div>
                              <b>{line.name}</b>
                              <small>
                                {[line.brand, line.category].filter(Boolean).join(' • ') || 'Article boutique'}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td><span className="mono-ref">{line.reference}</span></td>
                        <td>{formatPrice(line.unit_price)}</td>
                        <td><b>× {line.quantity}</b></td>
                        <td><b>{formatPrice(line.line_total)}</b></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="order-totals-box">
              <div>
                <span>Sous-total articles</span>
                <b>{formatPrice(selected.subtotal)}</b>
              </div>
              <div>
                <span>Frais de livraison</span>
                <b>{selected.delivery_fee > 0 ? formatPrice(selected.delivery_fee) : 'Gratuit (0 FCFA)'}</b>
              </div>
              <div className="grand-total">
                <span>Total de la commande</span>
                <strong>{formatPrice(selected.total)}</strong>
              </div>
            </div>

            <form key={selected.id} className="modal-update-form no-print" onSubmit={saveOrderModal}>
              <h3>Mettre à jour la commande</h3>
              {orderSaved && <div className="form-success admin-banner-msg">Commande mise à jour.</div>}
              <div className="form-grid">
                <Select
                  name="status"
                  label="Statut commande"
                  defaultValue={selected.status?.value}
                  options={metaData?.order_statuses || []}
                  required
                />
                <Select
                  name="payment_status"
                  label="Statut paiement"
                  defaultValue={selected.payment_status?.value}
                  options={metaData?.payment_statuses || []}
                />
                <label className="field full">
                  <span>Note d&apos;historique (optionnelle)</span>
                  <input name="note" placeholder="Ex. Confirmée par appel, remise au livreur..." />
                </label>
              </div>
              <div className="form-actions">
                <button className="btn primary" type="submit">Enregistrer la mise à jour</button>
                <button type="button" className="btn secondary" onClick={() => setSelected(null)}>Fermer</button>
              </div>
            </form>

            {selected.histories?.length > 0 && (
              <div className="modal-history">
                <h3>Historique de suivi</h3>
                <div className="timeline">
                  {selected.histories.map((h) => (
                    <div className="timeline-item" key={h.id}>
                      <i />
                      <span>
                        <b>{h.status?.label}</b>
                        <small>
                          {h.note ? `${h.note} • ` : ''}
                          {h.user ? `Par ${h.user} • ` : ''}
                          {new Date(h.created_at).toLocaleString('fr-FR')}
                        </small>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function AdminRepairs({ onRepairChange }) {
  const [urlParams, setUrlParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [metaData, setMetaData] = useState(null)
  const [pagination, setPagination] = useState(null)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)
  const [page, setPage] = useState(1)
  const [quoteTarget, setQuoteTarget] = useState(null)
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')
  const openParam = urlParams.get('open')

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (debouncedSearch) params.set('q', debouncedSearch)
    params.set('page', String(page))
    api.get(`/admin/repairs?${params}`).then((r) => {
      setItems(unwrap(r))
      setPagination(r?.meta || null)
    }).catch(() => {})
  }, [status, debouncedSearch, page])

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000)
    return () => clearInterval(timer)
  }, [load])
  useEffect(() => { api.get('/meta').then(setMetaData).catch(() => {}) }, [])

  useEffect(() => {
    if (!openParam) return
    api.get(`/admin/repairs/${openParam}`).then((full) => {
      setDetail(full)
    }).catch(() => {})
    const next = new URLSearchParams(urlParams)
    next.delete('open')
    setUrlParams(next, { replace: true })
  }, [openParam, urlParams, setUrlParams])

  const [repairSaved, setRepairSaved] = useState(false)

  const openDetail = async (id) => {
    setError('')
    setRepairSaved(false)
    try {
      const full = await api.get(`/admin/repairs/${id}`)
      setDetail(full)
    } catch (e) {
      setError(e.message)
    }
  }

  const submitQuote = async (event) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      await api.post(`/admin/repairs/${quoteTarget.id}/quote`, Object.fromEntries(form.entries()))
      setQuoteTarget(null)
      load()
      onRepairChange?.()
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    }
  }

  const approve = async (item) => {
    setError('')
    try {
      await api.post(`/admin/repairs/${item.id}/approval`)
      load()
      onRepairChange?.()
      if (detail?.id === item.id) openDetail(item.id)
    } catch (e) {
      setError(e.message)
    }
  }

  const updateStatus = async (item, nextStatus) => {
    setError('')
    try {
      await api.patch(`/admin/repairs/${item.id}`, { status: nextStatus })
      load()
      onRepairChange?.()
    } catch (e) {
      setError(e.message)
    }
  }

  const saveDetailStatus = async (event) => {
    event.preventDefault()
    setError('')
    setRepairSaved(false)
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    const payload = { status: form.status }
    if (form.note) payload.note = form.note
    if (form.cost !== '') payload.cost = Number(form.cost)
    try {
      const updated = await api.patch(`/admin/repairs/${detail.id}`, payload)
      setDetail(updated)
      setRepairSaved(true)
      load()
      onRepairChange?.()
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    }
  }

  const pendingRepairs = items.filter((r) => !['reparee', 'restituee', 'refusee', 'annulee'].includes(r.status?.value)).length
  const completedRepairs = items.filter((r) => ['reparee', 'restituee'].includes(r.status?.value)).length
  const repairsPageSum = items.filter((r) => !['refusee', 'annulee'].includes(r.status?.value)).reduce((sum, r) => sum + (r.cost ?? r.quote_amount ?? 0), 0)

  return (
    <>
      <div className="admin-heading no-print">
        <div>
          <span>Atelier</span>
          <h1>Réparations</h1>
        </div>
        <div className="admin-quick-links">
          <button type="button" className="btn secondary" onClick={load}>Actualiser</button>
          <Link className="btn primary" to="/admin/fiches-reparations">
            <Icon name="printer" size={16} />
            <span>Fiche réparation</span>
          </Link>
        </div>
      </div>

      <div className="products-kpi-bar no-print">
        <button
          type="button"
          className={!status ? 'kpi-pill active' : 'kpi-pill'}
          onClick={() => { setStatus(''); setPage(1) }}
        >
          <span>Total dossiers</span>
          <strong>{pagination?.total ?? items.length}</strong>
        </button>
        <div className="kpi-pill static">
          <span>En cours / terminés (page)</span>
          <strong>{pendingRepairs} actifs · {completedRepairs} terminés</strong>
        </div>
        <div className="kpi-pill static">
          <span>Montant estimé / facturé (page)</span>
          <strong className="tone-green-txt">{formatPrice(repairsPageSum)}</strong>
        </div>
      </div>

      <div className="admin-toolbar">
        <label className="search-box">
          <Icon name="search" size={18} />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Référence, appareil ou client..."
          />
        </label>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
          <option value="">Tous les statuts</option>
          {(metaData?.repair_statuses || []).map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </div>

      {error && <div className="form-error admin-banner-msg">{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Référence</th><th>Appareil</th><th>Panne</th><th>Devis / Coût</th><th>Statut</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <b>{item.reference}</b>
                  <small>{item.customer?.full_name} • {item.customer?.phone}</small>
                </td>
                <td>
                  {item.device_brand} {item.device_model}
                  <small>{item.device_type?.label}</small>
                </td>
                <td>{item.fault_type?.label}</td>
                <td>{item.quote_amount != null ? formatPrice(item.quote_amount) : '—'}</td>
                <td><StatusBadge value={item.status?.value} label={item.status?.label} /></td>
                <td className="row-actions">
                  <button type="button" onClick={() => openDetail(item.id)}>Détails</button>
                  <button type="button" onClick={() => setQuoteTarget(item)}>Devis</button>
                  <button type="button" onClick={() => approve(item)}>Accord</button>
                  <select value={item.status.value} onChange={(e) => updateStatus(item, e.target.value)}>
                    {(metaData?.repair_statuses || []).map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan="6" className="empty-cell">Aucune demande de réparation trouvée.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination meta={pagination} page={page} onChange={setPage} />

      {quoteTarget && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setQuoteTarget(null)}>
          <form key={quoteTarget.id} className="modal" onSubmit={submitQuote}>
            <div className="modal-head">
              <div>
                <span>Devis atelier</span>
                <h2>{quoteTarget.device_brand} {quoteTarget.device_model}</h2>
              </div>
            </div>
            <label className="field">
              <span>Diagnostic *</span>
              <textarea name="diagnosis" rows="4" defaultValue={quoteTarget.diagnosis || ''} required />
            </label>
            <Field name="amount" label="Montant du devis (FCFA) *" type="number" min="0" defaultValue={quoteTarget.quote_amount ?? 0} required />
            <label className="field">
              <span>Notes techniques</span>
              <textarea name="notes" rows="3" defaultValue={quoteTarget.quote_notes || ''} />
            </label>
            <div className="form-actions">
              <button className="btn primary">Enregistrer le devis</button>
              <button type="button" className="btn secondary" onClick={() => setQuoteTarget(null)}>Annuler</button>
            </div>
          </form>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop print-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setDetail(null)}>
          <div className="modal order-detail-modal">
            <div className="modal-head">
              <div>
                <span>Fiche atelier détaillée</span>
                <h2>{detail.reference} — {detail.device_brand} {detail.device_model}</h2>
                <small className="muted-line">
                  Déposée le {new Date(detail.created_at).toLocaleString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </small>
              </div>
              <div className="order-head-badges">
                <StatusBadge value={detail.status?.value} label={detail.status?.label} />
                <button type="button" className="btn secondary no-print print-mini-btn" onClick={() => window.print()}>
                  <Icon name="printer" size={14} /> Imprimer
                </button>
                <button type="button" className="modal-close-btn no-print" onClick={() => setDetail(null)} aria-label="Fermer">
                  <Icon name="close" size={18} />
                </button>
              </div>
            </div>

            <div className="order-info-cards">
              <div className="order-info-box">
                <small>Client</small>
                <b>{detail.customer?.full_name || '—'}</b>
                <span>Tél. : {detail.customer?.phone || '—'}</span>
                <span>Contact préféré : {detail.preferred_contact?.label || '—'}</span>
                {detail.customer?.phone && (
                  <div className="order-contact-links">
                    <a href={`tel:+229${normalizePhone(detail.customer.phone)}`}>
                      <Icon name="phone" size={13} /> Appeler
                    </a>
                    <a
                      href={`https://wa.me/229${normalizePhone(detail.customer.phone)}?text=${encodeURIComponent(`Bonjour ${detail.customer.first_name || ''}, concernant votre réparation ${detail.reference} (${detail.device_brand} ${detail.device_model})...`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Icon name="whatsapp" size={13} /> WhatsApp
                    </a>
                  </div>
                )}
              </div>

              <div className="order-info-box">
                <small>Appareil &amp; Panne</small>
                <b>{detail.device_brand} {detail.device_model}</b>
                <span>Type : {detail.device_type?.label}</span>
                <span>Panne : {detail.fault_type?.label}</span>
              </div>

              <div className="order-info-box">
                <small>Devis &amp; Facturation</small>
                <b>{detail.cost != null ? formatPrice(detail.cost) : (detail.quote_amount != null ? formatPrice(detail.quote_amount) : 'En attente de devis')}</b>
                <span>Devis : {detail.quote_amount != null ? formatPrice(detail.quote_amount) : 'Non établi'}</span>
                <span>Accord client : {detail.customer_approved_at ? new Date(detail.customer_approved_at).toLocaleDateString('fr-FR') : 'En attente'}</span>
              </div>
            </div>

            <div className="order-comment-box">
              <small>Description de la panne</small>
              <p>{detail.description}</p>
            </div>

            {detail.diagnosis && (
              <div className="order-info-box" style={{ marginBottom: 14 }}>
                <small>Diagnostic atelier</small>
                <b>{detail.diagnosis}</b>
                {detail.quote_notes && <span>Notes : {detail.quote_notes}</span>}
              </div>
            )}

            {detail.photo_url && (
              <div className="repair-photo-box">
                <small>Photo jointe par le client</small>
                <img src={mediaUrl(detail.photo_url)} alt="Photo panne client" loading="lazy" decoding="async" />
              </div>
            )}

            <form key={detail.id} className="modal-update-form no-print" onSubmit={saveDetailStatus}>
              <h3>Suivi &amp; coût final</h3>
              {repairSaved && <div className="form-success admin-banner-msg">Réparation mise à jour.</div>}
              <div className="form-grid">
                <Select
                  name="status"
                  label="Statut"
                  defaultValue={detail.status?.value}
                  options={metaData?.repair_statuses || []}
                  required
                />
                <Field name="cost" label="Coût final (FCFA)" type="number" min="0" defaultValue={detail.cost ?? ''} />
                <label className="field full">
                  <span>Note d&apos;avancement</span>
                  <input name="note" placeholder="Ex. Pièce remplacée, tests OK..." />
                </label>
              </div>
              <div className="form-actions">
                <button className="btn primary" type="submit">Mettre à jour</button>
                <button type="button" className="btn secondary" onClick={() => setDetail(null)}>Fermer</button>
              </div>
            </form>

            {detail.histories?.length > 0 && (
              <div className="modal-history">
                <h3>Historique atelier</h3>
                <div className="timeline">
                  {detail.histories.map((h) => (
                    <div className="timeline-item" key={h.id}>
                      <i />
                      <span>
                        <b>{h.status?.label}</b>
                        <small>{h.note ? `${h.note} • ` : ''}{h.user ? `Par ${h.user} • ` : ''}{new Date(h.created_at).toLocaleString('fr-FR')}</small>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function AdminCustomers() {
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (debouncedSearch) params.set('q', debouncedSearch)
    params.set('page', String(page))
    api.get(`/admin/customers?${params}`).then((r) => {
      setItems(unwrap(r))
      setPagination(r?.meta || null)
    }).catch(() => {})
  }, [debouncedSearch, page])

  useEffect(() => { load() }, [load])

  const openCustomer = async (id) => {
    setError('')
    try {
      const full = await api.get(`/admin/customers/${id}`)
      setSelected(full)
    } catch (e) {
      setError(e.message)
    }
  }

  const totalSpent = (selected?.orders || []).reduce((sum, order) => sum + (order.total || 0), 0)

  return (
    <>
      <div className="admin-heading">
        <div>
          <span>Relation client</span>
          <h1>Clients</h1>
        </div>
      </div>

      <div className="admin-toolbar">
        <label className="search-box">
          <Icon name="search" size={18} />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Nom, téléphone ou e-mail..."
          />
        </label>
      </div>

      {error && <div className="form-error admin-banner-msg">{error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Client</th><th>Téléphone</th><th>E-mail</th><th>Commandes</th><th>Réparations</th><th>Action</th></tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><b>{item.full_name}</b></td>
                <td>{item.phone}</td>
                <td>{item.email || '—'}</td>
                <td><StatusBadge value="blue" label={`${item.orders_count || 0} cmd`} /></td>
                <td><StatusBadge value="orange" label={`${item.repairs_count || 0} rép`} /></td>
                <td className="row-actions">
                  <button type="button" onClick={() => openCustomer(item.id)}>
                    <Icon name="eye" size={14} /> Voir fiche
                  </button>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan="6" className="empty-cell">Aucun client trouvé.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination meta={pagination} page={page} onChange={setPage} />

      {selected && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}>
          <div className="modal modal-wide">
            <div className="modal-head">
              <div>
                <span>Fiche client</span>
                <h2>{selected.full_name}</h2>
              </div>
              <button type="button" className="btn secondary" onClick={() => setSelected(null)}>Fermer</button>
            </div>

            <div className="modal-info-grid">
              <div>
                <small>Coordonnées</small>
                <b>{selected.phone}</b>
                <span>{selected.email || 'Aucun e-mail renseigné'}</span>
              </div>
              <div>
                <small>Activité globale</small>
                <b>{formatPrice(totalSpent)} cumulé</b>
                <span>{selected.orders_count || 0} commande(s) • {selected.repairs_count || 0} réparation(s)</span>
              </div>
            </div>

            <h3>Commandes ({selected.orders?.length || 0})</h3>
            {selected.orders?.length ? (
              <div className="tracked-items">
                {selected.orders.map((order) => (
                  <div key={order.id}>
                    <span>
                      <b>{order.reference}</b> — {new Date(order.created_at).toLocaleDateString('fr-FR')}
                    </span>
                    <span className="inline-meta">
                      <strong>{formatPrice(order.total)}</strong>
                      <StatusBadge value={order.status?.value} label={order.status?.label} />
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="Aucune commande" text="Ce client n'a pas encore passé de commande en ligne." />
            )}

            <h3>Réparations ({selected.repairs?.length || 0})</h3>
            {selected.repairs?.length ? (
              <div className="tracked-items">
                {selected.repairs.map((repair) => (
                  <div key={repair.id}>
                    <span>
                      <b>{repair.reference}</b> — {repair.device_brand} {repair.device_model} ({repair.fault_type?.label})
                    </span>
                    <StatusBadge value={repair.status?.value} label={repair.status?.label} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-line">Aucune demande de réparation enregistrée.</p>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function AdminSettings() {
  const [settings, setSettings] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/admin/settings').then(setSettings).catch(() => {})
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    setSaved(false)
    setError('')
    try {
      const form = new FormData(event.currentTarget)
      const result = await api.uploadPost('/admin/settings', form)
      setSettings(result)
      setSaved(true)
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : e.message)
    }
  }

  if (!settings) return <Loading />

  return (
    <>
      <div className="admin-heading">
        <div>
          <span>Informations générales</span>
          <h1>Paramètres de la boutique</h1>
        </div>
      </div>

      <form className="form-card settings-form" onSubmit={submit}>
        <h2>Identité & contact</h2>
        <div className="form-grid">
          <Field name="company_name" label="Nom de l’entreprise *" defaultValue={settings.company_name} required />
          <Field name="slogan" label="Slogan *" defaultValue={settings.slogan} required />
          <Field name="phone" label="Téléphone *" defaultValue={settings.phone} required />
          <Field name="whatsapp" label="WhatsApp *" defaultValue={settings.whatsapp} required />
          <Field name="address" label="Adresse *" full defaultValue={settings.address} required />
          <Field name="delivery_fee" label="Frais de livraison (FCFA) *" type="number" min="0" defaultValue={settings.delivery_fee} required />
          <label className="field full">
            <span>Présentation *</span>
            <textarea name="about" rows="4" defaultValue={settings.about} required />
          </label>
          <label className="field full">
            <span>Horaires d&apos;ouverture</span>
            <textarea name="hours" rows="2" defaultValue={settings.hours || ''} />
          </label>
          <label className="field full">
            <span>Zones de livraison</span>
            <textarea name="delivery_zones" rows="2" defaultValue={settings.delivery_zones || ''} />
          </label>
          <label className="field">
            <span>Logo de la marque</span>
            <input name="logo" type="file" accept="image/jpeg,image/png,image/webp" />
          </label>
          {settings.logo_url && (
            <div className="field">
              <span>Logo actuel</span>
              <img className="settings-logo-preview" src={mediaUrl(settings.logo_url)} alt="Logo actuel" />
            </div>
          )}
        </div>

        {saved && <div className="form-success admin-banner-msg">Paramètres enregistrés avec succès.</div>}
        {error && <div className="form-error admin-banner-msg">{error}</div>}
        <button className="btn primary" type="submit">Enregistrer les paramètres</button>
      </form>
    </>
  )
}
