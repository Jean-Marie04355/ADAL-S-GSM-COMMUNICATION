import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { Empty, Field, Icon, Loading, PageTitle, Select } from '../components/SharedUI'
import { formatPrice, mediaUrl, normalizePhone, unwrap } from '../utils/format'
import { useDebouncedValue } from '../utils/hooks'

const CURRENT_YEAR = new Date().getFullYear()

const CATEGORY_ICONS = {
  'telephones-portables': 'smartphone',
  accessoires: 'shield',
  'pieces-detachees': 'cpu',
  'chargeurs-et-cables-usb': 'cable',
  ecouteurs: 'headphones',
  'cartes-memoire': 'sdCard',
  'autres-produits': 'layers',
}

const ORDER_STEPS = [
  { key: 'en_attente', label: 'Reçue' },
  { key: 'confirmee', label: 'Confirmée' },
  { key: 'en_preparation', label: 'Préparation' },
  { key: 'prete', label: 'Prête / Livraison' },
  { key: 'terminee', label: 'Terminée' },
]

function orderStepIndex(statusValue) {
  if (statusValue === 'en_livraison') return 3
  return ORDER_STEPS.findIndex((step) => step.key === statusValue)
}

function buildWhatsappUrl(whatsapp, text) {
  return `https://wa.me/229${normalizePhone(whatsapp || '91541436')}?text=${encodeURIComponent(text)}`
}

export function TopBar({ settings }) {
  return (
    <div className="topbar">
      <div className="topbar-left">
        <a href={`tel:+229${normalizePhone(settings.phone)}`}>
          <Icon name="phone" size={14} />
          <span>{settings.phone}</span>
        </a>
        <span>
          <Icon name="location" size={14} />
          <span>{settings.address}</span>
        </span>
      </div>
      <strong>Appareils vérifiés • Devis transparent • Retrait ou livraison</strong>
    </div>
  )
}

export function PublicHeader({ settings, cartCount, menuOpen, setMenuOpen }) {
  const closeMenu = () => setMenuOpen(false)
  const navClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')

  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link className="brand" to="/" onClick={closeMenu}>
          {settings.logo_url ? <img src={mediaUrl(settings.logo_url)} alt={settings.company_name} /> : <span className="brand-mark">A</span>}
          <span>
            <strong>{settings.company_name}</strong>
            <small>{settings.slogan}</small>
          </span>
        </Link>

        <nav className={menuOpen ? 'nav open' : 'nav'}>
          <NavLink to="/" end className={navClass} onClick={closeMenu}>Accueil</NavLink>
          <NavLink to="/boutique" className={navClass} onClick={closeMenu}>Boutique</NavLink>
          <NavLink to="/reparation" className={navClass} onClick={closeMenu}>Réparation</NavLink>
          <NavLink to="/suivi" className={navClass} onClick={closeMenu}>Suivi</NavLink>
          <NavLink to="/contact" className={navClass} onClick={closeMenu}>Contact</NavLink>
        </nav>

        <div className="header-actions">
          <Link className="header-cta" to="/reparation">
            <Icon name="wrench" size={15} />
            <span>Atelier</span>
          </Link>
          <Link className="header-cart" to="/panier" aria-label={`Voir le panier (${cartCount} article(s))`}>
            <Icon name="cart" size={19} />
            <b>{cartCount}</b>
          </Link>
          <button
            className="menu-button"
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          >
            {menuOpen ? <Icon name="close" /> : <Icon name="menu" />}
          </button>
        </div>
      </div>
    </header>
  )
}

export function Footer({ settings }) {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <div className="footer-logo">
            <span className="brand-mark">A</span>
            <div>
              <h3>{settings.company_name}</h3>
              <small>{settings.slogan}</small>
            </div>
          </div>
          <p>{settings.about}</p>
        </div>
        <div>
          <h4>Navigation</h4>
          <Link to="/boutique">Boutique en ligne</Link>
          <Link to="/reparation">Demander une réparation</Link>
          <Link to="/suivi">Suivre une commande</Link>
          <Link to="/contact">Nous contacter</Link>
        </div>
        <div>
          <h4>Boutique & Atelier</h4>
          <p>{settings.address}</p>
          <p>Téléphone : <a className="inline-link" href={`tel:+229${normalizePhone(settings.phone)}`}>{settings.phone}</a></p>
          <p>WhatsApp : <a className="inline-link" href={buildWhatsappUrl(settings.whatsapp, "Bonjour ADAIS'S GSM Communication")} target="_blank" rel="noreferrer">{settings.whatsapp}</a></p>
          {settings.hours && <p>Horaires : {settings.hours}</p>}
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {CURRENT_YEAR} {settings.company_name}. Tous droits réservés.</span>
        <span>Boutique GSM & Atelier de réparation</span>
      </div>
    </footer>
  )
}

export function Home({ settings, addToCart }) {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])

  useEffect(() => {
    api.get('/products?featured=1&per_page=8').then((r) => setProducts(unwrap(r))).catch(() => {})
    api.get('/categories').then((r) => setCategories(unwrap(r))).catch(() => {})
  }, [])

  const trustItems = [
    { icon: 'shield', title: 'Produits contrôlés', desc: 'Téléphones, écrans et accessoires vérifiés avant mise en vente.' },
    { icon: 'wrench', title: 'Atelier spécialisé', desc: 'Diagnostic clair et réparation soignée avec devis transparent.' },
    { icon: 'truck', title: 'Suivi sans compte', desc: 'Retrait en boutique ou livraison avec suivi par référence.' },
    { icon: 'whatsapp', title: 'Conseil WhatsApp', desc: 'Échange direct avec notre équipe pour vérifier la compatibilité.' },
  ]

  const repairTopics = ['Écran cassé', 'Batterie faible', 'Connecteur de charge', 'Diagnostic complet']

  return (
    <>
      <section className="hero-section">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="pill">
              <Icon name="shield" size={14} />
              <span>Boutique & Atelier GSM • Lokokoukome</span>
            </span>
            <h1>
              Votre technologie.
              <br />
              <em>Notre expertise.</em>
            </h1>
            <p>{settings.about}</p>
            <div className="hero-actions">
              <Link className="btn primary" to="/boutique">
                <span>Découvrir la boutique</span>
                <Icon name="arrowRight" size={17} />
              </Link>
              <Link className="btn secondary" to="/reparation">
                <Icon name="wrench" size={17} />
                <span>Faire réparer un appareil</span>
              </Link>
            </div>
            <div className="hero-metrics">
              <div>
                <strong>100% vérifié</strong>
                <span>Stock & pièces testés</span>
              </div>
              <div>
                <strong>Suivi direct</strong>
                <span>Sans création de compte</span>
              </div>
              <div>
                <strong>Réponse rapide</strong>
                <span>{settings.phone}</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-glow" />
            <div className="phone-mock">
              <div className="phone-speaker" />
              <div className="phone-screen">
                <span className="screen-tag">Qualité certifiée</span>
                <span className="screen-brand">ADAIS&apos;S</span>
                <b>GSM</b>
                <small>COMMUNICATION</small>
                <div className="screen-chips">
                  <span>Vente</span>
                  <span>Pièces</span>
                  <span>Atelier</span>
                </div>
              </div>
            </div>
            <div className="hero-badge top">
              <span className="badge-icon"><Icon name="wrench" size={18} /></span>
              <span>
                <b>Atelier GSM</b>
                <small>Devis avant intervention</small>
              </span>
            </div>
            <div className="hero-badge bottom">
              <span className="badge-icon green"><Icon name="shield" size={18} /></span>
              <span>
                <b>Qualité garantie</b>
                <small>Appareils & pièces vérifiés</small>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <div className="trust-strip-inner">
          {trustItems.map((item) => (
            <article className="trust-item" key={item.title}>
              <span className="trust-icon"><Icon name={item.icon} size={20} /></span>
              <div>
                <b>{item.title}</b>
                <span>{item.desc}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <span>Catalogue</span>
            <h2>Nos catégories</h2>
          </div>
          <Link className="section-link" to="/boutique">
            <span>Voir toute la boutique</span>
            <Icon name="arrowRight" size={15} />
          </Link>
        </div>
        <div className="category-grid">
          {categories.map((category) => (
            <Link key={category.id} to={`/boutique?category=${category.slug}`} className="category-card">
              <span className="category-icon">
                <Icon name={CATEGORY_ICONS[category.slug] || 'package'} size={24} />
              </span>
              <div className="category-body">
                <h3>{category.name}</h3>
                <p>{category.description || 'Découvrir les articles disponibles'}</p>
              </div>
              <span className="category-arrow"><Icon name="arrowRight" size={16} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section tinted">
        <div className="section-heading">
          <div>
            <span>Sélection du moment</span>
            <h2>Produits populaires</h2>
          </div>
          <Link className="section-link" to="/boutique">
            <span>Explorer tout le stock</span>
            <Icon name="arrowRight" size={15} />
          </Link>
        </div>
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} addToCart={addToCart} />
          ))}
        </div>
      </section>

      <section className="section atelier-section">
        <div className="atelier-banner">
          <div className="atelier-copy">
            <span className="pill dark">Service atelier</span>
            <h2>Un téléphone en panne ou un écran fissuré ?</h2>
            <p>
              Décrivez votre panne en quelques clics et recevez une référence de suivi immédiate.
              Nos techniciens vous contactent pour le diagnostic et le devis avant toute intervention.
            </p>
            <div className="atelier-tags">
              {repairTopics.map((topic) => <span key={topic}>{topic}</span>)}
            </div>
            <div className="hero-actions">
              <Link className="btn primary" to="/reparation">Demander une réparation</Link>
              <a
                className="btn whatsapp"
                href={buildWhatsappUrl(settings.whatsapp, 'Bonjour, je souhaite un diagnostic pour mon appareil.')}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name="whatsapp" size={18} />
                <span>WhatsApp direct</span>
              </a>
            </div>
          </div>

          <div className="atelier-steps">
            <div className="atelier-step">
              <span>01</span>
              <div>
                <h3>Déposez votre demande</h3>
                <p>Indiquez le modèle, la panne constatée et votre moyen de contact préféré.</p>
              </div>
            </div>
            <div className="atelier-step">
              <span>02</span>
              <div>
                <h3>Diagnostic & devis clair</h3>
                <p>Nous vérifions l&apos;appareil et validons le montant avec vous avant réparation.</p>
              </div>
            </div>
            <div className="atelier-step">
              <span>03</span>
              <div>
                <h3>Intervention & retrait</h3>
                <p>Pièces testées, contrôle final complet et restitution rapide en boutique.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section compact-top">
        <div className="store-cta-card">
          <div>
            <span>Boutique physique & retrait</span>
            <h2>Retrouvez-nous à {settings.address}</h2>
            <p>Besoin de vérifier un modèle en main propre ou de suivre une commande déjà passée ?</p>
          </div>
          <div className="store-cta-actions">
            <Link className="btn secondary" to="/suivi">Suivre une commande</Link>
            <Link className="btn primary" to="/contact">Voir nos coordonnées</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function ProductCard({ product, addToCart }) {
  const image = mediaUrl(product.images?.find((item) => item.is_primary)?.url || product.images?.[0]?.url)
  const shortDescription = product.description?.replace(/\s+/g, ' ').trim().slice(0, 72)
  const priceAmount = new Intl.NumberFormat('fr-FR').format(product.price || 0)

  return (
    <article className="product-card">
      <Link className="product-image" to={`/produit/${product.slug}`}>
        {image ? (
          <img src={image} alt={`${product.brand ? `${product.brand} ` : ''}${product.name}`} loading="lazy" decoding="async" />
        ) : (
          <div className="product-placeholder">
            <b>{product.brand?.slice(0, 2) || 'AG'}</b>
          </div>
        )}
        <span className={product.can_order ? 'stock ok' : 'stock'}>
          {product.can_order ? 'Disponible' : 'Rupture'}
        </span>
        {product.category?.name && <span className="product-cat-pill">{product.category.name}</span>}
      </Link>
      <div className="product-info">
        <div className="product-brand">
          <span>Marque</span>
          <strong>{product.brand || 'Non renseignée'}</strong>
        </div>
        <Link className="product-title-link" to={`/produit/${product.slug}`}>
          <h3 className="product-name">{product.name || 'Produit'}</h3>
        </Link>
        {shortDescription && <p className="product-description">{shortDescription}</p>}
        <span className="product-reference">Réf. {product.reference}</span>
        <div className="product-bottom">
          <strong className="product-price">
            <span>{priceAmount}</span>
            <small>FCFA</small>
          </strong>
          <button
            type="button"
            disabled={!product.can_order}
            onClick={() => addToCart(product)}
            aria-label={`Ajouter ${product.name} au panier`}
            title={product.can_order ? 'Ajouter au panier' : 'Indisponible'}
          >
            <Icon name="cart" size={18} />
          </button>
        </div>
      </div>
    </article>
  )
}

export function Shop({ addToCart }) {
  const [params, setParams] = useSearchParams()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [loadedKey, setLoadedKey] = useState('')
  const [sort, setSort] = useState('recent')
  const [inStockOnly, setInStockOnly] = useState(false)

  const q = params.get('q') || ''
  const debouncedQ = useDebouncedValue(q, 250)
  const category = params.get('category') || ''
  const page = Number(params.get('page') || 1)
  const requestKey = `${debouncedQ}|${category}|${page}`
  const loading = loadedKey !== requestKey

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(unwrap(r))).catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    const query = new URLSearchParams()
    if (debouncedQ) query.set('q', debouncedQ)
    if (category) query.set('category', category)
    query.set('page', String(page))
    query.set('per_page', '24')
    api
      .get(`/products?${query}`)
      .then((r) => {
        if (!active) return
        setProducts(unwrap(r))
        setMeta(r?.meta || { current_page: 1, last_page: 1, total: unwrap(r).length })
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey)
      })
    return () => { active = false }
  }, [debouncedQ, category, page, requestKey])

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  const resetFilters = () => {
    setInStockOnly(false)
    setSort('recent')
    setParams(new URLSearchParams())
  }

  const visibleProducts = useMemo(() => {
    const filtered = inStockOnly ? products.filter((item) => item.can_order) : products
    if (sort === 'price_asc') return [...filtered].sort((a, b) => a.price - b.price)
    if (sort === 'price_desc') return [...filtered].sort((a, b) => b.price - a.price)
    return filtered
  }, [products, sort, inStockOnly])

  const activeCategoryName = categories.find((c) => c.slug === category)?.name

  return (
    <div className="content-wrap">
      <PageTitle
        eyebrow="Notre catalogue"
        title="Boutique"
        text="Téléphones vérifiés, pièces d’origine et accessoires fiables disponibles immédiatement."
      />
      <div className="shop-layout">
        <aside className="filters">
          <div className="filters-head">
            <h3>Rechercher</h3>
            {(q || category || inStockOnly) && (
              <button type="button" className="reset-link" onClick={resetFilters}>Réinitialiser</button>
            )}
          </div>
          <label className="search-box">
            <Icon name="search" size={17} />
            <input
              value={q}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Nom, marque ou référence"
            />
          </label>

          <h3>Disponibilité</h3>
          <label className="stock-toggle">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
            />
            <span>En stock uniquement</span>
          </label>

          <h3>Catégories</h3>
          <div className="filter-list">
            <button
              type="button"
              className={!category ? 'filter active' : 'filter'}
              onClick={() => updateParam('category', '')}
            >
              Toutes les catégories
            </button>
            {categories.map((item) => (
              <button
                type="button"
                key={item.id}
                className={category === item.slug ? 'filter active' : 'filter'}
                onClick={() => updateParam('category', item.slug)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </aside>

        <div className="shop-main">
          <div className="results-bar">
            <div className="results-meta">
              <span>{loading ? 'Chargement...' : `${visibleProducts.length} produit(s) affiché(s)`}</span>
              {activeCategoryName && <span className="filter-chip">{activeCategoryName}</span>}
              {q && <span className="filter-chip">« {q} »</span>}
            </div>
            <label className="sort-select">
              <span>Trier :</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="recent">Nouveautés</option>
                <option value="price_asc">Prix croissant</option>
                <option value="price_desc">Prix décroissant</option>
              </select>
            </label>
          </div>

          {loading ? (
            <Loading />
          ) : (
            <div className="product-grid shop-grid">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} addToCart={addToCart} />
              ))}
            </div>
          )}

          {!loading && visibleProducts.length === 0 && (
            <Empty
              title="Aucun produit trouvé"
              text="Essayez une autre recherche, désactivez le filtre de stock ou changez de catégorie."
              onReset={resetFilters}
              actionLabel="Voir tous les produits"
            />
          )}

          {meta.last_page > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn secondary"
                disabled={meta.current_page <= 1}
                onClick={() => updateParam('page', String(meta.current_page - 1))}
              >
                Précédent
              </button>
              <span>Page {meta.current_page} sur {meta.last_page}</span>
              <button
                type="button"
                className="btn secondary"
                disabled={meta.current_page >= meta.last_page}
                onClick={() => updateParam('page', String(meta.current_page + 1))}
              >
                Suivant
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function ProductDetail({ addToCart, settings }) {
  const { slug } = useParams()
  return <ProductDetailContent key={slug} slug={slug} addToCart={addToCart} settings={settings} />
}

function ProductDetailContent({ slug, addToCart, settings }) {
  const [product, setProduct] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [selectedImage, setSelectedImage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .get(`/products/${slug}`)
      .then((res) => {
        if (!active) return
        setProduct(res)
        const primary = res.images?.find((item) => item.is_primary)?.url || res.images?.[0]?.url || ''
        setSelectedImage(primary)
      })
      .catch(() => {
        if (active) setError('Produit introuvable.')
      })
    return () => { active = false }
  }, [slug])

  if (error) {
    return (
      <div className="content-wrap">
        <Empty title="Produit indisponible" text={error} action="/boutique" actionLabel="Retour à la boutique" />
      </div>
    )
  }
  if (!product) return <Loading />

  const images = (product.images || []).map((img) => ({ ...img, url: mediaUrl(img.url) }))
  const activeImage = mediaUrl(selectedImage) || images[0]?.url
  const whatsappText = `Bonjour, je souhaite commander : ${product.name} (réf. ${product.reference}) — ${formatPrice(product.price)}`

  return (
    <div className="content-wrap">
      <nav className="breadcrumb" aria-label="Fil d'Ariane">
        <Link to="/">Accueil</Link>
        <span>/</span>
        <Link to="/boutique">Boutique</Link>
        {product.category && (
          <>
            <span>/</span>
            <Link to={`/boutique?category=${product.category.slug}`}>{product.category.name}</Link>
          </>
        )}
        <span>/</span>
        <span className="current">{product.name}</span>
      </nav>

      <div className="detail-grid">
        <div className="detail-gallery">
          <div className="detail-image">
            {activeImage ? (
              <img src={activeImage} alt={product.name} />
            ) : (
              <div className="product-placeholder large">
                <b>{product.brand?.slice(0, 2) || 'AG'}</b>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="detail-thumbs">
              {images.map((img) => (
                <button
                  type="button"
                  key={img.id}
                  className={activeImage === img.url ? 'thumb active' : 'thumb'}
                  onClick={() => setSelectedImage(img.url)}
                >
                  <img src={img.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-info">
          <div className="detail-brand">
            <span>Marque</span>
            <strong>{product.brand || 'Non renseignée'}</strong>
            {product.category?.name && <span className="detail-category">{product.category.name}</span>}
          </div>
          <h1>{product.name}</h1>
          <div className="detail-meta-row">
            <span className="reference">Référence : {product.reference}</span>
            <span className={product.can_order ? 'status-pill ok' : 'status-pill out'}>
              {product.can_order ? `En stock (${product.quantity})` : 'Rupture de stock'}
            </span>
          </div>

          <strong className="detail-price">{formatPrice(product.price)}</strong>
          <p className="description">
            {product.description || "Produit contrôlé et proposé par ADAIS'S GSM Communication."}
          </p>

          <div className="buy-row">
            <div className="quantity">
              <button
                type="button"
                aria-label="Diminuer la quantité"
                disabled={!product.can_order || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                aria-label="Augmenter la quantité"
                disabled={!product.can_order || quantity >= product.quantity}
                onClick={() => setQuantity((q) => Math.min(product.quantity, q + 1))}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={!product.can_order}
              onClick={() => addToCart(product, quantity)}
            >
              <Icon name="cart" />
              <span>{product.can_order ? 'Ajouter au panier' : 'Indisponible'}</span>
            </button>
          </div>

          <a
            className="btn whatsapp full"
            href={buildWhatsappUrl(settings?.whatsapp, whatsappText)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="whatsapp" />
            <span>Commander directement sur WhatsApp</span>
          </a>

          <div className="detail-reassurance">
            <div>
              <Icon name="shield" size={18} />
              <span>Article vérifié en boutique avant remise</span>
            </div>
            <div>
              <Icon name="truck" size={18} />
              <span>Retrait sur place ou livraison rapide</span>
            </div>
            <div>
              <Icon name="phone" size={18} />
              <span>Assistance technique disponible au {settings?.phone}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function CheckoutSteps({ step }) {
  const steps = ['1. Panier', '2. Coordonnées', '3. Confirmation']
  return (
    <div className="checkout-steps" aria-label="Étapes de commande">
      {steps.map((label, index) => (
        <div key={label} className={index + 1 === step ? 'step active' : index + 1 < step ? 'step done' : 'step'}>
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}

export function Cart({ cart, updateCart, removeCart, settings }) {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  if (!cart.length) {
    return (
      <div className="content-wrap">
        <PageTitle eyebrow="Votre sélection" title="Panier" />
        <Empty
          title="Votre panier est vide"
          text="Explorez notre boutique pour trouver votre prochain appareil, pièce ou accessoire."
          action="/boutique"
          actionLabel="Découvrir la boutique"
        />
      </div>
    )
  }

  const text = `Bonjour, je souhaite commander :\n${cart
    .map((item) => `- ${item.name} x${item.quantity} — ${formatPrice(item.price * item.quantity)}`)
    .join('\n')}\nTotal : ${formatPrice(subtotal)}`

  return (
    <div className="content-wrap">
      <PageTitle eyebrow="Votre sélection" title="Panier" text={`${itemCount} article(s) prêt(s) pour commande.`}>
        <CheckoutSteps step={1} />
      </PageTitle>

      <div className="cart-layout">
        <section className="cart-list">
          {cart.map((item) => {
            const maxStock = item.stock || item.maxQuantity || 99
            return (
              <article className="cart-row" key={item.id}>
                <Link className="cart-thumb" to={`/produit/${item.slug}`}>
                  {item.images?.[0]?.url ? (
                    <img src={mediaUrl(item.images[0].url)} alt={item.name} />
                  ) : (
                    <b>{item.brand?.slice(0, 2) || 'AG'}</b>
                  )}
                </Link>
                <div className="cart-name">
                  <small>Réf. {item.reference}</small>
                  <Link to={`/produit/${item.slug}`}>
                    <h3>{item.name}</h3>
                  </Link>
                  <span className="cart-unit">{formatPrice(item.price)} / unité</span>
                </div>
                <div className="quantity">
                  <button type="button" onClick={() => updateCart(item.id, item.quantity - 1)}>−</button>
                  <span>{item.quantity}</span>
                  <button
                    type="button"
                    disabled={item.quantity >= maxStock}
                    onClick={() => updateCart(item.id, Math.min(maxStock, item.quantity + 1))}
                  >
                    +
                  </button>
                </div>
                <div className="cart-row-end">
                  <strong>{formatPrice(item.price * item.quantity)}</strong>
                  <button type="button" className="remove" onClick={() => removeCart(item.id)}>
                    <Icon name="trash" size={14} />
                    <span>Retirer</span>
                  </button>
                </div>
              </article>
            )
          })}
        </section>

        <aside className="summary">
          <h3>Récapitulatif</h3>
          <div>
            <span>Articles ({itemCount})</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>
          <div>
            <span>Livraison</span>
            <span>{settings?.delivery_fee ? formatPrice(settings.delivery_fee) : 'Selon mode choisi'}</span>
          </div>
          <div className="summary-total">
            <span>Sous-total estimé</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>
          <Link className="btn primary full" to="/commande">Passer la commande</Link>
          <a
            className="btn whatsapp full"
            href={buildWhatsappUrl(settings?.whatsapp, text)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="whatsapp" />
            <span>Commander sur WhatsApp</span>
          </a>
        </aside>
      </div>
    </div>
  )
}

export function Checkout({ cart, clearCart, settings }) {
  const navigate = useNavigate()
  const [meta, setMeta] = useState(null)
  const [fulfillment, setFulfillment] = useState('retrait')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    api.get('/meta').then(setMeta).catch(() => {})
  }, [])

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const deliveryFee = fulfillment === 'livraison' ? Number(settings.delivery_fee || 0) : 0
  const grandTotal = subtotal + deliveryFee

  const submit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const payload = Object.fromEntries(form.entries())
    payload.items = cart.map((item) => ({ product_id: item.id, quantity: item.quantity }))
    try {
      const order = await api.post('/orders', payload)
      clearCart()
      setCreated(order)
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : (e.message || 'Impossible d’enregistrer la commande.'))
    } finally {
      setSubmitting(false)
    }
  }

  const copyReference = async () => {
    if (!created?.reference) return
    try {
      await navigator.clipboard.writeText(created.reference)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API unavailable in non-secure context; ignore silently.
    }
  }

  if (created) {
    return (
      <div className="content-wrap">
        <CheckoutSteps step={3} />
        <div className="success-card">
          <span className="success-icon"><Icon name="check" size={30} /></span>
          <h1>Commande enregistrée</h1>
          <p>Conservez cette référence et votre numéro de téléphone pour suivre votre commande à tout moment.</p>
          <div className="reference-box">
            <strong>{created.reference}</strong>
            <button type="button" className="copy-btn" onClick={copyReference}>
              <Icon name="copy" size={15} />
              <span>{copied ? 'Copié !' : 'Copier'}</span>
            </button>
          </div>
          <div className="success-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => navigate(`/suivi?ref=${encodeURIComponent(created.reference)}`)}
            >
              Suivre ma commande
            </button>
            <Link className="btn secondary" to="/boutique">Continuer mes achats</Link>
          </div>
        </div>
      </div>
    )
  }

  if (!cart.length) return <Navigate to="/panier" replace />

  return (
    <div className="content-wrap">
      <PageTitle eyebrow="Finaliser" title="Votre commande">
        <CheckoutSteps step={2} />
      </PageTitle>

      <form className="checkout-layout" onSubmit={submit}>
        <section className="form-card">
          <h2>1. Coordonnées client</h2>
          <div className="form-grid">
            <Field name="first_name" label="Prénom *" required />
            <Field name="last_name" label="Nom *" required />
            <Field name="phone" label="Téléphone *" placeholder="96 84 22 27" required />
            <Field name="email" label="E-mail (facultatif)" type="email" />
          </div>

          <h2 className="form-section-title">2. Réception et paiement</h2>
          <div className="form-grid">
            <Select
              name="fulfillment_method"
              label="Mode de réception *"
              value={fulfillment}
              onChange={(e) => setFulfillment(e.target.value)}
              options={meta?.fulfillment_methods || [
                { value: 'retrait', label: 'Retrait en boutique' },
                { value: 'livraison', label: 'Livraison' },
              ]}
              required
            />
            <Select
              name="payment_method"
              label="Mode de paiement *"
              options={meta?.payment_methods || [
                { value: 'boutique', label: 'Paiement en boutique' },
                { value: 'livraison', label: 'Paiement à la livraison' },
              ]}
              required
            />
            <Field
              name="address"
              label={fulfillment === 'livraison' ? 'Adresse de livraison *' : 'Adresse (facultatif)'}
              placeholder="Quartier, repère, rue..."
              required={fulfillment === 'livraison'}
            />
            <Field name="city" label="Ville / Commune" placeholder="Ex. Cotonou, Sèmè-Podji..." />
          </div>

          <label className="field full">
            <span>Note pour la commande</span>
            <textarea name="comment" rows="3" placeholder="Précisions sur le modèle, horaire souhaité..." />
          </label>
        </section>

        <aside className="summary">
          <h3>Votre panier</h3>
          <div className="checkout-items">
            {cart.map((item) => (
              <div key={item.id}>
                <span>{item.name} × {item.quantity}</span>
                <b>{formatPrice(item.price * item.quantity)}</b>
              </div>
            ))}
          </div>
          <div>
            <span>Sous-total</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>
          <div>
            <span>Livraison</span>
            <strong>{deliveryFee > 0 ? formatPrice(deliveryFee) : 'Offerte / Retrait'}</strong>
          </div>
          <div className="summary-total">
            <span>Total à régler</span>
            <strong>{formatPrice(grandTotal)}</strong>
          </div>
          {error && <div className="form-error">{error}</div>}
          <button type="submit" className="btn primary full" disabled={submitting}>
            {submitting ? 'Enregistrement...' : 'Confirmer la commande'}
          </button>
          <p className="summary-note">
            Aucune création de compte requise. Vous recevrez votre code de suivi immédiatement.
          </p>
        </aside>
      </form>
    </div>
  )
}

export function Tracking() {
  const [params] = useSearchParams()
  const [order, setOrder] = useState(null)
  const [trackedPhone, setTrackedPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [confirmChecked, setConfirmChecked] = useState(false)
  const [confirmNote, setConfirmNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState('')
  const [receiptJustConfirmed, setReceiptJustConfirmed] = useState(false)
  const defaultRef = params.get('ref') || ''

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setOrder(null)
    setConfirmChecked(false)
    setConfirmNote('')
    setConfirmError('')
    setReceiptJustConfirmed(false)
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      const result = await api.post('/orders/track', payload)
      setTrackedPhone(payload.phone || result.customer?.phone || '')
      setOrder(result)
    } catch (e) {
      setError(e.message || 'Commande introuvable.')
    } finally {
      setLoading(false)
    }
  }

  const confirmReceipt = async (event) => {
    event.preventDefault()
    if (!order || !confirmChecked) return
    setConfirming(true)
    setConfirmError('')
    try {
      const updated = await api.post('/orders/confirm-receipt', {
        reference: order.reference,
        phone: trackedPhone || order.customer?.phone,
        confirmed: true,
        note: confirmNote.trim() || undefined,
      })
      setOrder(updated)
      setReceiptJustConfirmed(true)
    } catch (e) {
      setConfirmError(e.errors ? Object.values(e.errors).flat()[0] : (e.message || 'Impossible de confirmer la réception.'))
    } finally {
      setConfirming(false)
    }
  }

  const activeStep = order ? orderStepIndex(order.status?.value) : -1
  const isCancelled = order?.status?.value === 'annulee'
  const isCompleted = order?.status?.value === 'terminee'

  return (
    <div className="content-wrap">
      <PageTitle
        eyebrow="Suivi sans compte"
        title="Suivre ma commande"
        text="Entrez votre référence et le numéro de téléphone utilisé lors de la commande."
      />

      {!order && (
        <form className="tracking-form" onSubmit={submit}>
          <Field
            name="reference"
            label="Référence de commande"
            defaultValue={defaultRef}
            placeholder="CMD-20261205-XXXX"
            required
          />
          <Field name="phone" label="Numéro de téléphone" placeholder="96 84 22 27" required />
          {error && <div className="form-error">{error}</div>}
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Recherche en cours...' : 'Consulter ma commande'}
          </button>
        </form>
      )}

      {order && (
        <div className="tracking-result">
          <div className="tracking-head">
            <div>
              <span>Référence commande</span>
              <h2>{order.reference}</h2>
            </div>
            <div className={isCancelled ? 'status-badge cancelled' : isCompleted ? 'status-badge tone-green' : 'status-badge'}>
              {order.status.label}
            </div>
          </div>

          {!isCancelled && (
            <div className="order-progress">
              {ORDER_STEPS.map((step, index) => (
                <div
                  key={step.key}
                  className={
                    index < activeStep
                      ? 'progress-step done'
                      : index === activeStep
                        ? 'progress-step active'
                        : 'progress-step'
                  }
                >
                  <span className="progress-dot">{index <= activeStep ? '✓' : index + 1}</span>
                  <small>{step.label}</small>
                </div>
              ))}
            </div>
          )}

          {!isCancelled && !isCompleted && (
            <form className="receipt-confirm-card" onSubmit={confirmReceipt}>
              <div className="receipt-confirm-head">
                <span className="receipt-badge">Confirmation obligatoire à la réception</span>
                <h3>Avez-vous déjà reçu votre commande ?</h3>
                <p>
                  Dès réception de vos articles, confirmez obligatoirement ci-dessous pour clôturer
                  la commande et mettre automatiquement le statut à jour chez l&apos;administrateur.
                </p>
              </div>
              <label className="receipt-checkbox">
                <input
                  type="checkbox"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  required
                />
                <span>Je confirme obligatoirement avoir reçu ma commande complète et conforme.</span>
              </label>
              <label className="field">
                <span>Remarque client (facultatif)</span>
                <input
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder="Ex. Reçu en bon état, merci..."
                  maxLength={500}
                />
              </label>
              {confirmError && <div className="form-error">{confirmError}</div>}
              <button
                type="submit"
                className="btn primary"
                disabled={!confirmChecked || confirming}
              >
                <Icon name="check" size={17} />
                <span>{confirming ? 'Confirmation en cours...' : 'Confirmer la réception'}</span>
              </button>
            </form>
          )}

          {isCompleted && (
            <div className="receipt-confirmed-banner">
              <Icon name="check" size={20} />
              <div>
                <b>{receiptJustConfirmed ? 'Réception confirmée avec succès !' : 'Commande reçue et terminée'}</b>
                <span>Le statut a été mis à jour en « Terminée » dans notre système.</span>
              </div>
            </div>
          )}

          <div className="tracking-info">
            <div>
              <span>Date</span>
              <b>{new Date(order.created_at).toLocaleDateString('fr-FR')}</b>
            </div>
            <div>
              <span>Total</span>
              <b>{formatPrice(order.total)}</b>
            </div>
            <div>
              <span>Réception</span>
              <b>{order.fulfillment_method.label}</b>
            </div>
            <div>
              <span>Paiement</span>
              <b>{order.payment_method?.label || '—'}</b>
            </div>
          </div>

          {order.address?.line && (
            <div className="tracking-address">
              <Icon name="location" size={16} />
              <span>Adresse : {order.address.line}{order.address.city ? `, ${order.address.city}` : ''}</span>
            </div>
          )}

          <h3>Articles commandés</h3>
          <div className="tracked-items">
            {order.items.map((item) => (
              <div key={item.id}>
                <span>{item.name} × {item.quantity}</span>
                <strong>{formatPrice(item.line_total)}</strong>
              </div>
            ))}
          </div>

          <h3>Historique de traitement</h3>
          <div className="timeline">
            {order.histories.map((item) => (
              <div className="timeline-item" key={item.id}>
                <i />
                <span>
                  <b>{item.status.label}</b>
                  <small>
                    {item.note ? `${item.note} • ` : ''}
                    {new Date(item.created_at).toLocaleString('fr-FR')}
                  </small>
                </span>
              </div>
            ))}
          </div>

          <button type="button" className="btn secondary" onClick={() => setOrder(null)}>
            Effectuer une autre recherche
          </button>
        </div>
      )}
    </div>
  )
}

export function Repair({ settings }) {
  const [meta, setMeta] = useState(null)
  const [created, setCreated] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [photoName, setPhotoName] = useState('')

  useEffect(() => {
    api.get('/meta').then(setMeta).catch(() => {})
  }, [])

  const submitRepair = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const result = await api.uploadPost('/repairs', new FormData(event.currentTarget))
      setCreated(result)
    } catch (e) {
      setError(e.errors ? Object.values(e.errors).flat()[0] : (e.message || 'Impossible d’envoyer la demande.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (created) {
    return (
      <div className="content-wrap">
        <div className="success-card">
          <span className="success-icon"><Icon name="check" size={30} /></span>
          <h1>Demande enregistrée</h1>
          <p>Votre référence d&apos;intervention atelier est :</p>
          <div className="reference-box">
            <strong>{created.reference}</strong>
          </div>
          <p>Notre équipe vous contactera rapidement via le moyen choisi pour le diagnostic.</p>
          <div className="success-actions">
            <button type="button" className="btn primary" onClick={() => { setCreated(null); setPhotoName('') }}>
              Nouvelle demande
            </button>
            <Link className="btn secondary" to="/boutique">Voir la boutique</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="content-wrap">
      <PageTitle
        eyebrow="Service atelier"
        title="Demander une réparation"
        text="Décrivez précisément la panne pour accélérer le diagnostic et recevoir un devis clair."
      />

      <div className="repair-layout">
        <form className="form-card" onSubmit={submitRepair}>
          <h2>1. Informations du client</h2>
          <div className="form-grid">
            <Field name="first_name" label="Prénom *" required />
            <Field name="last_name" label="Nom *" required />
            <Field name="phone" label="Téléphone *" placeholder="96 84 22 27" required />
            <Field name="email" label="E-mail (facultatif)" type="email" />
          </div>

          <h2 className="form-section-title">2. Informations sur l’appareil</h2>
          <div className="form-grid">
            <Field name="device_brand" label="Marque *" placeholder="Ex. iPhone, Samsung, Tecno..." required />
            <Field name="device_model" label="Modèle *" placeholder="Ex. iPhone 12, Galaxy A16..." required />
            <Select
              name="device_type"
              label="Type d’appareil *"
              options={meta?.device_types || [
                { value: 'telephone', label: 'Téléphone' },
                { value: 'tablette', label: 'Tablette' },
              ]}
              required
            />
            <Select
              name="fault_type"
              label="Nature de la panne *"
              options={meta?.fault_types || [
                { value: 'ecran_casse', label: 'Écran cassé' },
                { value: 'autre', label: 'Autre panne' },
              ]}
              required
            />
            <Select
              name="preferred_contact"
              label="Moyen de contact préféré *"
              options={meta?.contact_methods || [
                { value: 'telephone', label: 'Téléphone' },
                { value: 'whatsapp', label: 'WhatsApp' },
              ]}
              required
            />
            <label className="field">
              <span>Photo de la panne (facultatif)</span>
              <span className="file-picker">
                <input
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPhotoName(e.target.files?.[0]?.name || '')}
                />
                <span>{photoName || 'Choisir une image (JPG, PNG, WEBP)'}</span>
              </span>
            </label>
          </div>

          <label className="field full">
            <span>Description détaillée du problème *</span>
            <textarea
              name="description"
              rows="5"
              minLength="10"
              required
              placeholder="Décrivez ce que fait l’appareil, depuis quand, et s'il a subi un choc ou un contact avec l'eau."
            />
          </label>

          {error && <div className="form-error">{error}</div>}
          <button type="submit" className="btn primary" disabled={submitting}>
            {submitting ? 'Envoi en cours...' : 'Envoyer la demande de réparation'}
          </button>
        </form>

        <aside className="repair-side">
          <span className="pill dark">Atelier certifié</span>
          <h3>Pourquoi choisir notre atelier ?</h3>
          <ul className="repair-perks">
            <li><Icon name="check" size={16} /><span>Diagnostic honnête avant toute dépense</span></li>
            <li><Icon name="check" size={16} /><span>Pièces d&apos;origine ou qualité contrôlée</span></li>
            <li><Icon name="check" size={16} /><span>Tests complets avant restitution</span></li>
          </ul>
          <p>Besoin d’un avis immédiat ? Envoyez une photo ou décrivez votre panne directement sur WhatsApp.</p>
          <a
            className="btn whatsapp full"
            target="_blank"
            rel="noreferrer"
            href={buildWhatsappUrl(settings.whatsapp, 'Bonjour, je souhaite demander un diagnostic pour mon appareil.')}
          >
            <Icon name="whatsapp" />
            <span>Contacter sur WhatsApp</span>
          </a>
          <a className="side-phone-link" href={`tel:+229${normalizePhone(settings.phone)}`}>
            <Icon name="phone" size={15} />
            <span>Appeler le {settings.phone}</span>
          </a>
        </aside>
      </div>
    </div>
  )
}

export function Contact({ settings }) {
  return (
    <div className="content-wrap">
      <PageTitle
        eyebrow="Nous joindre"
        title="Contact & Boutique"
        text="Passez nous voir à la boutique ou contactez l'équipe par téléphone et WhatsApp."
      />

      <div className="contact-grid">
        <div className="contact-card">
          <span className="contact-icon"><Icon name="phone" size={24} /></span>
          <small>Ligne directe</small>
          <h3>{settings.phone}</h3>
          <p>Pour vérifier un stock, un tarif atelier ou l’avancement d’une réparation.</p>
          <a className="text-link" href={`tel:+229${normalizePhone(settings.phone)}`}>
            <span>Appeler maintenant</span>
            <Icon name="arrowRight" size={15} />
          </a>
        </div>

        <div className="contact-card">
          <span className="contact-icon green"><Icon name="whatsapp" size={24} /></span>
          <small>Messagerie instantanée</small>
          <h3>{settings.whatsapp}</h3>
          <p>Commandez un produit ou envoyez une photo de votre appareil sur WhatsApp.</p>
          <a
            className="text-link"
            target="_blank"
            rel="noreferrer"
            href={buildWhatsappUrl(settings.whatsapp, "Bonjour ADAIS'S GSM Communication")}
          >
            <span>Ouvrir WhatsApp</span>
            <Icon name="arrowRight" size={15} />
          </a>
        </div>

        <div className="contact-card">
          <span className="contact-icon"><Icon name="location" size={24} /></span>
          <small>Adresse de l&apos;atelier</small>
          <h3>{settings.address}</h3>
          <p>{settings.hours ? `Horaires : ${settings.hours}` : 'Accueil du lundi au samedi en boutique.'}</p>
          <Link className="text-link" to="/reparation">
            <span>Déposer un appareil</span>
            <Icon name="arrowRight" size={15} />
          </Link>
        </div>
      </div>

      <div className="contact-showcase">
        <div className="contact-details-panel">
          <span>Informations pratiques</span>
          <h2>Visitez {settings.company_name}</h2>
          <p>{settings.about}</p>
          <div className="contact-meta-list">
            <div>
              <Icon name="location" size={18} />
              <div>
                <b>Adresse</b>
                <span>{settings.address}</span>
              </div>
            </div>
            {settings.hours && (
              <div>
                <Icon name="clock" size={18} />
                <div>
                  <b>Horaires d&apos;ouverture</b>
                  <span>{settings.hours}</span>
                </div>
              </div>
            )}
            {settings.delivery_zones && (
              <div>
                <Icon name="truck" size={18} />
                <div>
                  <b>Zones de livraison</b>
                  <span>{settings.delivery_zones}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="map-card">
          <div className="map-lines" />
          <div className="map-pin">
            <span className="pin-pulse"><Icon name="location" size={32} /></span>
            <b>{settings.company_name}</b>
            <small>{settings.address}</small>
          </div>
        </div>
      </div>
    </div>
  )
}
