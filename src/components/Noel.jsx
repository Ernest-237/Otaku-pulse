import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import './noel.css'

function december() {
  return new Date().toLocaleString('en-US', {month:'numeric', timeZone:'Africa/Douala'}) === '12'
}

export default function Noel() {
  const { pathname } = useLocation()
  const [visible, show] = useState(false)
  const [season, setSeason] = useState(december)
  const quiet = /^\/(admin|profil|reservation|billet|otaku-verse|manga\/[^/]+\/chapter|checkout|paiement|lecture|login|panier|reader|commande)/.test(pathname)
  useEffect(() => {
    if (quiet) { show(false); return }
    let hide, last = 0
    const check = () => {
      setSeason(december())
      if (!december() || document.hidden || document.fullscreenElement ||
        document.querySelector('dialog[open],[aria-modal=true],input:focus,textarea:focus')) return
      if (Date.now() - last < 600000) return
      try {
        if (Date.now() - Number(localStorage.getItem('op-noel')) < 600000) return
        localStorage.setItem('op-noel', String(Date.now()))
      } catch { /* Storage may be blocked */ }
      last = Date.now()
      show(true)
      hide = setTimeout(() => show(false), 5200)
    }
    const first = setTimeout(check, 16000)
    const timer = setInterval(check, 30000)
    return () => { clearTimeout(first); clearTimeout(hide); clearInterval(timer) }
  }, [quiet])
  if (!season || quiet) return null
  return <>
    <div className="opSnow" aria-hidden="true">{[4,18,36,61,79,94].map((x,i)=>
      <i key={x} style={{left:x+'%',animationDelay:i*3.7+'s'}}>{i%2?'✦':'❄'}</i>)}</div>
    {visible && <aside className="opNoel">
      <svg viewBox="0 0 100 100" width="82" aria-hidden="true">
        <g stroke="#321c42" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          <path fill="#ed335f" d="M27 79Q14 92 44 94L75 91Q91 88 71 76Z"/>
          <path fill="#fff5eb" d="M17 47L13 16 40 34Q52 30 64 33L85 18 83 49C104 97 -3 97 17 47Z"/>
          <path fill="#ed335f" d="M25 33Q35 -1 66 9L91 26 75 27 75 34Z"/>
          <path fill="white" d="M26 29Q52 18 76 30Q85 37 74 43Q56 34 26 42Q17 37 26 29Z"/>
          <circle cx="90" cy="29" r="8" fill="white"/>
          <ellipse cx="34" cy="56" rx="6" ry="9" fill="#673798"/>
          <path d="M61 57Q67 49 73 56M44 64Q48 69 51 64Q55 69 58 63" fill="none"/>
        </g>
        <circle cx="32" cy="52" r="3" fill="white"/>
        <path stroke="#ff93ac" strokeWidth="5" strokeLinecap="round" d="M25 66h6m38 0h6"/>
        <path fill="#ffdb73" d="M50 77l4 7 8 1-6 5 2 8-8-4-8 4 2-8-6-5 8-1Z"/>
      </svg>
      <div><strong>Joyeux Noël !</strong><br/>Bonnes fêtes, nakama ✦</div>
      <button aria-label="Fermer les vœux" onClick={()=>show(false)}>×</button>
    </aside>}
  </>
}
