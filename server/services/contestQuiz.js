const { randomInt } = require('node:crypto')
// First alternative is the key here only. Persist shuffled copies on the server.
const topics = [
  [
    'Quel objet Luffy porte-t-il sur la tête ?|Un chapeau de paille|Un casque ailé|Un béret rouge',
    'Quel ninja rêve de devenir Hokage ?|Naruto|Ichigo|Gon',
    'Quel prénom porte la sœur de Tanjiro ?|Nezuko|Nami|Rukia',
    'Dans Dragon Ball, combien de boules de cristal terrestres faut-il réunir ?|Sept|Cinq|Neuf',
    'Quel fruit donne à Luffy son corps élastique sous le nom connu au début du récit ?|Gomu Gomu no Mi|Mera Mera no Mi|Bara Bara no Mi',
    'Quel duo voyage dans Fullmetal Alchemist ?|Edward et Alphonse|Gon et Kirua|Yûji et Megumi',
    'Quel héros tient le rôle principal dans Bleach ?|Ichigo|Saitama|Eren',
    'Quel héros de One-Punch Man porte une cape blanche et une combinaison jaune ?|Saitama|Genos|King',
    'Quel est le métier de Loid dans sa véritable mission de Spy × Family ?|Espion|Cuisinier|Pianiste',
    'Qui est le rival de Goku originaire de la planète Vegeta et prince des Saiyans ?|Vegeta|Piccolo|Krilin',
    'Quel animal accompagne Sacha au début de son aventure Pokémon sous la forme d’une souris électrique ?|Pikachu|Salamèche|Carapuce',
    'Quel personnage de My Hero Academia est surnommé Deku ?|Izuku Midoriya|Katsuki Bakugo|Shoto Todoroki',
  ],
  [
    'Quel sport pratique Hinata dans Haikyu!! ?|Volley-ball|Basket-ball|Baseball',
    'Quel sport est au centre de Slam Dunk ?|Basket-ball|Football|Tennis',
    'Quelle discipline pratique le protagoniste de Blue Lock ?|Football|Boxe|Natation',
    'Quel sport donne son titre au manga The Prince of Tennis ?|Tennis|Golf|Judo',
    'Quel sport apprend Ippo Makunouchi ?|Boxe|Escrime|Rugby',
    'Quel sport est pratiqué dans Free! par Haruka Nanase ?|Natation|Plongeon à ski|Surf',
    'Quelle activité est au cœur de Food Wars! ?|Cuisine|Danse|Échecs',
    'Quel jeu de plateau apprend Hikaru dans Hikaru no Go ?|Go|Shogi|Dames',
    'Quel instrument joue Kôsei dans Your Lie in April ?|Piano|Flûte|Trompette',
    'Dans Bocchi the Rock!, quel instrument joue Hitori ?|Guitare|Batterie|Saxophone',
    'Dans Initial D, quel type de compétition intéresse les personnages ?|Course automobile|Cyclisme|Voile',
    'Quelle discipline pratique Yuri Katsuki dans Yuri!!! on Ice ?|Patinage artistique|Hockey|Ski de fond',
  ],
  [
    'Quel mot désigne la personne qui crée des mangas ?|Mangaka|Seiyū|Cosplayer',
    'Quel terme désigne le générique de début ?|Opening|Ending|Omake',
    'Quel terme désigne le générique de fin ?|Ending|Opening|Teaser',
    'Quel terme désigne une histoire complète en un seul chapitre autonome ?|One-shot|Arc|Saison',
    'Quel professionnel prête sa voix aux personnages en japonais ?|Seiyū|Encreur|Monteur',
    'Dans quel sens lit-on habituellement deux cases côte à côte dans un manga japonais traditionnel ?|De droite à gauche|De gauche à droite|De bas en haut',
    'Que signifie un épisode dit filler dans une adaptation de manga ?|Une histoire ajoutée hors de la trame adaptée|Un générique seul|Un épisode sans son',
    'Quelle pratique consiste à incarner un personnage par le costume et le jeu ?|Cosplay|Doublage|Lettrage',
    'Quel terme désigne une œuvre dérivée centrée sur un personnage secondaire ?|Spin-off|Remaster|Bande-annonce',
    'Comment appelle-t-on une information qui dévoile une surprise du récit ?|Spoiler|Casting|Storyboard',
    'Quel terme désigne une série qui recommence son histoire sur de nouvelles bases ?|Reboot|Récapitulatif|Épilogue',
    'Comment appelle-t-on une suite de plusieurs épisodes formant une même unité narrative ?|Arc|Case|Trame graphique',
  ],
  [
    'Dans Mon voisin Totoro, quelle créature sert de transport collectif ?|Un chat-bus|Un loup-train|Un renard-bateau',
    'Dans Kiki la petite sorcière, comment Kiki se déplace-t-elle dans les airs ?|Sur un balai|Avec un avion|Sur un dragon',
    'Quel animal est Jiji dans Kiki la petite sorcière ?|Un chat|Un chien|Un lapin',
    'En quoi sont transformés les parents de Chihiro ?|En cochons|En oiseaux|En poissons',
    'Dans Le Voyage de Chihiro, où travaille Chihiro pour Yubaba ?|Des bains publics|Une gare|Un cinéma',
    'Dans Princesse Mononoké, par quels animaux San a-t-elle été élevée ?|Des loups|Des chats|Des corbeaux',
    'Dans Ponyo sur la falaise, quelle est la forme initiale de Ponyo ?|Un poisson|Un papillon|Une tortue',
    'Dans Your Name, quel phénomène lie Taki et Mitsuha ?|Un échange de corps|Un tournoi de cartes|Une course spatiale',
    'Dans Le Château ambulant, quel élément personnifie Calcifer ?|Le feu|La glace|Le vent',
    'Quel studio a produit Mon voisin Totoro ?|Studio Ghibli|Studio Bones|Studio Pierrot',
    'Quel réalisateur a signé Le Voyage de Chihiro ?|Hayao Miyazaki|Makoto Shinkai|Satoshi Kon',
    'Dans Porco Rosso, quel véhicule pilote le héros ?|Un hydravion|Une locomotive|Une montgolfière',
  ],
  [
    'Quel support permet de planifier visuellement les plans avant animation ?|Storyboard|Bande sonore|Générique',
    'Quel élément contient habituellement les paroles dans une case ?|Une bulle|Une gouttière|Un fond perdu',
    'Quelle étape consiste à repasser les traits du crayonné à l’encre ?|Encrage|Montage|Doublage',
    'Comment nomme-t-on une imitation écrite de bruit dans un manga ?|Onomatopée|Sous-titre|Ellipse',
    'Quel plan montre surtout le visage et son expression ?|Gros plan|Plan général|Plan de grand ensemble',
    'Quel angle donne une vue depuis le dessus du personnage ?|Plongée|Contre-plongée|Vue de face à hauteur des yeux',
    'Quel angle place la caméra sous le sujet en regardant vers le haut ?|Contre-plongée|Plongée|Vue aérienne verticale',
    'Quel procédé écrit les dialogues traduits au bas de l’écran ?|Sous-titrage|Étalonnage|Rotoscopie',
    'Comment appelle-t-on les dessins qui complètent le mouvement entre deux poses clés ?|Intervalles|Décors|Cartons de titre',
    'Quel élément donne une illusion de gris avec un réseau de points noirs ?|Trame|Bulle|Cartouche de dialogue',
    'Quelle technique anime des objets physiques photographiés image par image ?|Stop motion|Doublage|Lettrage',
    'Quel travail assemble les plans dans leur ordre de diffusion ?|Montage|Encrage|Casting',
  ],
]
function shuffle(values) {
  const a = [...values]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function draw() {
  return shuffle(topics.flatMap((pool) => shuffle(pool).slice(0, 2))).map(
    (line) => {
      const [prompt, ...choices] = line.split('|')
      const answers = shuffle(choices)
      return { prompt, answers, key: answers.indexOf(choices[0]) }
    },
  )
}
const present = (items) => items.map(({ prompt, answers }) => [prompt, answers])
const score = (items, answers) =>
  items.filter((item, i) => item.key === answers[i]).length
module.exports = { draw, present, score, topics }
