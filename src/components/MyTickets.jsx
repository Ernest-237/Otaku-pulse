// src/components/MyTickets.jsx — "Mes billets" partagé (Carte Membre + Profil)
// Affiche les inscriptions de l'utilisateur à trois états : liste d'attente,
// réservé (paiement en attente), ou billet confirmé (paiement validé par l'admin).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { eventsApi } from '../api'
import TicketStub from './ui/TicketStub'
import { IconTicket } from './icons'
import styles from './MyTickets.module.css'

function statusMeta(reg) {
  if (reg.status === 'cancelled' || reg.event?.status === 'cancelled') return { color: '#a75353', label: 'ANNULÉ', active: false }
  if (reg.status === 'waitlist') {
    return { color: '#f59e0b', label: "🕒 LISTE D'ATTENTE", active: false }
  }
  if (reg.checkedInAt) return { color: '#777', label: 'ENTRÉE ENREGISTRÉE', active: false }
  if (reg.status === 'confirmed' && reg.paymentStatus === 'paid' && reg.ticketIssuedAt) {
    return { color: '#22c55e', label: '✅ BILLET CONFIRMÉ', active: true }
  }
  return { color: '#fb923c', label: '🟠 PAIEMENT EN ATTENTE', active: false }
}

export default function MyTickets({ title = 'Mes billets', showEmptyState = false, className = '' }) {
  const { user } = useAuth()
  const toast = useToast()
  const { data, loading, error, execute: refetch } = useApi(
    () => user ? eventsApi.getMine() : Promise.resolve({ registrations: [] }),
    [user?.id], true
  )
  const [busyId, setBusyId] = useState(null)
  const [ticketUrl, setTicketUrl] = useState('')

  const registrations = data?.registrations || []

  const cancel = async (registrationId) => {
    if (busyId || !confirm('Annuler cette réservation ? Un paiement déjà effectué doit être remboursé par l’équipe.')) return
    setBusyId(registrationId)
    try {
      await eventsApi.cancel(registrationId)
      toast.success('Inscription annulée')
      refetch()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <p role="status">Chargement des billets…</p>
  if (error) return <p role="alert" className="editorial-notice">{error} <button onClick={refetch}>Réessayer</button></p>
  if (registrations.length === 0) {
    if (!showEmptyState) return null
    return (
      <div className={`${styles.empty} ${className}`}>
        <IconTicket size={32} />
        <p>Tu n'as pas encore réservé de billet.</p>
        <Link to="/evenements">Voir l’agenda ↗</Link>
      </div>
    )
  }

  return (
    <div className={className}>
      {title && <h3 className={styles.title}><IconTicket size={18} /> {title}</h3>}
      {ticketUrl && <p><a href={ticketUrl} target="_blank" rel="noreferrer">Ouvrir mon billet ↗</a></p>}
      <div className={styles.grid}>
        {registrations.map(reg => {
          const s = statusMeta(reg)
          return (
            <TicketStub
              key={reg.id}
              color={s.color}
              icon="🎟️"
              statusLabel={s.label}
              statusActive={s.active}
              title={reg.event?.titleF || 'Événement'}
              subtitle={reg.event?.date ? new Date(`${reg.event.date.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day:'2-digit', month:'short', year:'numeric' }) : ''}
              meta={[
                { label: 'Lieu', value: reg.event?.venue || reg.event?.city || '—' },
                { label: 'Invités', value: reg.guests || 1 },
              ]}
              code={reg.ticketCode || reg.id.slice(0, 8).toUpperCase()}
              footer={
                <>{reg.status !== 'cancelled' && <button className={styles.cancelBtn} disabled={!!busyId} onClick={async () => {
                  setBusyId(reg.id)
                  try { const result = await eventsApi.ticketLink(reg.id); setTicketUrl(result.path) } catch(err) { toast.error(err.message) } finally { setBusyId(null) }
                }}>Afficher mon billet</button>}
                {reg.status !== 'cancelled' && !reg.checkedInAt && <button className={styles.cancelBtn} disabled={!!busyId} onClick={() => cancel(reg.id)}>Annuler</button>}</>
              }
            />
          )
        })}
      </div>
    </div>
  )
}
