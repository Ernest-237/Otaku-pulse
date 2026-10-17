import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { eventsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import TicketStub from '../../components/ui/TicketStub'
import styles from './Ticket.module.css'

const states = {
  valid: ['Billet actif', '#24875b', 'Présente ce billet à l’entrée. Le contrôle est effectué par l’équipe.'],
  unpaid: ['Paiement à confirmer', '#c08031', 'Ce document est une réservation. Il ne donne pas encore accès à l’événement.'],
  waitlist: ['En liste d’attente', '#c08031', 'Aucune place attribuée pour le moment. Attends la confirmation avant de payer.'],
  cancelled: ['Billet annulé', '#a75353', 'Ce billet ne donne pas accès à l’événement. Contacte l’organisateur pour tout remboursement.'],
  used: ['Billet déjà utilisé', '#777', 'L’entrée de ce groupe a déjà été enregistrée.'],
  expired: ['Événement terminé', '#777', 'Ce billet n’est plus utilisable.'],
}
export default function TicketPage() {
  const { token } = useParams()
  const { data, loading, error, refresh } = useApi(() => eventsApi.getTicket(token), [token])
  useEffect(() => {
    const meta = document.createElement('meta'); meta.name = 'referrer'; meta.content = 'no-referrer'; document.head.appendChild(meta)
    const robots = document.createElement('meta'); robots.name = 'robots'; robots.content = 'noindex, nofollow'; document.head.appendChild(robots)
    return () => { meta.remove(); robots.remove() }
  }, [])
  const t = data?.ticket
  const [label, color, description] = states[t?.state] || states.unpaid
  return <main className={styles.page}>
    <Link to="/evenements" className={styles.brand}>OTAKU PULSE · BILLETTERIE</Link>
    <section className={styles.card}>
      {loading ? <p role="status">Chargement du billet…</p> : error ? <p role="alert">{error}</p> : t && <>
        <span className={styles.eyebrow}>TON PROCHAIN RENDEZ-VOUS</span>
        <h1>{label}</h1><p>{description}</p>
        <TicketStub color={color} icon="🎟️" title={t.event.titleF} subtitle={t.event.date} statusLabel={label} statusActive={t.state === 'valid'} code={t.ticketCode} meta={[{label:'Lieu',value:t.event.venue || t.event.city},{label:'Places',value:t.guests},{label:'Heure · Cameroun',value:t.event.timeStart || 'À préciser'}]} />
        <p>Organisateur : <strong>{t.event.organizerName || 'Otaku Pulse'}</strong></p>
        {t.state === 'unpaid' && <div className={styles.instructions}><h2>Régler auprès de l’organisateur</h2><strong>{Number(t.amount).toLocaleString('fr-FR')} FCFA pour le groupe</strong><p>{t.event.paymentInstructions || 'Contacte l’organisateur pour les modalités de règlement.'}</p><p>{t.event.organizerContact}</p><p>Ton lien reste le même après activation du billet.</p></div>}
        <small>Garde ce lien privé : il permet d’afficher ton billet.</small>
      </>}
      <div className={styles.actions}><button onClick={refresh} disabled={loading}>Actualiser le statut</button>{t?.state === 'valid' && <button onClick={() => window.print()}>Imprimer le billet</button>}</div>
    </section>
  </main>
}
