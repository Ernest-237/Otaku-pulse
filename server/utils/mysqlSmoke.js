// Run manually on a disposable restored database. Uses fake identities and no mailer.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const express = require('express')
const url = new URL(process.env.MYSQL_URL)
assert.equal(url.hostname,'127.0.0.1')
assert.equal(url.pathname,'/fixture')
assert.equal(process.env.MYSQL_SOCKET, undefined)
process.env.JWT_SECRET = randomUUID()
process.env.JWT_REFRESH_SECRET = randomUUID()
const db = require('../models')
const { sequelize, User, Product, Manga, Chapter } = db
const app = express()
app.use(express.json())
for (const path of ['auth','anime','blog','events','payment','soundtracks','manga','products'])
  app.use('/api/'+path, require('../routes/'+path))
const server = app.listen(0,'127.0.0.1',async () => {
  let token
  async function request(path, body, status=200) {
    const res = await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path, {
      method: body ? 'POST':'GET',
      headers: {'content-type':'application/json', ...(token?{authorization:'Bearer '+token}:{})},
      body: JSON.stringify(body),
    })
    assert.equal(res.status,status,path)
    return res.headers.get('content-type')?.includes('json') ? res.json() : Buffer.from(await res.arrayBuffer())
  }
  try {
    for (const route of ['blog?search=otaku','events?period=upcoming','anime?discover=true','manga?genre=action','products'])
      await request(route)
    const {themes} = await request('anime/themes')
    for (const kind of ['OP','ED']) assert(themes.some(t=>t.kind===kind))
    await request('soundtracks',undefined,401)
    const manga = await Manga.findOne()
    for (const name of ['cover','banner']) {
      const img = await request('manga/'+manga.id+'/'+name)
      assert(img.equals(Buffer.from(manga[name+'ImageData'],'base64')))
    }
    const chapter = await Chapter.findOne()
    assert.equal(chapter.pages.length,chapter.pageCount)
    for (const page of chapter.pages) {
      const b=Buffer.from(page.data,'base64')
      assert.equal(b.toString('ascii',8,12),'WEBP')
      assert.equal(b.readUInt32LE(4)+8,b.length)
    }
    const pseudo='test'+randomUUID().slice(0,8), email=pseudo+'@example.com', password=randomUUID()
    const user=await User.create({pseudo,email,password})
    await request('auth/login',{email,password:'invalid'},401)
    const login=await request('auth/login',{email,password})
    const session=await request('auth/refresh',{refreshToken:login.refreshToken})
    token=session.accessToken
    const p=await Product.create({slug:pseudo,category:'kits',nameF:'TEST',price:1200,stock:2,isActive:true})
    const checkout={items:[{id:p.id,quantity:1}],whatsappNumber:'000000000',quartier:'Test',checkoutKey:randomUUID()}
    const {createCheckout}=require('../services/checkout')
    const {order}=await createCheckout(db,user,checkout)
    assert((await createCheckout(db,user,checkout)).repeated)
    assert.equal((await p.reload()).stock,1)
    const pay={orderId:order.id,method:'mtn_money'}
    await request('payment/initiate',pay)
    await request('payment/confirm',pay,403)
    await user.update({role:'admin'})
    await request('soundtracks')
    await request('payment/confirm',pay)
    await request('payment/confirm',pay,409)
    await user.update({isBanned:true})
    await request('auth/login',{email,password},403)
    await request('auth/refresh',{refreshToken:session.refreshToken},403)
    console.log('OK: catalogue, médias, comptes, droits, commande et paiement simulé')
  } catch (e) {
    console.error(e.name,e.original?.code,e.stack.split('\n').find(line=>line.includes('mysqlSmoke.js:')))
    process.exitCode=1
  } finally {
    server.close()
    await sequelize.close()
  }
})
