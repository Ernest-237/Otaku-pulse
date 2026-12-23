import {useEffect, useState} from 'react'
import styles from './Blog.module.css'

const dates = [
  ['2027-01-16','1 – 16 JAN 2027','En ligne','GameVision 2027.1','Crée ton jeu en solo ou en équipe. Dépôt jusqu’au 10 janvier, puis place aux votes. Thème libre.','https://itch.io/jam/gamevision-20271-'],
  ['2027-04-25','22 – 25 AVR 2027','Yaoundé','First Short • 13ᵉ édition','Découvre les courts métrages des écoles de cinéma. Tu réalises un film ? Consulte l’appel avant le 22 janvier.','https://www.firstshort.org/aganda/7-appel-a-films-pour-edition-2025.html'],
]
const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Douala'})
export default function Agenda(){
  const [day,setDay]=useState(today)
  useEffect(()=>{
    const timer=setInterval(()=>setDay(today()),60000)
    return ()=>clearInterval(timer)
  },[])
  return <section className={styles.agenda} aria-label="Agenda culturel">
    <p className={styles.kicker}>CAMEROUN • UTC+1</p>
    <h2>Les rendez-vous des nakama</h2>
    <div>{dates.filter(([end])=>end>=day).map(([end,date,place,title,info,url])=>
      <a key={url} href={url} target="_blank" rel="noopener noreferrer">
        <b>{date}　/　{place}</b><h3>{title}</h3>
        <p>{end==='2027-04-25' && day>='2027-01-22'?info.split('.')[0]+'.':day>='2027-01-10' && end==='2027-01-16'?'Découvre les jeux de la sélection et participe aux votes.':info}</p>
        <strong>Voir l’annonce ↗</strong>
      </a>)}</div>
    <a href="https://www.ifcameroun.com/" target="_blank" rel="noopener noreferrer">Ateliers, projections et sorties à Douala et Yaoundé • Institut français du Cameroun ↗</a>
  </section>
}
