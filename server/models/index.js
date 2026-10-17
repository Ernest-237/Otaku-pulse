// server/models/index.js — OTAKU PULSE v2 PostgreSQL + Manga Platform + Coins
const { DataTypes } = require('sequelize')
const bcrypt        = require('bcryptjs')
const { generateUniqueSlug } = require('../utils/slugify')
const { sequelize } = require('../config/database')

// ══ USER ══════════════════════════════════════════════
const User = sequelize.define('User', {
  id:                  { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  pseudo:              { type: DataTypes.STRING(20), allowNull: false, unique: true,
                         validate: { len:{args:[3,20]}, is:{args:/^[a-zA-Z0-9_-]+$/} } },
  email:               { type: DataTypes.STRING(255), allowNull: false, unique: true,
                         validate:{isEmail:true}, set(v){ this.setDataValue('email', v.toLowerCase().trim()) } },
  password:            { type: DataTypes.STRING(255) },
  firstName:           { type: DataTypes.STRING(50) },
  lastName:            { type: DataTypes.STRING(50) },
  phone:               { type: DataTypes.STRING(20) },
  whatsapp:            { type: DataTypes.STRING(20) },
  city:                { type: DataTypes.ENUM('Yaoundé','Douala','Bafoussam','Autre'), defaultValue:'Yaoundé' },
  quartier:            { type: DataTypes.STRING(100) },
  avatar:              { type: DataTypes.TEXT, defaultValue:'' },
  bio:                 { type: DataTypes.STRING(280), defaultValue:'' },
  membershipPlan:      { type: DataTypes.ENUM('basic','plus','elite'), allowNull: true },
  membershipStatus:    { type: DataTypes.STRING(20), allowNull: true },
  membershipExpiry:    { type: DataTypes.DATE, allowNull: true },
  membershipCardId:    { type: DataTypes.STRING(50), allowNull: true },
  lang:                { type: DataTypes.ENUM('fr','en'), defaultValue:'fr' },
  role:                { type: DataTypes.ENUM('user','publisher','partner','admin','superadmin'), defaultValue:'user' },
  isVerified:          { type: DataTypes.BOOLEAN, defaultValue: false },
  isBanned:            { type: DataTypes.BOOLEAN, defaultValue: false },
  refreshToken:        { type: DataTypes.TEXT },
  passwordResetToken:  { type: DataTypes.STRING(255) },
  passwordResetExpiry: { type: DataTypes.DATE },
  lastLogin:           { type: DataTypes.DATE },
  loginCount:          { type: DataTypes.INTEGER, defaultValue: 0 },
  newsletterSubscribed:{ type: DataTypes.BOOLEAN, defaultValue: false },
  // ── CONNEXION GOOGLE (OAuth) ───────────────────────
  // Un compte créé via Google n'a pas de mot de passe : `password` est nullable
  // et `comparePassword` renvoie false plutôt que de planter (voir plus bas).
  googleId:            { type: DataTypes.STRING(40), allowNull: true, unique: true },
  authProvider:        { type: DataTypes.ENUM('local','google'), defaultValue: 'local' },
  // ── MANGA PLATFORM ─────────────────────────────────
  isPublisher:         { type: DataTypes.BOOLEAN, defaultValue: false },
  publisherInfo:       { type: DataTypes.JSONB, defaultValue: null },
  // ex: { bio, banner, social: {twitter, instagram}, validatedAt, totalMangas }
  // ── BOUTIQUE PARTENAIRE ────────────────────────────
  isPartner:           { type: DataTypes.BOOLEAN, defaultValue: false }, // boutique (Supplier) validée
  // ── REVENUS ÉDITEUR (coins gagnés via déblocages) ──
  coinsEarned:         { type: DataTypes.INTEGER, defaultValue: 0 },   // total coins gagnés (lifetime)
  coinsBalance:        { type: DataTypes.INTEGER, defaultValue: 0 },   // coins gagnés non encore "payés"
  // ── POLITIQUE DE CONFIDENTIALITÉ / D'UTILISATION ───
  // default false : les comptes déjà créés pendant les tests sont aussi concernés,
  // le popup s'affiche donc automatiquement pour eux sans script de migration.
  hasAcceptedPolicy:   { type: DataTypes.BOOLEAN, defaultValue: false },
  policyAcceptedAt:    { type: DataTypes.DATE },
  policyVersion:       { type: DataTypes.STRING(10) },
  policyAcceptanceId:  { type: DataTypes.STRING(30) }, // ex: CGU-XXXXX, preuve d'acceptation traçable
}, {
  tableName: 'users', timestamps: true,
  hooks: { beforeSave: async (u) => { if (u.changed('password') && u.password) u.password = await bcrypt.hash(u.password, 12) } },
})
// Un compte Google n'a pas de mot de passe en base. Sans cette garde,
// bcrypt.compare(c, null) lève et renvoie une 500 au lieu d'un 401 propre.
User.prototype.comparePassword = async function(c) {
  if (!this.password) return false
  return bcrypt.compare(c, this.password)
}
User.prototype.toJSON = function() {
  const o = { ...this.get() }
  ;['password','refreshToken','passwordResetToken','passwordResetExpiry','googleId'].forEach(k => delete o[k])
  return o
}

// ══ SUPPLIER (existant) ══════════════════════════════
const Supplier = sequelize.define('Supplier', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:      { type: DataTypes.UUID }, // compte partenaire lié (nul pour un fournisseur interne géré uniquement par l'admin)
  name:        { type: DataTypes.STRING(150), allowNull: false },
  email:       { type: DataTypes.STRING(255) },
  phone:       { type: DataTypes.STRING(20) },
  whatsapp:    { type: DataTypes.STRING(20) },
  city:        { type: DataTypes.STRING(100) },
  address:     { type: DataTypes.TEXT },
  logoData:    { type: DataTypes.TEXT },
  logoMime:    { type: DataTypes.STRING(50) },
  description: { type: DataTypes.TEXT },
  commission:  { type: DataTypes.FLOAT, defaultValue: 0.25 },
  bankName:    { type: DataTypes.STRING(100) },
  bankAccount: { type: DataTypes.STRING(100) },
  // Paiement mobile money du partenaire (pour lui reverser sa part)
  orangeMoneyNumber: { type: DataTypes.STRING(20) },
  mtnMoneyNumber:    { type: DataTypes.STRING(20) },
  // Validation de la candidature boutique partenaire — 'approved' par défaut pour
  // rester rétrocompatible avec les fournisseurs déjà créés directement par l'admin.
  status:        { type: DataTypes.ENUM('pending','approved','rejected','suspended'), defaultValue: 'approved' },
  rejectedReason:{ type: DataTypes.TEXT },
  // ── VITRINE PUBLIQUE ───────────────────────────────
  // `slug` est le lien partageable du partenaire : /boutique/<slug>.
  // Généré depuis le nom à la création, modifiable ensuite par le partenaire.
  // L'unicité est garantie par la base, pas par une vérification applicative :
  // deux boutiques créées au même instant ne peuvent pas réclamer la même URL.
  slug:        { type: DataTypes.STRING(50), unique: true },
  tagline:     { type: DataTypes.STRING(120) },   // accroche affichée sous le nom
  bannerData:  { type: DataTypes.TEXT },          // image de couverture (base64)
  bannerMime:  { type: DataTypes.STRING(50) },
  accent:      { type: DataTypes.STRING(7), defaultValue: '#16a34a' }, // couleur de la vitrine
  instagram:   { type: DataTypes.STRING(120) },
  tiktok:      { type: DataTypes.STRING(120) },
  viewCount:   { type: DataTypes.INTEGER, defaultValue: 0 },  // visites de la vitrine
  isActive:    { type: DataTypes.BOOLEAN, defaultValue: true },
  notes:       { type: DataTypes.TEXT },
}, {
  tableName: 'suppliers', timestamps: true,
  indexes: [{ unique: true, fields: ['slug'] }, { fields: ['status','isActive'] }],
  hooks: {
    // Slug généré à la création si le partenaire n'en a pas choisi un.
    beforeValidate: async (sup) => {
      if (sup.slug || !sup.name) return
      sup.slug = await generateUniqueSlug(
        sup.name,
        async (candidate) => !!(await Supplier.findOne({ where: { slug: candidate }, attributes: ['id'] })),
      )
    },
  },
})

// ══ PRODUCT (existant) ══════════════════════════════
const Product = sequelize.define('Product', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  slug:       { type: DataTypes.STRING(100), unique: true, allowNull: false },
  category:   {
    type: DataTypes.ENUM('posters','stickers','accessoires','kits','manga','livre','dessin','nutrition','echange','jeux'),
    allowNull: false
  },
  tags:       { type: DataTypes.JSONB, defaultValue: [] },
  nameF:      { type: DataTypes.STRING(255), allowNull: false },
  nameE:      { type: DataTypes.STRING(255) },
  descF:      { type: DataTypes.TEXT },
  descE:      { type: DataTypes.TEXT },
  price:      { type: DataTypes.INTEGER, allowNull: false, validate:{min:0} },
  oldPrice:   { type: DataTypes.INTEGER },
  currency:   { type: DataTypes.STRING(10), defaultValue: 'FCFA' },
  imageData:  { type: DataTypes.TEXT },
  imageMime:  { type: DataTypes.STRING(50) },
  imageUrl:   { type: DataTypes.STRING(500) },
  images:     { type: DataTypes.JSONB, defaultValue: [] },
  emoji:      { type: DataTypes.STRING(10), defaultValue: '🎁' },
  badge:      { type: DataTypes.STRING(50) },
  stock:      { type: DataTypes.INTEGER, defaultValue: 0, validate:{min:0} },
  sold:       { type: DataTypes.INTEGER, defaultValue: 0 },
  isActive:   { type: DataTypes.BOOLEAN, defaultValue: true },
  isFeatured: { type: DataTypes.BOOLEAN, defaultValue: false },
  supplierId: { type: DataTypes.UUID },
  isOwnProduct:{ type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'products', timestamps: true })

// ══ ORDER (existant) ════════════════════════════════
const Order = sequelize.define('Order', {
  checkoutKey: { type: DataTypes.STRING(64) },
  id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  orderNumber:   { type: DataTypes.STRING(30), unique: true },
  userId:        { type: DataTypes.UUID, allowNull: false },
  items:         { type: DataTypes.JSONB, defaultValue: [] },
  subtotal:      { type: DataTypes.INTEGER, allowNull: false },
  shipping:      { type: DataTypes.INTEGER, defaultValue: 0 },
  total:         { type: DataTypes.INTEGER, allowNull: false },
  currency:      { type: DataTypes.STRING(10), defaultValue: 'FCFA' },
  whatsappNumber:{ type: DataTypes.STRING(20) },
  quartier:      { type: DataTypes.STRING(150) },
  city:          { type: DataTypes.STRING(100) },
  fullAddress:   { type: DataTypes.TEXT },
  status: {
    type: DataTypes.ENUM('pending','confirmed','preparing','shipped','delivered','cancelled','refunded'),
    defaultValue: 'pending'
  },
  paymentMethod: { type: DataTypes.ENUM('mtn_money','orange_money','cash','card'), defaultValue:'mtn_money' },
  paymentStatus: { type: DataTypes.ENUM('pending','paid','failed','refunded'), defaultValue:'pending' },
  statusHistory: { type: DataTypes.JSONB, defaultValue: [] },
  adminNotes:    { type: DataTypes.TEXT },
  confirmationSent: { type: DataTypes.BOOLEAN, defaultValue: false },
}, {
  tableName: 'orders', timestamps: true,
  hooks: {
    beforeCreate: async (o) => {
      if (!o.orderNumber) {
        const rand = Math.floor(10000 + Math.random() * 90000)
        o.orderNumber = `OP-${new Date().getFullYear()}-${rand}`
      }
      o.statusHistory = [{ status:'pending', date: new Date().toISOString(), note:'Commande reçue' }]
    }
  }
})

// ══ EVENT (existant) ════════════════════════════════
const Event = sequelize.define('Event', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  titleF:      { type: DataTypes.STRING(200), allowNull: false },
  titleE:      { type: DataTypes.STRING(200) },
  descF:       { type: DataTypes.TEXT },
  descE:       { type: DataTypes.TEXT },
  date:        { type: DataTypes.DATEONLY, allowNull: false },
  timeStart:   { type: DataTypes.STRING(5) },
  timeEnd:     { type: DataTypes.STRING(5) },
  venue:       { type: DataTypes.STRING(200) },
  city:        { type: DataTypes.STRING(100), defaultValue:'Yaoundé' },
  type:        { type: DataTypes.ENUM('genin','chunin','hokage','custom'), defaultValue:'custom' },
  capacity:    { type: DataTypes.INTEGER, defaultValue: 50 },
  registered:  { type: DataTypes.INTEGER, defaultValue: 0 },
  price:       { type: DataTypes.INTEGER, defaultValue: 0 },
  isFree:      { type: DataTypes.BOOLEAN, defaultValue: false },
  imageData:   { type: DataTypes.TEXT },
  imageMime:   { type: DataTypes.STRING(50) },
  imageUrl:    { type: DataTypes.STRING(500) },
  img:         { type: DataTypes.STRING(10), defaultValue: '🎌' },
  status:      { type: DataTypes.ENUM('upcoming','ongoing','past','cancelled','draft'), defaultValue:'upcoming' },
  featured:    { type: DataTypes.BOOLEAN, defaultValue: false },
  tags:        { type: DataTypes.JSONB, defaultValue: [] },
  organizerName: { type: DataTypes.STRING(200) },
  organizerContact: { type: DataTypes.STRING(200) },
  paymentInstructions: { type: DataTypes.TEXT },
}, { tableName: 'events', timestamps: true })

// ══ EVENT_REGISTRATION (existant) ═══════════════════
const EventRegistration = sequelize.define('EventRegistration', {
  id:      { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  eventId: { type: DataTypes.UUID, allowNull: false },
  userId:  { type: DataTypes.UUID },
  name:    { type: DataTypes.STRING(100) },
  email:   { type: DataTypes.STRING(255) },
  phone:   { type: DataTypes.STRING(20) },
  whatsapp:{ type: DataTypes.STRING(20) },
  guests:  { type: DataTypes.INTEGER, defaultValue: 1 },
  status:  { type: DataTypes.ENUM('pending','confirmed','waitlist','cancelled'), defaultValue:'pending' },
  notes:   { type: DataTypes.TEXT },
  ticketCode: { type: DataTypes.STRING(20) }, // code lisible affiché sur le billet (ex. OP-ABC123)
  // ── PAIEMENT (confirmé manuellement par l'admin) ────
  paymentStatus:  { type: DataTypes.ENUM('unpaid','paid'), defaultValue: 'unpaid' },
  paidAt:         { type: DataTypes.DATE },
  ticketIssuedAt: { type: DataTypes.DATE }, // billet définitif envoyé
  ticketToken: { type: DataTypes.STRING(64), unique: true },
  unitPrice: { type: DataTypes.INTEGER },
  paymentReference: { type: DataTypes.STRING(200) },
  paymentConfirmedBy: { type: DataTypes.UUID },
  checkedInAt: { type: DataTypes.DATE },
  checkedInBy: { type: DataTypes.UUID },
}, { tableName: 'event_registrations', timestamps: true })

// ══ HERO CONFIG (existant) ══════════════════════════
const HeroConfig = sequelize.define('HeroConfig', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  taglineF:     { type: DataTypes.STRING(200), defaultValue:"Tente l'expérience Otaku" },
  taglineE:     { type: DataTypes.STRING(200), defaultValue:'Try the Otaku experience' },
  line1F:       { type: DataTypes.STRING(200), defaultValue:"VIVEZ L'EXPÉRIENCE" },
  line1E:       { type: DataTypes.STRING(200), defaultValue:'LIVE THE EXPERIENCE' },
  line2F:       { type: DataTypes.STRING(200), defaultValue:'AU-DELÀ DE' },
  line2E:       { type: DataTypes.STRING(200), defaultValue:'BEYOND THE' },
  accentF:      { type: DataTypes.STRING(100), defaultValue:"L'ÉCRAN" },
  accentE:      { type: DataTypes.STRING(100), defaultValue:'THE SCREEN' },
  subtitleF:    { type: DataTypes.TEXT, defaultValue:"Premier service événementiel clé en main spécialisé dans l'immersion Otaku au Cameroun." },
  subtitleE:    { type: DataTypes.TEXT, defaultValue:'First all-inclusive Otaku event service in Cameroon.' },
  animeName:    { type: DataTypes.STRING(100), defaultValue:'Naruto' },
  primaryColor: { type: DataTypes.STRING(20),  defaultValue:'#22c55e' },
  secondColor:  { type: DataTypes.STRING(20),  defaultValue:'#86efac' },
  glowColor:    { type: DataTypes.STRING(20),  defaultValue:'rgba(34,197,94,0.4)' },
  bgImageData:  { type: DataTypes.TEXT },
  bgImageMime:  { type: DataTypes.STRING(50) },
  bgImageUrl:   { type: DataTypes.STRING(500), defaultValue:'/img/deku.jpg' },
  ctaPrimaryF:  { type: DataTypes.STRING(100), defaultValue:'⚡ Réserver mon événement' },
  ctaPrimaryE:  { type: DataTypes.STRING(100), defaultValue:'⚡ Book my event' },
  ctaSecondaryF:{ type: DataTypes.STRING(100), defaultValue:'🎌 Voir les événements' },
  ctaSecondaryE:{ type: DataTypes.STRING(100), defaultValue:'🎌 See events' },
  launchDate:   { type: DataTypes.DATEONLY, defaultValue:'2026-06-30' },
  statsJson:    { type: DataTypes.JSONB, defaultValue:[
    { valueFr:'50+', valueEn:'50+', labelFr:'Thèmes Anime', labelEn:'Anime Themes' },
    { valueFr:'100+', valueEn:'100+', labelFr:'Événements', labelEn:'Events' },
    { valueFr:'3',   valueEn:'3',   labelFr:'Villes',       labelEn:'Cities' },
    { valueFr:'4.9', valueEn:'4.9', labelFr:'Note Moyenne', labelEn:'Avg Rating' },
  ]},
  isActive:     { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'hero_configs', timestamps: true })

// ══ CONTACT (existant) ══════════════════════════════
const Contact = sequelize.define('Contact', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  nom:        { type: DataTypes.STRING(100), allowNull: false },
  prenom:     { type: DataTypes.STRING(100), allowNull: false },
  email:      { type: DataTypes.STRING(255), allowNull: false },
  phone:      { type: DataTypes.STRING(20),  allowNull: false },
  whatsapp:   { type: DataTypes.STRING(20) },
  pack:       { type: DataTypes.STRING(50), defaultValue:'custom' },
  theme:      { type: DataTypes.STRING(100), allowNull: false },
  guests:     { type: DataTypes.INTEGER, allowNull: false },
  date:       { type: DataTypes.DATEONLY, allowNull: false },
  time:       { type: DataTypes.STRING(5) },
  ville:      { type: DataTypes.STRING(100) },
  quartier:   { type: DataTypes.STRING(150) },
  lieu:       { type: DataTypes.TEXT },
  message:    { type: DataTypes.TEXT },
  source:     { type: DataTypes.STRING(50) },
  lang:       { type: DataTypes.ENUM('fr','en'), defaultValue: 'fr' },
  status:     { type: DataTypes.ENUM('new','contacted','quoted','confirmed','cancelled','completed'), defaultValue:'new' },
  adminNotes: { type: DataTypes.TEXT },
}, { tableName: 'contacts', timestamps: true })

// ══ WISHLIST (existant) ═════════════════════════════
const Wishlist = sequelize.define('Wishlist', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:    { type: DataTypes.UUID, allowNull: false },
  productId: { type: DataTypes.UUID, allowNull: false },
}, { tableName: 'wishlists', timestamps: true, indexes:[{ unique:true, fields:['userId','productId'] }] })

// ══ NEWSLETTER (existant) ═══════════════════════════
const Newsletter = sequelize.define('Newsletter', {
  id:       { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  email:    { type: DataTypes.STRING(255), allowNull: false, unique: true, validate:{isEmail:true},
              set(v){ this.setDataValue('email', v.toLowerCase().trim()) } },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  source:   { type: DataTypes.STRING(50) },
  lang:     { type: DataTypes.ENUM('fr','en'), defaultValue: 'fr' },
}, { tableName: 'newsletter', timestamps: true })

// ══ MEMBERSHIP REQUESTS (existant) ══════════════════
const MembershipRequest = sequelize.define('MembershipRequest', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:     { type: DataTypes.UUID, allowNull: false },
  plan:       { type: DataTypes.ENUM('basic','plus','elite'), allowNull: false },
  nom:        { type: DataTypes.STRING(100), allowNull: false },
  email:      { type: DataTypes.STRING(255) },
  phone:      { type: DataTypes.STRING(30) },
  ville:      { type: DataTypes.STRING(50), defaultValue: 'Yaoundé' },
  message:    { type: DataTypes.TEXT },
  status:     { type: DataTypes.ENUM('pending','contacted','active','cancelled','expired'), defaultValue: 'pending' },
  adminNotes: { type: DataTypes.TEXT },
  cardId:     { type: DataTypes.STRING(50) },
  expiresAt:  { type: DataTypes.DATE },
}, { tableName: 'MembershipRequests', timestamps: true })

// ╔═══════════════════════════════════════════════════════════╗
// ║                  MANGA PLATFORM — NOUVEAU                  ║
// ╚═══════════════════════════════════════════════════════════╝

// ══ MANGA ═══════════════════════════════════════════
const Manga = sequelize.define('Manga', {
  id:               { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  slug:             { type: DataTypes.STRING(120), allowNull: false, unique: true },
  titleF:           { type: DataTypes.STRING(200), allowNull: false },
  titleE:           { type: DataTypes.STRING(200) },
  synopsisF:        { type: DataTypes.TEXT },
  synopsisE:        { type: DataTypes.TEXT },
  authorId:         { type: DataTypes.UUID, allowNull: false },     // FK User (publisher)
  authorName:       { type: DataTypes.STRING(120) },                // dénormalisé pour affichage rapide
  // Images base64 comme tes produits
  coverImageData:   { type: DataTypes.TEXT },
  coverImageMime:   { type: DataTypes.STRING(50) },
  bannerImageData:  { type: DataTypes.TEXT },
  bannerImageMime:  { type: DataTypes.STRING(50) },
  // Musique de fond optionnelle jouée pendant la lecture
  bgMusicData:      { type: DataTypes.TEXT },
  bgMusicMime:      { type: DataTypes.STRING(50) },
  bgMusicName:      { type: DataTypes.STRING(150) },
  // Metadata
  genres:           { type: DataTypes.JSONB, defaultValue: [] },    // ['action','romance','shonen']
  tags:             { type: DataTypes.JSONB, defaultValue: [] },
  language:         { type: DataTypes.ENUM('fr','en'), defaultValue: 'fr' },
  status:           { type: DataTypes.ENUM('ongoing','completed','hiatus','cancelled'), defaultValue: 'ongoing' },
  ageRating:        { type: DataTypes.ENUM('all','13+','16+','18+'), defaultValue: 'all' },
  accessTier:       { type: DataTypes.ENUM('free','premium'), defaultValue: 'premium' },
  // ── CERTIFICATION ──
  isOfficial:       { type: DataTypes.BOOLEAN, defaultValue: false }, // badge "Certifié Otaku Pulse"
  // Modération
  moderationStatus: { type: DataTypes.ENUM('pending','approved','rejected','suspended'), defaultValue: 'pending' },
  moderationNotes:  { type: DataTypes.TEXT },
  rejectedReason:   { type: DataTypes.TEXT },
  // Compteurs dénormalisés
  totalChapters:    { type: DataTypes.INTEGER, defaultValue: 0 },
  viewCount:        { type: DataTypes.INTEGER, defaultValue: 0 },
  readCount:        { type: DataTypes.INTEGER, defaultValue: 0 },
  likeCount:        { type: DataTypes.INTEGER, defaultValue: 0 },
  commentCount:     { type: DataTypes.INTEGER, defaultValue: 0 },
  averageRating:    { type: DataTypes.FLOAT, defaultValue: 0 },
  ratingCount:      { type: DataTypes.INTEGER, defaultValue: 0 },
  followerCount:    { type: DataTypes.INTEGER, defaultValue: 0 },   // ← NOUVEAU
  // Publication
  isFeatured:       { type: DataTypes.BOOLEAN, defaultValue: false },
  publishedAt:      { type: DataTypes.DATE },
}, {
  tableName: 'mangas', timestamps: true,
  indexes: [
    { fields: ['slug'], unique: true },
    { fields: ['authorId'] },
    { fields: ['moderationStatus','publishedAt'] },
    { fields: ['language','status'] },
  ]
})

// ══ CHAPTER ═════════════════════════════════════════
const Chapter = sequelize.define('Chapter', {
  id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  mangaId:       { type: DataTypes.UUID, allowNull: false },
  chapterNumber: { type: DataTypes.DECIMAL(10,2), allowNull: false }, // 1, 1.5, 2…
  title:         { type: DataTypes.STRING(200) },
  // Pages : array de { data: base64, mime, order, width?, height? }
  pages:         { type: DataTypes.JSONB, defaultValue: [] },
  pageCount:     { type: DataTypes.INTEGER, defaultValue: 0 },
  // Override accès (peut être différent du manga, ex: chapitre 1 = free même si manga premium)
  accessTier:    { type: DataTypes.ENUM('free','premium'), defaultValue: 'premium' },
  // ── COÛT EN COINS pour débloquer (si premium) ──
  coinCost:      { type: DataTypes.INTEGER, defaultValue: 5 },
  isPublished:   { type: DataTypes.BOOLEAN, defaultValue: false },
  publishedAt:   { type: DataTypes.DATE },
  viewCount:     { type: DataTypes.INTEGER, defaultValue: 0 },
}, {
  tableName: 'chapters', timestamps: true,
  indexes: [
    { fields: ['mangaId','chapterNumber'], unique: true },
    { fields: ['mangaId','isPublished'] },
  ]
})

// ══ READING PROGRESS ════════════════════════════════
const ReadingProgress = sequelize.define('ReadingProgress', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:      { type: DataTypes.UUID, allowNull: false },
  mangaId:     { type: DataTypes.UUID, allowNull: false },
  chapterId:   { type: DataTypes.UUID, allowNull: false },
  pageIndex:   { type: DataTypes.INTEGER, defaultValue: 0 },
  isCompleted: { type: DataTypes.BOOLEAN, defaultValue: false },
  readAt:      { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName: 'reading_progress', timestamps: true,
  indexes: [
    { fields: ['userId','mangaId'], unique: true },
    { fields: ['userId','readAt'] },
  ]
})

// ══ LIBRARY ITEM ════════════════════════════════════
const LibraryItem = sequelize.define('LibraryItem', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:    { type: DataTypes.UUID, allowNull: false },
  mangaId:   { type: DataTypes.UUID, allowNull: false },
  status:    { type: DataTypes.ENUM('reading','completed','plan_to_read','dropped','on_hold'), defaultValue: 'reading' },
  rating:    { type: DataTypes.INTEGER, validate: { min: 1, max: 5 } },
  notesPrivate: { type: DataTypes.TEXT },
  addedAt:   { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName: 'library_items', timestamps: true,
  indexes: [
    { fields: ['userId','mangaId'], unique: true },
    { fields: ['userId','status','addedAt'] },
  ]
})

// ══ CHAPTER VIEW (log brut anti-spam) ═══════════════
const ChapterView = sequelize.define('ChapterView', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  chapterId: { type: DataTypes.UUID, allowNull: false },
  mangaId:   { type: DataTypes.UUID, allowNull: false },
  userId:    { type: DataTypes.UUID, allowNull: true },     // nullable pour anonyme
  ipHash:    { type: DataTypes.STRING(64) },                // hash IP pour anti-spam anonyme
  viewedAt:  { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName: 'chapter_views', timestamps: false,
  indexes: [
    { fields: ['chapterId','viewedAt'] },
    { fields: ['userId','viewedAt'] },
    { fields: ['mangaId','viewedAt'] },
  ]
})

// ══ SUBSCRIPTION ════════════════════════════════════
const Subscription = sequelize.define('Subscription', {
  id:                { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:            { type: DataTypes.UUID, allowNull: false },
  planType:          { type: DataTypes.ENUM('daily','weekly','monthly','yearly'), allowNull: false },
  status:            { type: DataTypes.ENUM('pending','active','expired','cancelled'), defaultValue: 'pending' },
  startsAt:          { type: DataTypes.DATE },
  expiresAt:         { type: DataTypes.DATE },
  amount:            { type: DataTypes.INTEGER, allowNull: false },
  currency:          { type: DataTypes.STRING(10), defaultValue: 'XAF' },
  paymentMethod:     { type: DataTypes.ENUM('mtn_money','orange_money','manual','cinetpay'), defaultValue: 'manual' },
  paymentReference:  { type: DataTypes.STRING(100) },
  whatsappNumber:    { type: DataTypes.STRING(20) },
  autoRenew:         { type: DataTypes.BOOLEAN, defaultValue: false },
  adminNotes:        { type: DataTypes.TEXT },
}, {
  tableName: 'subscriptions', timestamps: true,
  indexes: [
    { fields: ['userId','status','expiresAt'] },
    { fields: ['status','expiresAt'] },
  ]
})

// ══ PUBLISHER APPLICATION ═══════════════════════════
const PublisherApplication = sequelize.define('PublisherApplication', {
  id:             { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:         { type: DataTypes.UUID, allowNull: false },
  pseudo:         { type: DataTypes.STRING(50) },
  realName:       { type: DataTypes.STRING(120) },
  email:          { type: DataTypes.STRING(255) },
  phone:          { type: DataTypes.STRING(30) },
  bio:            { type: DataTypes.TEXT },
  portfolioLinks: { type: DataTypes.JSONB, defaultValue: [] },
  sampleData:     { type: DataTypes.TEXT },          // base64 d'un échantillon
  sampleMime:     { type: DataTypes.STRING(50) },
  status:         { type: DataTypes.ENUM('pending','approved','rejected'), defaultValue: 'pending' },
  adminNotes:     { type: DataTypes.TEXT },
  reviewedAt:     { type: DataTypes.DATE },
  reviewedBy:     { type: DataTypes.UUID },
}, {
  tableName: 'publisher_applications', timestamps: true,
  indexes: [{ fields: ['userId'] }, { fields: ['status'] }]
})

// ══ MANGA COMMENT ═══════════════════════════════════
const MangaComment = sequelize.define('MangaComment', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  mangaId:   { type: DataTypes.UUID, allowNull: false },
  chapterId: { type: DataTypes.UUID },                    // null = commentaire général sur le manga
  userId:    { type: DataTypes.UUID, allowNull: false },
  content:   { type: DataTypes.TEXT, allowNull: false, validate: { len: { args: [1, 1000] } } },
  pageIndex: { type: DataTypes.INTEGER },                 // null si pas attaché à une page précise
  parentId:  { type: DataTypes.UUID },                    // pour les réponses
  likeCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  isHidden:  { type: DataTypes.BOOLEAN, defaultValue: false },
  isFlagged: { type: DataTypes.BOOLEAN, defaultValue: false },
}, {
  tableName: 'manga_comments', timestamps: true,
  indexes: [
    { fields: ['mangaId','createdAt'] },
    { fields: ['chapterId','createdAt'] },
    { fields: ['userId'] },
  ]
})

// ══ MANGA RATING ════════════════════════════════════
const MangaRating = sequelize.define('MangaRating', {
  id:      { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  mangaId: { type: DataTypes.UUID, allowNull: false },
  userId:  { type: DataTypes.UUID, allowNull: false },
  rating:  { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1, max: 5 } },
  review:  { type: DataTypes.TEXT },
}, {
  tableName: 'manga_ratings', timestamps: true,
  indexes: [{ fields: ['mangaId','userId'], unique: true }]
})

// ══ MANGA FOLLOW (abonnés à un créateur/manga) ═════════
// Déplacé ici (après MangaRating, avant les modèles Coins)
const MangaFollow = sequelize.define('MangaFollow', {
  id:        { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:    { type: DataTypes.UUID, allowNull: false },   // celui qui suit
  mangaId:   { type: DataTypes.UUID, allowNull: false },   // manga suivi
  authorId:  { type: DataTypes.UUID, allowNull: false },   // créateur du manga (dénormalisé)
}, {
  tableName: 'manga_follows', timestamps: true,
  indexes: [
    { unique: true, fields: ['userId','mangaId'] },  // pas de double follow
    { fields: ['authorId'] },
    { fields: ['mangaId'] },
  ]
})

// ╔═══════════════════════════════════════════════════════════╗
// ║                  SYSTÈME DE COINS — NOUVEAU                ║
// ╚═══════════════════════════════════════════════════════════╝

// ══ COIN WALLET (1 par user) ════════════════════════
const CoinWallet = sequelize.define('CoinWallet', {
  id:             { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:         { type: DataTypes.UUID, allowNull: false, unique: true },
  balance:        { type: DataTypes.INTEGER, defaultValue: 0 },   // solde actuel
  totalPurchased: { type: DataTypes.INTEGER, defaultValue: 0 },   // total acheté (lifetime)
  totalSpent:     { type: DataTypes.INTEGER, defaultValue: 0 },   // total dépensé (lifetime)
}, {
  tableName: 'coin_wallets', timestamps: true,
  indexes: [{ fields: ['userId'], unique: true }],
})

// ══ COIN TRANSACTION (historique) ═══════════════════
const CoinTransaction = sequelize.define('CoinTransaction', {
  id:                { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:            { type: DataTypes.UUID, allowNull: false },
  type:              {
    type: DataTypes.ENUM('purchase','unlock','bonus','refund','admin_adjust','earning'),
    allowNull: false,
  },
  amount:            { type: DataTypes.INTEGER, allowNull: false },  // +crédit / -débit
  balanceAfter:      { type: DataTypes.INTEGER, allowNull: false },
  description:       { type: DataTypes.STRING },
  // Références optionnelles
  chapterId:         { type: DataTypes.UUID, allowNull: true },
  mangaId:           { type: DataTypes.UUID, allowNull: true },
  purchaseRequestId: { type: DataTypes.UUID, allowNull: true },
}, {
  tableName: 'coin_transactions', timestamps: true,
  indexes: [
    { fields: ['userId','createdAt'] },
    { fields: ['type'] },
  ]
})

// ══ COIN PURCHASE REQUEST (validation manuelle) ═════
const CoinPurchaseRequest = sequelize.define('CoinPurchaseRequest', {
  id:             { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:         { type: DataTypes.UUID, allowNull: false },
  packId:         { type: DataTypes.STRING, allowNull: false },   // 'starter','standard','premium','mega'
  coinsAmount:    { type: DataTypes.INTEGER, allowNull: false },  // coins de base
  bonusCoins:     { type: DataTypes.INTEGER, defaultValue: 0 },   // coins bonus
  totalCoins:     { type: DataTypes.INTEGER, allowNull: false },  // coins + bonus
  priceXAF:       { type: DataTypes.INTEGER, allowNull: false },  // montant FCFA
  paymentMethod:  { type: DataTypes.ENUM('mtn_money','orange_money'), allowNull: false },
  transactionId:  { type: DataTypes.STRING, allowNull: false },   // ID transaction Mobile Money
  whatsappNumber: { type: DataTypes.STRING },
  status:         {
    type: DataTypes.ENUM('pending','approved','rejected','cancelled'),
    defaultValue: 'pending',
  },
  adminNotes:     { type: DataTypes.TEXT },
  reviewedBy:     { type: DataTypes.UUID, allowNull: true },
  reviewedAt:     { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'coin_purchase_requests', timestamps: true,
  indexes: [
    { fields: ['userId','createdAt'] },
    { fields: ['status','createdAt'] },
    { fields: ['transactionId'] },
  ]
})

// ══ CHAPTER UNLOCK (accès permanent) ════════════════
const ChapterUnlock = sequelize.define('ChapterUnlock', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:     { type: DataTypes.UUID, allowNull: false },
  chapterId:  { type: DataTypes.UUID, allowNull: false },
  mangaId:    { type: DataTypes.UUID, allowNull: false },
  coinsSpent: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'chapter_unlocks', timestamps: true,
  indexes: [
    { unique: true, fields: ['userId','chapterId'] },  // pas de double déblocage
    { fields: ['userId','mangaId'] },
  ]
})

// ══ ASSOCIATIONS ═══════════════════════════════════════
// Existantes (préservées)
User.hasMany(Order,    { foreignKey:'userId', as:'orders' })
Order.belongsTo(User,  { foreignKey:'userId', as:'user' })

User.belongsToMany(Product, { through:Wishlist, foreignKey:'userId',    as:'wishlist' })
Product.belongsToMany(User, { through:Wishlist, foreignKey:'productId', as:'wishedBy' })

Event.hasMany(EventRegistration,   { foreignKey:'eventId', as:'registrations' })
EventRegistration.belongsTo(Event, { foreignKey:'eventId', as:'event' })
EventRegistration.belongsTo(User,  { foreignKey:'userId', as:'user' })
User.hasMany(EventRegistration,    { foreignKey:'userId', as:'eventRegistrations' })

Supplier.hasMany(Product,    { foreignKey:'supplierId', as:'products' })
MembershipRequest.belongsTo(User, { as: 'user', foreignKey: 'userId' })
User.hasMany(MembershipRequest,   { as: 'membershipRequests', foreignKey: 'userId' })
Product.belongsTo(Supplier,  { foreignKey:'supplierId', as:'supplier' })
Supplier.belongsTo(User,     { foreignKey:'userId', as:'user' })
User.hasOne(Supplier,        { foreignKey:'userId', as:'shop' })

// ── MANGA ASSOCIATIONS ──────────────────────────────
User.hasMany(Manga,    { foreignKey: 'authorId', as: 'mangas' })
Manga.belongsTo(User,  { foreignKey: 'authorId', as: 'author' })

Manga.hasMany(Chapter,    { foreignKey: 'mangaId', as: 'chapters', onDelete: 'CASCADE' })
Chapter.belongsTo(Manga,  { foreignKey: 'mangaId', as: 'manga' })

User.hasMany(ReadingProgress,    { foreignKey: 'userId', as: 'readingProgress' })
ReadingProgress.belongsTo(User,  { foreignKey: 'userId', as: 'user' })
ReadingProgress.belongsTo(Manga, { foreignKey: 'mangaId', as: 'manga' })
ReadingProgress.belongsTo(Chapter, { foreignKey: 'chapterId', as: 'chapter', onDelete: 'CASCADE' })
Manga.hasMany(ReadingProgress,   { foreignKey: 'mangaId', as: 'progressList', onDelete: 'CASCADE' })

User.hasMany(LibraryItem,    { foreignKey: 'userId', as: 'library' })
LibraryItem.belongsTo(User,  { foreignKey: 'userId', as: 'user' })
LibraryItem.belongsTo(Manga, { foreignKey: 'mangaId', as: 'manga' })
Manga.hasMany(LibraryItem,   { foreignKey: 'mangaId', as: 'libraryEntries', onDelete: 'CASCADE' })

ChapterView.belongsTo(Chapter, { foreignKey: 'chapterId', as: 'chapter' })
ChapterView.belongsTo(Manga,   { foreignKey: 'mangaId', as: 'manga', onDelete: 'CASCADE' })
ChapterView.belongsTo(User,    { foreignKey: 'userId', as: 'user' })
Chapter.hasMany(ChapterView,   { foreignKey: 'chapterId', as: 'views', onDelete: 'CASCADE' })

User.hasMany(Subscription,    { foreignKey: 'userId', as: 'subscriptions' })
Subscription.belongsTo(User,  { foreignKey: 'userId', as: 'user' })

User.hasMany(PublisherApplication,    { foreignKey: 'userId', as: 'publisherApplications' })
PublisherApplication.belongsTo(User,  { foreignKey: 'userId', as: 'user' })

Manga.hasMany(MangaComment,    { foreignKey: 'mangaId', as: 'comments', onDelete: 'CASCADE' })
MangaComment.belongsTo(Manga,  { foreignKey: 'mangaId', as: 'manga' })
MangaComment.belongsTo(User,   { foreignKey: 'userId', as: 'user' })
MangaComment.belongsTo(Chapter,{ foreignKey: 'chapterId', as: 'chapter', onDelete: 'CASCADE' })
User.hasMany(MangaComment,     { foreignKey: 'userId', as: 'mangaComments' })

Manga.hasMany(MangaRating,     { foreignKey: 'mangaId', as: 'ratings', onDelete: 'CASCADE' })
MangaRating.belongsTo(Manga,   { foreignKey: 'mangaId', as: 'manga' })
MangaRating.belongsTo(User,    { foreignKey: 'userId', as: 'user' })
User.hasMany(MangaRating,      { foreignKey: 'userId', as: 'mangaRatings' })

// ── MANGA FOLLOW ASSOCIATIONS ───────────────────────
User.hasMany(MangaFollow,    { foreignKey: 'userId', as: 'mangaFollows', onDelete: 'CASCADE' })
MangaFollow.belongsTo(User,  { foreignKey: 'userId', as: 'follower' })
MangaFollow.belongsTo(Manga, { foreignKey: 'mangaId', as: 'manga' })
MangaFollow.belongsTo(User,  { foreignKey: 'authorId', as: 'author' })
Manga.hasMany(MangaFollow,   { foreignKey: 'mangaId', as: 'followers', onDelete: 'CASCADE' })

// ── COINS ASSOCIATIONS ──────────────────────────────
User.hasOne(CoinWallet,   { foreignKey: 'userId', as: 'coinWallet', onDelete: 'CASCADE' })
CoinWallet.belongsTo(User, { foreignKey: 'userId', as: 'user' })

User.hasMany(CoinTransaction,   { foreignKey: 'userId', as: 'coinTransactions', onDelete: 'CASCADE' })
CoinTransaction.belongsTo(User, { foreignKey: 'userId', as: 'user' })

User.hasMany(CoinPurchaseRequest,   { foreignKey: 'userId', as: 'coinPurchases', onDelete: 'CASCADE' })
CoinPurchaseRequest.belongsTo(User, { foreignKey: 'userId', as: 'user' })

User.hasMany(ChapterUnlock,    { foreignKey: 'userId', as: 'chapterUnlocks', onDelete: 'CASCADE' })
ChapterUnlock.belongsTo(User,  { foreignKey: 'userId', as: 'user' })
ChapterUnlock.belongsTo(Chapter, { foreignKey: 'chapterId', as: 'chapter' })
ChapterUnlock.belongsTo(Manga, { foreignKey: 'mangaId', as: 'manga' })
Manga.hasMany(ChapterUnlock,   { foreignKey: 'mangaId', as: 'unlocks', onDelete: 'CASCADE' })
Chapter.hasMany(ChapterUnlock, { foreignKey: 'chapterId', as: 'unlocks', onDelete: 'CASCADE' })


// ╔═══════════════════════════════════════════════════════════╗
// ║                          FANDOM                             ║
// ╚═══════════════════════════════════════════════════════════╝

// ══ COSPLAY ENTRY (participation concours cosplay) ══════
const CosplayEntry = sequelize.define('CosplayEntry', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:      { type: DataTypes.UUID, allowNull: false },
  pseudo:      { type: DataTypes.STRING(50) },          // dénormalisé
  characterName: { type: DataTypes.STRING(120), allowNull: false }, // perso incarné
  animeName:   { type: DataTypes.STRING(120) },         // anime source
  description: { type: DataTypes.TEXT },
  // Photo cosplay en base64
  imageData:   { type: DataTypes.TEXT, allowNull: false },
  imageMime:   { type: DataTypes.STRING(50), defaultValue: 'image/jpeg' },
  voteCount:   { type: DataTypes.INTEGER, defaultValue: 0 },
  // Modération
  status:      { type: DataTypes.ENUM('pending','approved','rejected'), defaultValue: 'approved' },
  // (approved par défaut = direct visible ; passe en 'pending' si tu veux valider avant)
  adminNotes:  { type: DataTypes.TEXT },
}, {
  tableName: 'cosplay_entries', timestamps: true,
  indexes: [
    { fields: ['userId'] },
    { fields: ['status','voteCount'] },
  ]
})

// ══ COSPLAY VOTE (1 vote par user par cosplay) ══════════
const CosplayVote = sequelize.define('CosplayVote', {
  id:       { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:   { type: DataTypes.UUID, allowNull: false },
  entryId:  { type: DataTypes.UUID, allowNull: false },
}, {
  tableName: 'cosplay_votes', timestamps: true,
  indexes: [{ unique: true, fields: ['userId','entryId'] }]  // pas de double vote
})

// ══ QUIZ QUESTION (questions otaku, gérées par admin) ═══
const QuizQuestion = sequelize.define('QuizQuestion', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  question:    { type: DataTypes.TEXT, allowNull: false },
  // 4 options stockées en JSON : ['opt A','opt B','opt C','opt D']
  options:     { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  correctIndex:{ type: DataTypes.INTEGER, allowNull: false }, // index de la bonne réponse (0-3)
  category:    { type: DataTypes.STRING(60), defaultValue: 'general' }, // 'naruto','onepiece'...
  difficulty:  { type: DataTypes.ENUM('facile','moyen','difficile'), defaultValue: 'moyen' },
  points:      { type: DataTypes.INTEGER, defaultValue: 10 },
  isActive:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, {
  tableName: 'quiz_questions', timestamps: true,
  indexes: [{ fields: ['isActive','category'] }]
})

// ══ QUIZ SCORE (meilleur score d'un user) ═══════════════
const QuizScore = sequelize.define('QuizScore', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:       { type: DataTypes.UUID, allowNull: false },
  pseudo:       { type: DataTypes.STRING(50) },
  bestScore:    { type: DataTypes.INTEGER, defaultValue: 0 },   // meilleur score atteint
  totalGames:   { type: DataTypes.INTEGER, defaultValue: 0 },   // parties jouées
  totalCorrect: { type: DataTypes.INTEGER, defaultValue: 0 },   // bonnes réponses cumulées
  lastPlayedAt: { type: DataTypes.DATE },
}, {
  tableName: 'quiz_scores', timestamps: true,
  indexes: [
    { unique: true, fields: ['userId'] },
    { fields: ['bestScore'] },
  ]
})

// ══ GAME SCORE (mini-jeux génériques : memory, etc.) ════
const GameScore = sequelize.define('GameScore', {
  id:         { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:     { type: DataTypes.UUID, allowNull: false },
  pseudo:     { type: DataTypes.STRING(50) },
  gameKey:    { type: DataTypes.STRING(40), allowNull: false }, // 'memory','reaction'...
  bestScore:  { type: DataTypes.INTEGER, defaultValue: 0 },
  totalPlays: { type: DataTypes.INTEGER, defaultValue: 0 },
  lastPlayedAt: { type: DataTypes.DATE },
}, {
  tableName: 'game_scores', timestamps: true,
  indexes: [
    { unique: true, fields: ['userId','gameKey'] },
    { fields: ['gameKey','bestScore'] },
  ]
})

// ══ FANDOM PAGE CONFIG (singleton, titraille/badge admin-gérés) ══
const FandomPageConfig = sequelize.define('FandomPageConfig', {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  titleF:       { type: DataTypes.STRING(200), defaultValue: 'FANDOM ARENA' },
  titleE:       { type: DataTypes.STRING(200), defaultValue: 'FANDOM ARENA' },
  badgeF:       { type: DataTypes.STRING(200), defaultValue: 'ESPACE FANDOM' },
  badgeE:       { type: DataTypes.STRING(200), defaultValue: 'FANDOM SPACE' },
  subtitleF:    { type: DataTypes.TEXT },
  subtitleE:    { type: DataTypes.TEXT },
  eventDateStart: { type: DataTypes.DATEONLY },
  eventDateEnd:   { type: DataTypes.DATEONLY },
}, { tableName: 'fandom_page_configs', timestamps: true })

// ══ FANDOM ACTIVITY (cartes d'activités, gérées par admin) ══
const FandomActivity = sequelize.define('FandomActivity', {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  titleF:      { type: DataTypes.STRING(150), allowNull: false },
  titleE:      { type: DataTypes.STRING(150) },
  descF:       { type: DataTypes.TEXT },
  descE:       { type: DataTypes.TEXT },
  icon:        { type: DataTypes.STRING(10), defaultValue: '🎮' },
  linkTab:     { type: DataTypes.ENUM('cosplay','quizz','classement','custom'), defaultValue: 'custom' },
  externalUrl: { type: DataTypes.STRING(500) },
  imageData:   { type: DataTypes.TEXT },
  imageMime:   { type: DataTypes.STRING(50) },
  order:       { type: DataTypes.INTEGER, defaultValue: 0 },
  isActive:    { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'fandom_activities', timestamps: true, indexes: [{ fields: ['isActive','order'] }] })

// ╔═══════════════════════════════════════════════════════════╗
// ║                  ANIME SCHEDULE — NOUVEAU                  ║
// ╚═══════════════════════════════════════════════════════════╝

// ══ ANIME (planning à venir/en cours, thèmes/openings/persos) ══
const Anime = sequelize.define('Anime', {
  id:              { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  titleF:          { type: DataTypes.STRING(200), allowNull: false },
  titleE:          { type: DataTypes.STRING(200) },
  synopsisF:       { type: DataTypes.TEXT },
  synopsisE:       { type: DataTypes.TEXT },
  coverImageData:  { type: DataTypes.TEXT },
  coverImageMime:  { type: DataTypes.STRING(50) },
  status:          { type: DataTypes.ENUM('upcoming','airing','ended'), defaultValue: 'upcoming' },
  month:           { type: DataTypes.DATEONLY, allowNull: false }, // 1er jour du mois concerné
  weekday:         { type: DataTypes.STRING(20) }, // ex. 'Samedi'
  studio:          { type: DataTypes.STRING(120) },
  openingTitle:    { type: DataTypes.STRING(150) },
  openingUrl:      { type: DataTypes.STRING(500) },
  malId:          { type: DataTypes.INTEGER },
  themes:         { type: DataTypes.JSONB, defaultValue: [] },
  themesSyncedAt:  { type: DataTypes.DATE },
  themesAttemptedAt: { type: DataTypes.DATE },
  themesLocked: { type: DataTypes.BOOLEAN, defaultValue: false, allowNull: false },
  themesHidden: { type: DataTypes.BOOLEAN, defaultValue: false, allowNull: false },
  themesError: { type: DataTypes.STRING(500) },
  characters:      { type: DataTypes.JSONB, defaultValue: [] }, // [{ name, role, imageUrl }]
  // ── SYNCHRONISATION AUTOMATIQUE ────────────────────
  // 'manual' : saisi par l'admin — le bot n'y touche JAMAIS.
  // 'auto'   : importé depuis AniList, rafraîchi à chaque passage du bot.
  source:          { type: DataTypes.ENUM('manual','auto'), defaultValue: 'manual' },
  externalSource:  { type: DataTypes.STRING(20) },   // 'anilist'
  externalId:      { type: DataTypes.INTEGER },      // identifiant AniList

  // Verrou anti-écrasement : dès que l'admin modifie une fiche importée,
  // elle est verrouillée et le bot la contourne définitivement. Sans ça,
  // chaque synchronisation nocturne effacerait le travail fait à la main.
  isLocked:        { type: DataTypes.BOOLEAN, defaultValue: false },

  // Affiches servies depuis le CDN AniList plutôt que stockées en base :
  // 40 animés × ~250 Ko de base64 à chaque passage feraient gonfler la base
  // de plusieurs mégaoctets par jour. Les champs base64 restent utilisés
  // pour les fiches saisies à la main.
  coverImageUrl:   { type: DataTypes.STRING(500) },
  bannerImageUrl:  { type: DataTypes.STRING(500) },

  // ── Métadonnées AniList ────────────────────────────
  score:           { type: DataTypes.INTEGER },      // note moyenne /100
  popularity:      { type: DataTypes.INTEGER },      // sert au tri du carrousel
  episodes:        { type: DataTypes.INTEGER },
  genres:          { type: DataTypes.JSONB, defaultValue: [] },
  siteUrl:         { type: DataTypes.STRING(300) },
  trailerUrl:      { type: DataTypes.STRING(300) },

  // Prochain épisode : c'est ce qui alimente « ça sort cette semaine ».
  nextEpisodeNumber: { type: DataTypes.INTEGER },
  nextEpisodeAt:     { type: DataTypes.DATE },
  syncedAt:          { type: DataTypes.DATE },

  order:           { type: DataTypes.INTEGER, defaultValue: 0 },
  isActive:        { type: DataTypes.BOOLEAN, defaultValue: true },
}, {
  tableName: 'animes', timestamps: true,
  indexes: [
    { fields: ['month','status'] },
    { fields: ['status','nextEpisodeAt'] },
    // Empêche le bot de créer un doublon si une fiche existe déjà.
    { unique: true, fields: ['externalSource','externalId'] },
  ],
})

// ── FANDOM ASSOCIATIONS ─────────────────────────────
User.hasMany(CosplayEntry,    { foreignKey: 'userId', as: 'cosplayEntries', onDelete: 'CASCADE' })
CosplayEntry.belongsTo(User,  { foreignKey: 'userId', as: 'user' })
CosplayEntry.hasMany(CosplayVote, { foreignKey: 'entryId', as: 'votes', onDelete: 'CASCADE' })
CosplayVote.belongsTo(CosplayEntry, { foreignKey: 'entryId', as: 'entry' })
CosplayVote.belongsTo(User,   { foreignKey: 'userId', as: 'user' })
User.hasMany(CosplayVote,     { foreignKey: 'userId', as: 'cosplayVotes', onDelete: 'CASCADE' })

User.hasMany(QuizScore,       { foreignKey: 'userId', as: 'quizScores', onDelete: 'CASCADE' })
QuizScore.belongsTo(User,     { foreignKey: 'userId', as: 'user' })

User.hasMany(GameScore,       { foreignKey: 'userId', as: 'gameScores', onDelete: 'CASCADE' })
GameScore.belongsTo(User,     { foreignKey: 'userId', as: 'user' })

// ⚠️ Ajoute ces modèles à ton module.exports :
//   CosplayEntry, CosplayVote, QuizQuestion, QuizScore, GameScore,

// ══ FACTURATION ═══════════════════════════════════════
// Une facture peut être créée de deux façons :
//   - 'auto'   : générée depuis une commande boutique existante (orderId rempli)
//   - 'manual' : saisie de A à Z par l'admin (vente en main propre, prestation,
//                sponsoring…), sans commande associée
// Dans les deux cas la facture est un document FIGÉ : une fois émise, elle
// recopie les montants au lieu de les recalculer depuis la commande, qui peut
// changer après coup. Une facture qui change rétroactivement n'a aucune valeur.
const Invoice = sequelize.define('Invoice', {
  id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  invoiceNumber: { type: DataTypes.STRING(24), unique: true },  // FA-2026-00042
  source:        { type: DataTypes.ENUM('manual','auto'), defaultValue: 'manual' },
  orderId:       { type: DataTypes.UUID, allowNull: true },     // rempli si source='auto'
  userId:        { type: DataTypes.UUID, allowNull: true },     // client inscrit, si connu

  // ── Identité du client (recopiée, jamais jointe) ───
  clientName:     { type: DataTypes.STRING(120), allowNull: false },
  clientPhone:    { type: DataTypes.STRING(30) },
  clientEmail:    { type: DataTypes.STRING(160) },
  clientCity:     { type: DataTypes.STRING(60),  defaultValue: 'Yaoundé' },
  clientQuartier: { type: DataTypes.STRING(120) },
  clientAddress:  { type: DataTypes.TEXT },

  // ── Localisation de livraison ──────────────────────
  // Déduites du quartier via la table de référence côté frontend, mais
  // remplaçables : un admin qui connaît l'adresse exacte peut coller les
  // coordonnées GPS relevées sur le terrain, qui priment toujours.
  destLat:       { type: DataTypes.DECIMAL(9,6), allowNull: true },
  destLng:       { type: DataTypes.DECIMAL(9,6), allowNull: true },
  destLandmark:  { type: DataTypes.STRING(160) },  // « en face de la pharmacie du Soleil »

  // ── Lignes de facture ──────────────────────────────
  // [{ label, qty, unitPrice, total }] — montants entiers en FCFA
  items:         { type: DataTypes.JSONB, defaultValue: [] },

  // ── Montants (entiers, FCFA — le XAF n'a pas de sous-unité) ──
  subtotal:      { type: DataTypes.INTEGER, defaultValue: 0 },
  discount:      { type: DataTypes.INTEGER, defaultValue: 0 },
  shipping:      { type: DataTypes.INTEGER, defaultValue: 0 },
  // Taux en POINTS DE BASE entiers : 1925 = 19,25 % (TVA camerounaise).
  // Stocker un flottant produirait des factures fausses au franc près.
  taxRate:       { type: DataTypes.INTEGER, defaultValue: 0 },
  taxLabel:      { type: DataTypes.STRING(40), defaultValue: 'TVA' },
  taxAmount:     { type: DataTypes.INTEGER, defaultValue: 0 },
  total:         { type: DataTypes.INTEGER, defaultValue: 0 },
  currency:      { type: DataTypes.STRING(8), defaultValue: 'FCFA' },

  // ── Cycle de vie ───────────────────────────────────
  // draft    : brouillon, modifiable
  // issued   : émise, remise au client, figée
  // partial  : un acompte a été encaissé, le solde reste dû
  // paid     : intégralement réglée
  // cancelled: annulée (terminal)
  status:        { type: DataTypes.ENUM('draft','issued','partial','paid','cancelled'), defaultValue: 'draft' },

  // ── Encaissements ──────────────────────────────────
  // `status` n'est JAMAIS posé à la main pour partial/paid : il se déduit de
  // `amountPaid` face à `total`. Un statut saisi manuellement se
  // désynchroniserait des montants dès le premier acompte et la facture
  // mentirait sur sa propre réalité comptable.
  amountPaid:    { type: DataTypes.INTEGER, defaultValue: 0 },
  // Historique des versements : [{ amount, method, at, by, note }]
  // Conservé même après annulation — c'est une trace comptable.
  payments:      { type: DataTypes.JSONB, defaultValue: [] },
  paymentMethod: { type: DataTypes.STRING(30) },
  paidAt:        { type: DataTypes.DATE },
  dueAt:         { type: DataTypes.DATE },
  issuedAt:      { type: DataTypes.DATE },
  issuedBy:      { type: DataTypes.UUID },       // admin qui a émis
  notes:         { type: DataTypes.TEXT },       // visible sur la facture
  adminNotes:    { type: DataTypes.TEXT },       // interne, jamais imprimé
  deletedAt:     { type: DataTypes.DATE },
}, {
  tableName: 'invoices',
  timestamps: true,
  paranoid: true,   // aucune suppression physique d'un document comptable
  indexes: [
    { unique: true, fields: ['invoiceNumber'] },
    { fields: ['status','createdAt'] },
    { fields: ['clientPhone'] },
    { fields: ['orderId'] },
  ],
})


// ── FACTURATION ASSOCIATIONS ────────────────────────
// SET NULL et non CASCADE : supprimer une commande ou un compte ne doit jamais
// faire disparaître la facture correspondante — c'est une pièce comptable.
Invoice.belongsTo(Order, { foreignKey: 'orderId', as: 'order', onDelete: 'SET NULL' })
Invoice.belongsTo(User,  { foreignKey: 'userId',  as: 'client', onDelete: 'SET NULL' })
User.hasMany(Invoice,    { foreignKey: 'userId',  as: 'invoices' })


// ══ SYNC ══════════════════════════════════════════════
const syncDatabase = async (force = false) => {
  await sequelize.sync({ force, alter: !force })
  console.log(`✅ Tables PostgreSQL ${force ? 'réinitialisées' : 'synchronisées'}`)

  // Garde-fou : le site doit toujours avoir au moins un administrateur.
  //
  // Quatre routes écrasaient autrefois `User.role` sans condition ; révoquer
  // son propre statut d'éditeur suffisait à se rétrograder en `user`. Sans
  // second compte à privilèges, le site devenait totalement inadministrable,
  // et le symptôme (403 partout) ne désignait pas sa cause.
  //
  // `utils/roles.js` empêche désormais la rétrogradation, mais on vérifie
  // quand même à chaque démarrage : une alerte visible vaut mieux qu'une
  // découverte le jour où on en a besoin.
  try {
    const staff = await User.count({ where: { role: ['admin', 'superadmin'] } })
    if (staff === 0) {
      console.error('')
      console.error('🔴 ═══════════════════════════════════════════════════')
      console.error('🔴  AUCUN COMPTE ADMINISTRATEUR EN BASE')
      console.error('🔴  Toutes les routes /api/admin/* répondront 403.')
      console.error('🔴  Réparer :  node utils/userRole.js <email> superadmin')
      console.error('🔴 ═══════════════════════════════════════════════════')
      console.error('')
    } else {
      console.log(`✅ ${staff} compte(s) administrateur actif(s)`)
    }
  } catch (err) { console.warn('⚠️ Vérification des comptes admin ignorée:', err.message) }
  // Rattrapage des slugs de boutiques : les partenaires créés avant
  // l'ajout du champ n'en ont pas, et leur vitrine serait inaccessible.
  // Le hook beforeValidate ne couvre que les créations, pas les lignes
  // déjà en base — ce rattrapage est donc nécessaire une seule fois.
  try {
    const sansSlug = await Supplier.findAll({
      where: { slug: null },
      attributes: ['id', 'name'],
    })
    for (const sup of sansSlug) {
      const slug = await generateUniqueSlug(
        sup.name || 'boutique',
        async (c) => !!(await Supplier.findOne({ where: { slug: c }, attributes: ['id'] })),
      )
      await Supplier.update({ slug }, { where: { id: sup.id }, hooks: false })
      console.log(`✅ Slug boutique généré : ${sup.name} → /boutique/${slug}`)
    }
  } catch (err) { console.warn('⚠️ Rattrapage des slugs boutiques ignoré:', err.message) }
  // Le site est lancé : on retire l'ancien message "countdown de lancement"
  // s'il traîne encore dans la config Hero existante (le simple changement
  // de defaultValue ci-dessus n'affecte pas une ligne déjà créée en base).
  try {
    const oldTaglines = [
      'EN COURS · DEPUIS LE 30 JUIN 2026 · CAMEROUN', 'LANCEMENT · 30 JUIN 2026 · CAMEROUN',
      'Goodies Anime · Livraison Cameroun',
    ]
    const hero = await HeroConfig.findOne({ where: { isActive: true } })
    if (hero && oldTaglines.includes(hero.taglineF)) {
      await hero.update({
        taglineF: "Tente l'expérience Otaku",
        taglineE: 'Try the Otaku experience',
      })
      console.log('✅ Tagline Hero : message obsolète remplacé')
    }
  } catch (err) { console.warn('⚠️ Correction tagline Hero ignorée:', err.message) }

  // Corrige les contraintes de clé étrangère existantes (chapterId/mangaId) qui
  // n'étaient pas en ON DELETE CASCADE — sync({alter:true}) ne modifie pas les
  // contraintes déjà créées, donc on le fait explicitement ici. Sans ça, supprimer
  // un manga/chapitre ayant des vues, favoris, notes ou commentaires échoue avec
  // une erreur de contrainte de clé étrangère brute.
  try {
    const [rows] = await sequelize.query(`
      SELECT tc.constraint_name, tc.table_name, kcu.column_name,
             rc.delete_rule, ccu.table_name AS referenced_table, ccu.column_name AS referenced_column
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
      JOIN information_schema.referential_constraints rc
        ON tc.constraint_name = rc.constraint_name AND tc.table_schema = rc.constraint_schema
      JOIN information_schema.constraint_column_usage ccu
        ON rc.unique_constraint_name = ccu.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        AND kcu.column_name IN ('chapterId','mangaId')
        AND rc.delete_rule != 'CASCADE'
    `)
    for (const r of rows) {
      try {
        await sequelize.query(`ALTER TABLE "${r.table_name}" DROP CONSTRAINT "${r.constraint_name}"`)
        await sequelize.query(`ALTER TABLE "${r.table_name}" ADD CONSTRAINT "${r.constraint_name}" FOREIGN KEY ("${r.column_name}") REFERENCES "${r.referenced_table}"("${r.referenced_column}") ON DELETE CASCADE`)
        console.log(`✅ Contrainte ${r.constraint_name} (${r.table_name}.${r.column_name}) passée en ON DELETE CASCADE`)
      } catch (err) { console.warn(`⚠️ Impossible de corriger ${r.constraint_name}:`, err.message) }
    }
  } catch (err) { console.warn('⚠️ Vérification des contraintes FK ignorée:', err.message) }
}

module.exports = {
  sequelize, syncDatabase,
  // Existants
  User, Product, Order, Event, EventRegistration,
  Contact, Wishlist, Newsletter, Supplier, HeroConfig, MembershipRequest,
  // Manga Platform
  Manga, Chapter, ReadingProgress, LibraryItem, ChapterView,
  Subscription, PublisherApplication, MangaComment, MangaRating,
  MangaFollow,    // ← NOUVEAU
  // Coins
  CoinWallet, CoinTransaction, CoinPurchaseRequest, ChapterUnlock,
  //fandom
  CosplayEntry, CosplayVote, QuizQuestion, QuizScore, GameScore,
  FandomPageConfig, FandomActivity,
  // Anime schedule
  Anime,
  // Facturation
  Invoice,
}
