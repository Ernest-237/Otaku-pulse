import { useEffect, useState } from 'react'
import { API_BASE, soundtracksApi } from '../../../api'
import { useApi } from '../../../hooks/useApi'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import { Field } from './EditorialSection'

export default function SoundtracksSection({ toast }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const { data, loading, error, refresh } = useApi(() => soundtracksApi.getAdmin({search,page,limit:15}),[search,page])
  const unavailable = !data || !!error
  const missingRoute = error?.includes('Route introuvable') && error.includes('/api/soundtracks')
  const botLabel = unavailable ? (loading ? 'vérification…' : 'état indisponible') : data.enabled ? 'actif · passage toutes les 6 heures' : 'désactivé'
  const videoLabel = unavailable ? (loading ? 'vérification…' : 'état indisponible') : data.videoProviderEnabled ? 'actives' : 'désactivées'
  useEffect(() => {
    if (!data?.sync?.running) return
    const timer = setInterval(refresh, 4000)
    return () => clearInterval(timer)
  }, [data?.sync?.running, refresh])
  async function update(id, values) {
    setBusy(true)
    try { await soundtracksApi.update(id,values); toast.success('Soundtracks mis à jour'); setEditing(null); refresh() } catch(err) { toast.error(err.message) } finally { setBusy(false) }
  }
  return <div className="editorial-admin">
    <div className="editorial-heading"><div><p className="editorial-eyebrow">OPENINGS & ENDINGS</p><h2>Otaku Soundtracks</h2><p>Import Jikan + vidéos AnimeThemes. Les retouches manuelles protègent le catalogue de cet animé.</p></div>
      <Button disabled={unavailable || loading || busy || data?.sync?.running || data?.enabled !== true} onClick={async () => { setBusy(true); try { const r=await soundtracksApi.sync(); toast.success(r.message); refresh() } catch(err) { toast.error(err.message) } finally { setBusy(false) } }}>{data?.sync?.running ? 'Import en cours…' : 'Synchroniser les génériques'}</Button>
    </div>
    <div className="adm-card"><p>Bot : {botLabel} · Vidéos AnimeThemes : {videoLabel}</p>{!unavailable && <p>Dernier import : {data?.sync?.lastRun ? `${new Date(data.sync.lastRun.finishedAt).toLocaleString('fr-FR')} · ${data.sync.lastRun.themes} animés traités` : 'Pas encore exécuté depuis le démarrage du serveur'}</p>}
      {!!data?.sync?.lastRun?.errors?.length && <details><summary>{data.sync.lastRun.errors.length} avertissement(s)</summary>{data.sync.lastRun.errors.map((e,i) => <p key={i}>{e}</p>)}</details>}
    </div>
    <Field label="Rechercher un animé"><input type="search" value={search} onChange={e => {setSearch(e.target.value);setPage(1)}} /></Field>
    {error && <div role="alert" className="editorial-notice">
      <strong>{missingRoute ? 'Le module Soundtracks n’est pas encore disponible sur le serveur API.' : 'Impossible de vérifier l’état du bot.'}</strong>
      <p>{missingRoute ? 'Mets à jour le backend avec le module Soundtracks et sa migration, puis redémarre-le. Si la mise à jour est déjà faite, vérifie que le site utilise le bon serveur API.' : error}</p>
      <p>Serveur utilisé : <code>{API_BASE || window.location.origin}</code></p>
      <button onClick={refresh} disabled={loading}>Vérifier à nouveau</button>
    </div>}
    <div className="editorial-list" aria-busy={loading}>{(data?.animes || []).map(a => <article className="editorial-row" key={a.id}><div><h3>{a.titleF}</h3><p>{(a.themes || []).filter(t=>t.kind==='OP').length} openings · {(a.themes || []).filter(t=>t.kind==='ED').length} endings · {a.themesHidden ? 'Masqué' : 'Visible'} · {a.themesLocked ? 'Retouches protégées' : a.isLocked ? 'Fiche anime verrouillée' : a.source === 'auto' ? 'Géré par le bot' : 'Manuel'}</p><small>{a.themesSyncedAt ? `Catalogue actualisé le ${new Date(a.themesSyncedAt).toLocaleString('fr-FR')}` : 'Pas encore importé'}{!a.malId && ' · Identifiant MyAnimeList manquant'}</small>{a.themesError && <p role="status">Dernier avertissement : {a.themesError}</p>}</div><div className="editorial-actions"><Button disabled={busy} onClick={()=>setEditing(a)}>Gérer les pistes</Button><Button disabled={busy} onClick={()=>update(a.id,{themesHidden:!a.themesHidden})}>{a.themesHidden?'Afficher':'Masquer'}</Button>{a.themesLocked && <Button disabled={busy} onClick={()=>update(a.id,{themesLocked:false})}>Rendre au bot</Button>}</div></article>)}</div>
    {!loading && !unavailable && !data.animes?.length && <p>Aucun animé. Importe le planning Anime ou ajoute une fiche manuelle.</p>}
    <div className="editorial-pagination"><Button disabled={page===1||loading} onClick={()=>setPage(p=>p-1)}>Précédent</Button><span>Page {page} · {data?.total || 0} animés</span><Button disabled={page*15 >= (data?.total || 0)||loading} onClick={()=>setPage(p=>p+1)}>Suivant</Button></div>
    {editing && <ThemeEditor anime={editing} busy={busy} onClose={()=>!busy&&setEditing(null)} onSave={themes=>update(editing.id,{themes})} />}
  </div>
}
function ThemeEditor({anime,busy,onSave,onClose}) {
  const [themes,setThemes] = useState((anime.themes || []).map(t=>({...t})))
  const change=(i,key,value)=>setThemes(ts=>ts.map((t,n)=>n===i?{...t,[key]:value}:t))
  return <Modal isOpen wide dismissible={!busy} onClose={onClose} title={`Génériques · ${anime.titleF}`}><form className="editorial-form" onSubmit={e=>{e.preventDefault();onSave(themes)}}><p>Ajoute une vidéo YouTube vérifiée pour la lecture intégrée ou conserve la vidéo AnimeThemes importée. L’enregistrement protège tes corrections.</p>
    {themes.map((t,i)=><fieldset key={i}><legend>Piste {i+1}</legend><div className="editorial-grid"><Field label="Type"><select value={t.kind} onChange={e=>change(i,'kind',e.target.value)}><option>OP</option><option>ED</option></select></Field><Field label="Titre"><input required maxLength={350} value={t.title} onChange={e=>change(i,'title',e.target.value)} /></Field><Field label="Artiste"><input maxLength={200} value={t.artist || ''} onChange={e=>change(i,'artist',e.target.value)} /></Field><Field label="Lien YouTube / AnimeThemes"><input type="url" value={t.url || ''} onChange={e=>{change(i,'url',e.target.value);change(i,'videoId',null);change(i,'videoUrl',null)}} /></Field></div><label><input type="checkbox" checked={!!t.hidden} onChange={e=>change(i,'hidden',e.target.checked)} /> Masquer cette piste</label><Button type="button" disabled={busy} onClick={()=>setThemes(ts=>ts.filter((_,n)=>n!==i))}>Retirer</Button></fieldset>)}
    <div className="editorial-actions"><Button type="button" disabled={themes.length>=40||busy} onClick={()=>setThemes(ts=>[...ts,{kind:'OP',title:'',url:''}])}>Ajouter une piste</Button><Button type="submit" disabled={busy}>Enregistrer et protéger</Button></div>
  </form></Modal>
}
