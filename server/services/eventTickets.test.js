const {test}=require('node:test')
const assert=require('node:assert/strict')
const {ticketState,publicTicket,ensureTicketLink,checkInTicket}=require('./eventTickets')
const base={id:'reg',eventId:'event',userId:'owner',status:'confirmed',paymentStatus:'paid',ticketIssuedAt:new Date(),guests:2,unitPrice:1000,ticketCode:'OP-TEST',email:'private@example.com',paymentReference:'private'}
const event={id:'event',titleF:'Convention',status:'ongoing',date:new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),price:2000}
function fixture(reg={...base}) {
  const locks=[],transaction={LOCK:{UPDATE:'UPDATE'}}
  reg.update=async function(values,options){assert.equal(options.transaction,transaction);Object.assign(this,values)}
  return {reg,locks,models:{sequelize:{transaction:fn=>fn(transaction)},Event:{findByPk:async()=>{locks.push('event');return event}},EventRegistration:{findByPk:async(id,options)=>{if(options) locks.push('registration');return reg}}}}
}
test('unpaid, waitlisted, cancelled and used tickets never grant admission',()=>{
  assert.equal(ticketState(base,event),'valid')
  for(const [changes,state] of [[{paymentStatus:'unpaid'},'unpaid'],[{status:'waitlist'},'waitlist'],[{status:'cancelled'},'cancelled'],[{checkedInAt:new Date()},'used'],[{ticketIssuedAt:null},'unpaid']]) assert.equal(ticketState({...base,...changes},event),state)
  assert.equal(ticketState(base,{...event,status:'cancelled'}),'cancelled')
  const view=publicTicket(base,event)
  assert.equal(view.amount,2000);assert.equal(view.email,undefined);assert.equal(view.paymentReference,undefined);assert.equal(view.userId,undefined)
})
test('private links require owner or admin and remain stable after activation',async()=>{
  const f=fixture()
  await assert.rejects(ensureTicketLink(f.models,'reg',{id:'stranger',role:'user'}),{status:403})
  const first=await ensureTicketLink(f.models,'reg',{id:'owner',role:'user'})
  assert.match(first.path,/^\/billet\/[a-f0-9]{64}$/)
  assert.deepEqual(await ensureTicketLink(f.models,'reg',{id:'admin',role:'admin'}),first)
})
test('entry checks lock event before registration and reject a second entry',async()=>{
  const f=fixture();await checkInTicket(f.models,'reg',{id:'admin'})
  assert.deepEqual(f.locks,['event','registration']);assert.equal(f.reg.checkedInBy,'admin')
  await assert.rejects(checkInTicket(f.models,'reg',{id:'admin'}),/déjà été utilisé/)
  await assert.rejects(checkInTicket(fixture({...base,paymentStatus:'unpaid'}).models,'reg',{id:'admin'}),/non actif/)
})
