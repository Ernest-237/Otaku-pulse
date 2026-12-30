const COMPANY = {
  name:     process.env.COMPANY_NAME    || 'Otaku Pulse',
  tagline:  process.env.COMPANY_TAGLINE || "Vivez l'expérience Otaku · Cameroun",
  email:    process.env.COMPANY_EMAIL   || 'contact@otaku-pulse.com',
  phone:    process.env.COMPANY_PHONE   || '+237 670 63 36 70',
  website:  process.env.COMPANY_SITE    || 'otaku-pulse.com',
  address:  process.env.COMPANY_ADDRESS || 'Yaoundé · Douala · Bafoussam',
  // Champs légaux — à renseigner dès que la structure est enregistrée.
  // Laissés vides plutôt que remplis d'un numéro inventé : une facture portant
  // un identifiant fiscal faux est bien pire qu'une facture qui n'en porte pas.
  rccm:     process.env.COMPANY_RCCM    || '',
  niu:      process.env.COMPANY_NIU     || '',
  momoMtn:    process.env.COMPANY_MOMO_MTN    || '+237 670 63 36 70',
  momoOrange: process.env.COMPANY_MOMO_ORANGE || '+237 657 32 57 97',
}
module.exports = COMPANY
