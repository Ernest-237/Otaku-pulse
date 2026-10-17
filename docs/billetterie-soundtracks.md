# Billetterie B2B et Otaku Soundtracks

## Parcours organisateur

1. Dans **Admin → Événements**, créer l’événement, son quota, son prix, le nom du promoteur, son contact public et les instructions pour le payer directement. Publier quand les informations sont prêtes.
2. Les participants réservent depuis la page Événements. L’équipe peut aussi ouvrir **Inscriptions → Créer un billet pour un participant sans compte**.
3. Les réservations attribuées consomment le quota pour tout le groupe. Les groupes dépassant le stock passent en liste d’attente et ne doivent pas payer avant attribution.
4. Dans Inscriptions, **Copier le lien du billet** prépare un lien privé à transmettre au participant. Le billet payant indique clairement qu’il ne donne pas encore accès à l’événement.
5. Après vérification du règlement auprès du promoteur, choisir **Valider le paiement organisateur**, saisir la référence et confirmer. L’admin et la date sont enregistrés. Le même lien affiche alors le billet actif. Un email de confirmation est tenté via la configuration mail existante ; un échec SMTP ne remet pas le paiement en attente.
6. À l’accueil, rechercher le code dans les inscriptions puis **Contrôler l’entrée**. Le contrôle concerne tout le groupe, seulement le jour de l’événement (heure du Cameroun). Le serveur refuse un billet impayé, annulé ou déjà utilisé.

Le lien ne publie ni nom, ni email, ni téléphone du participant. C’est un lien porteur : toute personne qui le possède peut consulter le billet. L’admission repose sur le contrôle serveur, jamais sur une capture d’écran. Le contrôle est manuel par code ; aucun scanner caméra n’est requis ou fourni.

Une annulation libère les places, sauf si le billet a déjà servi. Les remboursements sont traités directement avec l’organisateur. Aucun encaissement automatique n’est ajouté. Les réservations impayées restent attribuées jusqu’à annulation manuelle ; il n’y a pas de délai d’expiration automatique.

Le prix des nouvelles réservations est figé à la création. Pour les anciens billets sans prix enregistré, l’affichage utilise le tarif de l’événement.

## Soundtracks

Dans **Admin → Soundtracks**, lancer l’import, consulter les erreurs par animé, masquer un catalogue ou une piste, corriger les titres/artistes et ajouter un lien vidéo YouTube vérifié. Enregistrer des pistes verrouille uniquement leur catalogue musical. **Rendre au bot** autorise son remplacement au prochain import éligible. Une fiche verrouillée globalement dans Planning Anime reste protégée.

Le job existant passe toutes les six heures, traite au maximum vingt fiches automatiques actives possédant un identifiant MyAnimeList, et renouvelle les catalogues après sept jours. Les échecs sont réessayés après six heures. Les fiches créées manuellement restent éditables mais ne sont pas importées par le bot.

- Jikan fournit les titres OP/ED et les liens de recherche de secours.
- AnimeThemes enrichit avec titres, artistes et vidéos disponibles. Les entrées signalées adultes ou spoilers ne sont pas sélectionnées pour la lecture intégrée.
- Une vidéo YouTube ajoutée par l’admin utilise le lecteur intégré. Une piste sans vidéo propose une recherche clairement identifiée.
- La musique d’ambiance du site est suspendue tant que le lecteur est ouvert.

Variables serveur : `ANIME_THEMES_ENABLED=true`, `ANIMETHEMES_ENABLED=true`, `CRON_TZ=Africa/Douala`. Aucun abonnement ni clé API n’est requis par ces connecteurs. La disponibilité des vidéos dépend du fournisseur.

L’état du dernier passage est gardé en mémoire jusqu’au redémarrage. Les dates d’import, erreurs et catalogues sont conservés en base. Le verrou de synchronisation empêche deux passages simultanés dans un même processus ; utiliser un seul processus responsable du cron si le serveur est répliqué.

## Mise en service

### « Route introuvable : GET /api/soundtracks »

Cette erreur indique que le backend joint n’expose pas encore le module ; elle ne signifie pas que le bot est désactivé. Sans `VITE_API_URL`, `src/api.js` utilise le backend Hostinger, même quand le frontend est ouvert sur `localhost:5173`.

Pour utiliser le backend hébergé : appliquer la migration ci-dessous, déployer les fichiers serveur incluant `routes/soundtracks.js`, puis redémarrer le processus Node sur l’hébergement. Copier uniquement le frontend ne suffit pas.

Pour utiliser un backend local configuré : copier le `.env.example` de la racine dans `.env.local` (`VITE_API_URL=http://localhost:4000`), lancer le backend depuis `server` avec `npm run dev`, puis redémarrer Vite. Vérifier que la configuration de base de données locale vise bien l’environnement de développement prévu : son démarrage synchronise les modèles. Les comptes et jetons doivent correspondre à ce backend.

Un appel sans authentification à `/api/soundtracks` doit répondre **401** lorsque la route existe. Une réponse **404 Route introuvable** indique un backend ancien ou une mauvaise URL. Une fois connecté en admin, le panneau doit afficher l’état réel du bot.

Avant de déployer le serveur en production, appliquer `server/migrations/20261016-b2b-tickets-soundtracks.sql` sur la base cible. Le serveur de production ne modifie pas automatiquement son schéma. Redémarrer ensuite le backend et déployer le frontend. En développement, le démarrage synchronise les modèles selon le mécanisme déjà présent.

Configurer `CLIENT_URL` avec l’URL publique du frontend pour les liens envoyés par email, ainsi que le transport mail existant. Tester un événement avec deux places : réserver, obtenir un lien en attente, confirmer le paiement, vérifier l’activation sur ce même lien, puis contrôler le billet le jour prévu et vérifier le refus d’une seconde entrée.

Les tests automatisés utilisent des modèles simulés ; ils ne remplacent pas un essai sur une base de préproduction. Aucun déploiement ni migration de la base distante n’a été effectué pendant cette modification. L’appel réel à AnimeThemes depuis l’environnement de développement a retourné du HTML ; le connecteur, les cas d’échec et le lecteur doivent aussi être vérifiés depuis l’hébergement cible.

Documentation fournisseurs : [Jikan](https://docs.api.jikan.moe/), [API AnimeThemes](https://github.com/AnimeThemes/animethemes-api-docs/blob/main/docs/jsonapi/intro/jsonapi/index.md), [lecteur YouTube](https://developers.google.com/youtube/player_parameters).
