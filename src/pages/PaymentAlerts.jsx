import {useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {createPortal} from 'react-dom'
import {BellRing, Volume2, VolumeX, X} from 'lucide-react'
import {request} from '../api'
import {paymentDelta} from './contestPayments.mjs'
import './PaymentAlerts.css'

const preference = 'op-contest-sound'
let audio
async function enableAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext
  audio ??= new Audio()
  if (audio.state !== 'running') await audio.resume()
  return audio.state === 'running'
}

function ping() {
  if (audio?.state !== 'running') return false
  const at = audio.currentTime
  const tone = audio.createOscillator()
  const gain = audio.createGain()
  tone.frequency.setValueAtTime(880, at)
  tone.frequency.exponentialRampToValueAtTime(1180, at + .09)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(.105, at + .015)
  gain.gain.exponentialRampToValueAtTime(.0001, at + .44)
  tone.connect(gain).connect(audio.destination)
  tone.start(at)
  tone.stop(at + .45)
  return true
}

function ringOnce(account, added) {
  const play = () => {
    if (audio?.state !== 'running' || localStorage.getItem(preference) === 'off') return
    const key = 'op-contest-last-' + account
    const signature = [...added].sort().join('|')
    if (localStorage.getItem(key) === signature) return
    if (ping()) localStorage.setItem(key,signature)
  }
  if (navigator.locks) navigator.locks.request('op-contest-ping', play).catch(()=>{})
  else play()
}

export function usePaymentAlerts(user, reload) {
  const account = ['admin','superadmin'].includes(user?.role) ? user.id : null
  const [count,setCount] = useState(null)
  const [notice,setNotice] = useState(0)
  const [offline,setOffline] = useState(false)
  const [sound,setSound] = useState(() => localStorage.getItem(preference) === 'off' ? 'off'
    : audio?.state === 'running' ? 'on' : 'locked')

  useEffect(() => {
    if (!account) return
    const unlock = event => {
      if (event.target.closest?.('.paymentSound') || localStorage.getItem(preference) === 'off') return
      enableAudio().then(ok => setSound(ok ? 'on' : 'locked')).catch(()=>setSound('locked'))
    }
    const sync = e => {
      if (e.key === preference) setSound(e.newValue === 'off' ? 'off' : audio?.state === 'running' ? 'on' : 'locked')
    }
    window.addEventListener('pointerup',unlock)
    window.addEventListener('keydown',unlock)
    window.addEventListener('storage',sync)
    return () => {
      window.removeEventListener('pointerup',unlock)
      window.removeEventListener('keydown',unlock)
      window.removeEventListener('storage',sync)
    }
  },[account])

  useEffect(() => {
    let live = true, timer, previous, revision, running = false
    setNotice(0)
    setCount(null)
    if (!account) return
    async function listen() {
      if (!live || running) return
      clearTimeout(timer)
      running = true
      let delay = 350
      try {
        const data = await request('GET','/api/contest/pending-payments' +
          (revision ? '?since=' + encodeURIComponent(revision) : ''))
        if (!live) return
        if (!Array.isArray(data?.items) || !data.revision) throw new Error('Unavailable')
        revision = data.revision
        const {current, added, changed} = paymentDelta(previous,data.items)
        previous = current
        setCount(current.size)
        setOffline(false)
        if (changed) reload?.(n => n + 1)
        if (changed) setNotice(added.length)
        if (added.length) ringOnce(account,added)
      } catch (err) {
        if (!live) return
        setOffline(true)
        setCount(null)
        delay = err.status === 429 ? 60000 : 10000
      } finally {
        running = false
        if (live) timer = setTimeout(listen,delay)
      }
    }
    listen()
    window.addEventListener('online',listen)
    return () => {
      live = false
      clearTimeout(timer)
      window.removeEventListener('online',listen)
    }
  },[account,reload])

  async function toggle() {
    if (sound === 'on') {
      localStorage.setItem(preference,'off')
      setSound('off')
      return
    }
    try {
      if (await enableAudio()) {
        localStorage.setItem(preference,'on')
        setSound('on')
        ping()
      } else setSound('blocked')
    } catch {setSound('blocked')}
  }
  return { count, notice, sound, toggle, offline, dismiss:()=>setNotice(0) }
}

export function PaymentAlerts({alerts}) {
  const {count,notice,sound,toggle,offline,dismiss} = alerts
  const enabled = sound === 'on'
  const label = enabled ? 'Couper le son des paiements du concours' : 'Activer le son des paiements du concours'
  return <>
    <button type="button" className="paymentSound" title={label} aria-label={label} aria-pressed={enabled} onClick={toggle}>
      {enabled ? <Volume2 size={18}/> : <VolumeX size={18}/>}
      <span>{enabled ? 'Son activé' : sound==='blocked' ? 'Son bloqué' : 'Activer le son'}</span>
    </button>
    {offline && <span role="status" className="paymentOffline">Alertes en pause</span>}
    {notice > 0 && count > 0 && createPortal(
      <aside className="paymentNotice" role="status" aria-live="polite">
        <BellRing size={23}/>
        <div>
          <strong>{notice === 1 ? 'Nouvelle demande de paiement' : notice + ' nouvelles demandes de paiement'}</strong>
          <p>Concours · {count} à vérifier</p>
          <Link onClick={dismiss} to="/fandom?tab=concours&vue=gestion&suivi=paiements">Voir les paiements →</Link>
        </div>
        <button type="button" aria-label="Fermer la notification" onClick={dismiss}><X size={18}/></button>
      </aside>, document.body)}
  </>
}
