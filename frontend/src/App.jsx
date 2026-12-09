import { Suspense, lazy, useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { api } from './api'
import { Icon, Loading } from './components/SharedUI'
import { Cart, Checkout, Contact, Footer, Home, ProductDetail, PublicHeader, Repair, Shop, TopBar, Tracking } from './pages/PublicPages'
import { normalizePhone } from './utils/format'
import './App.css'

const AdminLogin = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.AdminLogin })))
const ProtectedAdmin = lazy(() => import('./pages/AdminPages').then((m) => ({ default: m.ProtectedAdmin })))

function App() {
  const [settings, setSettings] = useState({
    company_name: "ADAIS'S GSM Communication",
    slogan: 'La qualité est notre priorité.',
    phone: '96 84 22 27',
    whatsapp: '91 54 14 36',
    address: 'Lokokoukome Vodoun-honto',
  })
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('adals_cart') || '[]') } catch { return [] }
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const location = useLocation()
  const isAdmin = location.pathname.startsWith('/admin')

  useEffect(() => {
    api.get('/settings').then(setSettings).catch(() => {})
  }, [])

  useEffect(() => {
    localStorage.setItem('adals_cart', JSON.stringify(cart))
  }, [cart])

  // Scroll to top on route navigation for clean client browsing
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 3400)
    return () => clearTimeout(timer)
  }, [toast])

  const addToCart = (product, quantity = 1) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id)
      const stockLimit = product.quantity || existing?.stock || 99
      if (existing) {
        return current.map((item) =>
          item.id === product.id
            ? { ...item, stock: stockLimit, quantity: Math.min(item.quantity + quantity, stockLimit) }
            : item
        )
      }
      return [...current, { ...product, stock: stockLimit, quantity: Math.min(quantity, stockLimit) }]
    })
    setToast({ name: product.name, quantity })
  }

  const updateCart = (id, quantity) => {
    setCart((current) =>
      current.map((item) => (item.id === id ? { ...item, quantity: Math.max(1, quantity) } : item))
    )
  }

  const removeCart = (id) => setCart((current) => current.filter((item) => item.id !== id))
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="app-shell">
      {!isAdmin && <TopBar settings={settings} />}
      {!isAdmin && (
        <PublicHeader
          settings={settings}
          cartCount={cartCount}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
        />
      )}

      <main>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Home settings={settings} addToCart={addToCart} />} />
            <Route path="/boutique" element={<Shop addToCart={addToCart} />} />
            <Route path="/produit/:slug" element={<ProductDetail addToCart={addToCart} settings={settings} />} />
            <Route path="/panier" element={<Cart cart={cart} updateCart={updateCart} removeCart={removeCart} settings={settings} />} />
            <Route path="/commande" element={<Checkout cart={cart} clearCart={() => setCart([])} settings={settings} />} />
            <Route path="/suivi" element={<Tracking />} />
            <Route path="/reparation" element={<Repair settings={settings} />} />
            <Route path="/contact" element={<Contact settings={settings} />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/*" element={<ProtectedAdmin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      {!isAdmin && <Footer settings={settings} />}

      {!isAdmin && toast && (
        <div className="cart-toast" role="status" aria-live="polite">
          <span className="toast-check"><Icon name="check" size={16} /></span>
          <div>
            <strong>Ajouté au panier</strong>
            <small>{toast.quantity} × {toast.name}</small>
          </div>
          <Link to="/panier" onClick={() => setToast(null)}>Voir</Link>
        </div>
      )}

      {!isAdmin && (
        <a
          className="floating-whatsapp"
          href={`https://wa.me/229${normalizePhone(settings.whatsapp)}?text=${encodeURIComponent("Bonjour ADAIS'S GSM Communication")}`}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp"
        >
          <Icon name="whatsapp" size={26} />
        </a>
      )}
    </div>
  )
}

export default App
