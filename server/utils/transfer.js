const fs = require('node:fs')
const crypto = require('node:crypto')

const { MYSQL_URL, DATABASE_URL, PG_CA, SNAPSHOT, SNAPSHOT_KEY } = process.env
const key = Buffer.from(SNAPSHOT_KEY,'hex')
async function backup(){
const { Client, types } = require('pg')
types.setTypeParser(1082, s=>s)
types.setTypeParser(1184, s=>s.slice(0,26).replace(/\+00$/, '').replace('T',' '))
types.setTypeParser(1114, s=>s)
  const c = new Client({connectionString:DATABASE_URL,ssl:{ca:fs.readFileSync(PG_CA)}})
  await c.connect()
  try {
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    await c.query("SET LOCAL TIME ZONE 'UTC'")
    const query = async sql => (await c.query(sql)).rows
    const auth = await query('select count(*) as total from auth.users')
    const buckets = await query('select * from storage.buckets')
    const objects = await query('select * from storage.objects')
    console.log({auth:auth[0].total,buckets:buckets.length,objects:objects.length})
    const tables = {}
    for (const {tablename:t} of await query("select tablename from pg_tables where schemaname='public' order by tablename")){
      if(!/^\w+$/.test(t)) throw Error('table')
      tables[t] = await query('select * from public."'+t+'"')
    }
    await c.query('COMMIT')
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm',key,iv)
    const bytes = Buffer.concat([cipher.update(JSON.stringify({tables,auth,buckets,objects})), cipher.final()])
    fs.writeFileSync(SNAPSHOT,Buffer.concat([iv,cipher.getAuthTag(),bytes]),{flag:'wx'})
  } finally { await c.end() }
}
function read(){
  const b=fs.readFileSync(SNAPSHOT)
  const dec=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
  dec.setAuthTag(b.subarray(12,28))
  const data=JSON.parse(Buffer.concat([dec.update(b.subarray(28)),dec.final()]))
  const {users,animes}=data.tables
  const text=JSON.stringify(data.tables)
  console.log({tables:Object.keys(data.tables).length,rows:Object.values(data.tables).flat().length,
    users:users.length,google:users.filter(u=>u.googleId).length,password:users.filter(u=>u.password).length,
    bcrypt:users.filter(u=>/^\$2[ab]\$/.test(u.password)).length,
    roles:Object.fromEntries(Object.entries(Object.groupBy(users,u=>u.role)).map(([k,v])=>[k,v.length])),
    active:animes.filter(a=>a.isActive).length,themes:animes.filter(a=>a.themes?.length).length,
    embedded:text.match(/data:(image|video|audio)\//gi)?.length||0,storage:text.match(/supabase\.(co|in|com)|\/storage\/v1\//gi)?.length||0,urls:text.match(/https?:\/\//g)?.length||0})
  let images=0, bytes=0
  function inventory(value) {
    if (value && typeof value === 'object') Object.values(value).forEach(inventory)
    else if (typeof value==='string' && /^(UklGR|\/9j\/|iVBOR|R0lGOD)/.test(value)) {
      const b=Buffer.from(value,'base64')
      if (b.toString('base64')!==value) throw Error('invalid media')
      images++
      bytes+=b.length
    }
  }
  inventory(data.tables)
  console.log({images,bytes})
  return data
}
async function main(){
  if(process.argv[2]==='backup') await backup()
  const data=read()
  if(['restore','verify','trial','import-empty'].includes(process.argv[2])) await restore(data,process.argv[2]==='verify')
}
main().catch(e=>{console.error(e.original?.code||e.code||e.name,e.stage||'');process.exitCode=1})

// Import only into a fresh database. Do not invoke model hooks (bcrypt).
async function restore({tables,auth,buckets,objects},verifyOnly){
  const check=(ok,stage)=>{if(!ok) throw Object.assign(Error(),{stage})}
  check(!objects.length&&!buckets.length&&!Number(auth[0].total),'external data needs migration')
  const {sequelize:s}=require('../models')
  require('../routes/blog').getBlogModels()
  const {isDeepStrictEqual:eq}=require('node:util')
  const {DataTypes}=require('sequelize')
  const models=s.modelManager.getModelsTopoSortedByForeignKey().reverse()
  const q=k=>'\u0060'+k.replaceAll('\u0060','\u0060\u0060')+'\u0060'
  try {
    check(eq(models.map(m=>m.tableName).sort(),Object.keys(tables).sort()),'tables')
    for(const m of models) for(const a of Object.values(m.rawAttributes)){
      if(a.type.key==='DATE') a.type=DataTypes.DATE(6)
    }
    if(!verifyOnly && process.argv[2]!=='import-empty') {
      check(!(await s.getQueryInterface().showAllTables()).length,'database must be empty')
      await s.sync()
    }
    const trialDone = new Error('trial')
    await s.transaction(async transaction=>{
      const c=transaction.connection
      const run=(sql,args=[])=>new Promise((resolve,reject)=>c.query({sql,dateStrings:true},args,(e,r)=>e?reject(e):resolve(r)))
      await run("SET SESSION sql_mode='STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION'")
      for(const m of models){
        const t=m.tableName,rows=tables[t],a=m.rawAttributes
        if(!verifyOnly) check(!(await run('SELECT 1 FROM '+q(t)+' LIMIT 1')).length,t+' not empty')
        if(!verifyOnly) for(const row of rows){
          const keys=Object.keys(row)
          const values=keys.map(k=>{
            check(Object.hasOwn(a,k),t+'.'+k)
            return a[k].type.key==='JSON' && row[k]!=null ? JSON.stringify(row[k]) : row[k]
          })
          await run('INSERT INTO '+q(t)+' ('+keys.map(q)+') VALUES (?)',[values])
          check(!(await run('SHOW WARNINGS')).length,t+' SQL warning')
        }
        const cols=Object.keys(a).map(k=>a[k].type.key==='DATE'?"DATE_FORMAT("+q(k)+",'%Y-%m-%d %H:%i:%s.%f') AS "+q(k):a[k].type.key==='DATEONLY'?'CAST('+q(k)+' AS CHAR) AS '+q(k):q(k))
        const actual=await run('SELECT '+cols+' FROM '+q(t))
        check(rows.length===actual.length,t+' count')
        const pk=m.primaryKeyAttributes
        check(pk.length,t+' primary key')
        for(const row of rows){
          const copy=actual.find(r=>pk.every(k=>r[k]===row[k]))
          check(copy,t+' key')
          for(const [k,x] of Object.entries(row)){
            let y=copy[k]
            if(typeof y==='string' && a[k].type.key==='JSON' && typeof x==='object') y=JSON.parse(y)
            if(y!=null && a[k].type.key==='BOOLEAN') y=Boolean(y)
            const norm=v=>typeof v==='string'&&a[k].type.key==='DATE'?v.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,''):v
            check(eq(norm(x),norm(y)),t+'.'+k+' '+typeof x+' '+typeof y)
          }
        }
      }
      if(process.argv[2]==='trial') throw trialDone
    }).catch(error=>{if(error!==trialDone) throw error})
    console.log('All rows verified',process.argv[2])
  } finally {await s.close()}
}
