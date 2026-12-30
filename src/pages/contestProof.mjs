export function proofLinks(row,contact){
 const msg=encodeURIComponent('Bonjour OtakuPulse, justificatif pour '+row.reference+' • '+row.category+' • '+row.amount+' F CFA.')
 return {
 whatsapp:/^2376[0-9]{8}$/.test(contact.whatsapp)?'https://wa.me/'+contact.whatsapp+'?text='+msg:null,
 email:/^[a-z0-9._+-]+@[a-z0-9.-]+[.][a-z]+$/i.test(contact.email)?'mailto:'+contact.email+'?subject='+encodeURIComponent(row.reference)+'&body='+msg:null
 }
}