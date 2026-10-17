export const ECHO_KEY = 'op_castle_echo_v1'
export const PUZZLES = [
 {id:'mirror',title:'Le gardien sans visage',question:'Je te ressemble, mais ma main droite est ta gauche. Je ne parle que lorsque tu bouges. Qui suis-je ?',hint:'Le cadre argenté ne contient aucune peinture.',answers:['miroir','un miroir','le miroir']},
 {id:'echo',title:'La deuxième porte',question:'Sans bouche, je répète tes mots. Sans jambes, je traverse les salles vides. Qui suis-je ?',hint:'Une voix revient après ton appel dans le puits.',answers:['echo','un echo','l echo']},
 {id:'shadow',title:'Le compagnon obscur',question:'Je te suis sous les lanternes et disparais quand elles s’éteignent. Qui suis-je ?',hint:'Regarde le sol plutôt que le ciel.',answers:['ombre','une ombre','mon ombre','l ombre']},
 {id:'silence',title:'La chambre muette',question:'Prononcer mon nom suffit à me briser. Qui suis-je ?',hint:'Le biwa ne joue plus aucune note.',answers:['silence','le silence']},
 {id:'time',title:'L’horloge sans aiguilles',question:'Je passe sans porte, je fuis sans jambes, et personne ne peut me retenir. Qui suis-je ?',hint:'Les saisons gravées sur le bois se succèdent.',answers:['temps','le temps']}
]
export function normalizeAnswer(value) { return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim() }
export function getEcho(node) {
 const n = node >>> 0
 return {roomId:['threshold','lanterns','stairs','biwa'][n % 4],name:['Le jardin des reflets','Les archives noyées','Le cloître des ombres','La galerie des cendres'][Math.floor(n / 4) % 4],mark:n.toString(16).toUpperCase().padStart(8,'0'),description:['Des lanternes pâles éclairent des paravents qui semblent respirer.','Des cloisons familières, mais le ciel a changé de couleur.','Au-delà des balustrades, les pavillons se répètent dans la brume.','Le bois craque. Derrière toi, le passage semble déjà différent.'][Math.floor(n / 16) % 4]}
}
export function readEchoProgress() {
 try { const v=JSON.parse(localStorage.getItem(ECHO_KEY)); return {node:Number.isInteger(v?.node)?v.node>>>0:0,steps:Number.isSafeInteger(v?.steps)&&v.steps>=0?v.steps:0,solved:Array.isArray(v?.solved)?[...new Set(v.solved.filter(id=>PUZZLES.some(p=>p.id===id)))].slice(0,5):[]} } catch { return {node:0,steps:0,solved:[]} }
}
