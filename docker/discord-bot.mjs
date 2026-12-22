// ═══════════════════════════════════════════════════════════════════════════
//  Bot Discord de TwitchUnblock, lancé par relay.mjs. Tout ce qu'il poste est
//  en anglais : la communauté l'est surtout. Seules les réponses visibles de
//  la personne seule de /roles, /roles-config, /download, /version, /help,
//  /live, /top, /my-reports, /suggest, /suggestions, /app-announce et
//  /shipped-mentions (et du bouton 🔕 des nouveautés) suivent la langue de
//  son Discord (français, espagnol, russe ; anglais sinon).
//
//  Retours (bugs, idées) — le pont :
//    - le Worker publie chaque retour dans un salon « Forum » (un post par
//      retour, où arrivent aussi les réponses de la personne) ;
//    - ce qu'on écrit dans le post part comme réponse du développeur (« // »
//      au début : note privée) ; ✅ quand c'est parti, ❌ sinon ;
//    - l'étiquette d'état (New, Seen, Accepted, In progress, In test build, Done, Declined)
//      devient l'état du retour ; le bot crée celles qui manquent et renomme
//      en anglais les anciennes ;
//    - boutons de réponses rapides sous chaque nouveau retour ;
//    - /delete, /block (la personne ne peut plus écrire), /merge (doublon) ;
//    - passé à « Done », le bot demande où sortira le correctif, et la
//      personne est prévenue quand la version sort (« It's live ») ;
//    - posts « Done » ou « Declined » archivés après un jour sans activité ;
//    - /bug et /idea : n'importe quel membre signale depuis Discord (une
//      capture en option de la commande) ; les réponses lui arrivent en
//      message privé, images jointes, avec deux boutons pour répondre
//      (« Reply » : texte ; « Send screenshots » : captures) ;
//    - les retours d'avant le pont reçoivent leur post.
//  Surveillance (salon privé choisi avec /setup) : Workers en panne, ntfy en
//  pause, webhook refusé, CI de l'app ou du site en échec, forum des retours
//  visible de tous ; résumé chaque matin. Le relais lui-même : le Worker
//  prévient (ALERT_WEBHOOK).
//  Communauté : /announce (bandeau de l'app et du site), /poll et
//  /poll-end (sondage, résultats postés à la fin) ; brouillon des
//  notes de version à chaque sortie, publié d'un bouton (avec la mention du
//  rôle des sorties choisi par /setup) ; versions de test annoncées aux
//  testeurs, un message par plateforme (iPhone, Apple TV, Android) avec la
//  mention de ses testeurs ; /release-pings (ou le bouton posté par /setup,
//  gardé tout en bas du salon des annonces) : chacun prend ou rend ce rôle
//  (sans permission ni accès à un salon, vérifié) ; de même, en bas du
//  salon des builds de test, un bouton par plateforme pour le rôle de ses
//  testeurs.
//  Rôles : /roles, un menu de ses rôles (ceux de /setup — sorties,
//  sondages, testeurs de chaque plateforme — et ceux de /roles-config) ;
//  public:true (développeur) : un message permanent dans le salon, le même
//  menu pour tous. Seuls des rôles sûrs, revérifiés à chaque fois ; un
//  changement toutes les 5 s par personne. /onboarding : les questions
//  d'accueil de Discord (pings, builds de test) tirées de ces rôles.
//  Pour tous aussi : /download (toutes les façons d'installer), /version
//  (dernières versions, lues sur GitHub et le site), /help ; /live (une
//  chaîne en direct ?) et /top (les 10 plus gros directs), avec des boutons
//  vers le site et vers l'app (une adresse du Worker qui y renvoie) ;
//  /my-reports (ce qu'on a envoyé et son état) ; /suggest (une suggestion :
//  un retour, et une carte publique où les membres votent ; boutons d'état
//  pour le développeur ; la carte part avec la suggestion, par la corbeille)
//  et /suggestions top — réponses gardées 60 s.
//  Bienvenue (/setup use: Welcome) : un message pour chaque arrivée, avec
//  Download, Pick roles et Help ; il demande l'intent GUILD_MEMBERS, refusé
//  par Discord s'il n'est pas activé dans le portail (le bot repart alors
//  sans lui et coupe la bienvenue).
//  /app-announce : l'annonce des apps et du site, publiée après un aperçu.
//  À faire : « Add to to-do » (menu Apps d'un message : une bonne idée lue
//  sur le serveur), « Add conversation to to-do » (sur le premier message
//  d'une conversation, puis le dernier choisi dans un menu : une seule carte
//  pour tous) et /todo (texte libre) postent une carte dans le salon
//  choisi par /setup : titre, texte, auteur, lien, état et image, avec les
//  boutons In test build, Done, Won’t do, Reopen et Edit. Une copie des cartes
//  (todo_mirror), relue au moins toutes les 15 min, reste dans le Worker :
//  tools/reports.mjs --todo la lit depuis le PC du développeur, et --files
//  télécharge les pièces jointes des messages d'origine (liens copiés et
//  renouvelés avant leur expiration, jamais les fichiers eux-mêmes). Les
//  cartes marquées faites, rouvertes ou en test avec --done / --reopen /
//  --test arrivent par la mémoire du bot (todo_actions), relue toutes les
//  2 min : il fait ce que font ses boutons.
//  Nouveautés (/setup use: Shipped, salon en lecture seule pour les
//  membres) : chaque carte de la liste à faire et chaque retour qui passe à
//  « In test build » ou « Done » (boutons, étiquette du forum, /stats, outil
//  du PC) y est annoncé une fois par état (dernier état annoncé gardé dans
//  la mémoire du bot, `shipped_seen`) : titre, lien de la carte (ou de la
//  carte publique d'une suggestion), la personne qui l'a demandée mentionnée
//  avec un merci (« Reported by » d'une carte, qui a écrit dans une
//  conversation, qui a envoyé /bug, /idea, /suggest ; jamais le
//  développeur), ou « Sent from the app / the website » pour un retour des
//  apps et du site (son titre seul, nettoyé : 100 caractères, ni lien,
//  e-mail, mention ni code). Rien pour Won't do, Declined, Reopen. Bouton 🔕
//  « Stop mentioning me » sous chaque annonce qui mentionne, et
//  /shipped-mentions on|off pour tous : la personne reste nommée, sans
//  notification (`shipped_mute`). Au premier choix du salon, les cartes déjà
//  Done y sont postées une fois, de la plus ancienne à la plus récente, une
//  toutes les 5 s, sans notifier personne (repris au démarrage s'il est
//  interrompu) ; pas les anciens retours.
//  Assistant (/setup use: Assistant, 10 salons au plus) : il répond tout
//  seul, sans commande, aux questions sur TwitchUnblock posées dans ces
//  salons (et leurs fils), ou ailleurs quand on le mentionne ou qu'on répond
//  à l'une de ses réponses, d'après la doc des trois dépôts (README,
//  DOCUMENTATION, relus sur GitHub toutes les 6 h). Les passages les plus
//  proches (bge-m3) partent avec la question à Gemma 4 sur Workers AI, par
//  le Worker (ai-embed, ai-answer, ai-usage). Silence sur le bavardage, les
//  administrateurs (sauf salon de test) et quand la doc ne répond pas ;
//  200 réponses par jour, 15 par personne, une toutes les 30 s ; quota
//  gratuit de Cloudflare tenu par le Worker (AI_DAILY_NEURONS).
//  Exploitation (salon privé) : plafonds du jour à 80 %, base à 70 % de sa
//  taille, tâche planifiée muette depuis 5 min, quotas gratuits de
//  Cloudflare à 70 % (avec CLOUDFLARE_API_TOKEN), VPS ou Worker en retard
//  sur GitHub ; /status (état en un message), /forget-user (effacer les
//  données d'une personne, après confirmation). Chaque action du
//  développeur part avec son auteur (`by`) : le Worker la note au journal
//  d'audit.
//  Seuls le propriétaire du serveur et DISCORD_ADMIN_IDS agissent au nom du
//  développeur.
//
//  Variables (relay/docker-compose.yml, fichier .env) : DISCORD_BOT_TOKEN,
//  FEEDBACK_BOT_SECRET (même valeur que sur le Worker), FEEDBACK_WORKER,
//  DISCORD_ADMIN_IDS ; facultatives : FALLBACK_WORKERS, SUMMARY_TZ,
//  SUMMARY_HOUR, CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID (quotas).
//
//  Sans dépendance : passerelle de Discord par le WebSocket de Node 22, API
//  REST par fetch. Sa mémoire (réglages, versions vues, brouillons, copie
//  de la liste à faire) est rangée par le Worker (D1), rien sur le disque
//  du VPS.
// ═══════════════════════════════════════════════════════════════════════════

// GUILDS (salons, posts, étiquettes, rôles), GUILD_MESSAGES, DIRECT_MESSAGES (pour
// renvoyer vers les boutons qui écrit au bot en privé), MESSAGE_CONTENT
// (intention privilégiée, à activer dans le portail : le texte des messages).
const INTENTS = (1 << 0) | (1 << 9) | (1 << 12) | (1 << 15)
// GUILD_MEMBERS (intention privilégiée « Server Members ») : les arrivées,
// pour la bienvenue — demandée seulement quand un salon est choisi.
const GUILD_MEMBERS = 1 << 1
// Fermetures sans nouvel essai possible (4014 avec GUILD_MEMBERS demandée :
// nouvel essai sans elle).
const FATAL = new Map([
  [4004, 'token refused (DISCORD_BOT_TOKEN)'],
  [4010, 'invalid shard'],
  [4011, 'sharding required'],
  [4012, 'invalid API version'],
  [4013, 'invalid intents'],
  [4014, 'Message Content intent not enabled (developer portal → Bot)'],
])
const FORUM = 15
const STATUSES = ['new', 'seen', 'accepted', 'progress', 'test', 'done', 'refused']
const LABELS = { new: 'New', seen: 'Seen', accepted: 'Accepted', progress: 'In progress', test: 'In test build', done: 'Done', refused: 'Declined' }
// Noms d'étiquettes reconnus pour chaque état (sans accents ni emoji).
const TAG_NAMES = {
  new: ['new', 'received', 'recu', 'nouveau'],
  seen: ['seen', 'vu'],
  accepted: ['accepted', 'accepte'],
  progress: ['in progress', 'progress', 'en cours'],
  test: ['in test build', 'test build', 'in test', 'en test'],
  done: ['done', 'fixed', 'fait', 'termine', 'resolu'],
  refused: ['declined', 'refused', 'refuse'],
}
const normName = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z]+/g, ' ').trim()
const statusOfName = (name) => STATUSES.find((s) => TAG_NAMES[s].includes(normName(name))) || null
// Réponses rapides : envoyées telles quelles à la personne. « Fixed next
// version » passe aussi le retour à « In test build » : la correction n'est
// pas encore sortie (le salon des nouveautés dirait sinon « out now »).
const QUICK = [
  { label: 'Thanks, noted', text: "Thanks for the report! It's noted — I'll keep you posted here." },
  { label: 'Send a screenshot', text: 'Thanks! Could you send a screenshot or a short screen recording of the problem? You can attach it to your reply.' },
  { label: 'More details', text: 'Thanks! Could you tell me a bit more: which channel or video, what you did just before, and whether it happens every time?' },
  { label: 'Fixed next version', text: "Good news: it's fixed and will be in the next version. I'll tell you here as soon as it's out.", status: 'test' },
  { label: 'Already fixed', text: 'This should already be fixed in the latest version. Could you update and tell me if it still happens?' },
  { label: "Can't reproduce", text: "I can't reproduce it on my side. Does it still happen? A screenshot or more details would help a lot." },
]
// Commandes : celles du développeur sont réservées par défaut aux
// administrateurs du serveur (default_member_permissions « 0 »), et le bot
// le vérifie aussi.
const ADMIN = '0'
// /bug et /idea : capture facultative (type 11, pièce jointe), gardée le
// temps de remplir le formulaire.
const screenshotOption = (description) => [{ type: 11, name: 'screenshot', description, required: false }]
// /live et /top : la réponse pour tout le monde (public:True), sinon pour
// soi seul, comme avant.
const PUBLIC_OPTION = { type: 5, name: 'public', description: 'Show the answer to everyone (default: only you)', required: false }
// /top language: : codes de langue de Twitch (25 choix au plus dans Discord),
// les mêmes que ceux qu'accepte le Worker.
const TOP_LANGUAGES = ['en', 'es', 'pt', 'de', 'fr', 'ru', 'ja', 'ko', 'zh', 'it', 'pl', 'tr', 'ar',
  'th', 'id', 'hi', 'uk', 'nl', 'sv', 'cs', 'hu', 'fi', 'da', 'no', 'vi']
const languageNames = new Intl.DisplayNames(['en'], { type: 'language' })
const COMMANDS = [
  { name: 'bug', description: 'Report a bug in TwitchUnblock (app or website)', options: screenshotOption('A screenshot of the problem (optional)') },
  { name: 'idea', description: 'Suggest an idea for TwitchUnblock', options: screenshotOption('An image to go with your idea (optional)') },
  { name: 'delete', description: 'Delete this report (run it in its post)', default_member_permissions: ADMIN },
  { name: 'block', description: 'Close this report: the user can no longer write in it', default_member_permissions: ADMIN },
  {
    name: 'merge', description: 'Merge this report into another one (duplicate)', default_member_permissions: ADMIN,
    options: [{ type: 3, name: 'into', description: 'Link or ID of the other report’s post', required: true }],
  },
  {
    name: 'announce', description: 'Show an announcement in the app and on the website', default_member_permissions: ADMIN,
    options: [{ type: 3, name: 'template', description: 'Start from a saved template (edit them in /stats)', required: false, autocomplete: true }],
  },
  { name: 'announce-clear', description: 'Remove the current announcement', default_member_permissions: ADMIN },
  { name: 'poll', description: 'Start a poll in the app and on the website', default_member_permissions: ADMIN },
  { name: 'poll-end', description: 'End the current poll and post its results', default_member_permissions: ADMIN },
  {
    name: 'setup', description: 'Use this channel for the bot', default_member_permissions: ADMIN,
    options: [
      {
        type: 3, name: 'use', description: 'What this channel is for', required: true,
        choices: [
          { name: 'Alerts, daily summary and release drafts (private)', value: 'alerts' },
          { name: 'Release announcements', value: 'announcements' },
          { name: 'Test builds', value: 'testers' },
          { name: 'Release announcements: stop mentioning a role', value: 'announcements-no-role' },
          { name: 'Test builds: stop mentioning the iPhone testers role', value: 'testers-no-role' },
          { name: 'Apple TV testers role (with role:)', value: 'testers-tv' },
          { name: 'Android testers role (with role:)', value: 'testers-android' },
          { name: 'Polls role, offered in /roles (with role:)', value: 'polls-role' },
          { name: 'To-do list (suggestions to keep)', value: 'todo' },
          { name: 'Shipped: announce cards and reports in test build or done', value: 'shipped' },
          { name: 'Stop the shipped announcements', value: 'shipped-off' },
          { name: 'Suggestions (/suggest cards, members vote)', value: 'suggestions' },
          { name: 'Welcome messages for new members', value: 'welcome' },
          { name: 'Stop the welcome messages', value: 'welcome-off' },
          { name: 'Votes: ✅ and ❌ under every message', value: 'votes' },
          { name: 'Stop the votes in this channel', value: 'votes-off' },
          { name: 'Support: ping Helpers when a question waits 30 min', value: 'support' },
          { name: 'Stop the Helper pings', value: 'support-off' },
          { name: 'Assistant: answer questions here by myself (from the docs, Workers AI)', value: 'assistant' },
          { name: 'Assistant test: also answer admins here (private test channel)', value: 'assistant-test' },
          { name: 'Stop the assistant in this channel', value: 'assistant-off' },
        ],
      },
      { type: 8, name: 'role', description: 'Role to mention (releases, test builds) or the polls role', required: false },
    ],
  },
  {
    name: 'server-setup', description: 'Build the server layout: categories, channels, roles (a preview first)', default_member_permissions: ADMIN,
    options: [{ type: 5, name: 'apply', description: 'Apply the changes (without it: a preview only)', required: false }],
  },
  {
    name: 'onboarding', description: 'Better onboarding questions: pings, apps, languages, test builds (a preview first)', default_member_permissions: ADMIN,
    options: [{ type: 5, name: 'apply', description: 'Apply the changes (without it: a preview only)', required: false }],
  },
  {
    name: 'roles-setup', description: 'Create the app, language, helper and earned roles, and #translations (a preview first)', default_member_permissions: ADMIN,
    options: [{ type: 5, name: 'apply', description: 'Apply the changes (without it: a preview only)', required: false }],
  },
  { name: 'summary', description: 'Post the daily summary now', default_member_permissions: ADMIN },
  // Menu « Apps » d'un message (clic droit, ou appui long sur mobile).
  { type: 3, name: 'Add to to-do', default_member_permissions: ADMIN },
  // Sur le premier message d'une conversation : le bot propose les suivants
  // pour en choisir le dernier, puis poste une seule carte (pickConversation).
  { type: 3, name: 'Add conversation to to-do', default_member_permissions: ADMIN },
  {
    name: 'todo', description: 'Add an item to the to-do channel', default_member_permissions: ADMIN,
    options: [{ type: 3, name: 'text', description: 'What to do', required: true, max_length: 1500 }],
  },
  { name: 'release-pings', description: 'Get pinged when a new version is out (run it again to stop)' },
  // « public » : réservé au développeur (vérifié par le bot) ; Discord ne
  // cache pas une option à une partie des membres.
  {
    name: 'roles', description: 'Pick your roles',
    options: [{ type: 5, name: 'public', description: 'Developer only: post a roles menu in this channel for everyone', required: false }],
  },
  {
    name: 'roles-config', description: 'Choose the roles members can pick with /roles', default_member_permissions: ADMIN,
    options: [
      {
        type: 1, name: 'add', description: 'Offer a role in /roles (or change its description or emoji)',
        options: [
          { type: 8, name: 'role', description: 'A role without permissions, not used in channel permissions, below the bot’s', required: true },
          { type: 3, name: 'description', description: 'Shown under the role in the menu', required: false, max_length: 100 },
          { type: 3, name: 'emoji', description: 'A standard emoji or one of this server’s', required: false, max_length: 64 },
        ],
      },
      { type: 1, name: 'remove', description: 'Stop offering a role in /roles', options: [{ type: 8, name: 'role', description: 'The role', required: true }] },
      { type: 1, name: 'list', description: 'Show the roles offered in /roles' },
    ],
  },
  {
    name: 'download', description: 'All the ways to install TwitchUnblock',
    options: [{ type: 5, name: 'public', description: 'Developer only: post it in this channel', required: false }],
  },
  { name: 'version', description: 'Latest versions of the apps and the website' },
  { name: 'help', description: 'What the bot can do for you' },
  {
    name: 'live', description: 'Is a Twitch channel live? Title, category, viewers, uptime',
    options: [
      { type: 3, name: 'channel', description: 'The channel’s name (or its twitch.tv link)', required: true, max_length: 60 },
      PUBLIC_OPTION,
    ],
  },
  {
    name: 'top', description: 'The 10 biggest lives right now',
    options: [
      { type: 3, name: 'category', description: 'Only this category (e.g. Just Chatting)', required: false, max_length: 100 },
      {
        type: 3, name: 'language', description: 'Only streams in this language', required: false,
        choices: TOP_LANGUAGES.map((value) => ({ name: languageNames.of(value), value })),
      },
      PUBLIC_OPTION,
    ],
  },
  {
    name: 'emote', description: 'Post a 7TV emote in the chat',
    options: [{ type: 3, name: 'name', description: 'The emote’s name, e.g. catJAM', required: true, autocomplete: true, max_length: 100 }],
  },
  {
    name: 'live-alerts', description: 'Get a direct message when a Twitch channel goes live',
    options: [
      { type: 1, name: 'add', description: 'Get an alert when this channel goes live', options: [{ type: 3, name: 'channel', description: 'The channel’s name (or its twitch.tv link)', required: true, max_length: 60 }] },
      { type: 1, name: 'remove', description: 'Stop the alerts for a channel', options: [{ type: 3, name: 'channel', description: 'One of your channels', required: true, autocomplete: true, max_length: 60 }] },
      { type: 1, name: 'list', description: 'The channels you get alerts for' },
    ],
  },
  { name: 'my-reports', description: 'What you sent with /bug, /idea or /suggest, and its status' },
  // Salon des nouveautés : la mention qui remercie notifie, sauf « off ».
  {
    name: 'shipped-mentions', description: 'Choose whether my “shipped” announcements notify you',
    options: [
      { type: 1, name: 'off', description: 'Stop notifying me (my name still shows in the announcements)' },
      { type: 1, name: 'on', description: 'Notify me again when something I asked for ships' },
    ],
  },
  { name: 'suggest', description: 'Suggest a feature — members can vote for it' },
  {
    name: 'suggestions', description: 'Suggestions sent with /suggest',
    options: [{ type: 1, name: 'top', description: 'The 10 most voted open suggestions' }],
  },
  {
    name: 'app-announce', description: 'Announcement in the apps and on the website, after a preview', default_member_permissions: ADMIN,
    options: [
      {
        type: 1, name: 'post', description: 'Preview an announcement, then publish it with a button',
        options: [
          { type: 3, name: 'text', description: 'The message (500 characters at most)', required: true, max_length: 500 },
          { type: 3, name: 'duration', description: 'How long: 30m, 6h, 3d… — 1 minute to 30 days (default 24h)', required: false, max_length: 12, autocomplete: true },
          { type: 3, name: 'link', description: 'A link (https://…)', required: false, max_length: 300 },
          { type: 3, name: 'title', description: 'A title above the message', required: false, max_length: 80 },
        ],
      },
      { type: 1, name: 'clear', description: 'Remove the current announcement' },
    ],
  },
  { name: 'status', description: 'Server status: Workers, database, notifications, versions, quotas, top D1 reads', default_member_permissions: ADMIN },
  {
    name: 'forget-user', description: 'Erase a person’s data (shows what will go, then asks to confirm)', default_member_permissions: ADMIN,
    options: [{ type: 3, name: 'who', description: 'Twitch name/ID, install ID, report link/ID, @user, ntfy topic (several allowed)', required: true, max_length: 1000 }],
  },
]
// Commandes utilisables partout : sur le serveur du bot et, une fois l'app
// ajoutée à son compte Discord (« Ajouter à mes applis »), sur les autres
// serveurs et en messages privés (README). Elles ne font que répondre à la
// commande, réponse portée par Discord : le bot n'a pas besoin d'être sur
// le serveur. Trois du développeur en sont aussi : /todo, « Add to to-do »
// et /status (le bot vérifie toujours que c'est lui). Les autres (le reste
// du développeur, les rôles, les salons et les suggestions votées sur le
// serveur) restent des commandes du serveur.
// integration_types : 0 = app installée sur un serveur, 1 = sur un compte ;
// contexts : 0 = serveur, 1 = MP avec le bot, 2 = autres MP et groupes.
const ANYWHERE = new Set(['help', 'version', 'download', 'live', 'top', 'emote', 'live-alerts', 'bug', 'idea', 'my-reports',
  'todo', 'Add to to-do', 'status'])
const GLOBAL_COMMANDS = COMMANDS.filter((c) => ANYWHERE.has(c.name))
  .map((c) => ({ ...c, integration_types: [0, 1], contexts: [0, 1, 2] }))
const GUILD_COMMANDS = COMMANDS.filter((c) => !ANYWHERE.has(c.name))
const MAX_PHOTO_B64 = 700_000     // comme le Worker (~500 Ko d'image)
// Octets d'une image qui tient dans MAX_PHOTO_B64 : au-delà, pas la peine de
// la télécharger.
const MAX_PHOTO_BYTES = MAX_PHOTO_B64 / 4 * 3
const MAX_PHOTOS = 3              // par message, comme le Worker
const MAX_TAGS = 5                // par post (limite de Discord)
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const PHOTO_TYPES = 'JPEG, PNG or WebP'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const snowflakeTime = (id) => Number((BigInt(id) >> 22n) + 1420070400000n)
const row = (...components) => ({ type: 1, components })
const button = (label, custom_id, style = 2) => ({ type: 2, style, label, custom_id })
const textInput = (custom_id, label, style, { min, max, required = true, placeholder, value } = {}) =>
  ({ type: 4, custom_id, label, style, required, ...(min ? { min_length: min } : {}), ...(max ? { max_length: max } : {}), ...(placeholder ? { placeholder } : {}),
    ...(value ? { value: String(value).slice(0, max || 4000) } : {}) })
// Formulaire « Send screenshots » : chaque champ dans un « Label » (type 18,
// libellé de 45 caractères au plus, description de 100), les fichiers dans
// un « File Upload » (type 19).
const labelled = (label, component, description) => ({ type: 18, label, ...(description ? { description } : {}), component })
const fileUpload = (custom_id) => ({ type: 19, custom_id, min_values: 1, max_values: MAX_PHOTOS, required: true })
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`
const bullets = (body) => String(body || '').split('\n').map((l) => l.trim()).filter((l) => /^[-*] /.test(l)).map((l) => `- ${l.slice(2).trim()}`)

// /download et /version : adresses reprises des README (app iPhone et Apple
// TV, Android, extension). La source de l'iPhone liste aussi « TU Test », les
// builds de test ; ceux de l'Apple TV (la même app, donc une autre source)
// n'ont leur source que dans l'annonce de chaque build, aux testeurs :
// /download ne montre que celle des versions stables (lue avant).
const IOS_SOURCE = 'https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock/master/apps.json'
const ADD_SOURCE = 'https://altdirect.app/?url=https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock/master/apps.json'
const IPA = 'https://github.com/TwitchUnblock/TwitchUnblock/releases/latest/download/TwitchUnblock.ipa'
const TV_TEST_SOURCE = 'https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock/test-17d298/apps-tv.json'
const TV_STABLE_SOURCE = 'https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock/master/apps-tv-stable.json'
const APK_RELEASES = 'https://github.com/TwitchUnblock/TwitchUnblock-Android/releases'
// Extension TwitchUnblock Connect (le site sur ordinateur) : sur Firefox
// Add-ons (AMO_API : sa version publique, en retard le temps de la relecture
// de Mozilla) et en zip dans la dernière release du dépôt du site (Chrome,
// Edge, Brave). Le site s'héberge aussi avec Docker (README).
const AMO_PAGE = 'https://addons.mozilla.org/firefox/addon/twitchunblock-connect/'
const AMO_API = 'https://addons.mozilla.org/api/v5/addons/addon/twitchunblock-connect/'
const EXT_RELEASE = 'https://github.com/TwitchUnblock/TwitchUnblock-Web/releases/latest'
const EXT_GUIDE = 'https://github.com/TwitchUnblock/TwitchUnblock-Web/blob/main/extension/INSTALL.md'
const SELF_HOST = 'https://github.com/TwitchUnblock/TwitchUnblock-Web#self-hosting-with-docker'

// Emoji d'un rôle de /roles : un emoji standard (une seule séquence), ou un
// emoji du serveur écrit <:nom:id> (<a:nom:id> s'il est animé).
const CUSTOM_EMOJI = /^<(a?):(\w{2,32}):(\d{5,25})>$/
const UNICODE_EMOJI = /^(?:\p{Regional_Indicator}{2}|[#*0-9]️?⃣|\p{Extended_Pictographic}[️\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*(?:‍\p{Extended_Pictographic}[️\p{Emoji_Modifier}]*)*)$/u
const emojiOf = (s) => {
  const m = String(s).match(CUSTOM_EMOJI)
  return m ? { id: m[3], name: m[2], animated: Boolean(m[1]) } : { name: String(s) }
}

// Réponses visibles de la personne seule de /roles, /roles-config,
// /download, /version et /help : dans la langue de son Discord (fr, es, ru),
// l'anglais sinon et pour ce qui manque. Les messages postés dans un salon
// restent en anglais ; les raisons « rp_* » servent aussi à /setup.
const I18N = {
  en: {
    roles_intro: '🏷️ **Your roles** — ticked: the ones you have. Tick or untick, then close the menu to save.',
    roles_pick: 'Pick your roles',
    roles_none: 'No roles to pick yet.',
    roles_none_admin: 'Add some with /roles-config add.',
    roles_same: 'No change.',
    roles_wait: '⏳ One change every few seconds — try again in a moment.',
    roles_skipped: (n) => `⚠️ ${n === 1 ? 'One role' : `${n} roles`} can’t be given out right now — the developer was told.`,
    roles_error: (r, m) => `❌ I couldn’t change ${r} (${m}) — please tell the developer.`,
    rp_desc: 'Get pinged when a new version is out',
    rp_desc_polls: 'Get pinged when a new poll is up',
    rp_desc_ios: 'Pings for new iPhone test builds (TU Test)',
    rp_desc_tv: 'Pings for new Apple TV test builds',
    rp_desc_android: 'Pings for new Android test builds',
    rp_desc_app_ios: 'You use the iPhone/iPad app: pinged when it updates',
    rp_desc_app_tv: 'You use the Apple TV app: pinged when it updates',
    rp_desc_app_android: 'You use the Android app: pinged when it updates',
    rp_desc_app_web: 'You use the website: pinged when it updates',
    rp_desc_translator: 'Help translate the app and the website (#translations)',
    rp_desc_helper: 'Help others: pinged when a question waits 30 min',
    rg_pings: '🔔 Pings & test builds', rg_apps: '📲 Apps you use', rg_langs: '🌍 Languages you speak', rg_help: '🤝 Help out',
    pick_apps: 'Pick the apps you use', pick_langs: 'Pick the languages you speak', pick_help: 'Pick how you’d like to help',
    public_admin_only: 'ℹ️ Only the developer can post this in the channel — here it is, just for you.',
    posted: (c) => `✅ Posted in <#${c}>.`,
    post_failed: (m) => `Not posted (${m}): I need to see this channel and to send messages with embeds in it.`,
    rc_added: (r) => `✅ <@&${r}> is now offered in /roles.`,
    rc_updated: (r) => `✅ <@&${r}> updated.`,
    rc_full: '❌ 25 roles at most (a Discord menu limit), the /setup roles included.',
    rc_bad_emoji: '❌ Unknown emoji: use a standard emoji or one of this server’s.',
    rc_removed: (r) => `🗑️ <@&${r}> is no longer offered.`,
    rc_not_listed: (r) => `<@&${r}> wasn’t offered.`,
    rc_setup_stays: (r) => `<@&${r}> is set with /setup (release pings, polls or testers): it stays in /roles.`,
    rc_empty: 'No roles offered yet: add one with /roles-config add.',
    rc_head: '🏷️ **Roles offered in /roles**',
    rc_setup: 'set with /setup',
    rc_message: (c) => `Roles message for everyone: <#${c}> (kept up to date).`,
    rp_everyone: '@everyone can’t be used.',
    rp_unreadable: 'I can’t read this role.',
    rp_check: 'I can’t read the server’s roles and channels to check it — try again.',
    rp_managed: (r) => `<@&${r}> is managed by an integration (bot, Boost…).`,
    rp_perms: (r) => `<@&${r}> has permissions — use a role without any.`,
    rp_access: (r, c) => `<@&${r}> is in the permissions of <#${c}> — use a role that no channel’s permissions mention.`,
    rp_above: (r) => `<@&${r}> is above my highest role — move mine above it (Server Settings → Roles).`,
    dl_ios_title: '📱 iPhone and iPad',
    dl_ios: (src) => 'Not on the App Store: it’s sideloaded. **Add source** opens the source in AltStore, SideStore or Feather (also LiveContainer, StikStore, TrollApps): install **TwitchUnblock**. The same source lists **TU Test**, the test builds (newest features, may be unstable), installed next to the normal app. **Download IPA**: the latest version, for Sideloadly or TrollStore.\n'
      + `Source address, to add it by hand:\n\`\`\`\n${src}\n\`\`\``,
    dl_tv_title: '📺 Apple TV',
    dl_tv: 'AltStore, SideStore and Feather don’t handle tvOS: install it with **ATVLoadly** (or Xcode on a Mac). Add the source below in ATVLoadly and the app updates on its own.',
    dl_tv_source: 'Source address:',
    dl_tv_testers: 'Test builds go to testers: take the Apple TV testers role with `/roles` to get them.',
    dl_tv_no_stable: 'Stable releases get their source with the next Apple TV release.',
    dl_android_title: '🤖 Android',
    dl_android: 'One app for phones, tablets and Android TV: download the latest `TwitchUnblock-….apk` from **Releases**, open it, and allow installs from this source if Android asks. On a TV, install *Downloader* and enter the APK’s address.',
    dl_android_test_only: (v) => `Only test builds (**TU Test**) so far — latest: **${v}**.`,
    dl_android_none: 'No release yet.',
    dl_web_title: '🌐 Website',
    dl_web: 'Nothing to install: it runs in any browser. On iPhone, add it to your Home Screen: it opens like an app and gets live notifications (iOS 16.4+). On a computer, the **TwitchUnblock Connect** extension (below) adds channel points, drops and 1440p. You can also host your own copy with Docker (**Self-hosting**).',
    dl_ext_title: '🧩 Browser extension: TwitchUnblock Connect',
    dl_ext: 'For the website on a computer. It uses your browser’s Twitch session, which never leaves the extension: channel points and chests, predictions and polls, drops, 1440p and above, follows, and no ads with your sub or Turbo — it can also open Twitch links on the website.\n**Firefox**: install it from Firefox Add-ons, it then updates by itself. **Chrome, Edge, Brave**: download `twitchunblock-connect-chrome.zip` from the latest release, unzip it, then **Load unpacked** in the extensions page (Developer mode) — see the install guide.',
    dl_ext_amo: (v) => `Firefox Add-ons: **${v}** (newer versions wait for Mozilla’s review)`,
    dl_latest: (v) => `Latest version: **${v}**`,
    b_add_source: 'Add source', b_ipa: 'Download IPA', b_tv_source: 'Apple TV source', b_apk: 'APK (Releases)', b_site: 'Open the website', b_selfhost: 'Self-hosting',
    b_amo: 'Firefox Add-ons', b_ext_zip: 'Chrome, Edge, Brave', b_ext_guide: 'Install guide',
    v_head: '🏷️ **Latest versions**',
    v_ios: 'iPhone app:', v_tu_test: 'TU Test (test builds):', v_tv: 'Apple TV:', v_android: 'Android:', v_web: 'Website:', v_ext: 'Extension (Connect):',
    v_test: 'test', v_stable: 'stable',
    v_test_only: (v) => `test builds only (${v})`,
    v_unknown: 'unknown', v_none: 'none yet', v_checked: 'Checked',
    h_head: '📖 **What I can do**',
    h_bug: 'report a bug in the app or the website (screenshot optional)',
    h_idea: 'suggest an idea',
    h_roles: 'pick your roles',
    h_release_pings: 'get pinged when a new version is out (again to stop)',
    h_download: 'all the ways to install TwitchUnblock',
    h_version: 'latest versions of the apps and the website',
    h_help: 'this list',
    h_replies: 'Replies to your reports come in a direct message: answer with the buttons under them.',
    h_admin: '**Developer only**',
    h_setup: 'use this channel for alerts, release announcements, test builds, the to-do list, suggestions, welcome messages, votes (✅ and ❌ under every message), support (Helpers pinged), the assistant (automatic answers from the docs) or shipped announcements (cards and reports in test build or done)',
    h_server_setup: 'build the server layout (categories, channels, roles) without deleting anything: a preview first, then apply:True',
    h_onboarding: 'better onboarding questions (pings, apps, languages, test builds per platform) that keep the roles everyone gets: a preview first, then apply:True',
    h_announce: 'banner in the app and on the website, and remove it',
    h_poll: 'poll in the app and on the website, and end it (results posted)',
    h_todo: 'add to the to-do channel (or a message’s Apps menu → Add to to-do, or Add conversation to to-do for several messages)',
    h_summary: 'post the daily summary now',
    h_status: 'server status in one message, with the D1 queries that read the most today',
    h_roles_config: 'roles offered in /roles: add, remove, list',
    h_public: 'post them in this channel for everyone',
    h_report: 'in a report’s post: delete it, close it, merge it into another',
    h_forget: 'erase a person’s data, after a preview',
    h_suggest: 'suggest a feature: members vote for it',
    h_suggestions: 'the most voted open suggestions',
    h_my_reports: 'what you sent (bugs, ideas, suggestions) and its status',
    h_live: 'is a channel live? Title, category, viewers',
    h_top: 'the biggest lives right now (by category, language)',
    h_emote: 'post a 7TV emote in the chat',
    h_live_alerts: 'a direct message when a channel goes live',
    h_roles_setup: 'create the app, language, helper and earned roles, after a preview',
    em_none: (q) => `No 7TV emote called “${q}”.`,
    em_wait: '⏳ One emote every 10 seconds — try again in a moment.',
    em_error: '❌ 7TV didn’t answer — try again in a moment.',
    la_added: (n) => `🔔 Done: I’ll send you a direct message when **${n}** goes live.`,
    la_added_live: (n) => `🔔 Done: I’ll send you a direct message when **${n}** goes live (they’re live right now).`,
    la_already: (n) => `You already get alerts for **${n}**.`,
    la_removed: (n) => `🔕 No more alerts for **${n}**.`,
    la_not_followed: (n) => `You don’t get alerts for **${n}**.`,
    la_head: '🔔 **Your live alerts** (by direct message)',
    la_none: 'No live alerts yet — add one with /live-alerts add.',
    la_full: (n) => `You already get alerts for ${n} channels — remove one first.`,
    la_server_full: 'Too many channels are followed on this server right now — try again later.',
    la_dm_off: '❌ I can’t send you direct messages: allow DMs from this server’s members (Privacy settings), then try again.',
    la_dm_hello: (n) => `👋 Live alerts are on: I’ll write here when **${n}** goes live. Stop them with /live-alerts remove.`,
    la_now_live: (n) => `🔴 **${n}** is live!`,
    h_app_announce: 'announcement in the apps and on the website, after a preview (and remove it)',
    admin_only: 'Only the developer can use this.',
    live_bad: 'That isn’t a Twitch channel name (letters, digits and _, 25 at most).',
    live_wait: '⏳ One lookup every 5 seconds — try again in a moment.',
    live_busy: '⏳ Too many lookups right now — try again in a minute.',
    live_error: '❌ Twitch didn’t answer — try again in a moment.',
    live_none: (n) => `No Twitch channel is called **${n}**.`,
    live_offline: (n) => `⚫ **${n}** is offline.`,
    live_last: (t) => `Last live: ${t}`,
    live_tag: '🔴 LIVE',
    f_category: 'Category', f_viewers: 'Viewers', f_uptime: 'Live for',
    dur: (h, m) => (h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`),
    b_watch: 'Watch on the website', b_app: 'Open in the app',
    top_title: 'Biggest lives right now',
    top_none: 'No lives found.',
    top_cat_none: (c) => `No category matches “${c}”.`,
    top_pick: 'Open a live…',
    mr_head: '🗂️ **What you sent from Discord**',
    mr_none: 'Nothing sent from Discord yet — /bug, /idea or /suggest.',
    mr_more: 'Older ones aren’t listed.',
    mr_post: 'post', mr_card: 'card', mr_merged: 'merged into another report',
    k_bug: 'Bug', k_idea: 'Idea', k_other: 'Other', k_suggestion: 'Suggestion',
    s_new: 'New', s_seen: 'Seen', s_accepted: 'Accepted', s_progress: 'In progress', s_test: 'In test build', s_done: 'Done', s_refused: 'Declined',
    sg_modal: 'Suggest a feature', sg_title: 'Title', sg_title_ph: 'In a few words', sg_desc: 'Description',
    sg_desc_ph: 'What should it do, and why would it help? (members will see it)',
    sg_wait: (t) => `⏳ One suggestion every 10 minutes — you can send the next one ${t}.`,
    sg_daily: '⏳ That’s enough suggestions for today — try again tomorrow.',
    sg_paused: '⏳ Suggestions are paused for now — try again later.',
    sg_failed: (m) => `❌ Not sent (${m}).`,
    sg_keep: 'Your text, to send it again later:',
    sg_sent: (c) => `💡 Thanks! Your suggestion is up in <#${c}>: members can vote for it.`,
    sg_sent_nocard: '💡 Thanks! Your suggestion was sent to the developer (it couldn’t be posted for votes right now).',
    sg_dm: ' The developer’s replies will come in a direct message.',
    sg_dm_off: ' I couldn’t send you a direct message: allow DMs from this server’s members (Privacy settings) to get the replies.',
    v_added: (n) => `👍 Vote counted — ${n} in all. Tap again to remove it.`,
    v_removed: (n) => `Vote removed — ${n} left.`,
    v_closed: 'Voting is closed: this suggestion is done, declined or merged.',
    v_gone: 'This suggestion no longer exists.',
    v_wait: '⏳ Too many votes — try again in a moment.',
    st_head: '🏆 **Most voted open suggestions**',
    st_none: 'No open suggestions yet — add one with /suggest.',
    ss_set: (s) => `✅ Status set: **${s}**.`,
    ss_same: (s) => `It’s already **${s}**.`,
    aa_preview: (until) => `👀 **Preview** — once published, it shows at the top of the apps and the website until about ${until}. Nothing is sent before you press **Publish**.`,
    aa_replaces: (x) => `It replaces the current announcement: “${x}”.`,
    aa_bad_duration: '❌ Duration: a number with m, h or d (30m, 6h, 3d) — from 1 minute to 30 days.',
    aa_bad_link: '❌ Link: https:// only.',
    aa_published: (until) => `✅ Announcement live in the apps and on the website until ${until}.`,
    aa_cancelled: 'Cancelled — nothing was published.',
    aa_expired: 'This preview has expired — run /app-announce post again.',
    aa_cleared: 'Announcement removed from the apps and the website.',
    b_publish: 'Publish', b_cancel: 'Cancel',
    sm_channel: 'the shipped channel',
    sm_off: (c) => `🔕 Done: my announcements in ${c} won’t notify you anymore (your name still shows).`,
    sm_on: (c) => `🔔 Done: my announcements in ${c} will notify you again when something you asked for ships.`,
    sm_already_off: (c) => `🔕 My announcements in ${c} already don’t notify you.`,
    sm_already_on: (c) => `🔔 My announcements in ${c} already notify you.`,
    sm_not_you: 'This button is for the people thanked in this announcement. To choose whether my shipped announcements notify you, use /shipped-mentions.',
    sm_failed: '❌ I couldn’t save that — try again in a moment.',
    b_sm_off: 'Stop mentioning me', b_sm_on: 'Mention me again',
    h_shipped_mentions: 'whether my shipped announcements notify you when something you asked for ships (on or off)',
  },
  fr: {
    roles_intro: '🏷️ **Tes rôles** — cochés : ceux que tu as. Coche ou décoche, puis ferme le menu pour enregistrer.',
    roles_pick: 'Choisis tes rôles',
    roles_none: 'Aucun rôle à choisir pour l’instant.',
    roles_none_admin: 'Ajoutes-en avec /roles-config add.',
    roles_same: 'Aucun changement.',
    roles_wait: '⏳ Un changement toutes les quelques secondes — réessaie dans un instant.',
    roles_skipped: (n) => `⚠️ ${n === 1 ? 'Un rôle ne peut' : `${n} rôles ne peuvent`} pas être donné${n === 1 ? '' : 's'} pour l’instant — le développeur est prévenu.`,
    roles_error: (r, m) => `❌ Je n’ai pas pu changer ${r} (${m}) — préviens le développeur.`,
    rp_desc: 'Être notifié quand une nouvelle version sort',
    rp_desc_polls: 'Être notifié quand un nouveau sondage est lancé',
    rp_desc_ios: 'Notifié pour les builds de test iPhone (TU Test)',
    rp_desc_tv: 'Notifié pour les builds de test Apple TV',
    rp_desc_android: 'Notifié pour les builds de test Android',
    rp_desc_app_ios: 'Tu utilises l’app iPhone/iPad : notifié à ses mises à jour',
    rp_desc_app_tv: 'Tu utilises l’app Apple TV : notifié à ses mises à jour',
    rp_desc_app_android: 'Tu utilises l’app Android : notifié à ses mises à jour',
    rp_desc_app_web: 'Tu utilises le site : notifié à ses mises à jour',
    rp_desc_translator: 'Aider à traduire l’app et le site (#translations)',
    rp_desc_helper: 'Aider les autres : notifié quand une question attend 30 min',
    rg_pings: '🔔 Notifications et builds de test', rg_apps: '📲 Les apps que tu utilises', rg_langs: '🌍 Les langues que tu parles', rg_help: '🤝 Donner un coup de main',
    pick_apps: 'Choisis les apps que tu utilises', pick_langs: 'Choisis les langues que tu parles', pick_help: 'Choisis comment aider',
    public_admin_only: 'ℹ️ Seul le développeur peut le poster dans le salon — le voici, pour toi seul.',
    posted: (c) => `✅ Posté dans <#${c}>.`,
    post_failed: (m) => `Pas posté (${m}) : je dois voir ce salon et pouvoir y envoyer des messages avec des encadrés.`,
    rc_added: (r) => `✅ <@&${r}> est maintenant proposé dans /roles.`,
    rc_updated: (r) => `✅ <@&${r}> mis à jour.`,
    rc_full: '❌ 25 rôles au plus (limite d’un menu de Discord), rôles de /setup compris.',
    rc_bad_emoji: '❌ Emoji inconnu : prends un emoji standard ou un emoji de ce serveur.',
    rc_removed: (r) => `🗑️ <@&${r}> n’est plus proposé.`,
    rc_not_listed: (r) => `<@&${r}> n’était pas proposé.`,
    rc_setup_stays: (r) => `<@&${r}> est choisi avec /setup (sorties, sondages ou testeurs) : il reste dans /roles.`,
    rc_empty: 'Aucun rôle proposé pour l’instant : ajoutes-en un avec /roles-config add.',
    rc_head: '🏷️ **Rôles proposés dans /roles**',
    rc_setup: 'choisi avec /setup',
    rc_message: (c) => `Message des rôles pour tous : <#${c}> (tenu à jour).`,
    rp_everyone: '@everyone ne peut pas servir.',
    rp_unreadable: 'Je n’arrive pas à lire ce rôle.',
    rp_check: 'Je n’arrive pas à lire les rôles et les salons du serveur pour le vérifier — réessaie.',
    rp_managed: (r) => `<@&${r}> est géré par une intégration (bot, Boost…).`,
    rp_perms: (r) => `<@&${r}> a des permissions — prends un rôle qui n’en a aucune.`,
    rp_access: (r, c) => `<@&${r}> figure dans les permissions de <#${c}> — prends un rôle cité dans les permissions d’aucun salon.`,
    rp_above: (r) => `<@&${r}> est au-dessus de mon rôle le plus haut — place le mien au-dessus (Paramètres du serveur → Rôles).`,
    dl_ios_title: '📱 iPhone et iPad',
    dl_ios: (src) => 'Pas sur l’App Store : elle s’installe autrement (sideload). **Ajouter la source** l’ouvre dans AltStore, SideStore ou Feather (aussi LiveContainer, StikStore, TrollApps) : installe **TwitchUnblock**. La même source propose **TU Test**, les builds de test (nouveautés en avance, parfois instables), installée à côté de l’app normale. **Télécharger l’IPA** : la dernière version, pour Sideloadly ou TrollStore.\n'
      + `Adresse de la source, à ajouter à la main :\n\`\`\`\n${src}\n\`\`\``,
    dl_tv: 'AltStore, SideStore et Feather ne gèrent pas tvOS : installe-la avec **ATVLoadly** (ou Xcode sur un Mac). Ajoute la source ci-dessous dans ATVLoadly et l’app se met à jour toute seule.',
    dl_tv_source: 'Adresse de la source :',
    dl_tv_testers: 'Les builds de test vont aux testeurs : prends le rôle des testeurs Apple TV avec `/roles` pour les recevoir.',
    dl_tv_no_stable: 'Les versions stables auront leur source à la prochaine sortie de l’app Apple TV.',
    dl_android: 'Une seule app pour téléphone, tablette et Android TV : télécharge le dernier `TwitchUnblock-….apk` dans **Releases**, ouvre-le, et autorise l’installation depuis cette source si Android le demande. Sur une TV : installe *Downloader* et entre l’adresse de l’APK.',
    dl_android_test_only: (v) => `Seulement des builds de test (**TU Test**) pour l’instant — dernier : **${v}**.`,
    dl_android_none: 'Pas encore de version publiée.',
    dl_web_title: '🌐 Site web',
    dl_web: 'Rien à installer : il marche dans n’importe quel navigateur. Sur iPhone, ajoute-le à l’écran d’accueil : il s’ouvre comme une app et reçoit les notifications de live (iOS 16.4+). Sur ordinateur, l’extension **TwitchUnblock Connect** (plus bas) ajoute les points de chaîne, les drops et le 1440p. Tu peux aussi héberger ta propre copie avec Docker (**Auto-hébergement**).',
    dl_ext_title: '🧩 Extension de navigateur : TwitchUnblock Connect',
    dl_ext: 'Pour le site sur ordinateur. Elle utilise la session Twitch de ton navigateur, qui ne quitte jamais l’extension : points de chaîne et coffres, prédictions et sondages, drops, 1440p et plus, suivre des chaînes, et sans pub avec ton abonnement ou Turbo — elle peut aussi ouvrir les liens Twitch sur le site.\n**Firefox** : installe-la depuis Firefox Add-ons, elle se met ensuite à jour toute seule. **Chrome, Edge, Brave** : télécharge `twitchunblock-connect-chrome.zip` dans la dernière release, décompresse-le, puis **Charger l’extension non empaquetée** dans la page des extensions (mode développeur) — voir le guide d’installation.',
    dl_ext_amo: (v) => `Firefox Add-ons : **${v}** (les versions plus récentes attendent la relecture de Mozilla)`,
    dl_latest: (v) => `Dernière version : **${v}**`,
    b_add_source: 'Ajouter la source', b_ipa: 'Télécharger l’IPA', b_tv_source: 'Source Apple TV', b_site: 'Ouvrir le site', b_selfhost: 'Auto-hébergement',
    b_ext_guide: 'Guide d’installation',
    v_head: '🏷️ **Dernières versions**',
    v_ios: 'App iPhone :', v_tu_test: 'TU Test (builds de test) :', v_tv: 'Apple TV :', v_android: 'Android :', v_web: 'Site :', v_ext: 'Extension (Connect) :',
    v_test: 'test', v_stable: 'stable',
    v_test_only: (v) => `builds de test seulement (${v})`,
    v_unknown: 'inconnue', v_none: 'aucune pour l’instant', v_checked: 'Vérifié',
    h_head: '📖 **Ce que je sais faire**',
    h_bug: 'signaler un bug dans l’app ou sur le site (capture facultative)',
    h_idea: 'proposer une idée',
    h_roles: 'choisir tes rôles',
    h_release_pings: 'être notifié quand une nouvelle version sort (encore une fois pour arrêter)',
    h_download: 'toutes les façons d’installer TwitchUnblock',
    h_version: 'dernières versions des apps et du site',
    h_help: 'cette liste',
    h_replies: 'Les réponses à tes retours arrivent en message privé : réponds avec les boutons dessous.',
    h_admin: '**Réservé au développeur**',
    h_setup: 'ce salon pour les alertes, les annonces de version, les builds de test, la liste à faire, les suggestions, la bienvenue, les votes (✅ et ❌ sous chaque message), l’entraide (Helpers notifiés), l’assistant (réponses automatiques tirées de la doc) ou les nouveautés (cartes et retours en test ou faits)',
    h_server_setup: 'construire la structure du serveur (catégories, salons, rôles) sans rien supprimer : un aperçu d’abord, puis apply:True',
    h_onboarding: 'de meilleures questions d’accueil (pings, apps, langues, builds de test par plateforme) qui gardent les rôles donnés à tous : un aperçu d’abord, puis apply:True',
    h_announce: 'bandeau dans l’app et sur le site, et le retirer',
    h_poll: 'sondage dans l’app et sur le site, et le clore (résultats postés)',
    h_todo: 'ajouter à la liste à faire (ou menu Apps d’un message → Add to to-do, ou Add conversation to to-do pour plusieurs messages)',
    h_summary: 'poster le résumé du jour maintenant',
    h_status: 'état du serveur en un message, avec les requêtes D1 qui lisent le plus aujourd’hui',
    h_roles_config: 'rôles proposés dans /roles : ajouter, retirer, lister',
    h_public: 'les poster dans ce salon pour tout le monde',
    h_report: 'dans le post d’un retour : le supprimer, le clore, le fusionner avec un autre',
    h_forget: 'effacer les données d’une personne, après un aperçu',
    h_suggest: 'proposer une fonctionnalité : les membres votent pour elle',
    h_suggestions: 'les suggestions ouvertes les plus votées',
    h_my_reports: 'ce que tu as envoyé (bugs, idées, suggestions) et son état',
    h_live: 'une chaîne est-elle en live ? Titre, catégorie, spectateurs',
    h_top: 'les plus gros lives du moment (par catégorie, langue)',
    h_emote: 'poster une emote 7TV dans le salon',
    h_live_alerts: 'un message privé quand une chaîne lance un live',
    h_roles_setup: 'créer les rôles des apps, des langues, d’entraide et gagnés, après un aperçu',
    em_none: (q) => `Aucune emote 7TV ne s’appelle « ${q} ».`,
    em_wait: '⏳ Une emote toutes les 10 secondes — réessaie dans un instant.',
    em_error: '❌ 7TV n’a pas répondu — réessaie dans un instant.',
    la_added: (n) => `🔔 C’est noté : je t’enverrai un message privé quand **${n}** lancera un live.`,
    la_added_live: (n) => `🔔 C’est noté : je t’enverrai un message privé quand **${n}** lancera un live (en live en ce moment).`,
    la_already: (n) => `Tu as déjà les alertes de **${n}**.`,
    la_removed: (n) => `🔕 Plus d’alertes pour **${n}**.`,
    la_not_followed: (n) => `Tu n’as pas d’alerte pour **${n}**.`,
    la_head: '🔔 **Tes alertes de live** (par message privé)',
    la_none: 'Aucune alerte de live pour l’instant — ajoutes-en une avec /live-alerts add.',
    la_full: (n) => `Tu as déjà les alertes de ${n} chaînes — retires-en une d’abord.`,
    la_server_full: 'Trop de chaînes suivies sur ce serveur pour l’instant — réessaie plus tard.',
    la_dm_off: '❌ Je ne peux pas t’envoyer de message privé : autorise les MP des membres de ce serveur (Confidentialité), puis réessaie.',
    la_dm_hello: (n) => `👋 Alertes de live activées : je t’écrirai ici quand **${n}** lancera un live. Pour arrêter : /live-alerts remove.`,
    la_now_live: (n) => `🔴 **${n}** est en live !`,
    h_app_announce: 'annonce dans les apps et sur le site, après un aperçu (et la retirer)',
    admin_only: 'Seul le développeur peut s’en servir.',
    live_bad: 'Ce n’est pas un nom de chaîne Twitch (lettres, chiffres et _, 25 au plus).',
    live_wait: '⏳ Une recherche toutes les 5 secondes — réessaie dans un instant.',
    live_busy: '⏳ Trop de recherches en ce moment — réessaie dans une minute.',
    live_error: '❌ Twitch n’a pas répondu — réessaie dans un instant.',
    live_none: (n) => `Aucune chaîne Twitch ne s’appelle **${n}**.`,
    live_offline: (n) => `⚫ **${n}** est hors ligne.`,
    live_last: (t) => `Dernier live : ${t}`,
    live_tag: '🔴 EN DIRECT',
    f_category: 'Catégorie', f_viewers: 'Spectateurs', f_uptime: 'En live depuis',
    b_watch: 'Regarder sur le site', b_app: 'Ouvrir dans l’app',
    top_title: 'Les plus gros lives du moment',
    top_none: 'Aucun live trouvé.',
    top_cat_none: (c) => `Aucune catégorie ne correspond à « ${c} ».`,
    top_pick: 'Ouvrir un live…',
    mr_head: '🗂️ **Ce que tu as envoyé depuis Discord**',
    mr_none: 'Rien d’envoyé depuis Discord pour l’instant — /bug, /idea ou /suggest.',
    mr_more: 'Les plus anciens ne sont pas listés.',
    mr_post: 'post', mr_card: 'carte', mr_merged: 'fusionné avec un autre retour',
    k_bug: 'Bug', k_idea: 'Idée', k_other: 'Autre', k_suggestion: 'Suggestion',
    s_new: 'Nouveau', s_seen: 'Vu', s_accepted: 'Accepté', s_progress: 'En cours', s_test: 'En test', s_done: 'Fait', s_refused: 'Refusé',
    sg_modal: 'Proposer une fonctionnalité', sg_title: 'Titre', sg_title_ph: 'En quelques mots', sg_desc: 'Description',
    sg_desc_ph: 'Que devrait-elle faire, et en quoi aiderait-elle ? (les membres la verront)',
    sg_wait: (t) => `⏳ Une suggestion toutes les 10 minutes — tu pourras envoyer la suivante ${t}.`,
    sg_daily: '⏳ Assez de suggestions pour aujourd’hui — réessaie demain.',
    sg_paused: '⏳ Les suggestions sont en pause pour l’instant — réessaie plus tard.',
    sg_failed: (m) => `❌ Pas envoyée (${m}).`,
    sg_keep: 'Ton texte, pour le renvoyer plus tard :',
    sg_sent: (c) => `💡 Merci ! Ta suggestion est dans <#${c}> : les membres peuvent voter pour elle.`,
    sg_sent_nocard: '💡 Merci ! Ta suggestion a été envoyée au développeur (elle n’a pas pu être postée pour les votes pour l’instant).',
    sg_dm: ' Les réponses du développeur arriveront en message privé.',
    sg_dm_off: ' Je n’ai pas pu t’envoyer de message privé : autorise ceux des membres de ce serveur (paramètres de confidentialité) pour recevoir les réponses.',
    v_added: (n) => `👍 Vote compté — ${n} en tout. Appuie encore pour le retirer.`,
    v_removed: (n) => `Vote retiré — il en reste ${n}.`,
    v_closed: 'Les votes sont clos : cette suggestion est faite, refusée ou fusionnée.',
    v_gone: 'Cette suggestion n’existe plus.',
    v_wait: '⏳ Trop de votes — réessaie dans un instant.',
    st_head: '🏆 **Suggestions ouvertes les plus votées**',
    st_none: 'Aucune suggestion ouverte pour l’instant — ajoutes-en une avec /suggest.',
    ss_set: (s) => `✅ État posé : **${s}**.`,
    ss_same: (s) => `C’est déjà **${s}**.`,
    aa_preview: (until) => `👀 **Aperçu** — une fois publiée, elle s’affiche en haut des apps et du site jusqu’à ${until} environ. Rien ne part avant **Publier**.`,
    aa_replaces: (x) => `Elle remplace l’annonce en cours : « ${x} ».`,
    aa_bad_duration: '❌ Durée : un nombre avec m, h ou d (30m, 6h, 3d) — de 1 minute à 30 jours.',
    aa_bad_link: '❌ Lien : https:// uniquement.',
    aa_published: (until) => `✅ Annonce en ligne dans les apps et sur le site jusqu’à ${until}.`,
    aa_cancelled: 'Annulé — rien n’a été publié.',
    aa_expired: 'Cet aperçu a expiré — relance /app-announce post.',
    aa_cleared: 'Annonce retirée des apps et du site.',
    b_publish: 'Publier', b_cancel: 'Annuler',
    sm_channel: 'le salon des nouveautés',
    sm_off: (c) => `🔕 C’est fait : mes annonces dans ${c} ne te notifieront plus (ton nom reste affiché).`,
    sm_on: (c) => `🔔 C’est fait : mes annonces dans ${c} te notifieront de nouveau quand une de tes demandes sortira.`,
    sm_already_off: (c) => `🔕 Mes annonces dans ${c} ne te notifient déjà plus.`,
    sm_already_on: (c) => `🔔 Mes annonces dans ${c} te notifient déjà.`,
    sm_not_you: 'Ce bouton est pour les personnes remerciées dans cette annonce. Pour choisir si mes annonces des nouveautés te notifient, utilise /shipped-mentions.',
    sm_failed: '❌ Je n’ai pas pu l’enregistrer — réessaie dans un instant.',
    b_sm_off: 'Ne plus me mentionner', b_sm_on: 'Me mentionner de nouveau',
    h_shipped_mentions: 'être notifié ou non par mes annonces des nouveautés quand une de tes demandes sort (on ou off)',
  },
  es: {
    roles_intro: '🏷️ **Tus roles** — marcados: los que tienes. Marca o desmarca y cierra el menú para guardar.',
    roles_pick: 'Elige tus roles',
    roles_none: 'Todavía no hay roles para elegir.',
    roles_none_admin: 'Añade alguno con /roles-config add.',
    roles_same: 'Sin cambios.',
    roles_wait: '⏳ Un cambio cada pocos segundos: vuelve a intentarlo en un momento.',
    roles_skipped: (n) => `⚠️ ${n === 1 ? 'Un rol no se puede' : `${n} roles no se pueden`} dar por ahora; ya se avisó al desarrollador.`,
    roles_error: (r, m) => `❌ No pude cambiar ${r} (${m}); avisa al desarrollador.`,
    rp_desc: 'Recibir un aviso cuando salga una nueva versión',
    rp_desc_polls: 'Recibir un aviso cuando haya una nueva encuesta',
    rp_desc_ios: 'Avisos de nuevas versiones de prueba para iPhone (TU Test)',
    rp_desc_tv: 'Avisos de nuevas versiones de prueba para Apple TV',
    rp_desc_android: 'Avisos de nuevas versiones de prueba para Android',
    rp_desc_app_ios: 'Usas la app de iPhone/iPad: aviso cuando se actualiza',
    rp_desc_app_tv: 'Usas la app de Apple TV: aviso cuando se actualiza',
    rp_desc_app_android: 'Usas la app de Android: aviso cuando se actualiza',
    rp_desc_app_web: 'Usas el sitio web: aviso cuando se actualiza',
    rp_desc_translator: 'Ayudar a traducir la app y el sitio (#translations)',
    rp_desc_helper: 'Ayudar a otros: aviso cuando una pregunta espera 30 min',
    rg_pings: '🔔 Avisos y versiones de prueba', rg_apps: '📲 Las apps que usas', rg_langs: '🌍 Los idiomas que hablas', rg_help: '🤝 Echar una mano',
    pick_apps: 'Elige las apps que usas', pick_langs: 'Elige los idiomas que hablas', pick_help: 'Elige cómo ayudar',
    public_admin_only: 'ℹ️ Solo el desarrollador puede publicarlo en el canal; aquí lo tienes, solo para ti.',
    posted: (c) => `✅ Publicado en <#${c}>.`,
    post_failed: (m) => `No publicado (${m}): necesito ver este canal y poder enviar en él mensajes con insertos.`,
    rc_added: (r) => `✅ <@&${r}> ya se ofrece en /roles.`,
    rc_updated: (r) => `✅ <@&${r}> actualizado.`,
    rc_full: '❌ 25 roles como máximo (límite de un menú de Discord), incluidos los roles de /setup.',
    rc_bad_emoji: '❌ Emoji desconocido: usa un emoji estándar o uno de este servidor.',
    rc_removed: (r) => `🗑️ <@&${r}> ya no se ofrece.`,
    rc_not_listed: (r) => `<@&${r}> no se ofrecía.`,
    rc_setup_stays: (r) => `<@&${r}> se elige con /setup (versiones, encuestas o testers): sigue en /roles.`,
    rc_empty: 'Todavía no se ofrece ningún rol: añade uno con /roles-config add.',
    rc_head: '🏷️ **Roles ofrecidos en /roles**',
    rc_setup: 'elegido con /setup',
    rc_message: (c) => `Mensaje de roles para todos: <#${c}> (se mantiene al día).`,
    rp_everyone: '@everyone no se puede usar.',
    rp_unreadable: 'No puedo leer este rol.',
    rp_check: 'No puedo leer los roles y canales del servidor para comprobarlo; inténtalo de nuevo.',
    rp_managed: (r) => `<@&${r}> lo gestiona una integración (bot, Boost…).`,
    rp_perms: (r) => `<@&${r}> tiene permisos; usa un rol sin ninguno.`,
    rp_access: (r, c) => `<@&${r}> aparece en los permisos de <#${c}>; usa un rol que no aparezca en los permisos de ningún canal.`,
    rp_above: (r) => `<@&${r}> está por encima de mi rol más alto; sube el mío por encima (Ajustes del servidor → Roles).`,
    dl_ios_title: '📱 iPhone y iPad',
    dl_ios: (src) => 'No está en la App Store: se instala por otra vía (sideload). **Añadir fuente** la abre en AltStore, SideStore o Feather (también LiveContainer, StikStore, TrollApps): instala **TwitchUnblock**. La misma fuente incluye **TU Test**, las versiones de prueba (novedades antes, pueden ser inestables), que se instala junto a la app normal. **Descargar IPA**: la última versión, para Sideloadly o TrollStore.\n'
      + `Dirección de la fuente, para añadirla a mano:\n\`\`\`\n${src}\n\`\`\``,
    dl_tv: 'AltStore, SideStore y Feather no admiten tvOS: instálala con **ATVLoadly** (o Xcode en un Mac). Añade la fuente de abajo en ATVLoadly y la app se actualiza sola.',
    dl_tv_source: 'Dirección de la fuente:',
    dl_tv_testers: 'Las versiones de prueba son para los testers: toma el rol de testers de Apple TV con `/roles` para recibirlas.',
    dl_tv_no_stable: 'Las versiones estables tendrán su fuente con la próxima versión de la app de Apple TV.',
    dl_android: 'Una sola app para móvil, tableta y Android TV: descarga el último `TwitchUnblock-….apk` en **Releases**, ábrelo y permite instalar desde esta fuente si Android lo pide. En una TV: instala *Downloader* e introduce la dirección del APK.',
    dl_android_test_only: (v) => `Por ahora solo hay versiones de prueba (**TU Test**); la última: **${v}**.`,
    dl_android_none: 'Todavía no hay ninguna versión.',
    dl_web_title: '🌐 Sitio web',
    dl_web: 'Nada que instalar: funciona en cualquier navegador. En iPhone, añádelo a la pantalla de inicio: se abre como una app y recibe avisos de directos (iOS 16.4+). En un ordenador, la extensión **TwitchUnblock Connect** (más abajo) añade los puntos del canal, los drops y el 1440p. También puedes alojar tu propia copia con Docker (**Autoalojamiento**).',
    dl_ext_title: '🧩 Extensión del navegador: TwitchUnblock Connect',
    dl_ext: 'Para el sitio en un ordenador. Usa la sesión de Twitch de tu navegador, que nunca sale de la extensión: puntos del canal y cofres, predicciones y encuestas, drops, 1440p y más, seguir canales, y sin anuncios con tu suscripción o Turbo; también puede abrir los enlaces de Twitch en el sitio.\n**Firefox**: instálala desde Firefox Add-ons y luego se actualiza sola. **Chrome, Edge, Brave**: descarga `twitchunblock-connect-chrome.zip` de la última versión, descomprímelo y usa **Cargar descomprimida** en la página de extensiones (modo de desarrollador); consulta la guía de instalación.',
    dl_ext_amo: (v) => `Firefox Add-ons: **${v}** (las versiones más recientes esperan la revisión de Mozilla)`,
    dl_latest: (v) => `Última versión: **${v}**`,
    b_add_source: 'Añadir fuente', b_ipa: 'Descargar IPA', b_tv_source: 'Fuente de Apple TV', b_site: 'Abrir el sitio', b_selfhost: 'Autoalojamiento',
    b_ext_guide: 'Guía de instalación',
    v_head: '🏷️ **Últimas versiones**',
    v_ios: 'App de iPhone:', v_tu_test: 'TU Test (versiones de prueba):', v_web: 'Sitio web:', v_ext: 'Extensión (Connect):',
    v_test: 'prueba', v_stable: 'estable',
    v_test_only: (v) => `solo versiones de prueba (${v})`,
    v_unknown: 'desconocida', v_none: 'ninguna todavía', v_checked: 'Comprobado',
    h_head: '📖 **Lo que puedo hacer**',
    h_bug: 'informar de un error en la app o el sitio web (captura opcional)',
    h_idea: 'proponer una idea',
    h_roles: 'elegir tus roles',
    h_release_pings: 'recibir un aviso cuando salga una nueva versión (otra vez para dejarlo)',
    h_download: 'todas las formas de instalar TwitchUnblock',
    h_version: 'últimas versiones de las apps y del sitio web',
    h_help: 'esta lista',
    h_replies: 'Las respuestas a tus informes llegan por mensaje directo: contesta con los botones de debajo.',
    h_admin: '**Solo para el desarrollador**',
    h_setup: 'usar este canal para alertas, anuncios de versiones, versiones de prueba, la lista de tareas, sugerencias, bienvenidas, votos (✅ y ❌ bajo cada mensaje), soporte (aviso a los Helpers), el asistente (respuestas automáticas a partir de la documentación) o las novedades (tarjetas y reportes en prueba o hechos)',
    h_server_setup: 'crear la estructura del servidor (categorías, canales, roles) sin borrar nada: primero una vista previa, luego apply:True',
    h_onboarding: 'mejores preguntas de bienvenida (avisos, apps, idiomas, versiones de prueba por plataforma) que mantienen los roles que reciben todos: primero una vista previa, luego apply:True',
    h_announce: 'aviso en la app y el sitio web, y quitarlo',
    h_poll: 'encuesta en la app y el sitio web, y cerrarla (resultados publicados)',
    h_todo: 'añadir a la lista de tareas (o menú Apps de un mensaje → Add to to-do, o Add conversation to to-do para varios mensajes)',
    h_summary: 'publicar ahora el resumen del día',
    h_status: 'estado del servidor en un mensaje, con las consultas D1 que más filas leen hoy',
    h_roles_config: 'roles ofrecidos en /roles: añadir, quitar, listar',
    h_public: 'publicarlos en este canal para todos',
    h_report: 'en el hilo de un informe: borrarlo, cerrarlo, fusionarlo con otro',
    h_forget: 'borrar los datos de una persona, tras una vista previa',
    h_suggest: 'sugerir una función: los miembros la votan',
    h_suggestions: 'las sugerencias abiertas más votadas',
    h_my_reports: 'lo que enviaste (errores, ideas, sugerencias) y su estado',
    h_live: '¿está en directo un canal? Título, categoría, espectadores',
    h_top: 'los directos más grandes ahora (por categoría, idioma)',
    h_emote: 'publicar un emote de 7TV en el chat',
    h_live_alerts: 'un mensaje privado cuando un canal empieza un directo',
    h_roles_setup: 'crear los roles de apps, idiomas, ayuda y ganados, tras una vista previa',
    em_none: (q) => `Ningún emote de 7TV se llama «${q}».`,
    em_wait: '⏳ Un emote cada 10 segundos; inténtalo en un momento.',
    em_error: '❌ 7TV no respondió; inténtalo en un momento.',
    la_added: (n) => `🔔 Listo: te enviaré un mensaje privado cuando **${n}** empiece un directo.`,
    la_added_live: (n) => `🔔 Listo: te enviaré un mensaje privado cuando **${n}** empiece un directo (ahora mismo está en directo).`,
    la_already: (n) => `Ya recibes avisos de **${n}**.`,
    la_removed: (n) => `🔕 Ya no recibirás avisos de **${n}**.`,
    la_not_followed: (n) => `No recibes avisos de **${n}**.`,
    la_head: '🔔 **Tus avisos de directos** (por mensaje privado)',
    la_none: 'Todavía no tienes avisos de directos: añade uno con /live-alerts add.',
    la_full: (n) => `Ya recibes avisos de ${n} canales: quita uno primero.`,
    la_server_full: 'Hay demasiados canales seguidos en este servidor ahora mismo; inténtalo más tarde.',
    la_dm_off: '❌ No puedo enviarte mensajes privados: permite los MD de los miembros de este servidor (Privacidad) y vuelve a intentarlo.',
    la_dm_hello: (n) => `👋 Avisos de directos activados: te escribiré aquí cuando **${n}** empiece un directo. Para pararlos: /live-alerts remove.`,
    la_now_live: (n) => `🔴 ¡**${n}** está en directo!`,
    h_app_announce: 'anuncio en las apps y el sitio web, tras una vista previa (y quitarlo)',
    admin_only: 'Solo el desarrollador puede usar esto.',
    live_bad: 'Eso no es un nombre de canal de Twitch (letras, números y _, 25 como máximo).',
    live_wait: '⏳ Una búsqueda cada 5 segundos: vuelve a intentarlo en un momento.',
    live_busy: '⏳ Demasiadas búsquedas ahora mismo: vuelve a intentarlo en un minuto.',
    live_error: '❌ Twitch no respondió: vuelve a intentarlo en un momento.',
    live_none: (n) => `Ningún canal de Twitch se llama **${n}**.`,
    live_offline: (n) => `⚫ **${n}** no está en directo.`,
    live_last: (t) => `Último directo: ${t}`,
    live_tag: '🔴 EN DIRECTO',
    f_category: 'Categoría', f_viewers: 'Espectadores', f_uptime: 'En directo desde hace',
    b_watch: 'Ver en el sitio web', b_app: 'Abrir en la app',
    top_title: 'Los directos más grandes ahora',
    top_none: 'No se encontró ningún directo.',
    top_cat_none: (c) => `Ninguna categoría coincide con «${c}».`,
    top_pick: 'Abrir un directo…',
    mr_head: '🗂️ **Lo que enviaste desde Discord**',
    mr_none: 'Todavía no enviaste nada desde Discord: /bug, /idea o /suggest.',
    mr_more: 'Los más antiguos no aparecen.',
    mr_post: 'hilo', mr_card: 'tarjeta', mr_merged: 'fusionado con otro informe',
    k_bug: 'Error', k_idea: 'Idea', k_other: 'Otro', k_suggestion: 'Sugerencia',
    s_new: 'Nuevo', s_seen: 'Visto', s_accepted: 'Aceptado', s_progress: 'En curso', s_test: 'En pruebas', s_done: 'Hecho', s_refused: 'Rechazado',
    sg_modal: 'Sugerir una función', sg_title: 'Título', sg_title_ph: 'En pocas palabras', sg_desc: 'Descripción',
    sg_desc_ph: '¿Qué debería hacer y en qué ayudaría? (los miembros la verán)',
    sg_wait: (t) => `⏳ Una sugerencia cada 10 minutos: podrás enviar la siguiente ${t}.`,
    sg_daily: '⏳ Ya son suficientes sugerencias por hoy: vuelve a intentarlo mañana.',
    sg_paused: '⏳ Las sugerencias están en pausa por ahora: vuelve a intentarlo más tarde.',
    sg_failed: (m) => `❌ No enviada (${m}).`,
    sg_keep: 'Tu texto, para enviarlo de nuevo más tarde:',
    sg_sent: (c) => `💡 ¡Gracias! Tu sugerencia está en <#${c}>: los miembros pueden votarla.`,
    sg_sent_nocard: '💡 ¡Gracias! Tu sugerencia se envió al desarrollador (por ahora no se pudo publicar para votarla).',
    sg_dm: ' Las respuestas del desarrollador llegarán por mensaje directo.',
    sg_dm_off: ' No pude enviarte un mensaje directo: permite los de los miembros de este servidor (ajustes de privacidad) para recibir las respuestas.',
    v_added: (n) => `👍 Voto contado: ${n} en total. Pulsa otra vez para quitarlo.`,
    v_removed: (n) => `Voto quitado: quedan ${n}.`,
    v_closed: 'La votación está cerrada: esta sugerencia está hecha, rechazada o fusionada.',
    v_gone: 'Esta sugerencia ya no existe.',
    v_wait: '⏳ Demasiados votos: vuelve a intentarlo en un momento.',
    st_head: '🏆 **Sugerencias abiertas más votadas**',
    st_none: 'Todavía no hay sugerencias abiertas: añade una con /suggest.',
    ss_set: (s) => `✅ Estado: **${s}**.`,
    ss_same: (s) => `Ya está en **${s}**.`,
    aa_preview: (until) => `👀 **Vista previa**: una vez publicado, aparece arriba en las apps y el sitio web hasta aproximadamente ${until}. No se envía nada hasta que pulses **Publicar**.`,
    aa_replaces: (x) => `Sustituye al anuncio actual: «${x}».`,
    aa_bad_duration: '❌ Duración: un número con m, h o d (30m, 6h, 3d), de 1 minuto a 30 días.',
    aa_bad_link: '❌ Enlace: solo https://.',
    aa_published: (until) => `✅ Anuncio visible en las apps y el sitio web hasta ${until}.`,
    aa_cancelled: 'Cancelado: no se publicó nada.',
    aa_expired: 'Esta vista previa caducó: vuelve a usar /app-announce post.',
    aa_cleared: 'Anuncio retirado de las apps y del sitio web.',
    b_publish: 'Publicar', b_cancel: 'Cancelar',
    sm_channel: 'el canal de novedades',
    sm_off: (c) => `🔕 Hecho: mis anuncios en ${c} ya no te notificarán (tu nombre sigue apareciendo).`,
    sm_on: (c) => `🔔 Hecho: mis anuncios en ${c} volverán a notificarte cuando salga algo que pediste.`,
    sm_already_off: (c) => `🔕 Mis anuncios en ${c} ya no te notifican.`,
    sm_already_on: (c) => `🔔 Mis anuncios en ${c} ya te notifican.`,
    sm_not_you: 'Este botón es para las personas a las que se agradece en este anuncio. Para elegir si mis anuncios de novedades te notifican, usa /shipped-mentions.',
    sm_failed: '❌ No pude guardarlo; inténtalo de nuevo en un momento.',
    b_sm_off: 'No mencionarme más', b_sm_on: 'Volver a mencionarme',
    h_shipped_mentions: 'si mis anuncios de novedades te notifican cuando sale algo que pediste (on u off)',
  },
  ru: {
    roles_intro: '🏷️ **Твои роли** — отмечены те, что у тебя есть. Отметь или сними отметки и закрой меню, чтобы сохранить.',
    roles_pick: 'Выбери роли',
    roles_none: 'Пока нет ролей на выбор.',
    roles_none_admin: 'Добавь их через /roles-config add.',
    roles_same: 'Ничего не изменилось.',
    roles_wait: '⏳ Не больше одного изменения в несколько секунд — попробуй чуть позже.',
    roles_skipped: (n) => `⚠️ Сейчас нельзя выдать ролей: ${n} — разработчик предупреждён.`,
    roles_error: (r, m) => `❌ Не удалось изменить ${r} (${m}) — сообщи разработчику.`,
    rp_desc: 'Уведомление о выходе новой версии',
    rp_desc_polls: 'Уведомление о новом опросе',
    rp_desc_ios: 'Уведомления о тестовых сборках для iPhone (TU Test)',
    rp_desc_tv: 'Уведомления о тестовых сборках для Apple TV',
    rp_desc_android: 'Уведомления о тестовых сборках для Android',
    rp_desc_app_ios: 'Пользуешься приложением для iPhone/iPad: уведомления об обновлениях',
    rp_desc_app_tv: 'Пользуешься приложением для Apple TV: уведомления об обновлениях',
    rp_desc_app_android: 'Пользуешься приложением для Android: уведомления об обновлениях',
    rp_desc_app_web: 'Пользуешься сайтом: уведомления об обновлениях',
    rp_desc_translator: 'Помогать с переводом приложения и сайта (#translations)',
    rp_desc_helper: 'Помогать другим: уведомление, если вопрос ждёт 30 мин',
    rg_pings: '🔔 Уведомления и тестовые сборки', rg_apps: '📲 Приложения, которыми пользуешься', rg_langs: '🌍 Языки, на которых говоришь', rg_help: '🤝 Помогать',
    pick_apps: 'Выбери приложения', pick_langs: 'Выбери языки', pick_help: 'Выбери, как помогать',
    public_admin_only: 'ℹ️ Публиковать это в канале может только разработчик — вот ответ только для тебя.',
    posted: (c) => `✅ Опубликовано в <#${c}>.`,
    post_failed: (m) => `Не опубликовано (${m}): мне нужно видеть этот канал и отправлять в него сообщения со вставками.`,
    rc_added: (r) => `✅ <@&${r}> теперь предлагается в /roles.`,
    rc_updated: (r) => `✅ <@&${r}> обновлена.`,
    rc_full: '❌ Не больше 25 ролей (ограничение меню Discord), включая роли из /setup.',
    rc_bad_emoji: '❌ Неизвестный эмодзи: используй стандартный эмодзи или эмодзи этого сервера.',
    rc_removed: (r) => `🗑️ <@&${r}> больше не предлагается.`,
    rc_not_listed: (r) => `<@&${r}> и так не предлагалась.`,
    rc_setup_stays: (r) => `<@&${r}> задана через /setup (версии, опросы или тестеры): она остаётся в /roles.`,
    rc_empty: 'Пока не предлагается ни одной роли: добавь через /roles-config add.',
    rc_head: '🏷️ **Роли в /roles**',
    rc_setup: 'задана через /setup',
    rc_message: (c) => `Сообщение с ролями для всех: <#${c}> (обновляется).`,
    rp_everyone: '@everyone использовать нельзя.',
    rp_unreadable: 'Не могу прочитать эту роль.',
    rp_check: 'Не могу прочитать роли и каналы сервера, чтобы её проверить — попробуй ещё раз.',
    rp_managed: (r) => `<@&${r}> управляется интеграцией (бот, буст…).`,
    rp_perms: (r) => `У <@&${r}> есть права — выбери роль без прав.`,
    rp_access: (r, c) => `<@&${r}> указана в правах канала <#${c}> — выбери роль, которой нет в правах ни одного канала.`,
    rp_above: (r) => `<@&${r}> выше моей самой высокой роли — подними мою роль выше (Настройки сервера → Роли).`,
    dl_ios_title: '📱 iPhone и iPad',
    dl_ios: (src) => 'Приложения нет в App Store — его ставят в обход (sideload). **Добавить источник** открывает его в AltStore, SideStore или Feather (а также LiveContainer, StikStore, TrollApps): установи **TwitchUnblock**. В том же источнике есть **TU Test** — тестовые сборки (новинки раньше всех, бывают нестабильны), ставятся рядом с обычным приложением. **Скачать IPA** — последняя версия, для Sideloadly или TrollStore.\n'
      + `Адрес источника, чтобы добавить вручную:\n\`\`\`\n${src}\n\`\`\``,
    dl_tv: 'AltStore, SideStore и Feather не поддерживают tvOS: установи через **ATVLoadly** (или Xcode на Mac). Добавь источник ниже в ATVLoadly — и приложение будет обновляться само.',
    dl_tv_source: 'Адрес источника:',
    dl_tv_testers: 'Тестовые сборки получают тестеры: возьми роль тестеров Apple TV через `/roles`, чтобы их получать.',
    dl_tv_no_stable: 'Источник стабильных версий появится со следующим выпуском приложения для Apple TV.',
    dl_android: 'Одно приложение для телефона, планшета и Android TV: скачай последний `TwitchUnblock-….apk` в **Releases**, открой его и разреши установку из этого источника, если Android спросит. На телевизоре установи *Downloader* и введи адрес APK.',
    dl_android_test_only: (v) => `Пока есть только тестовые сборки (**TU Test**), последняя: **${v}**.`,
    dl_android_none: 'Версий пока нет.',
    dl_web_title: '🌐 Сайт',
    dl_web: 'Ничего не нужно устанавливать: работает в любом браузере. На iPhone добавь его на экран «Домой» — он откроется как приложение и будет присылать уведомления о трансляциях (iOS 16.4+). На компьютере расширение **TwitchUnblock Connect** (ниже) добавляет баллы канала, дропсы и 1440p. Можно и разместить свою копию с Docker (**Self-hosting**).',
    dl_ext_title: '🧩 Расширение для браузера: TwitchUnblock Connect',
    dl_ext: 'Для сайта на компьютере. Оно использует сессию Twitch твоего браузера, которая никогда не покидает расширение: баллы канала и сундуки, прогнозы и опросы, дропсы, 1440p и выше, подписки на каналы и просмотр без рекламы с подпиской или Turbo; ещё оно может открывать ссылки Twitch на сайте.\n**Firefox**: установи из Firefox Add-ons, дальше оно обновляется само. **Chrome, Edge, Brave**: скачай `twitchunblock-connect-chrome.zip` из последнего релиза, распакуй и нажми **Загрузить распакованное расширение** на странице расширений (режим разработчика) — см. инструкцию по установке.',
    dl_ext_amo: (v) => `Firefox Add-ons: **${v}** (новые версии ждут проверки Mozilla)`,
    dl_latest: (v) => `Последняя версия: **${v}**`,
    b_add_source: 'Добавить источник', b_ipa: 'Скачать IPA', b_tv_source: 'Источник Apple TV', b_site: 'Открыть сайт',
    b_ext_guide: 'Инструкция по установке',
    v_head: '🏷️ **Последние версии**',
    v_ios: 'Приложение для iPhone:', v_tu_test: 'TU Test (тестовые сборки):', v_web: 'Сайт:', v_ext: 'Расширение (Connect):',
    v_test: 'тест', v_stable: 'стабильная',
    v_test_only: (v) => `только тестовые сборки (${v})`,
    v_unknown: 'неизвестна', v_none: 'пока нет', v_checked: 'Проверено',
    h_head: '📖 **Что я умею**',
    h_bug: 'сообщить об ошибке в приложении или на сайте (скриншот по желанию)',
    h_idea: 'предложить идею',
    h_roles: 'выбрать роли',
    h_release_pings: 'получать уведомление о новой версии (ещё раз — отключить)',
    h_download: 'все способы установить TwitchUnblock',
    h_version: 'последние версии приложений и сайта',
    h_help: 'этот список',
    h_replies: 'Ответы на твои сообщения приходят в личку: отвечай кнопками под ними.',
    h_admin: '**Только для разработчика**',
    h_setup: 'этот канал для оповещений, анонсов версий, тестовых сборок, списка задач, предложений, приветствий, голосований (✅ и ❌ под каждым сообщением), поддержки (уведомление Helpers), ассистента (автоответы по документации) или объявлений об обновлениях (карточки и отчёты в тестовой сборке или готовые)',
    h_server_setup: 'создать структуру сервера (категории, каналы, роли), ничего не удаляя: сначала предпросмотр, затем apply:True',
    h_onboarding: 'улучшенные вопросы при входе (уведомления, приложения, языки, тестовые сборки по платформам), сохраняющие роли, которые получают все: сначала предпросмотр, затем apply:True',
    h_announce: 'баннер в приложении и на сайте, и убрать его',
    h_poll: 'опрос в приложении и на сайте, и завершить его (итоги публикуются)',
    h_todo: 'добавить в список задач (или меню «Приложения» у сообщения → Add to to-do, или Add conversation to to-do для нескольких сообщений)',
    h_summary: 'опубликовать сводку дня сейчас',
    h_status: 'состояние сервера одним сообщением, с запросами D1, которые сегодня читают больше всего строк',
    h_roles_config: 'роли в /roles: добавить, убрать, список',
    h_public: 'опубликовать их в этом канале для всех',
    h_report: 'в посте отчёта: удалить, закрыть, объединить с другим',
    h_forget: 'стереть данные человека после предпросмотра',
    h_suggest: 'предложить функцию: участники за неё голосуют',
    h_suggestions: 'открытые предложения с наибольшим числом голосов',
    h_my_reports: 'что ты отправил (ошибки, идеи, предложения) и их статус',
    h_live: 'идёт ли трансляция на канале? Название, категория, зрители',
    h_top: 'самые популярные трансляции сейчас (по категории, языку)',
    h_emote: 'отправить эмоут 7TV в чат',
    h_live_alerts: 'личное сообщение, когда канал начинает трансляцию',
    h_roles_setup: 'создать роли приложений, языков, помощи и наград — после предпросмотра',
    em_none: (q) => `Нет эмоута 7TV с именем «${q}».`,
    em_wait: '⏳ Один эмоут раз в 10 секунд — попробуй чуть позже.',
    em_error: '❌ 7TV не ответил — попробуй чуть позже.',
    la_added: (n) => `🔔 Готово: я напишу тебе в личные сообщения, когда **${n}** начнёт трансляцию.`,
    la_added_live: (n) => `🔔 Готово: я напишу тебе в личные сообщения, когда **${n}** начнёт трансляцию (трансляция идёт прямо сейчас).`,
    la_already: (n) => `Ты уже получаешь уведомления о **${n}**.`,
    la_removed: (n) => `🔕 Больше никаких уведомлений о **${n}**.`,
    la_not_followed: (n) => `Ты не получаешь уведомления о **${n}**.`,
    la_head: '🔔 **Твои уведомления о трансляциях** (в личных сообщениях)',
    la_none: 'Пока нет уведомлений — добавь через /live-alerts add.',
    la_full: (n) => `Ты уже получаешь уведомления о ${n} каналах — сначала удали один.`,
    la_server_full: 'Сейчас на этом сервере отслеживается слишком много каналов — попробуй позже.',
    la_dm_off: '❌ Не могу написать тебе в личные сообщения: разреши ЛС от участников этого сервера (Конфиденциальность) и попробуй снова.',
    la_dm_hello: (n) => `👋 Уведомления включены: я напишу сюда, когда **${n}** начнёт трансляцию. Отключить: /live-alerts remove.`,
    la_now_live: (n) => `🔴 **${n}** в эфире!`,
    h_app_announce: 'объявление в приложениях и на сайте после предпросмотра (и убрать его)',
    admin_only: 'Это может использовать только разработчик.',
    live_bad: 'Это не имя канала Twitch (буквы, цифры и _, не больше 25).',
    live_wait: '⏳ Один поиск раз в 5 секунд — попробуй чуть позже.',
    live_busy: '⏳ Сейчас слишком много запросов — попробуй через минуту.',
    live_error: '❌ Twitch не ответил — попробуй чуть позже.',
    live_none: (n) => `Канала Twitch с именем **${n}** нет.`,
    live_offline: (n) => `⚫ **${n}** сейчас не в эфире.`,
    live_last: (t) => `Последний эфир: ${t}`,
    live_tag: '🔴 В ЭФИРЕ',
    f_category: 'Категория', f_viewers: 'Зрители', f_uptime: 'В эфире',
    dur: (h, m) => (h ? `${h} ч ${String(m).padStart(2, '0')} мин` : `${m} мин`),
    b_watch: 'Смотреть на сайте', b_app: 'Открыть в приложении',
    top_title: 'Самые популярные трансляции сейчас',
    top_none: 'Трансляций не найдено.',
    top_cat_none: (c) => `Нет категории «${c}».`,
    top_pick: 'Открыть трансляцию…',
    mr_head: '🗂️ **Что ты отправил из Discord**',
    mr_none: 'Ты пока ничего не отправлял из Discord — /bug, /idea или /suggest.',
    mr_more: 'Более старые не показаны.',
    mr_post: 'пост', mr_card: 'карточка', mr_merged: 'объединено с другим отчётом',
    k_bug: 'Ошибка', k_idea: 'Идея', k_other: 'Другое', k_suggestion: 'Предложение',
    s_new: 'Новое', s_seen: 'Просмотрено', s_accepted: 'Принято', s_progress: 'В работе', s_test: 'В тестовой версии', s_done: 'Готово', s_refused: 'Отклонено',
    sg_modal: 'Предложить функцию', sg_title: 'Заголовок', sg_title_ph: 'В двух словах', sg_desc: 'Описание',
    sg_desc_ph: 'Что она должна делать и чем поможет? (участники это увидят)',
    sg_wait: (t) => `⏳ Одно предложение раз в 10 минут — следующее можно будет отправить ${t}.`,
    sg_daily: '⏳ На сегодня предложений достаточно — попробуй завтра.',
    sg_paused: '⏳ Предложения пока на паузе — попробуй позже.',
    sg_failed: (m) => `❌ Не отправлено (${m}).`,
    sg_keep: 'Твой текст, чтобы отправить его позже:',
    sg_sent: (c) => `💡 Спасибо! Твоё предложение в <#${c}>: участники могут за него голосовать.`,
    sg_sent_nocard: '💡 Спасибо! Предложение отправлено разработчику (опубликовать его для голосования пока не получилось).',
    sg_dm: ' Ответы разработчика придут в личные сообщения.',
    sg_dm_off: ' Не удалось написать тебе в личку: разреши личные сообщения от участников этого сервера (настройки конфиденциальности), чтобы получать ответы.',
    v_added: (n) => `👍 Голос учтён — всего ${n}. Нажми ещё раз, чтобы отменить.`,
    v_removed: (n) => `Голос отменён — осталось ${n}.`,
    v_closed: 'Голосование закрыто: предложение выполнено, отклонено или объединено.',
    v_gone: 'Этого предложения больше нет.',
    v_wait: '⏳ Слишком много голосов — попробуй чуть позже.',
    st_head: '🏆 **Открытые предложения с наибольшим числом голосов**',
    st_none: 'Открытых предложений пока нет — добавь своё через /suggest.',
    ss_set: (s) => `✅ Статус: **${s}**.`,
    ss_same: (s) => `Уже **${s}**.`,
    aa_preview: (until) => `👀 **Предпросмотр** — после публикации объявление будет вверху приложений и сайта примерно до ${until}. Ничего не отправится, пока ты не нажмёшь **Опубликовать**.`,
    aa_replaces: (x) => `Оно заменит текущее объявление: «${x}».`,
    aa_bad_duration: '❌ Длительность: число с m, h или d (30m, 6h, 3d) — от 1 минуты до 30 дней.',
    aa_bad_link: '❌ Ссылка: только https://.',
    aa_published: (until) => `✅ Объявление показывается в приложениях и на сайте до ${until}.`,
    aa_cancelled: 'Отменено — ничего не опубликовано.',
    aa_expired: 'Предпросмотр устарел — снова запусти /app-announce post.',
    aa_cleared: 'Объявление убрано из приложений и с сайта.',
    b_publish: 'Опубликовать', b_cancel: 'Отмена',
    sm_channel: 'канале обновлений',
    sm_off: (c) => `🔕 Готово: мои объявления в ${c} больше не будут тебя уведомлять (твоё имя по-прежнему видно).`,
    sm_on: (c) => `🔔 Готово: мои объявления в ${c} снова будут уведомлять тебя, когда выйдет то, что ты предложил.`,
    sm_already_off: (c) => `🔕 Мои объявления в ${c} уже не уведомляют тебя.`,
    sm_already_on: (c) => `🔔 Мои объявления в ${c} уже уведомляют тебя.`,
    sm_not_you: 'Эта кнопка для тех, кого благодарят в этом объявлении. Чтобы выбрать, уведомлять ли тебя объявлениями об обновлениях, используй /shipped-mentions.',
    sm_failed: '❌ Не удалось сохранить — попробуй ещё раз чуть позже.',
    b_sm_off: 'Больше не упоминать меня', b_sm_on: 'Снова упоминать меня',
    h_shipped_mentions: 'уведомлять ли тебя объявлениями об обновлениях, когда выходит то, что ты предложил (on или off)',
  },
}
/** Textes de I18N pour `locale` (« fr », « es-ES », « es-419 », « ru »…). */
function lang(locale) {
  const own = I18N[String(locale || '').slice(0, 2).toLowerCase()] || I18N.en
  const t = (key, ...args) => {
    const v = own[key] ?? I18N.en[key]
    return typeof v === 'function' ? v(...args) : v ?? key
  }
  // Nombres et noms de langue à la façon de la personne (« 12 345 », « français »).
  let numbers = null
  let languages = null
  try {
    numbers = new Intl.NumberFormat(String(locale || 'en'))
    languages = new Intl.DisplayNames([String(locale || 'en')], { type: 'language' })
  } catch {}
  t.num = (n) => (numbers || new Intl.NumberFormat('en')).format(Number(n) || 0)
  t.language = (code) => { try { return (languages || languageNames).of(code) || code } catch { return code } }
  return t
}
const EN = lang('en')
// /help : commandes du développeur, montrées à lui seul.
const ADMIN_HELP = [
  ['/setup', 'h_setup'], ['/server-setup', 'h_server_setup'], ['/roles-setup', 'h_roles_setup'], ['/onboarding', 'h_onboarding'], ['/announce · /announce-clear', 'h_announce'], ['/app-announce', 'h_app_announce'], ['/poll · /poll-end', 'h_poll'],
  ['/todo', 'h_todo'], ['/summary', 'h_summary'], ['/status', 'h_status'], ['/roles-config', 'h_roles_config'],
  ['/roles public:True · /download public:True', 'h_public'], ['/delete · /block · /merge', 'h_report'], ['/forget-user', 'h_forget'],
]

/** Entrées anglaises d'une version dans changelog.js du site (chaînes entre
 *  apostrophes droites, lues sans exécuter le fichier). */
function changelogItems(src, version) {
  const at = src.indexOf(`version: '${version}'`)
  if (at < 0) return []
  const end = src.indexOf('version: ', at + 10)
  const block = src.slice(at, end > 0 ? end : undefined)
  const en = block.match(/\ben:\s*\[([\s\S]*?)\]/)
  if (!en) return []
  return [...en[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\(.)/g, '$1'))
}

/** Compare deux versions (« 1.4.12 », « 2026.10.18a ») : nombres comparés en
 *  nombres, lettres en texte. < 0, 0 ou > 0. */
export function compareVersions(a, b) {
  const parts = (v) => String(v).match(/\d+|[^\d.]+/g) || []
  const x = parts(a), y = parts(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] === undefined) return -1
    if (y[i] === undefined) return 1
    const c = /^\d+$/.test(x[i]) && /^\d+$/.test(y[i]) ? Number(x[i]) - Number(y[i]) : x[i].localeCompare(y[i])
    if (c) return c
  }
  return 0
}

/** Texte en morceaux de `max` caractères au plus, coupés aux lignes (une
 *  ligne trop longue est coupée elle aussi, plutôt que tronquée). */
function chunks(text, max = 1900) {
  const parts = []
  let cur = ''
  for (let line of String(text).split('\n')) {
    while (line.length > max) {
      if (cur) { parts.push(cur); cur = '' }
      parts.push(line.slice(0, max))
      line = line.slice(max)
    }
    if (cur && cur.length + line.length + 1 > max) { parts.push(cur); cur = '' }
    cur = cur ? `${cur}\n${line}` : line
  }
  if (cur) parts.push(cur)
  return parts
}

// ── Copie de la liste à faire, pour l'outil du développeur ─────────────────
// Le bot range dans sa mémoire du Worker (`todo_mirror`) une copie des
// cartes du salon à faire ; tools/reports.mjs --todo la lit avec la clé
// REPORTS_KEY (GET /api/admin/reports?view=todo), sans passer par Discord.
const TODO_MIRROR_KEY = 'todo_mirror'
const TODO_OPEN_MAX = 300    // éléments ouverts gardés, les plus récents
const TODO_DONE_MAX = 50     // éléments faits gardés, les plus récents
const TODO_TEXT_MAX = 1500   // texte d'un élément, en caractères…
const TODO_CONV_TEXT_MAX = 4000   // … d'une conversation (sa transcription)…
const TODO_TEXT_MIN = 80     // … raccourci jusque-là si la liste est longue
const TODO_PAGES = 5         // pages de 100 messages relues dans le salon
// La copie fait 400 000 caractères de JSON au plus (action `set` du Worker,
// limite propre à cette clé ; 20 000 pour le reste de la mémoire du bot) :
// un peu de marge.
const TODO_MIRROR_MAX = 390_000
const TODO_TYPES = new Map([['To-do', 'todo'], ['Suggestion', 'suggestion'], ['Conversation', 'conversation']])
// Cartes au format du 22/11/2026, comme celles d'autres bots de suivi : la
// 1re ligne en titre et le reste en texte, les champs « Reported by »
// (« People » et « 💬 Conversation » en haut pour une conversation),
// « Channel » (lien vers le salon), « Source » et « Status », l'image du
// message d'origine, « Added by » en pied ; reconnues à leur champ Status.
// Celles d'avant (titre « To-do », « Suggestion » ou « Conversation »,
// « ✅ » devant une fois faites) restent lues et passent à ce format au
// premier bouton (todoUpdate).
// « 📝 Task » en haut et l'état « In progress » : ceux des cartes du 22/11
// midi, remplacés le jour même (une carte qui les a encore est lue, et les
// perd au premier bouton).
const TODO_TASK = '📝 Task'
const TODO_CONV = '💬 Conversation'
const TODO_STATUSES = {
  open: { label: '⚪ Open', color: 0x9146ff },
  test: { label: '🧪 In test build', color: 0xf1c40f },
  done: { label: '✅ Done', color: 0x2ecc71 },
  wontdo: { label: '⛔ Won’t do', color: 0x95a5a6 },
}
const TODO_OLD_LABELS = { '🔵 In progress': 'test' }
const TODO_TEXT_CARD = 3700   // texte d'une carte (l'embed entier : 6 000 caractères au plus)
const todoStatusOf = (label) => {
  const s = String(label || '').trim()
  return Object.keys(TODO_STATUSES).find((k) => TODO_STATUSES[k].label === s) || TODO_OLD_LABELS[s] || null
}
const isTodoCard = (e) => Boolean(todoStatusOf(e?.fields?.find((f) => f.name === 'Status')?.value))
// Champ « Source » d'une carte prise d'un message : son lien et, s'il en
// avait, son nombre de pièces jointes.
const TODO_SOURCE = /^\[Jump to message\]\((https:\/\/[^\s()]+)\)(?: · 📎 (\d+) attachments?)?$/
const filesNote = (n) => (n ? ` · 📎 ${n} attachment${n > 1 ? 's' : ''}` : '')
const mdName = (s) => String(s || '').replace(/[\\`*_~|[\]<>]/g, '\\$&')
// Fin d'une carte « Add to to-do » (addTodo) : le lien du message d'origine
// et, s'il en avait, son nombre de pièces jointes.
const TODO_ORIGIN = /\n*\[Original message\]\((https:\/\/[^\s()]+)\)(?: · 📎 (\d+) attachments?)?\s*$/
// Fin d'une carte « Add conversation to to-do » (conversationEmbed) : liens
// du premier et du dernier message, nombre de messages et de pièces jointes.
const TODO_CONV_ORIGIN = /\n*\[First message\]\((https:\/\/[^\s()]+)\) → \[Last message\]\((https:\/\/[^\s()]+)\) · (\d+) messages(?: · 📎 (\d+) attachments?)?\s*$/
const TODO_CONV_PICK = 24      // messages proposés après le premier (un menu : 25 choix au plus)
const TODO_CONV_BUDGET = 3700  // transcription dans la carte (description : 4 096 au plus)
const TODO_CONV_FILES = 30     // pièces jointes d'une conversation gardées dans la copie
const byId = (a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0)
const authorName = (u) => String(u?.global_name || u?.username || 'Unknown')

/** Texte d'un message, sur une ligne, pour une transcription : mentions
 *  remplacées par des noms (ceux que Discord joint au message), emotes du
 *  serveur par leur nom, et pas de bloc de code qui avalerait la suite. */
function messageLine(m) {
  const users = new Map((m?.mentions || []).map((u) => [String(u.id), authorName(u)]))
  return String(m?.content || m?.embeds?.[0]?.description || '')
    .replace(/<@!?(\d+)>/g, (s, id) => (users.has(id) ? `@${users.get(id)}` : '@someone'))
    .replace(/<@&\d+>/g, '@role').replace(/<#\d+>/g, '#channel')
    .replace(/<a?:(\w+):\d+>/g, ':$1:')
    .replace(/```/g, "'''")
    .replace(/\s+/g, ' ').trim()
}

/** Message gardé dans une conversation : écrit par une personne (pas un
 *  bot), message ordinaire ou réponse ; le premier, choisi, l'est toujours. */
const conversationMessage = (m, first) => String(m?.id) === String(first)
  || (!m?.author?.bot && (m?.type === 0 || m?.type === 19))

/** Menu de « Add conversation to to-do » : les messages qui suivent `first`
 *  (`after`, déjà triés et filtrés), pour choisir le dernier. */
export function conversationPicker(first, after) {
  const options = after.slice(0, TODO_CONV_PICK).map((m, n) => {
    const files = m.attachments?.length || 0
    return {
      label: clipText(`${n + 2}. ${authorName(m.author)}`, 100),
      description: clipText(messageLine(m) || (files ? `📎 ${files} attachment${files > 1 ? 's' : ''}` : '(no text)'), 100),
      value: String(m.id),
    }
  })
  return {
    content: `Conversation starting with **${clipText(authorName(first.author), 60)}**: “${clipText(messageLine(first) || '…', 120)}”\nPick its last message (the next ${options.length} are listed):`,
    components: [row({ type: 3, custom_id: `todoconv:${first.channel_id}:${first.id}`, placeholder: 'Last message of the conversation', options })],
  }
}

/** Carte « Conversation » faite des messages `list` (du premier au dernier) :
 *  une ligne par message (auteur, texte, 📎 pièces jointes), textes
 *  raccourcis ensemble pour tenir dans TODO_CONV_BUDGET, puis les liens du
 *  premier et du dernier message, que todoFromMessage relit. */
export function conversationEmbed(list, { guild, by, where }) {
  const link = (m) => `https://discord.com/channels/${guild}/${m.channel_id}/${m.id}`
  const rows = list.map((m) => ({ who: clipText(authorName(m.author), 40), text: messageLine(m), files: m.attachments?.length || 0 }))
  const files = rows.reduce((n, r) => n + r.files, 0)
  const render = (cap) => rows.map((r) => `**${r.who}**: ${[r.text && clipText(r.text, cap), r.files && `📎${r.files}`].filter(Boolean).join(' ')}`).join('\n')
  let lo = 40
  let hi = 1000
  if (render(hi).length <= TODO_CONV_BUDGET) lo = hi
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (render(mid).length <= TODO_CONV_BUDGET) lo = mid
    else hi = mid - 1
  }
  const body = clipText(render(lo), TODO_CONV_BUDGET)
  const people = [...new Set(rows.map((r) => r.who))]
  return todoEmbed({
    kind: 'conversation',
    title: messageLine(list[0]) || `${list.length} messages`,
    text: body,
    people: people.map(mdName).join(', '),
    where,
    source: `[First message](${link(list[0])}) → [Last message](${link(list.at(-1))}) · ${list.length} messages${filesNote(files)}`,
    footer: typeof by === 'string' ? { text: by } : by,
    timestamp: list[0].timestamp || new Date().toISOString(),
  })
}

/** Titre et texte d'une carte tirés d'un texte : sa 1re ligne (256
 *  caractères au plus, la limite d'un titre), puis le reste. Une 1re ligne
 *  trop longue est coupée dans le titre et gardée entière dans le texte. */
export function todoTitleText(text) {
  const s = String(text || '').trim()
  const nl = s.indexOf('\n')
  const first = (nl < 0 ? s : s.slice(0, nl)).trim()
  if (first.length > 256) return { title: clipText(first, 256), text: s }
  return { title: first || '(no text)', text: nl < 0 ? '' : s.slice(nl + 1).trim() }
}

/** Nom du salon d'un message, pour une carte (champ Channel) : « #nom » (un
 *  fil aussi), « Direct message », « Group DM » (avec son nom s'il en a) ;
 *  null sans salon ou sans nom. */
export function channelLabel(ch) {
  if (!ch) return null
  if (ch.type === 1) return 'Direct message'
  if (ch.type === 3) return ch.name ? `Group DM “${mdName(ch.name)}”` : 'Group DM'
  return ch.name ? `#${mdName(ch.name)}` : null
}

/** Champ Channel cliquable : le nom en lien vers le salon (« @me » pour un
 *  MP), qui l'ouvre à qui y a accès. */
export function channelLink(label, guild, channel) {
  if (!label) return null
  return /^\d{5,25}$/.test(String(channel || '')) ? `[${label}](https://discord.com/channels/${guild || '@me'}/${channel})` : label
}

/** Embed d'une carte au format du 22/11/2026 ; `reporter`, `people`,
 *  `where` (channelLabel) et `source` arrivent prêts (mentions, liens). */
export function todoEmbed({ kind = 'task', status = 'open', title, text = '', reporter, people, where, source, image, footer, timestamp }) {
  const s = TODO_STATUSES[status] || TODO_STATUSES.open
  return {
    ...(kind === 'conversation' ? { author: { name: TODO_CONV } } : {}),
    title: clipText(String(title || '').trim() || '(no text)', 256),
    ...(text ? { description: clipText(text, TODO_TEXT_CARD) } : {}),
    color: s.color,
    fields: [
      ...(reporter ? [{ name: 'Reported by', value: clipText(reporter, 1024), inline: true }] : []),
      ...(people ? [{ name: 'People', value: clipText(people, 1024), inline: true }] : []),
      ...(where ? [{ name: 'Channel', value: clipText(where, 200), inline: true }] : []),
      ...(source ? [{ name: 'Source', value: source, inline: true }] : []),
      { name: 'Status', value: s.label, inline: true },
    ],
    ...(image ? { image: { url: image } } : {}),
    ...(footer?.text ? { footer } : {}),
    ...(timestamp ? { timestamp } : {}),
  }
}

/** Boutons d'une carte selon son état : vers les autres états (Reopen pour
 *  revenir à Open), puis Edit. */
export function todoButtons(status) {
  const to = {
    test: button('In test build', 'todo:test', 1),
    done: button('Done', 'todo:done', 3),
    wontdo: button('Won’t do', 'todo:wontdo'),
    open: button('Reopen', 'todo:open'),
  }
  const next = status === 'open' ? ['test', 'done', 'wontdo'] : status === 'test' ? ['done', 'wontdo', 'open'] : ['open']
  return [row(...next.map((k) => to[k]), button('Edit', 'todo:edit'))]
}

/** Embed d'une carte reçue de Discord, sans ce qu'il y ajoute (proxy_url,
 *  type…), pour la renvoyer changée. */
function todoCopy(e) {
  return {
    ...(e.author?.name ? { author: { name: e.author.name, ...(e.author.icon_url ? { icon_url: e.author.icon_url } : {}) } } : {}),
    ...(e.title ? { title: e.title } : {}),
    ...(e.description ? { description: e.description } : {}),
    ...(e.color != null ? { color: e.color } : {}),
    ...(e.fields?.length ? { fields: e.fields.map((f) => ({ name: f.name, value: f.value, ...(f.inline ? { inline: true } : {}) })) } : {}),
    ...(e.image?.url ? { image: { url: e.image.url } } : {}),
    ...(e.footer?.text ? { footer: { text: e.footer.text, ...(e.footer.icon_url ? { icon_url: e.footer.icon_url } : {}) } } : {}),
    ...(e.timestamp ? { timestamp: e.timestamp } : {}),
  }
}

/** Carte du salon à faire rebâtie dans l'état `status`, titre et texte
 *  changés par `edit` ({ title, text }) : { embeds, components }. Une carte
 *  au format du 22/11/2026 garde tout le reste ; une d'avant y passe, relue
 *  par todoFromMessage (texte, liens, auteur, pied, date ; pas d'image). */
export function todoUpdate(m, status, { me, guild, channel }, edit = null) {
  const e = m?.embeds?.[0] || {}
  let embed
  if (isTodoCard(e)) {
    const s = TODO_STATUSES[status] || TODO_STATUSES.open
    embed = { ...todoCopy(e), color: s.color }
    if (embed.author?.name === TODO_TASK) delete embed.author
    embed.fields = (embed.fields || []).map((f) => (f.name === 'Status' ? { ...f, value: s.label } : f))
  } else {
    const x = todoFromMessage(m, { me, guild, channel }) || { type: 'todo', text: String(e.description || '') }
    const conv = x.type === 'conversation'
    // Auteur d'une suggestion : son identifiant est dans le lien de son avatar.
    const id = /\/avatars\/(\d{5,25})\//.exec(e.author?.icon_url || '')?.[1]
    const who = x.author ? mdName(x.author) : ''
    embed = todoEmbed({
      kind: conv ? 'conversation' : 'task',
      status,
      ...(conv
        ? { title: /^\*\*[^*\n]+\*\*: ?(.+)$/m.exec(x.text)?.[1] || `${x.messages || ''} messages`.trim(), text: x.text, people: who }
        : { ...todoTitleText(x.text), reporter: who && id ? `<@${id}> (${who})` : who }),
      source: conv && x.origin ? `[First message](${x.origin}) → [Last message](${x.last}) · ${x.messages} messages${filesNote(x.files)}`
        : x.origin ? `[Jump to message](${x.origin})${filesNote(x.files)}` : '',
      footer: e.footer?.text ? { text: e.footer.text } : null,
      timestamp: e.timestamp,
    })
  }
  if (edit) {
    embed.title = clipText(String(edit.title || '').trim() || '(no text)', 256)
    const text = String(edit.text || '').trim()
    if (text) embed.description = clipText(text, TODO_TEXT_CARD)
    else delete embed.description
  }
  return { embeds: [embed], components: todoButtons(status) }
}
// Pièces jointes de ces messages d'origine, pour tools/reports.mjs --files :
// la copie garde leurs liens (CDN de Discord), pas les fichiers. Signés par
// Discord, ils expirent au bout d'environ 24 h : le message d'origine est
// relu quand il leur reste moins de TODO_FILES_RENEW. Seulement pour les
// TODO_FILES_ITEMS cartes ouvertes les plus récentes, et TODO_FILES_FETCH
// messages relus par relecture du salon (les autres à la suivante).
const TODO_FILES_RENEW = 6 * 3600_000
const TODO_FILES_ITEMS = 40
const TODO_FILES_FETCH = 15
const TODO_FILES_RETRY = 30 * 60_000   // message illisible (supprimé, salon fermé au bot)
const DISCORD_CDN_RE = /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/attachments\/\d{5,25}\/\d{5,25}\/[^\s?#/]{1,255}(?:\?[^\s#]{0,800})?$/

/** Pièces jointes d'un message de Discord, telles que copiées : { list:
 *  [{ name, size, type?, url, w?, h? }], expires } — liens du CDN de Discord
 *  seulement, dix au plus ; `expires` : la plus proche échéance de leurs
 *  signatures (paramètre `ex`, en secondes et en hexadécimal), à défaut dans
 *  20 h ; sans pièce jointe, dans 24 h (rien à renouveler). */
export function todoAttachments(m, now = Date.now()) {
  const list = []
  let expires = Infinity
  for (const a of (Array.isArray(m?.attachments) ? m.attachments : []).slice(0, 10)) {
    const url = String(a?.url || '')
    if (url.length > 1200 || !DISCORD_CDN_RE.test(url)) continue
    const ex = parseInt(new URL(url).searchParams.get('ex') || '', 16)
    expires = Math.min(expires, Number.isFinite(ex) && ex > 0 ? ex * 1000 : now + 20 * 3600_000)
    list.push({
      name: String(a.filename || 'file').slice(0, 120),
      size: Number.isInteger(a.size) && a.size >= 0 ? a.size : 0,
      ...(typeof a.content_type === 'string' && a.content_type ? { type: a.content_type.slice(0, 100) } : {}),
      url,
      ...(Number.isInteger(a.width) && Number.isInteger(a.height) ? { w: a.width, h: a.height } : {}),
    })
  }
  return { list, expires: list.length ? expires : now + 24 * 3600_000 }
}

/** Pièces jointes d'une conversation, comme todoAttachments : celles de ses
 *  messages, du premier au dernier (`list` : les messages lus à partir du
 *  premier), dans l'ordre, TODO_CONV_FILES au plus. */
export function conversationAttachments(list, first, last, now = Date.now()) {
  const lo = BigInt(first)
  const hi = BigInt(last)
  const out = { list: [], expires: Infinity }
  const msgs = (Array.isArray(list) ? list : [])
    .filter((m) => /^\d{5,25}$/.test(String(m?.id)) && BigInt(m.id) >= lo && BigInt(m.id) <= hi)
    .sort(byId)
  for (const m of msgs) {
    const a = todoAttachments(m, now)
    if (!a.list.length) continue
    out.list.push(...a.list)
    out.expires = Math.min(out.expires, a.expires)
  }
  out.list = out.list.slice(0, TODO_CONV_FILES)
  if (!out.list.length) out.expires = now + 24 * 3600_000
  return out
}

/** `s` coupé à `max` caractères (« … » compris), sans séparer les deux
 *  moitiés d'un emoji. */
function clipText(s, max) {
  if (s.length <= max) return s
  let end = max - 1
  if (/[\uD800-\uDBFF]/.test(s[end - 1])) end--
  return `${s.slice(0, end)}…`
}

/** Élément de la liste à faire lu dans un message du salon, ou null : seules
 *  comptent les cartes postées par le bot (`me`), au format du 22/11/2026
 *  (todoFromCard) ou d'avant, titrées « To-do », « Suggestion » ou
 *  « Conversation » (« ✅ » devant une fois faites). `done` : fermée (faite,
 *  ou « Won't do ») ; `status` : open, progress, done ou wontdo. */
export function todoFromMessage(m, { me, guild, channel }) {
  const e = m?.embeds?.[0]
  if (isTodoCard(e)) return todoFromCard(m, e, { me, guild, channel })
  const title = String(e?.title || '')
  const type = TODO_TYPES.get(title.replace(/^✅ /, ''))
  if (!me || m?.author?.id !== me || !type || !/^\d{5,25}$/.test(String(m.id))) return null
  let text = String(e.description || '')
  // Conversation : liens du premier et du dernier message ; sinon celui du
  // message d'origine.
  const conv = type === 'conversation' ? TODO_CONV_ORIGIN.exec(text) : null
  const tail = conv ? null : TODO_ORIGIN.exec(text)
  if (conv || tail) text = text.slice(0, (conv || tail).index)
  const by = /^Added by (.+)$/.exec(String(e.footer?.text || ''))?.[1]?.trim()
  const at = Date.parse(e.timestamp || m.timestamp || '')
  const files = Number(conv ? conv[4] : tail?.[2]) || 0
  return {
    id: String(m.id),
    url: `https://discord.com/channels/${guild}/${m.channel_id || channel}/${m.id}`,
    type,
    done: title.startsWith('✅ '),
    status: title.startsWith('✅ ') ? 'done' : 'open',
    text: text.trim(),
    ...(conv ? { origin: conv[1], last: conv[2], messages: Number(conv[3]) } : {}),
    ...(tail ? { origin: tail[1] } : {}),
    ...(e.author?.name ? { author: String(e.author.name) } : {}),
    ...(by ? { addedBy: by } : {}),
    ...(Number.isFinite(at) ? { at: new Date(at).toISOString() } : {}),
    ...(files ? { files } : {}),
  }
}

/** Carte au format du 22/11/2026 (todoEmbed) → élément de la liste, comme
 *  pour une d'avant ; le texte d'une tâche, c'est son titre puis son texte. */
function todoFromCard(m, e, { me, guild, channel }) {
  const field = (name) => String(e.fields?.find((f) => f.name === name)?.value || '')
  const status = todoStatusOf(field('Status'))
  if (!me || m?.author?.id !== me || !status || !/^\d{5,25}$/.test(String(m.id))) return null
  const conv = e.author?.name === TODO_CONV || Boolean(field('People'))
  const source = field('Source')
  const c = conv ? TODO_CONV_ORIGIN.exec(source) : null
  const t = conv ? null : TODO_SOURCE.exec(source)
  // « <@id> (pseudo) » : le pseudo ; noms d'une conversation tels quels.
  const who = field(conv ? 'People' : 'Reported by')
  const author = (conv ? who : /\(([^()]+)\)\s*$/.exec(who)?.[1] || who.replace(/<@!?\d+>/g, '')).replace(/\\(.)/g, '$1').trim()
  // « [#nom](lien) » (channelLink), ou le nom seul (cartes de ce midi).
  const place = field('Channel')
  const where = (/^\[(.+)\]\(https:\/\/[^\s()]+\)$/.exec(place)?.[1] ?? place).replace(/\\(.)/g, '$1').trim()
  const by = /^Added by (.+)$/.exec(String(e.footer?.text || ''))?.[1]?.trim()
  const at = Date.parse(e.timestamp || m.timestamp || '')
  const files = Number(c ? c[4] : t?.[2]) || 0
  const text = conv ? String(e.description || '') : [e.title, e.description].filter(Boolean).join('\n')
  return {
    id: String(m.id),
    url: `https://discord.com/channels/${guild}/${m.channel_id || channel}/${m.id}`,
    type: conv ? 'conversation' : t ? 'suggestion' : 'todo',
    done: status === 'done' || status === 'wontdo',
    status,
    text: text.trim(),
    ...(c ? { origin: c[1], last: c[2], messages: Number(c[3]) } : {}),
    ...(t ? { origin: t[1] } : {}),
    ...(author ? { author } : {}),
    ...(where ? { channelName: where } : {}),
    ...(by ? { addedBy: by } : {}),
    ...(Number.isFinite(at) ? { at: new Date(at).toISOString() } : {}),
    ...(files ? { files } : {}),
  }
}

/** Copie à ranger, `max` caractères de JSON au plus : { at, channel, items,
 *  omitted?, partial? }. `open` et `done` : les cartes lues, chacune du plus
 *  récent au plus ancien. Gardés : les TODO_OPEN_MAX ouverts puis les
 *  TODO_DONE_MAX faits les plus récents, textes coupés à TODO_TEXT_MAX
 *  (TODO_CONV_TEXT_MAX pour une conversation) ; trop long, les textes sont
 *  raccourcis (le plus long commun qui tient, TODO_TEXT_MIN au moins), puis
 *  les plus anciens laissés de côté, les faits d'abord. `omitted` : cartes
 *  lues mais pas copiées ; `partial` : la lecture s'est arrêtée à
 *  TODO_PAGES pages, d'autres peuvent manquer. */
export function fitTodoMirror({ at, channel, open, done, partial = false, max = TODO_MIRROR_MAX }) {
  const nOpen = Math.min(open.length, TODO_OPEN_MAX)
  const kept = [...open.slice(0, TODO_OPEN_MAX), ...done.slice(0, TODO_DONE_MAX)]
  // Place de `omitted` et `partial` comptée d'avance, au plus large.
  const head = JSON.stringify({ at, channel, items: [], omitted: { open: open.length, done: done.length }, partial: true }).length
  const capOf = (x) => (x.type === 'conversation' ? TODO_CONV_TEXT_MAX : TODO_TEXT_MAX)
  const cut = (cap) => kept.map((x) => ({ ...x, text: clipText(x.text, Math.min(cap, capOf(x))) }))
  const size = (list) => list.reduce((n, x) => n + JSON.stringify(x).length + 1, head)   // + la virgule
  let lo = TODO_TEXT_MIN
  let hi = TODO_CONV_TEXT_MAX
  if (size(cut(hi)) <= max) lo = hi
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (size(cut(mid)) <= max) lo = mid
    else hi = mid - 1
  }
  const items = cut(lo)
  const sizes = items.map((x) => JSON.stringify(x).length + 1)
  let total = size(items)
  let o = nOpen
  let d = items.length - nOpen
  while (total > max && d) total -= sizes[o + --d]
  while (total > max && o) total -= sizes[--o]
  const omitted = { open: open.length - o, done: done.length - d }
  return {
    at, channel, items: [...items.slice(0, o), ...items.slice(nOpen, nOpen + d)],
    ...(omitted.open || omitted.done ? { omitted } : {}),
    ...(partial ? { partial: true } : {}),
  }
}

// ── Cartes marquées depuis l'outil du développeur ──────────────────────────
// tools/reports.mjs --done / --reopen / --test / --wontdo : le Worker (POST
// /api/admin/reports, clé REPORTS_KEY) range chaque demande { id, state, at }
// (plus `done` pour Done / Reopen) dans la mémoire du bot (`todo_actions` :
// 100 au plus, une par carte). Le bot la relit toutes les 2 min et avant
// chaque relecture du salon (applyTodoActions).
const TODO_ACTIONS_KEY = 'todo_actions'
const TODO_ACTIONS_EVERY = 2 * 60_000
/** États qu'une demande peut donner (boutons Done, Reopen, In test build,
 *  Won't do). */
const TODO_ACTION_STATES = ['done', 'open', 'test', 'wontdo']

/** Demandes lues dans `todo_actions` → { cards: [{ id, state }], entries } :
 *  pour chaque carte, l'état voulu par sa demande la plus récente (`state` ;
 *  une demande d'avant n'a que `done`) ; `entries`, toutes les demandes
 *  lisibles, rendues telles quelles au Worker une fois traitées (il ne
 *  retire que celles-là, à l'identique : une demande arrivée entre-temps
 *  reste). */
export function todoActionPlan(value) {
  const entries = (Array.isArray(value) ? value : [])
    .filter((x) => x && typeof x === 'object' && /^\d{5,25}$/.test(String(x.id ?? ''))
      && (typeof x.done === 'boolean' || TODO_ACTION_STATES.includes(x.state)) && Number.isSafeInteger(x.at))
    .map((x) => ({
      id: String(x.id), at: x.at,
      ...(typeof x.done === 'boolean' ? { done: x.done } : {}),
      ...(TODO_ACTION_STATES.includes(x.state) ? { state: x.state } : {}),
    }))
    .sort((a, b) => a.at - b.at)
  const latest = new Map()
  for (const x of entries) latest.set(x.id, x.state ?? (x.done ? 'done' : 'open'))
  return { cards: [...latest].map(([id, state]) => ({ id, state })), entries }
}

// ── Salon des nouveautés (/setup use: Shipped) ─────────────────────────────
// Chaque carte de la liste à faire et chaque retour qui passe à « In test
// build » ou « Done » y est annoncé, une fois par état : le dernier état
// annoncé de chaque élément est gardé dans la mémoire du bot
// (`shipped_seen` : « c<message de la carte> » ou « r<clé du retour> » →
// « t » ou « d », les plus anciens oubliés au-delà de SHIPPED_SEEN_MAX
// caractères de JSON — 20 000 au plus par clé dans le Worker). Les
// personnes qui ne veulent plus être notifiées : `shipped_mute` (leurs
// identifiants Discord).
const SHIPPED_SEEN_KEY = 'shipped_seen'
const SHIPPED_MUTE_KEY = 'shipped_mute'
const SHIPPED_SEEN_MAX = 19_000
const SHIPPED_MUTE_MAX = 800       // identifiants (~22 caractères de JSON chacun)
const SHIPPED_TITLE_MAX = 100      // titre d'un retour
const SHIPPED_PEOPLE_MAX = 25      // personnes remerciées dans une annonce
const SHIPPED_HISTORY_PAGES = 20   // pages de 100 messages relues pour l'historique
const SHIPPED_CODES = { test: 't', done: 'd' }
const SHIPPED_KEY_RE = /^[cr][\w:-]{1,80}$/
const SHIPPED_TEXT = {
  test: {
    label: TODO_STATUSES.test.label, color: TODO_STATUSES.test.color,
    idea: 'It’s in the test builds now, and I’ll ship it to everyone with the next release.',
    bug: 'It’s fixed in the test builds now, and I’ll ship the fix to everyone with the next release.',
  },
  done: {
    label: TODO_STATUSES.done.label, color: TODO_STATUSES.done.color,
    idea: 'It’s out now, available for everyone.',
    bug: 'The fix is out now, available for everyone.',
  },
}
const andList = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)
const validId = (id) => /^\d{5,25}$/.test(String(id ?? ''))

/** Annoncer `state` (l'état où l'élément vient de passer), `last` étant le
 *  dernier état annoncé (« t », « d » ou rien) : seulement In test build ou
 *  Done, et pas deux fois de suite le même. */
export const shouldAnnounce = (last, state) => Boolean(SHIPPED_CODES[state]) && SHIPPED_CODES[state] !== last

/** Ligne d'un texte libre gardée pour un titre : sans lien, adresse, e-mail,
 *  mention, emote du serveur, mise en forme ni caractère invisible. */
function shippedLine(l) {
  return l
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
    .replace(/<https?:\/\/[^>\s]*>/gi, ' ')
    .replace(/\b(?:https?:\/\/|www\.)\S*/gi, ' ')
    .replace(/\b[\w-]+(?:\.[\w-]+)+\/\S*/g, ' ')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')
    .replace(/<(?:@[!&]?|#)\d+>|<a?:\w+:\d+>|<t:-?\d+(?::\w)?>/g, ' ')
    .replace(/@\S+/g, ' ')
    .replace(/^\s*(?:(?:>+|-?#{1,3}|[-*+]|\d+[.)])\s+)+/, '')
    .replace(/[\\*~|`<>[\]]/g, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Titre court d'un retour (le début de son texte) pour le salon des
 *  nouveautés : sa 1re ligne qui garde une lettre ou un chiffre une fois
 *  nettoyée (shippedLine), sans le code, `max` caractères au plus ; '' s'il
 *  ne reste rien. Jamais le texte entier. */
export function shippedTitle(text, max = SHIPPED_TITLE_MAX) {
  const s = String(text || '')
    .replace(/```[\s\S]*?(?:```|$)/g, '\n')
    .replace(/`[^`\n]*`?/g, ' ')
    .replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, '$1')
  const line = s.split('\n').map(shippedLine).find((l) => /[\p{L}\p{N}]/u.test(l)) || ''
  return line ? clipText(line, max) : ''
}

/** allowed_mentions d'une annonce : jamais `@everyone` ni les rôles ; les
 *  personnes remerciées (`ids`) notifiées, sauf celles qui l'ont coupé
 *  (`muted`) ; personne pour l'historique. */
export function shippedMentions(ids, muted = new Set(), history = false) {
  return { parse: [], users: history ? [] : [...new Set(ids.map(String))].filter((id) => validId(id) && !muted.has(id)).slice(0, 100) }
}

/** Identifiants mentionnés dans le texte d'une annonce (bouton 🔕). */
export const mentionedIds = (content) => [...new Set([...String(content || '').matchAll(/<@!?(\d{5,25})>/g)].map((m) => m[1]))]

/** Message d'annonce : la mention et un merci dans le texte (une mention
 *  dans un encadré ne notifie pas), l'encadré (état, titre, phrase, lien,
 *  « Suggested by » / « Reported by » / « From » ou « Sent from »), le
 *  bouton 🔕 dès que quelqu'un est mentionné — pas pour l'historique, qui
 *  ne notifie personne et écrit les noms en texte simple, sans « @ ».
 *  `kind` : 'idea', 'bug' ou 'card' (carte de la liste à faire : on ne sait
 *  pas si c'est une idée ou un bug, d'où « Thanks @X! » et « From »).
 *  `people` : [{ id?, name? }], noms déjà sûrs en Markdown. */
export function shippedMessage({ state, title, url = null, linkLabel = 'See the to-do card', kind = 'idea', people = [], from = null, muted = new Set(), history = false, at = null }) {
  const s = SHIPPED_TEXT[state] || SHIPPED_TEXT.done
  const bug = kind === 'bug', card = kind === 'card'
  const list = people.filter((p) => p && (validId(p.id) || String(p.name || '').trim())).slice(0, SHIPPED_PEOPLE_MAX)
  const ids = [...new Set(list.filter((p) => validId(p.id)).map((p) => String(p.id)))]
  const plain = [...new Set(list.map((p) => String(p.name || '').trim()).filter(Boolean))]
  const who = history ? plain.join(', ')
    : list.map((p) => (validId(p.id) ? (p.name ? `<@${p.id}> (${p.name})` : `<@${p.id}>`) : String(p.name).trim())).join(', ')
  const field = who ? { name: bug ? 'Reported by' : card ? 'From' : 'Suggested by', value: clipText(who, 1024), inline: true }
    : from ? { name: 'Sent from', value: from === 'site' ? 'The website' : 'The app', inline: true } : null
  const thanked = history ? plain : ids.map((id) => `<@${id}>`)
  return {
    ...(thanked.length ? { content: clipText(`Thanks ${andList(thanked)}${card ? '' : ` for the ${bug ? 'report' : 'idea'}`}!`, 2000) } : {}),
    embeds: [{
      author: { name: s.label },
      title: clipText(String(title || '').trim() || '(no title)', 256),
      ...(url ? { url } : {}),
      description: [s[bug ? 'bug' : 'idea'], url ? `[${linkLabel}](${url})` : ''].filter(Boolean).join('\n'),
      color: s.color,
      ...(field ? { fields: [field] } : {}),
      ...(history ? { footer: { text: '📜 From the history' } } : {}),
      timestamp: at || new Date().toISOString(),
    }],
    ...(ids.length && !history ? { components: [row({ type: 2, style: 2, label: 'Stop mentioning me', emoji: { name: '🔕' }, custom_id: 'shm:off' })] } : {}),
    allowed_mentions: shippedMentions(ids, muted, history),
  }
}

/** Carte du salon à faire (telle qu'elle est après son changement) →
 *  { id, url, status, title, people, conversation?, at }, ou null si ce n'en
 *  est pas une du bot. `people` : la personne de « Reported by » (<@id>
 *  (pseudo)), ou les noms de « People » d'une conversation (sans
 *  identifiant : `conversation` donne ses messages, pour les retrouver) ;
 *  une carte d'avant le 22/11 : la personne en haut (identifiant tiré de l'avatar). */
export function shippedCard(m, { me, guild, channel }) {
  const x = todoFromMessage(m, { me, guild, channel })
  if (!x) return null
  const e = m.embeds?.[0] || {}
  const field = (name) => String(e.fields?.find((f) => f.name === name)?.value || '').trim()
  const conv = x.type === 'conversation'
  let title = ''
  let people = []
  if (isTodoCard(e)) {
    title = String(e.title || '').trim()
    if (conv) people = field('People').split(/,\s*/).map((name) => name.trim()).filter(Boolean).map((name) => ({ name }))
    else if (field('Reported by')) {
      const r = /^<@!?(\d{5,25})>(?:\s*\(([\s\S]+)\))?$/.exec(field('Reported by'))
      people = [r ? { id: r[1], ...(r[2] ? { name: r[2] } : {}) } : { name: field('Reported by') }]
    }
  } else {
    title = conv ? /^\*\*[^*\n]+\*\*: ?(.+)$/m.exec(x.text)?.[1] || '' : todoTitleText(x.text).title
    const id = conv ? null : /\/avatars\/(\d{5,25})\//.exec(e.author?.icon_url || '')?.[1]
    if (x.author) people = [{ ...(id ? { id } : {}), name: mdName(x.author) }]
  }
  return {
    id: x.id, url: x.url, status: x.status, title: clipText(title || '(no text)', 256), people,
    ...(conv && x.origin && x.last ? { conversation: { first: x.origin, last: x.last } } : {}),
    at: m.edited_timestamp || m.timestamp || null,
  }
}

/** Retour (`s` : son état rendu par le Worker ; `head` : le premier message
 *  de son post, publié par le Worker) → annonce : un titre court tiré de son
 *  texte (à défaut « A bug fix » / « An idea »), la personne Discord de
 *  /bug, /idea ou /suggest (pas le développeur : `staff`), ou d'où il vient
 *  (champ Platform : l'app ou le site), le lien de la carte publique d'une
 *  suggestion. Rien d'autre : ni texte entier, ni nom, ni clé. */
export function shippedReportItem({ s, head = null, guild, staff = () => false }) {
  const kind = s?.kind === 'idea' || s?.suggestion ? 'idea' : 'bug'
  const platform = String(head?.embeds?.[0]?.fields?.find((f) => f.name === 'Platform')?.value || '')
  const du = s?.discord && validId(s.du) && !staff(String(s.du)) ? String(s.du) : null
  const from = s?.discord ? null : /^website\b/i.test(platform) ? 'site' : /^(?:ios|apple tv|android) app\b/i.test(platform) ? 'app' : null
  const card = s?.suggestion?.card
  const url = validId(card?.c) && validId(card?.m) && validId(guild) ? `https://discord.com/channels/${guild}/${card.c}/${card.m}` : null
  return {
    kind,
    title: shippedTitle(head?.content || '') || (kind === 'idea' ? 'An idea' : 'A bug fix'),
    people: du ? [{ id: du }] : [],
    from,
    ...(url ? { url, linkLabel: 'See the suggestion' } : {}),
  }
}

/** Mémoire `shipped_seen` lue → Map (clé → « t » ou « d »), dans l'ordre. */
export function shippedSeenMap(value) {
  const out = new Map()
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) if (SHIPPED_KEY_RE.test(k) && (v === 't' || v === 'd')) out.set(k, v)
  }
  return out
}

/** Map → objet à ranger, `max` caractères de JSON au plus : les plus
 *  anciennes entrées (les premières) oubliées d'abord. */
export function fitShippedSeen(seen, max = SHIPPED_SEEN_MAX) {
  const list = [...seen]
  const sizes = list.map(([k, v]) => JSON.stringify(k).length + JSON.stringify(v).length + 2)
  let total = list.length ? sizes.reduce((a, b) => a + b, 1) : 2
  let from = 0
  while (from < list.length && total > max) total -= sizes[from++]
  return Object.fromEntries(list.slice(from))
}

// ── /server-setup : la structure du serveur ───────────────────────────────
// Permissions de Discord utilisées par les catégories et les rôles créés.
const P = {
  view: 1n << 10n, send: 1n << 11n, embed: 1n << 14n, attach: 1n << 15n,
  manageMessages: 1n << 13n, sendThreads: 1n << 38n, newThreads: 1n << 35n,
  manageThreads: 1n << 34n, moderate: 1n << 40n, kick: 1n << 1n, mute: 1n << 22n, move: 1n << 24n,
}

/** Catégories et salons voulus, en anglais comme ce que poste le bot, et
 *  calés sur le serveur tel qu’il est (ses salons repris, pas doublés).
 *  `access` : public, readonly (lecture seule) ou staff (cachée).
 *  Salon : `key` = réglage de /setup qui le désigne déjà ; `aliases` = noms
 *  d’un salon existant à ranger là plutôt que d’en créer un autre ; `fix`
 *  = fautes de frappe, renommées ; `keep` = seulement rangé s’il existe,
 *  jamais créé ; `type` 2 = vocal (texte sinon) ; `forum` = le salon des
 *  retours (celui du webhook) ; `rules` / `roles` = salon des règles / du
 *  menu des rôles. */
export const SERVER_LAYOUT = [
  {
    key: 'info', name: '📢 Info', access: 'readonly', aliases: ['info', 'infos', 'information', 'informations', 'start', 'startHere'],
    channels: [
      { name: 'rules', topic: 'Read this first.', aliases: ['rules', 'regles', 'reglement', 'rule'], rules: true },
      { name: 'announcements', key: 'announcements', topic: 'New versions of TwitchUnblock: app, website, extension.', aliases: ['announcements', 'annonces', 'news', 'releases', 'updates'] },
      { name: 'roles', topic: 'Pick your roles: release pings, test builds.', aliases: ['roles', 'getroles', 'pickroles'], roles: true },
      { name: 'twitch-unblock', keep: true, aliases: ['twitchunblock', 'about', 'links', 'liens'] },
      { name: 'twitch-unblock-github', keep: true, aliases: ['twitchunblockgithub', 'github', 'commits'] },
    ],
  },
  {
    key: 'community', name: '💬 Community', access: 'public', aliases: ['community', 'communaute', 'general', 'textchannels', 'salonstextuels'],
    channels: [
      { name: 'general', fix: ['gerenal', 'genral', 'generale'], aliases: ['general', 'generalchat', 'chat', 'discussion', 'discussions'] },
      { name: 'suggestions', key: 'suggestions', topic: 'Ideas for TwitchUnblock: send yours with /suggest, then vote.', aliases: ['suggestions', 'ideas', 'idees', 'suggestion'] },
      { name: 'suggestions-ios', keep: true, aliases: ['suggestionsios', 'suggestionsiphone'] },
      { name: 'suggestions-web', keep: true, aliases: ['suggestionsweb', 'suggestionssite', 'suggestionswebsite'] },
      { name: 'suggestions-tvos', keep: true, aliases: ['suggestionstvos', 'suggestionstv', 'suggestionsappletv'] },
      { name: 'commandes', keep: true, aliases: ['commandes', 'commands', 'botcommands', 'bot', 'commandesbot'] },
      { name: 'clips', topic: 'Share your best moments.', aliases: ['clips', 'media', 'medias', 'clip'] },
      { name: 'translations', topic: 'Help translate TwitchUnblock: post a better wording for any language here.', aliases: ['translations', 'translation', 'traductions', 'traduction', 'translate', 'i18n'] },
      { name: 'Lounge', type: 2, aliases: ['lounge', 'general', 'vocal', 'voice', 'generalvoice'] },
    ],
  },
  {
    key: 'help', name: '🆘 Help', access: 'public', aliases: ['help', 'aide', 'support'],
    channels: [
      { name: 'support', key: 'support', keep: true, aliases: ['support', 'help', 'aide'] },
      { name: 'report-bugs', keep: true, aliases: ['reportbugs', 'bugs', 'bugreports', 'reportbug', 'bug'] },
      { name: 'install-iphone', topic: 'Installing the iPhone app: AltStore, SideStore, Feather, LiveContainer, TrollStore.', aliases: ['installiphone', 'installios', 'ioshelp', 'helpios', 'aideios', 'installation', 'install'] },
    ],
  },
  {
    key: 'testing', name: '🧪 Testing', access: 'public', aliases: ['testing', 'tests', 'test', 'beta', 'testers'],
    channels: [
      { name: 'test-build', key: 'testers', topic: 'New test builds: iPhone (TU Test), Apple TV and Android. Pick your tester roles in #roles to get pinged.', aliases: ['testbuild', 'testbuilds', 'testers', 'beta', 'tests', 'tutest'] },
      { name: 'testers-chat', topic: 'Feedback on the test builds.', aliases: ['testerschat', 'betachat', 'testchat'] },
    ],
  },
  {
    key: 'staff', name: '🔒 Staff', access: 'staff', aliases: ['staff', 'feedback', 'admin', 'admins', 'mod', 'mods', 'moderation', 'private', 'prive'],
    channels: [
      { name: 'feedback', forum: true, aliases: [] },
      { name: 'todo', key: 'todo', aliases: ['todo', 'aFaire', 'tasks'] },
      { name: 'alerts', key: 'alerts', aliases: ['alerts', 'botalerts', 'monitoring', 'alertes', 'logs'] },
      { name: 'staff-notes', aliases: ['staffnotes', 'staff', 'notes', 'staffchat'] },
    ],
  },
]

/** Rôles voulus. `setting` : réglage de /setup qui désigne déjà ce rôle (les
 *  rôles des sorties, des sondages et des testeurs sont alors proposés
 *  d'office par /roles) ; `keep` : seulement repris s'il existe, jamais créé. */
export const SERVER_ROLES = [
  {
    key: 'moderator', name: 'Moderator', color: 0x2ecc71, hoist: true, aliases: ['moderator', 'moderateur', 'mod', 'mods', 'moderators'],
    permissions: P.manageMessages | P.manageThreads | P.moderate | P.kick | P.mute | P.move,
  },
  { key: 'contributor', name: 'Contributor', color: 0xf1c40f, hoist: true, aliases: ['contributor', 'contributors', 'contributeur'] },
  {
    key: 'releases', name: 'Releases', mentionable: true, setting: 'announcementsRole',
    aliases: ['releases', 'releasepings', 'releaseping', 'updates', 'updatepings', 'changelog', 'changelogs', 'sorties'],
  },
  // Sondages : rien ne mentionne ce rôle tout seul, il n'est pas créé.
  { key: 'polls', name: 'Polls', mentionable: true, setting: 'pollsRole', keep: true, aliases: ['polls', 'poll', 'pollpings', 'pollping', 'sondages', 'sondage', 'votes'] },
  {
    key: 'tester', name: 'iOS Tester', color: 0x9b59b6, mentionable: true, setting: 'testersRole',
    aliases: ['iostester', 'testerios', 'tester', 'testers', 'testeur', 'testeurs', 'testeurios', 'testios', 'testeriphone', 'betatester'],
  },
  {
    key: 'testerTv', name: 'tvOS Tester', color: 0x3498db, mentionable: true, setting: 'testersRoleTv',
    aliases: ['tvostester', 'testertvos', 'testeurtvos', 'testtvos', 'testtv', 'tvtester', 'appletvtester', 'testerappletv'],
  },
  {
    key: 'testerAndroid', name: 'Android Tester', color: 0x2ecc71, mentionable: true, setting: 'testersRoleAndroid',
    aliases: ['androidtester', 'testerandroid', 'testeurandroid', 'testandroid', 'android'],
  },
  // Groupes de /roles (un menu chacun ; une question de l'onboarding pour
  // les plateformes et les langues), créés par /roles-setup sans toucher
  // aux salons : `group`, `emoji`, `desc` (texte traduit du menu),
  // `onboarding` (sous-titre de la réponse). Les notes de version d'une
  // plateforme mentionnent son rôle, avec celui des sorties.
  { key: 'appIos', name: 'iPhone & iPad', mentionable: true, setting: 'platformRoleIos', group: 'apps', emoji: '📱', desc: 'rp_desc_app_ios', onboarding: 'Pinged when the iPhone app updates', aliases: ['iphoneipad', 'iphone', 'ipad', 'ios'] },
  { key: 'appTv', name: 'Apple TV', mentionable: true, setting: 'platformRoleTv', group: 'apps', emoji: '📺', desc: 'rp_desc_app_tv', onboarding: 'Pinged when the Apple TV app updates', aliases: ['appletv', 'tvos'] },
  { key: 'appAndroid', name: 'Android', mentionable: true, setting: 'platformRoleAndroid', group: 'apps', emoji: '🤖', desc: 'rp_desc_app_android', onboarding: 'Pinged when the Android app updates', aliases: ['android', 'androiduser'] },
  { key: 'appWeb', name: 'Website', mentionable: true, setting: 'platformRoleWeb', group: 'apps', emoji: '💻', desc: 'rp_desc_app_web', onboarding: 'Pinged when the website updates', aliases: ['website', 'web', 'site'] },
  // Langues parlées : sans permission ni salon, pour se reconnaître.
  { key: 'langEn', name: 'English', setting: 'langRoleEn', group: 'langs', emoji: '🇬🇧', aliases: ['english', 'anglais', 'en'] },
  { key: 'langFr', name: 'Français', setting: 'langRoleFr', group: 'langs', emoji: '🇫🇷', aliases: ['francais', 'french', 'fr'] },
  { key: 'langEs', name: 'Español', setting: 'langRoleEs', group: 'langs', emoji: '🇪🇸', aliases: ['espanol', 'spanish', 'es'] },
  { key: 'langRu', name: 'Русский', setting: 'langRoleRu', group: 'langs', emoji: '🇷🇺', aliases: ['russian', 'russe', 'ru'] },
  { key: 'langPt', name: 'Português', setting: 'langRolePt', group: 'langs', emoji: '🇧🇷', aliases: ['portugues', 'portuguese', 'pt'] },
  { key: 'langDe', name: 'Deutsch', setting: 'langRoleDe', group: 'langs', emoji: '🇩🇪', aliases: ['deutsch', 'german', 'allemand', 'de'] },
  { key: 'langIt', name: 'Italiano', setting: 'langRoleIt', group: 'langs', emoji: '🇮🇹', aliases: ['italiano', 'italian', 'italien', 'it'] },
  { key: 'langJa', name: '日本語', setting: 'langRoleJa', group: 'langs', emoji: '🇯🇵', aliases: ['japanese', 'japonais', 'ja'] },
  { key: 'langZh', name: '中文', setting: 'langRoleZh', group: 'langs', emoji: '🀄', aliases: ['chinese', 'chinois', 'zh'] },
  // Entraide : #translations, et les questions sans réponse du salon
  // d'entraide (/setup « Support »), qui mentionnent Helper.
  { key: 'translator', name: 'Translator', setting: 'translatorRole', group: 'help', emoji: '🌍', desc: 'rp_desc_translator', aliases: ['translator', 'translators', 'traducteur', 'traducteurs'] },
  { key: 'helper', name: 'Helper', color: 0x5865f2, mentionable: true, setting: 'helperRole', group: 'help', emoji: '🆘', desc: 'rp_desc_helper', aliases: ['helper', 'helpers', 'supporter', 'supporters'] },
  // Gagnés, jamais proposés : donnés quand un /bug (Bug Hunter) ou une idée
  // (Idea Maker) envoyés depuis Discord passent à « Fait ».
  { key: 'bugHunter', name: 'Bug Hunter', color: 0xe67e22, setting: 'bugHunterRole', award: 'bug', aliases: ['bughunter', 'bughunters'] },
  { key: 'ideaMaker', name: 'Idea Maker', color: 0x1abc9c, setting: 'ideaMakerRole', award: 'idea', aliases: ['ideamaker', 'ideamakers'] },
]
// Notes de version : le rôle de la plateforme, d'après le début du brouillon.
const DRAFT_PLATFORM_ROLE = { ios: 'platformRoleIos', web: 'platformRoleWeb', tvos: 'platformRoleTv', android: 'platformRoleAndroid' }

/** Nom ramené à ses lettres et chiffres, sans accents ni emoji : « 📢・Annonces » → « annonces ». */
const layoutName = (s) => String(s || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '')
const TEXT_TYPES = new Set([0, 5, 15])   // texte, annonces, forum

/** Plan de /server-setup : ce qui existe (gardé tel quel, rangé dans sa
 *  catégorie) et ce qui manque (créé). Rien n'est supprimé ni renommé, et
 *  les permissions d'un salon existant ne changent pas. `guild` : son id,
 *  qui est aussi celui de @everyone ; `forum` : salon des retours. */
export function serverPlan({ guild, channels = [], roles = [], settings = {}, forum = null }) {
  const used = new Set()
  const byId = new Map(channels.map((c) => [c.id, c]))
  const visibleToAll = (c) => {
    const o = (c.permission_overwrites || []).find((x) => x.id === guild)
    return !(o && (BigInt(o.deny || 0) & P.view))
  }
  // Un rôle du serveur ne sert qu'une fois : ceux que désigne un réglage
  // d'abord, puis par leur nom (« Android » n'est pas aussi « Android Tester »).
  const claimed = new Set(SERVER_ROLES.map((r) => r.setting && settings[r.setting]).filter((id) => id && roles.some((x) => x.id === id)))
  const findRole = (r) => {
    if (r.setting && settings[r.setting] && roles.some((x) => x.id === settings[r.setting])) return roles.find((x) => x.id === settings[r.setting])
    const names = new Set(r.aliases.map(layoutName))
    const found = roles.find((x) => !x.managed && x.id !== guild && !claimed.has(x.id) && names.has(layoutName(x.name)))
    if (found) claimed.add(found.id)
    return found
  }
  const planRoles = SERVER_ROLES.map((r) => {
    const found = findRole(r)
    return { ...r, id: found?.id || null, found: found?.name || null }
  })
  const pick = (spec) => {
    if (spec.forum) return forum && byId.has(forum) ? byId.get(forum) : null
    if (spec.key && settings[spec.key] && byId.has(settings[spec.key]) && !used.has(settings[spec.key])) return byId.get(settings[spec.key])
    const names = new Set([...spec.aliases, ...(spec.fix || [])].map(layoutName))
    const ok = (c) => !used.has(c.id) && names.has(layoutName(c.name))
      && (spec.type === 2 ? c.type === 2 : TEXT_TYPES.has(c.type))
    return channels.find(ok) || null
  }
  // D'abord les salons désignés par /setup (ou le forum) : un alias ne doit
  // pas les prendre pour un autre salon du plan.
  const assigned = new Map()
  for (const cat of SERVER_LAYOUT) for (const spec of cat.channels) {
    if (!(spec.forum || spec.key)) continue
    const c = pick(spec)
    if (c) { used.add(c.id); assigned.set(spec, c) }
  }
  const categories = SERVER_LAYOUT.map((cat) => {
    const catNames = new Set(cat.aliases.map(layoutName))
    const existing = channels.find((c) => c.type === 4 && !used.has(c.id) && catNames.has(layoutName(c.name))) || null
    if (existing) used.add(existing.id)
    const list = cat.channels.map((spec) => {
      let c = assigned.get(spec) ?? null
      if (!c && !spec.forum && !(spec.key && settings[spec.key] && byId.has(settings[spec.key]))) {
        c = pick(spec)
        if (c) used.add(c.id)
      }
      // Réglage de /setup qui vise le salon d'un autre réglage (le même salon
      // pour les deux) : rien à créer — un #test-build inutile l'était.
      const same = !c && spec.key && settings[spec.key] && byId.has(settings[spec.key]) ? settings[spec.key] : null
      return {
        spec,
        id: c?.id || null,
        same,
        create: !c && !spec.forum && !spec.keep && !same,
        // Faute de frappe (« gerenal ») : renommé.
        rename: c && (spec.fix || []).map(layoutName).includes(layoutName(c.name)) ? spec.name : null,
        move: Boolean(c) && (!existing || c.parent_id !== existing.id),
        exposed: Boolean(c) && (cat.access === 'staff' || cat.access === 'testers') && visibleToAll(c),
      }
    })
    // Catégorie reconnue sous un autre nom (« Salons textuels ») : renommée.
    return { key: cat.key, name: cat.name, access: cat.access, id: existing?.id || null, rename: existing && existing.name !== cat.name ? existing.name : null, channels: list }
  })
  const untouched = channels.filter((c) => !used.has(c.id) && c.type !== 4 && !c.thread_metadata).map((c) => c.id)
  return { roles: planRoles, categories, untouched }
}

/** Lignes de l'aperçu (et du compte rendu) d'un plan de /server-setup. */
export function serverPlanLines(plan) {
  const out = []
  out.push(`**Roles:** ${plan.roles.filter((r) => r.id || !r.keep).map((r) => (r.id ? `✓ <@&${r.id}>` : `+ ${r.name}`)).join(' · ')}`)
  const warn = []
  for (const cat of plan.categories) {
    out.push('', `**${cat.name}**${cat.id ? (cat.rename ? ` (renamed from “${cat.rename}”)` : '') : ' (new category)'}`)
    for (const ch of cat.channels) {
      const notes = [ch.move ? 'moved here' : '', ch.rename ? `renamed to #${ch.rename}` : ''].filter(Boolean)
      if (ch.id) out.push(`${ch.move || ch.rename ? '→' : '✓'} <#${ch.id}>${notes.length ? ` (${notes.join(', ')})` : ''}`)
      else if (ch.same) out.push(`= #${ch.spec.name}: same channel as <#${ch.same}> (your \`/setup\`), nothing created`)
      else if (ch.create) out.push(`+ ${ch.spec.type === 2 ? '🔊 ' : '#'}${ch.spec.name} (new)`)
      else if (ch.spec.forum) out.push('· reports forum: not found (the webhook’s channel)')
      if (ch.exposed) warn.push(`⚠️ <#${ch.id}> is visible to everyone but goes in ${cat.name}: make it private if it should be (its permissions aren’t changed).`)
    }
  }
  if (plan.untouched.length) {
    const shown = plan.untouched.slice(0, 25).map((id) => `<#${id}>`).join(' ')
    out.push('', `**Left as they are:** ${shown}${plan.untouched.length > 25 ? ` … +${plan.untouched.length - 25}` : ''}`)
  }
  if (warn.length) out.push('', ...warn)
  return out
}

/** Réglages de /setup remplis par /server-setup ou /onboarding, lisibles. */
const filledLines = (patch) => Object.entries(patch).map(([k, v]) => (/Role/.test(k) ? `${k} → <@&${v}>` : `${k} → <#${v}>`))

// ── /onboarding : les questions d'accueil de Discord ──────────────────────
/** Identifiant au format de Discord (snowflake) d'une nouvelle question de
 *  l'onboarding : Discord en veut un, même pour une question nouvelle. */
let snowSeq = 0
const snowflake = () => String(((BigInt(Date.now()) - 1420070400000n) << 22n) | BigInt(snowSeq++ & 0xfff))

/** Emoji d'une réponse tel que Discord le reprend (PUT) : en champs à plat. */
function onboardingEmoji(o) {
  const e = o.emoji || { id: o.emoji_id, name: o.emoji_name, animated: o.emoji_animated }
  return { ...(e.id ? { emoji_id: e.id } : {}), ...(e.name ? { emoji_name: e.name } : {}), ...(e.id && e.animated ? { emoji_animated: true } : {}) }
}

/** Question gardée telle quelle, au format que Discord reprend (PUT). */
const putPrompt = (p) => ({
  id: p.id, title: p.title, single_select: Boolean(p.single_select), required: Boolean(p.required),
  in_onboarding: p.in_onboarding !== false, type: p.type ?? 0,
  options: (p.options || []).map((o) => ({
    ...(o.id ? { id: o.id } : {}), title: o.title, description: o.description || null,
    role_ids: o.role_ids || [], channel_ids: o.channel_ids || [], ...onboardingEmoji(o),
  })),
})

/** Onboarding de Discord (/onboarding), tiré du plan de /server-setup : une
 *  question pour les pings (sorties, sondages) et une pour les builds de
 *  test (une réponse par plateforme, qui ouvre les salons de test), à la
 *  place des questions qui ne donnaient que ces rôles ; les autres restent
 *  telles quelles. Le rôle que donnait chaque réponse d'une question
 *  obligatoire (« Member ») reste donné à tous : la question des pings est
 *  alors obligatoire, avec « Nothing for now ». Les catégories publiques
 *  (sauf celle des tests, ouverte par les réponses des testeurs) rejoignent
 *  les salons par défaut : hors de l'onboarding, un nouveau membre ne les
 *  voit pas. `onboarding` : celui de Discord (GET) ; `newId` : identifiant
 *  d'une nouvelle question. */
export function onboardingPlan({ onboarding, plan, newId = snowflake }) {
  const role = (key) => plan.roles.find((r) => r.key === key)?.id || null
  const pingRoles = [role('releases'), role('polls')].filter(Boolean)
  const testRoles = [role('tester'), role('testerTv'), role('testerAndroid')].filter(Boolean)
  // Plateformes et langues : une question chacune (plusieurs réponses).
  const appSpecs = SERVER_ROLES.filter((r) => r.group === 'apps' && role(r.key))
  const langSpecs = SERVER_ROLES.filter((r) => r.group === 'langs' && role(r.key))
  const appRoles = appSpecs.map((r) => role(r.key))
  const langRoles = langSpecs.map((r) => role(r.key))
  const managed = [...pingRoles, ...testRoles, ...appRoles, ...langRoles]
  const prompts = Array.isArray(onboarding?.prompts) ? onboarding.prompts : []
  const rolesOf = (o) => o.role_ids || []
  const gives = (p, ids) => (p.options || []).some((o) => rolesOf(o).some((r) => ids.includes(r)))
  // Rôles que donne chaque réponse d'une question obligatoire (« Member »).
  const base = []
  for (const p of prompts) {
    if (!p.required || !p.options?.length) continue
    for (const r of rolesOf(p.options[0])) {
      if (!managed.includes(r) && !base.includes(r) && p.options.every((o) => rolesOf(o).includes(r))) base.push(r)
    }
  }
  // Remplacées : les questions qui ne donnent que ces rôles (et ceux de
  // tous) ; une question qui en mêle d'autres reste telle quelle.
  const replaced = prompts.filter((p) => gives(p, managed)
    && (p.options || []).every((o) => rolesOf(o).every((r) => managed.includes(r) || base.includes(r))))
  const pingsFrom = replaced.find((p) => gives(p, pingRoles)) || null
  const testsFrom = replaced.find((p) => p !== pingsFrom && gives(p, testRoles)) || null
  const appsFrom = replaced.find((p) => p !== pingsFrom && p !== testsFrom && gives(p, appRoles)) || null
  const langsFrom = replaced.find((p) => ![pingsFrom, testsFrom, appsFrom].includes(p) && gives(p, langRoles)) || null
  const testing = (plan.categories.find((c) => c.key === 'testing')?.channels || [])
    .filter((c) => c.id && c.spec.type !== 2).map((c) => c.id)
  // Même réponse qu'avant (même rôle, dans la question reprise) : son id
  // reste, et avec lui le choix des membres qui l'avaient prise.
  const answer = (from, primary, title, description, emoji, role_ids, channel_ids = []) => {
    const same = (from?.options || []).find((o) => {
      const own = rolesOf(o).filter((r) => !base.includes(r))
      return primary ? own.includes(primary) : own.length === 0
    })
    return { ...(same?.id ? { id: same.id } : {}), title, description, emoji_name: emoji, role_ids, channel_ids }
  }
  const pings = [
    role('releases') && answer(pingsFrom, role('releases'), 'Every new version', 'All updates: apps, website, extension — or pick just your apps next', '📣', [role('releases'), ...base]),
    role('polls') && answer(pingsFrom, role('polls'), 'Polls', 'When there’s a new poll to vote in', '📊', [role('polls'), ...base]),
  ].filter(Boolean)
  if (pings.length && base.length) pings.push(answer(pingsFrom, null, 'Nothing for now', 'Change it anytime in Channels & Roles', '🔕', [...base]))
  const tests = [
    role('tester') && answer(testsFrom, role('tester'), 'iPhone & iPad', 'TU Test: the newest features first, next to the normal app', '📱', [role('tester')], testing),
    role('testerTv') && answer(testsFrom, role('testerTv'), 'Apple TV', 'Test builds of the Apple TV app', '📺', [role('testerTv')], testing),
    role('testerAndroid') && answer(testsFrom, role('testerAndroid'), 'Android', 'Test builds for phones, tablets and Android TV', '🤖', [role('testerAndroid')], testing),
  ].filter(Boolean)
  const apps = appSpecs.map((r) => answer(appsFrom, role(r.key), r.name, r.onboarding, r.emoji, [role(r.key)]))
  const langs = langSpecs.map((r) => answer(langsFrom, role(r.key), r.name, null, r.emoji, [role(r.key)]))
  const fromOf = new Map()
  const question = (from, title, required, options) => {
    const q = { id: from?.id || newId(), title, single_select: false, required, in_onboarding: true, type: 0, options }
    fromOf.set(q, from)
    return q
  }
  const made = [
    ...(pings.length ? [question(pingsFrom, 'What should we ping you for?', base.length > 0, pings)] : []),
    ...(apps.length ? [question(appsFrom, 'Which TwitchUnblock apps do you use?', false, apps)] : []),
    ...(langs.length ? [question(langsFrom, 'Which languages do you speak?', false, langs)] : []),
    ...(tests.length ? [question(testsFrom, 'Want to try test builds before everyone else?', false, tests)] : []),
  ]
  const kept = prompts.filter((p) => !replaced.includes(p))
  // Rôles de tous (« Member ») : portés par une question obligatoire. Sans
  // rôle de pings (onboarding lancé avant /server-setup), la question qui
  // les donnait pouvait être remplacée sans qu'aucune ne les reprenne : plus
  // de Member pour les nouveaux, et l'aperçu disait le contraire. La
  // première question faite les porte alors (obligatoire, avec « Nothing
  // for now »), sauf si une question gardée les donne déjà.
  const keptGivesBase = kept.some((p) => p.required && p.options?.length && base.every((r) => p.options.every((o) => rolesOf(o).includes(r))))
  let baseCarrier = base.length ? made.find((q) => q.required) ?? null : null
  if (base.length && !baseCarrier && !keptGivesBase && made.length) {
    baseCarrier = made[0]
    baseCarrier.required = true
    for (const o of baseCarrier.options) o.role_ids = [...new Set([...o.role_ids, ...base])]
    baseCarrier.options.push(answer(fromOf.get(baseCarrier), null, 'Nothing for now', 'Change it anytime in Channels & Roles', '🔕', [...base]))
  }
  const defaults = [...(onboarding?.default_channel_ids || [])]
  const added = []
  for (const cat of plan.categories) {
    if (!cat.id || cat.access === 'staff' || cat.key === 'testing' || defaults.includes(cat.id)) continue
    defaults.push(cat.id)
    added.push(cat.id)
  }
  const next = [...made, ...kept.map(putPrompt)]
  // Rien à changer : mêmes questions (titres, réponses, rôles, salons), dans
  // le même ordre, et mêmes salons par défaut.
  const shape = (list) => JSON.stringify(list.map((p) => [p.title, Boolean(p.required), Boolean(p.single_select), p.in_onboarding !== false,
    (p.options || []).map((o) => [o.title, o.description || '', onboardingEmoji(o), [...rolesOf(o)].sort(), [...(o.channel_ids || [])].sort()])]))
  return {
    prompts: next, defaults, added, base, made, kept, replaced, baseCarrier: baseCarrier?.title ?? null,
    missing: ['releases', 'polls', 'tester', 'testerTv', 'testerAndroid'].filter((k) => !role(k)),
    missingGroups: [...(appSpecs.length ? [] : ['apps']), ...(langSpecs.length ? [] : ['langs'])],
    unchanged: !added.length && shape(prompts) === shape(next),
  }
}

/** Lignes de l'aperçu (et du compte rendu) de /onboarding. */
export function onboardingPlanLines(o) {
  const out = []
  const targets = (a) => [...a.role_ids.map((r) => `<@&${r}>`), ...a.channel_ids.map((c) => `<#${c}>`)].join(' ')
  if (o.replaced.length) out.push(`**Replaced:** ${o.replaced.map((p) => `“${p.title}”`).join(' · ')}`)
  for (const [n, q] of o.made.entries()) {
    out.push('', `**${n + 1}. ${q.title}** (${q.required ? 'required' : 'optional'}, several answers)`)
    for (const a of q.options) out.push(`${a.emoji_name} **${a.title}**${a.description ? ` — ${a.description}` : ''} → ${targets(a)}`)
  }
  if (o.kept.length) out.push('', `**Kept as they are:** ${o.kept.map((p) => `“${p.title}”`).join(' · ')}`)
  out.push('', `**Default channels:** ${o.defaults.map((c) => `<#${c}>`).join(' ') || 'none'}`)
  if (o.added.length) out.push(`+ ${o.added.map((c) => `<#${c}>`).join(' ')}: new members didn’t see ${o.added.length > 1 ? 'these categories' : 'this category'} (not in the onboarding).`)
  if (o.base.length) {
    const roles = o.base.map((r) => `<@&${r}>`).join(' ')
    out.push(o.baseCarrier ? `Everyone still gets ${roles} (“${o.baseCarrier}” is required).` : `Everyone still gets ${roles} (from a kept required question).`)
  }
  const names = { releases: 'release pings', polls: 'polls', tester: 'iPhone testers', testerTv: 'Apple TV testers', testerAndroid: 'Android testers' }
  if (o.missing.length) out.push('', `No role for: ${o.missing.map((k) => names[k]).join(', ')} — \`/setup\` picks one (role:); \`/server-setup apply:True\` creates the others, not the polls one.`)
  if (o.missingGroups?.length) out.push('', `No roles yet for the ${o.missingGroups.map((g) => (g === 'apps' ? 'apps' : 'languages')).join(' and ')} question: \`/roles-setup apply:True\` creates them.`)
  return out
}

// ── Assistant : la doc en passages, les questions reconnues ─────────────────
/** Texte trop long coupé en morceaux d'au plus `max` caractères, aux fins de
 *  phrases (au dernier espace pour une phrase plus longue que `max`). */
function splitAtSentences(text, max) {
  if (text.length <= max) return [text]
  const parts = []
  let cur = ''
  const add = (s) => {
    if (!cur) cur = s
    else if (cur.length + 1 + s.length <= max) cur = `${cur} ${s}`
    else { parts.push(cur); cur = s }
  }
  for (let s of text.split(/(?<=[.!?;])\s+|\n+/)) {
    s = s.trim()
    while (s.length > max) {
      const sp = s.lastIndexOf(' ', max)
      const cut = sp > max / 2 ? sp : max
      add(s.slice(0, cut).trim())
      s = s.slice(cut).trim()
    }
    if (s) add(s)
  }
  if (cur) parts.push(cur)
  return parts
}

/** Markdown → passages d'au plus `max` caractères, chacun avec le chemin de
 *  ses titres sous celui du fichier (« Features › Chat » ; un <summary> sert
 *  de titre). Une section
 *  dont le titre (sans emoji) correspond à l'un des `skip` est laissée de
 *  côté, ses sous-sections comprises. Les blocs (paragraphe, puce et ses
 *  lignes, bloc de code) d'une même section sont regroupés jusqu'à `max`. */
export function docPassages(markdown, { skip = [], max = 1100 } = {}) {
  const out = []
  const path = []      // titres en cours : { level, title }
  let skipping = 0     // niveau du titre laissé de côté (0 : aucun)
  let blocks = []
  let block = []
  let fence = false
  const tidy = (s) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<[^>]+>/g, '')
    .replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim()
  const endBlock = () => {
    const t = tidy(block.join('\n'))
    if (t) blocks.push(t)
    block = []
  }
  const endSection = () => {
    endBlock()
    // Sans le titre du fichier (# …) : le même pour tous ses passages.
    const where = path.filter((p) => p.level > 1).map((p) => p.title).filter(Boolean).join(' › ')
    let cur = ''
    const push = () => { if (cur) out.push({ path: where, text: cur }); cur = '' }
    for (const b of blocks) {
      for (const piece of splitAtSentences(b, max)) {
        if (cur && cur.length + 1 + piece.length > max) push()
        cur = cur ? `${cur}\n${piece}` : piece
      }
    }
    push()
    blocks = []
  }
  for (const raw of String(markdown || '').split(/\r?\n/)) {
    const line = raw.trimEnd()
    if (/^\s*(```|~~~)/.test(line)) {
      if (!skipping) block.push(line)
      fence = !fence
      if (!fence) endBlock()
      continue
    }
    if (fence) { if (!skipping) block.push(line); continue }
    const md = /^(#{1,4})\s+(.+)$/.exec(line)
    const sum = md ? null : /<summary>(.*?)<\/summary>/i.exec(line)
    if (md || sum) {
      const level = md ? md[1].length : 5
      const title = tidy(md ? md[2] : sum[1]).replace(/^[^\p{L}\p{N}]+/u, '').trim()
      endSection()
      while (path.length && path[path.length - 1].level >= level) path.pop()
      if (skipping && level <= skipping) skipping = 0
      if (!skipping && skip.some((re) => re.test(title))) skipping = level
      path.push({ level, title })
      continue
    }
    if (skipping) continue
    // Nouveau bloc : ligne vide, ou puce / numéro en début de ligne.
    if (!line.trim()) { endBlock(); continue }
    if (/^([*+-]|\d+[.)])\s/.test(line)) endBlock()
    block.push(line.trim())
  }
  endSection()
  return out
}

// Questions et demandes d'aide, dans les langues du serveur (anglais,
// français, espagnol, portugais, allemand, italien, russe) : un « ? », un
// mot interrogatif en tête, ou un mot de problème. Le modèle trie ensuite
// (NONE : pas une question sur l'app).
const wordsRe = (list, start = false) =>
  new RegExp(`${start ? '^' : '(?<![\\p{L}\\p{N}_])'}(?:${list})(?![\\p{L}\\p{N}_])`, 'iu')
const ASK_START = wordsRe([
  'how', 'what', 'why', 'where', 'when', 'which', 'who', 'can', 'could', 'is', 'are', 'does', 'do', 'did', 'should', 'would', 'will',
  'has', 'have', 'any ?one', 'anybody', 'comment', 'pourquoi', 'quand', 'où', 'ou est', 'quel(?:le)?s?', 'qu[e\'’]', 'est[- ]ce',
  'c\'?est quoi', 'y a', 'peut', 'puis', 'faut', 'cómo', 'como', 'qué', 'que', 'por ?qu[eé]', 'dónde', 'onde', 'cu[aá]ndo', 'quando',
  'cu[aá]l', 'qual', 'hay', 'tem', 'wie', 'was', 'warum', 'wo', 'wann', 'welche[rs]?', 'gibt', 'kann', 'perch[eé]', 'dove', 'cosa',
  'chi', 'как', 'почему', 'где', 'когда', 'что', 'можно', 'есть',
].join('|'), true)
const ASK_WORDS = wordsRe([
  'help', 'issues?', 'problems?', 'bugs?', 'errors?', 'crash(?:es|ed|ing)?', 'freez(?:e|es|ing)', 'frozen', 'stuck', 'black screen',
  'buffer(?:ing)?', 'lag(?:s|gy|ging)?', 'not (?:working|loading|playing)', 'does ?n[o\'’]?t (?:work|load|play)', 'won[\'’]?t', 'can[\'’]?t',
  'cannot', 'unable', 'install(?:ed|ing)?', 'download(?:ed|ing)?', 'sideload(?:ed|ing)?', 'update', 'ads', 'log ?in', 'sign ?in',
  'aide', 'probl[eè]mes?', 'marche (?:pas|plus)', 'fonctionne (?:pas|plus)', 'bloqu[eé]e?', 'plante', 'écran noir', 'pubs?',
  'installer', 't[eé]l[eé]charger', 'mise à jour', 'connexion', 'ayuda', 'problemas?', 'no funciona', 'anuncios', 'instalar',
  'descargar', 'hilfe', 'funktioniert nicht', 'werbung', 'aiuto', 'non funziona', 'pubblicit[aà]', 'помогите', 'не работает', 'реклама',
].join('|'))
export function askLike(text) {
  const t = String(text || '').trim()
  return t.includes('?') || ASK_START.test(t) || ASK_WORDS.test(t)
}

export function startDiscordBridge({
  token, secret, worker, admins = [],
  api = 'https://discord.com/api/v10',
  gateway = 'wss://gateway.discord.gg/?v=10&encoding=json',
  github = 'https://api.github.com',
  // Fichiers des dépôts (la doc lue par l'assistant).
  rawBase = 'https://raw.githubusercontent.com',
  // Assistant : passage le plus proche moins proche que ça (cosinus) → pas
  // de réponse, sauf mention. Mesuré avec bge-m3 sur la vraie doc (06/12) :
  // questions sur l'app 0,54 à 0,68 ; hors sujet 0,46 au plus. Le « NONE »
  // du modèle reste le vrai tri ; ce seuil épargne surtout son quota.
  aiMinScore = 0.47,
  site = 'https://twitchunblock-web.pages.dev',
  repos = { ios: 'TwitchUnblock/TwitchUnblock', web: 'TwitchUnblock/TwitchUnblock-Web', android: 'TwitchUnblock/TwitchUnblock-Android' },
  fallbacks = ['https://test2-fallback.vxcraftmanpetit.workers.dev'],
  testSource = 'https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock/test-17d298/apps-test.json',
  summaryTz = 'Europe/Paris',
  summaryHour = 9,
  // Commit et branche de l'image du relais (GIT_SHA, GIT_BRANCH) ; quotas de
  // Cloudflare : { token, account } (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID).
  version = '',
  branch = '',
  cloudflare = {},
  cloudflareApi = 'https://api.cloudflare.com/client/v4/graphql',
  timers = true,
  // Arrivées regroupées pendant ce temps en un message de bienvenue (ms).
  welcomeDelay = 5000,
  // Connexion à la passerelle toujours pas prête après ce temps : refaite (ms).
  helloTimeout = 90_000,
  // Salon des nouveautés : écart entre deux annonces, et entre deux cartes de
  // l'historique (ms) — 5 messages par 5 s et par salon chez Discord.
  shippedGap = 1500,
  shippedPace = 5000,
  log = console,
}) {
  if (!token || !secret || !worker) {
    log.warn('Discord bridge off: DISCORD_BOT_TOKEN, FEEDBACK_BOT_SECRET and FEEDBACK_WORKER are needed')
    return null
  }
  try { new Intl.DateTimeFormat('en', { timeZone: summaryTz }) } catch {
    log.warn(`Discord bridge: SUMMARY_TZ “${summaryTz}” isn’t a time zone — Europe/Paris used instead`)
    summaryTz = 'Europe/Paris'
  }
  if (!Number.isInteger(summaryHour) || summaryHour < 0 || summaryHour > 23) {
    log.warn('Discord bridge: SUMMARY_HOUR must be between 0 and 23 — 9 used instead')
    summaryHour = 9
  }
  worker = worker.replace(/\/+$/, '')
  api = api.replace(/\/+$/, '')
  site = site.replace(/\/+$/, '')
  rawBase = rawBase.replace(/\/+$/, '')
  const extraAdmins = new Set(admins)
  const st = {
    forum: null, forumType: null, guild: null, owner: null, me: null, app: null, labels: {},
    settings: {},          // salons choisis avec /setup
    suggestionTag: null,   // étiquette « Suggestion » du forum (posts de /suggest)
    tagOf: new Map(),      // état → étiquette
    stateOf: new Map(),    // étiquette → état
    threads: new Map(),    // post du forum → étiquettes posées
    parents: new Map(),    // salon → parent (null : pas un post du forum)
    states: new Map(),     // post → { value: état du retour | null, at }
    expected: new Map(),   // post → étiquettes que le bot vient de poser
    quickDone: new Set(),  // posts qui ont leurs réponses rapides
    fixAsked: new Set(),   // posts où l'on a demandé où sort le correctif
    dmWarned: new Set(),
    alerts: null,          // pannes en cours (watchHealth), copie dans le Worker
    shots: new Map(),      // personne → capture de /bug ou /idea, le temps du formulaire
    dmHints: new Map(),    // personne → dernier renvoi vers les boutons (MP tapé)
    summaryDay: null,
  }
  let ws = null
  let seq = null
  let session = null
  let beatTimer = null
  let firstBeat = null
  let acked = true
  let retries = 0
  let stopped = false
  let backfilling = false
  let intents = INTENTS   // demandées à l'identification de la session en cours
  const intervals = []
  // Passerelle : état pour /health du relais (sa HEALTHCHECK) et /status.
  // waiting (réglages du Worker), connecting, ready, stopped (refus définitif).
  const gw = { state: 'waiting', since: Date.now(), readyAt: 0, lastAck: 0, interval: 0 }
  const gwState = (s) => { if (gw.state !== s) Object.assign(gw, { state: s, since: Date.now() }) }

  // ── API de Discord, du Worker, de GitHub ────────────────────────────────
  /** `files` ({ bytes, type, name }) : envoyés en multipart (payload_json +
   *  files[n]), formulaire refait à chaque essai ; fetch pose lui-même le
   *  Content-Type avec sa frontière. */
  async function rest(method, path, body, files = []) {
    for (let attempt = 0; ; attempt++) {
      let payload = body ? JSON.stringify(body) : undefined
      if (files.length) {
        payload = new FormData()
        payload.append('payload_json', JSON.stringify({ ...body, attachments: files.map((f, n) => ({ id: n, filename: f.name })) }))
        files.forEach((f, n) => payload.append(`files[${n}]`, new Blob([f.bytes], { type: f.type }), f.name))
      }
      const r = await fetch(`${api}${path}`, {
        method,
        headers: {
          Authorization: `Bot ${token}`,
          'User-Agent': 'DiscordBot (https://github.com/TwitchUnblock/TwitchUnblock-Web, 1)',
          ...(body && !files.length ? { 'Content-Type': 'application/json' } : {}),
        },
        body: payload,
        signal: AbortSignal.timeout(files.length ? 30_000 : 15_000),
      })
      if (r.status === 429 && attempt < 3) {
        const j = await r.json().catch(() => ({}))
        await sleep(Math.min(10, Number(j.retry_after) || 1) * 1000)
        continue
      }
      const text = await r.text().catch(() => '')
      if (!r.ok) {
        let code = 0
        try { code = JSON.parse(text).code || 0 } catch {}
        const e = new Error(`${method} ${path.split('?')[0]} → ${r.status}${code ? ` (${code})` : ''}`)
        e.code = code
        e.status = r.status
        // Détail de Discord (le champ refusé…), pour le dire quand il aide.
        e.body = text.slice(0, 500)
        throw e
      }
      try { return text ? JSON.parse(text) : null } catch { return null }
    }
  }

  async function call(body) {
    const r = await fetch(`${worker}/api/feedback/discord`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      const e = new Error(data.error || `HTTP ${r.status}`)
      e.status = r.status
      e.data = data   // `reason`, `retryAt`… des actions récentes
      throw e
    }
    return data
  }
  const kvGet = async (key) => (await call({ action: 'get', key })).value
  const kvSet = (key, value, ttl) => call({ action: 'set', key, value, ...(ttl ? { ttl } : {}) })

  async function fetchText(url) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'TwitchUnblock-relay' }, signal: AbortSignal.timeout(15_000) })
      return r.ok ? await r.text() : null
    } catch { return null }
  }
  async function gh(path) {
    const text = await fetchText(`${github}${path}`)
    try { return text ? JSON.parse(text) : null } catch { return null }
  }

  const react = (channel, message, emoji) => rest('PUT',
    `/channels/${channel}/messages/${message}/reactions/${encodeURIComponent(emoji)}/@me`)
    .catch((e) => log.warn(`Discord bridge: reaction failed (${e.message})`))
  const say = (channel, content, extra = {}) => rest('POST', `/channels/${channel}/messages`,
    { content: content.slice(0, 1900), allowed_mentions: { parse: [] }, ...extra }).catch(() => null)
  const isAdmin = (id) => Boolean(id) && (id === st.owner || extraAdmins.has(id))
  const label = (s) => st.labels[s] || LABELS[s] || s
  /** Auteur d'une action du développeur, pour le journal d'audit du Worker
   *  (un Worker d'avant l'ignore). */
  const byOf = (u) => (u?.id ? { id: u.id, name: u.global_name || u.username || '' } : null)

  /** Texte en messages de 1900 caractères au plus, coupés aux lignes ;
   *  `components` sur le dernier. */
  async function sendChunks(channel, text, { components, allowed_mentions = { parse: [] } } = {}) {
    const parts = chunks(text)
    let last = null
    for (let n = 0; n < parts.length; n++) {
      last = await rest('POST', `/channels/${channel}/messages`, {
        content: parts[n], allowed_mentions, ...(n === parts.length - 1 && components ? { components } : {}),
      })
    }
    return last
  }

  // ── Retours, posts et étiquettes ────────────────────────────────────────
  /** Retour lié au post (état, correctif, Discord…), ou null. `wait` : post
   *  tout juste créé, le Worker range le lien juste après — on réessaie. */
  async function stateOf(thread, { wait = false, fresh = false } = {}) {
    const known = st.states.get(thread)
    if (!fresh && known && (known.value || Date.now() - known.at < 60_000)) return known.value
    for (const delay of wait ? [0, 1500, 4000, 10_000] : [0]) {
      if (delay) await sleep(delay)
      try {
        const s = await call({ action: 'state', thread })
        st.states.set(thread, { value: s, at: Date.now() })
        return s
      } catch (e) {
        if (e.status !== 404) {
          log.warn(`Discord bridge: state of post ${thread} unreadable (${e.message})`)
          return known?.value ?? null
        }
      }
    }
    st.states.set(thread, { value: null, at: Date.now() })
    return null
  }
  const remember = (thread, s) => st.states.set(thread, { value: s, at: Date.now() })
  const forget = (thread) => { st.threads.delete(thread); st.states.delete(thread); st.parents.delete(thread) }

  function readTags(channel) {
    st.tagOf.clear()
    st.stateOf.clear()
    st.suggestionTag = null
    for (const t of channel?.available_tags || []) {
      if (!st.suggestionTag && ['suggestion', 'suggestions'].includes(normName(t.name))) { st.suggestionTag = t.id; continue }
      const s = statusOfName(t.name)
      if (s && !st.tagOf.has(s)) {
        st.tagOf.set(s, t.id)
        st.stateOf.set(t.id, s)
      }
    }
  }

  /** Étiquettes d'état : créées s'il en manque, renommées en anglais
   *  (même identifiant : les posts gardent les leurs). Celle des suggestions
   *  (« Suggestion ») aussi, s'il reste de la place. Droit « Gérer les
   *  salons » ; sinon, à faire à la main avec ces noms. */
  async function ensureTags(channel) {
    if (!channel) return
    readTags(channel)
    const tags = channel.available_tags || []
    const missing = STATUSES.filter((s) => !st.tagOf.has(s))
    const renamed = new Map([...st.tagOf].filter(([s, id]) => tags.find((t) => t.id === id)?.name !== label(s)).map(([s, id]) => [id, label(s)]))
    const suggestion = !st.suggestionTag && tags.length + missing.length < 20 ? ['Suggestion'] : []
    if (!missing.length && !renamed.size && !suggestion.length) return
    if (tags.length + missing.length > 20) {
      log.warn(`Discord bridge: no room left for the tags ${missing.map(label).join(', ')} (20 per forum)`)
      return
    }
    try {
      const updated = await rest('PATCH', `/channels/${channel.id}`, {
        available_tags: [
          ...tags.map((t) => ({ id: t.id, name: renamed.get(t.id) || t.name, moderated: t.moderated, emoji_id: t.emoji_id, emoji_name: t.emoji_name })),
          ...[...missing.map(label), ...suggestion].map((name) => ({ name, moderated: true })),
        ],
      })
      readTags(updated || channel)
      if (missing.length || suggestion.length) log.log(`Discord bridge: tags created (${[...missing.map(label), ...suggestion].join(', ')})`)
      if (renamed.size) log.log(`Discord bridge: tags renamed (${[...renamed.values()].join(', ')})`)
    } catch (e) {
      log.warn(`Discord bridge: create or rename the tags by hand (${[...STATUSES.map(label), 'Suggestion'].join(', ')}) — ${e.message}`)
    }
  }

  /** Post du forum ? Son parent, d'après ce qu'on a vu ou demandé à Discord. */
  async function parentOf(channel) {
    if (st.threads.has(channel)) return st.forum
    if (st.parents.has(channel)) return st.parents.get(channel)
    try {
      const c = await rest('GET', `/channels/${channel}`)
      st.parents.set(channel, c?.parent_id || null)
      if (c?.parent_id === st.forum) st.threads.set(channel, c.applied_tags || [])
      return c?.parent_id || null
    } catch {
      return null
    }
  }

  /** Étiquettes du post accordées à l'état du retour : celle de l'état, les
   *  autres étiquettes (hors états) gardées. */
  async function syncTags(thread, status) {
    const tag = st.tagOf.get(status)
    const cur = st.threads.get(thread)
    if (!tag || !cur) return
    let next = [...cur.filter((t) => !st.stateOf.has(t)), tag]
    if (next.length > MAX_TAGS) next = next.slice(-MAX_TAGS)
    if (next.length === cur.length && next.every((t) => cur.includes(t))) return
    st.expected.set(thread, next)
    try {
      try {
        await rest('PATCH', `/channels/${thread}`, { applied_tags: next })
      } catch (e) {
        // Post archivé (inactif) : rouvert le temps de changer l'étiquette.
        if (e.code !== 50083) throw e
        await rest('PATCH', `/channels/${thread}`, { archived: false, applied_tags: next })
      }
      st.threads.set(thread, next)
    } catch (e) {
      st.expected.delete(thread)
      log.warn(`Discord bridge: tag of post ${thread} not set (${e.message})`)
    }
  }

  /** Images jointes (JPEG, PNG, WebP), en base64 pour le Worker. Trop
   *  lourde : la version réduite du CDN de Discord (1280 px au plus, WebP).
   *  `reduce` (captures des personnes) : la version réduite d'abord, moins
   *  lourde à ranger, l'original en repli. */
  async function photosOf(list, { reduce = false } = {}) {
    const ok = []
    let skipped = Math.max(0, list.length - MAX_PHOTOS)
    for (const a of list.slice(0, MAX_PHOTOS)) {
      if (!/^image\/(jpeg|png|webp)/.test(a.content_type || '')) { skipped++; continue }
      let small = null
      if (a.proxy_url && a.width && a.height) {
        const scale = Math.min(1, 1280 / Math.max(a.width, a.height))
        const u = new URL(a.proxy_url)
        u.searchParams.set('width', String(Math.round(a.width * scale)))
        u.searchParams.set('height', String(Math.round(a.height * scale)))
        u.searchParams.set('format', 'webp')
        small = u.href
      }
      const fits = (b64) => Boolean(b64) && b64.length <= MAX_PHOTO_B64
      // L'original, seulement s'il peut tenir (taille annoncée par Discord).
      const original = () => (Number(a.size) > MAX_PHOTO_BYTES ? null : fetchB64(a.url))
      let b64 = reduce && small ? await fetchB64(small) : null
      if (!fits(b64)) b64 = await original()
      if (!fits(b64) && small && !reduce) b64 = await fetchB64(small)
      if (fits(b64)) ok.push(b64)
      else skipped++
    }
    return { ok, skipped }
  }
  const skippedNote = (n) => (n ? ` (${plural(n, 'file')} not sent: too big, or not a ${PHOTO_TYPES} image — ${MAX_PHOTOS} at most.)` : '')
  /** Captures envoyées au Worker mais pas rangées (Worker pas encore à
   *  jour : il ignore les photos) : la personne le sait. */
  const unsavedNote = (sent, r) => (sent && (Number(r?.photos) || 0) < sent ? ' ⚠️ The screenshot(s) couldn’t be saved — please send them again later.' : '')

  /** Fichier en base64, ou null au-delà de MAX_PHOTO_BYTES : lu par
   *  morceaux, le téléchargement s'arrête dès qu'il dépasse. Chargé en entier
   *  avant d'être refusé, un faux « .png » de plusieurs centaines de Mo
   *  (n'importe quel membre, /bug) pouvait faire tomber le processus, qui
   *  porte aussi le relais vidéo et ntfy. */
  async function fetchB64(url) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20_000) })
      if (!r.ok || Number(r.headers.get('content-length')) > MAX_PHOTO_BYTES) {
        await r.body?.cancel().catch(() => {})
        return null
      }
      const parts = []
      let size = 0
      for await (const chunk of r.body || []) {
        size += chunk.length
        if (size > MAX_PHOTO_BYTES) return null   // sortir de la boucle annule le téléchargement
        parts.push(chunk)
      }
      return Buffer.concat(parts).toString('base64')
    } catch {
      return null
    }
  }

  // ── Messages privés (retours envoyés depuis Discord) ────────────────────
  const dmChannels = new Map()
  /** `key` : boutons pour répondre, en texte (« Reply », le formulaire le
   *  plus simple, lu par tous les clients) ou en captures. Long texte : en
   *  plusieurs messages (photos sur le premier, boutons sur le dernier). */
  /** `from` : premier morceau à envoyer (reprise après un échec en cours de
   *  route). Un échec porte `sent`, le nombre de morceaux déjà partis. */
  async function sendDm(userId, content, key, files = [], from = 0) {
    let ch = dmChannels.get(userId)
    if (!ch) {
      ch = (await rest('POST', '/users/@me/channels', { recipient_id: userId }))?.id
      if (!ch) throw new Error('no DM channel')
      dmChannels.set(userId, ch)
    }
    const parts = chunks(content)
    for (let n = from; n < parts.length; n++) {
      try {
        await rest('POST', `/channels/${ch}/messages`, {
          content: parts[n], allowed_mentions: { parse: [] },
          ...(key && n === parts.length - 1 ? { components: [row(button('Reply', `ur:${key}`, 1), button('Send screenshots', `us:${key}`))] } : {}),
        }, n === 0 ? files : [])
      } catch (e) {
        if (e && typeof e === 'object') e.sent = n
        throw e
      }
    }
  }

  /** Réponses du développeur pas encore envoyées à qui a écrit depuis
   *  Discord : en message privé, une par une, dans l'ordre, images jointes
   *  (lues une par une au Worker). Discord refuse les fichiers : le texte
   *  part seul, et le post le dit. */
  const dmQueue = new Map()
  function deliverDm(thread) {
    const run = (dmQueue.get(thread) || Promise.resolve()).then(async () => {
      // `peek` : le Worker ne note rien ; ce qui part vraiment est noté
      // après coup (delivered). Noté d'avance, un envoi raté était perdu.
      const r = await call({ action: 'deliver', thread, pics: true, peek: true })
      if (!r?.du || !r.items?.length) return
      for (const it of r.items) {
        const files = []
        for (const n of it.pics || []) {
          const p = await call({ action: 'photo', thread, n }).catch(() => null)
          if (p?.b64) files.push({ bytes: Buffer.from(p.b64, 'base64'), type: p.type, name: `picture${files.length + 1}.${EXT[p.type] || 'jpg'}` })
        }
        const ph = it.ph || 0
        const withLost = (text, k) => (k > 0 ? `${text}\n(📷 ${plural(k, 'picture')} couldn’t be sent here)` : text)
        const text = it.m || ph
          ? `💬 **The developer replied** about your report “${r.excerpt}”:${it.m ? `\n${it.m}` : ''}`
          : `📌 Your report “${r.excerpt}” is now **${it.label}**.`
        try {
          try {
            await sendDm(r.du, withLost(text, ph - files.length), r.key, files)
          } catch (e) {
            // MP fermés : rien ne passera. Autre refus avec des fichiers
            // (trop lourds, délai…) : le texte seul.
            if (!files.length || e.code === 50007) throw e
            if (e.sent > 0) {
              // Premier morceau parti, images comprises : la suite seulement —
              // tout renvoyer doublait le texte, et l'avis des images était faux.
              await sendDm(r.du, withLost(text, ph - files.length), r.key, [], e.sent)
            } else {
              await sendDm(r.du, withLost(text, ph), r.key)
              await say(thread, `⚠️ The picture(s) couldn’t be sent to the user in a direct message (${e.message}) — the text went through.`)
            }
          }
        } catch (e) {
          if (e.code !== 50007) log.warn(`Discord bridge: DM to the user of post ${thread} not sent (${e.message})`)
          if (!st.dmWarned.has(thread)) {
            st.dmWarned.add(thread)
            // La vraie raison : ce n'est pas toujours des MP fermés. Le reste
            // repartira à la prochaine réponse (rien n'a été noté comme livré).
            await say(thread, `⚠️ I couldn’t send this to the user in a direct message (${e.code === 50007 ? 'their DMs are closed' : e.message}). It will be tried again with the next reply.`)
          }
          break
        }
        if (Number.isInteger(it.i)) await call({ action: 'delivered', thread, upTo: it.i }).catch(() => {})
      }
    }).catch((e) => log.warn(`Discord bridge: DM delivery failed (${e.message})`))
    dmQueue.set(thread, run)
    return run
  }

  // ── Après une réponse ou un état du développeur ─────────────────────────
  /** Nouveau retour : réponses rapides, et le propriétaire du serveur
   *  mentionné (notification Discord) avec son genre (`kind` : titre de
   *  l'encadré du webhook, « 💡 Idea », « 🐞 Bug »…) — une fois toutes les
   *  10 min au plus : une rafale de retours le faisait sonner à chacun. */
  let lastPing = 0
  async function postQuickReplies(thread, kind = '') {
    if (st.quickDone.has(thread)) return
    st.quickDone.add(thread)
    const prevPing = lastPing
    const mention = Boolean(st.owner) && Date.now() - lastPing >= 10 * 60_000
    if (mention) lastPing = Date.now()
    const ping = mention ? `🔔 <@${st.owner}> New report${kind ? `: ${kind}` : ''}\n` : ''
    const posted = await say(thread, `${ping}⚡ **Quick replies** — sent to the user as your reply:`, {
      ...(mention ? { allowed_mentions: { parse: [], users: [st.owner] } } : {}),
      components: [
        row(...QUICK.slice(0, 3).map((q, n) => button(q.label, `qr:${n}`))),
        row(...QUICK.slice(3).map((q, n) => button(q.label, `qr:${n + 3}`))),
      ],
    })
    // Envoi raté (Discord refuse, réseau) : rien de retenu — les boutons
    // seront reposés à la prochaine occasion, et la mention du propriétaire
    // n'est pas comptée (elle bloquait les suivantes 10 min).
    if (!posted) {
      st.quickDone.delete(thread)
      if (mention) lastPing = prevPing
    }
  }

  async function fixPrompt(thread) {
    if (st.fixAsked.has(thread)) return
    st.fixAsked.add(thread)
    await say(thread, '🚀 **Where will the fix ship?** I’ll tell the user as soon as it’s live.', {
      components: [
        row(button('In the app', 'fx:ios', 1), button('On the website', 'fx:web', 1), button('Both', 'fx:both', 1), button('Don’t tell them', 'fx:none')),
        row(button('Apple TV app', 'fx:tvos', 1), button('Android app', 'fx:android', 1)),
      ],
    })
  }

  /** `card` : la carte publique d'une suggestion suit l'état (sauf quand
   *  ses propres boutons viennent de la refaire). `statusNote` : le Worker
   *  vient de dire dans le post que l'état a changé (/stats, l'app, l'outil
   *  du développeur), même si l'état d'avant est inconnu ici. */
  async function afterTeamUpdate(thread, s, prevStatus, { card = true, statusNote = false } = {}) {
    if (!s) return
    // Passé à In test build ou Done : le salon des nouveautés (un vrai
    // changement seulement — une réponse de la personne dans un vieux
    // retour fait ne l'annonce pas ; un doublon fusionné non plus, c'est
    // l'autre retour qui l'est).
    if (s.status !== prevStatus && (prevStatus || statusNote) && !s.mergedInto) {
      announceReport(thread, s).catch(shippedFailed)
    }
    await syncTags(thread, s.status)
    // État précédent inconnu (bot redémarré, changement fait dans /stats) :
    // la question est posée quand même (une fois) — la personne n'était
    // sinon jamais prévenue.
    if (s.status === 'done' && prevStatus !== 'done' && !s.fix) await fixPrompt(thread)
    if (s.status === 'done' && s.du) award(s.du, s.kind).catch(() => {})
    if (s.discord) await deliverDm(thread)
    if (card && s.suggestion?.card && s.status !== prevStatus) {
      await refreshCard(s.key).catch((e) => log.warn(`Discord bridge: suggestion card not updated (${e.message})`))
    }
    // Doublons fusionnés ici : leur état a suivi (Worker) ; leur étiquette et
    // leurs messages privés aussi.
    for (const dt of s.dupThreads || []) {
      const ds = await stateOf(dt, { fresh: true }).catch(() => null)
      if (!ds) continue
      await syncTags(dt, ds.status)
      if (ds.status === 'done' && ds.du) award(ds.du, ds.kind).catch(() => {})
      if (ds.discord) await deliverDm(dt)
      if (ds.suggestion?.card) await refreshCard(ds.key).catch(() => {})
    }
  }

  /** Retours d'avant le pont : le Worker en publie quelques-uns par appel,
   *  on rappelle jusqu'au bout (au rythme demandé par Discord). Seulement
   *  dans un salon Forum : ailleurs, ils n'auraient pas de post à eux. */
  async function backfill() {
    if (backfilling || st.forumType !== FORUM) return
    backfilling = true
    let total = 0
    try {
      for (let round = 0; round < 500 && !stopped; round++) {
        const r = await call({ action: 'backfill' })
        total += r.done || 0
        if (r.error) { log.warn(`Discord bridge: older reports — ${r.error}`); break }
        if (!r.remaining || (!r.done && !r.retryAfter)) break
        await sleep(r.retryAfter ? Math.ceil(r.retryAfter * 1000) + 500 : 2500)
      }
    } catch (e) {
      log.warn(`Discord bridge: older reports not published (${e.message})`)
    } finally {
      backfilling = false
      if (total) log.log(`Discord bridge: ${total} older report(s) published in the forum`)
    }
  }

  // ── Événements de la passerelle ─────────────────────────────────────────
  async function onGuild(g) {
    st.owner = g.owner_id
    const forum = (g.channels || []).find((c) => c.id === st.forum)
    if (!forum) {
      log.warn(`Discord bridge: channel ${st.forum} of the webhook not found — the bot must be able to see it (channel permissions)`)
      return
    }
    st.forumType = forum.type
    if (forum.type !== FORUM) log.warn('Discord bridge: the webhook isn’t in a Forum channel — reports have no post of their own')
    // Retours, contacts et erreurs récentes (chaînes et vidéos regardées) y
    // sont publiés : le salon doit être privé (README), comme /stats.
    // @everyone sans « Voir le salon » (1 << 10), sinon on prévient.
    const everyone = (forum.permission_overwrites || []).find((o) => o.id === g.id)
    if (!(everyone && BigInt(everyone.deny || 0) & 1024n)) {
      const text = `⚠️ The reports channel <#${forum.id}> looks visible to everyone, but reports, contacts and recent errors (channels watched) are posted there: make it private (@everyone without “View Channel”).`
      log.warn(`Discord bridge: ${text}`)
      await alert(text)
    }
    await ensureTags(forum)
    for (const th of g.threads || []) {
      if (th.parent_id === st.forum) st.threads.set(th.id, th.applied_tags || [])
    }
    log.log(`Discord bridge: following forum “${forum.name}” — ${st.threads.size} open post(s), ${st.tagOf.size}/${STATUSES.length} status tags`)
    // Changements faits pendant que le bot était arrêté : étiquettes remises.
    for (const id of [...st.threads.keys()].slice(0, 50)) {
      const s = await stateOf(id)
      if (s) await syncTags(id, s.status)
    }
    backfill()
  }

  async function onThreadUpdate(d) {
    if (d.parent_id !== st.forum) return
    const wasKnown = st.threads.has(d.id)
    const prev = st.threads.get(d.id) || []
    const tags = d.applied_tags || []
    st.threads.set(d.id, tags)
    const expected = st.expected.get(d.id)
    if (expected) {
      st.expected.delete(d.id)
      if (expected.length === tags.length && expected.every((t) => tags.includes(t))) return   // notre changement
    }
    // Post inconnu (archivé avant un redémarrage du bot) : ses étiquettes ne
    // disent rien d'un changement — toutes passaient pour « ajoutées », et
    // rouvert après un changement d'état depuis /stats, l'ancienne étiquette
    // l'annulait. L'état du Worker fait foi.
    if (!wasKnown) {
      const known = await stateOf(d.id)
      if (known) await syncTags(d.id, known.status)
      return
    }
    const added = tags.filter((t) => st.stateOf.has(t) && !prev.includes(t))
    if (!added.length) return
    const status = st.stateOf.get(added[added.length - 1])
    const known = await stateOf(d.id)
    if (!known) return
    if (known.status === status) return syncTags(d.id, status)
    try {
      // Étiquette changée à la main : Discord ne dit pas par qui.
      const r = await call({ action: 'status', thread: d.id, status, by: { name: 'post tag' } })
      remember(d.id, r)
      log.log(`Discord bridge: ${r.key} → ${r.status}`)
      await afterTeamUpdate(d.id, r, known.status)
    } catch (e) {
      // L'étiquette revient à l'état réel du retour.
      await syncTags(d.id, known.status)
      say(d.id, `❌ Status not changed: ${e.message}`)
    }
  }

  /** Message privé tapé au bot : il ne le lit pas (rien n'est gardé), il
   *  renvoie vers les boutons, au plus une fois par heure et par personne. */
  async function onDirectMessage(m) {
    const who = m.author?.id
    if (!who || m.author.bot || who === st.me) return
    const now = Date.now()
    if (now - (st.dmHints.get(who) || 0) < 3600_000) return
    if (st.dmHints.size > 5000) st.dmHints.clear()
    st.dmHints.set(who, now)
    await say(m.channel_id, 'ℹ️ I don’t read messages sent here. To answer about your report, use the buttons under my last message: **Reply** for text, **Send screenshots** for pictures. To report something new, use /bug or /idea in the server.')
  }

  // ── Salons de votes (/setup « Votes ») ──────────────────────────────────
  // Chaque message d'un membre (réponses comprises ; ni les bots, ni les
  // messages du système comme un épinglage) reçoit ✅ puis ❌. Discord
  // n'accepte qu'une réaction par quart de seconde et par salon : 300 ms
  // entre deux.
  const VOTE_EMOJIS = ['✅', '❌']
  const votable = (m) => !m.author?.bot && !m.webhook_id && (m.type === 0 || m.type === 19)
  async function addVotes(channel, m) {
    for (const emoji of VOTE_EMOJIS) {
      if (m.reactions?.some((r) => r.me && r.emoji?.name === emoji)) continue
      await react(channel, m.id, emoji)
      await sleep(300)
    }
  }
  /** Les 100 derniers messages du salon reçoivent ce qui leur manque :
   *  postés avant qu'il soit choisi, ou pendant que le bot était arrêté. */
  async function catchUpVotes(channel) {
    let list = []
    try { list = (await rest('GET', `/channels/${channel}/messages?limit=100`)) || [] } catch (e) {
      log.warn(`Discord bridge: votes not caught up in ${channel} (${e.message})`)
    }
    for (const m of list.reverse()) {
      if (stopped || !st.settings.votes?.includes(channel)) return
      if (votable(m)) await addVotes(channel, m)
    }
  }

  async function onMessage(m) {
    if (!m.guild_id) return onDirectMessage(m)
    // Assistant : lancé sans l'attendre (la file du salon ne patiente pas).
    maybeAssist(m)
    if (m.guild_id === st.guild && m.channel_id && m.channel_id === st.settings.testers) noteTestBuilds(m)
    if (m.guild_id === st.guild && m.channel_id && m.channel_id === st.settings.announcements) return noteAnnouncement(m)
    if (m.guild_id === st.guild && st.settings.votes?.includes(m.channel_id)) {
      if (votable(m)) await addVotes(m.channel_id, m)
      return
    }
    if (m.guild_id === st.guild && m.channel_id && m.channel_id === st.settings.support) return noteSupport(m)
    if (m.guild_id !== st.guild || !st.forum) return
    if (m.author?.id && m.author.id === st.me) return
    if (await parentOf(m.channel_id) !== st.forum) return
    const thread = m.channel_id
    // Messages du webhook (retour, réponse de la personne, ce qui a été fait
    // dans /stats ou l'app, « c'est en ligne ») : l'étiquette suit l'état,
    // les réponses partent en message privé, un nouveau retour reçoit ses
    // réponses rapides.
    if (m.webhook_id) {
      // Retour supprimé dans /stats : le Worker l'annonce par un mot dans
      // son post, que la corbeille supprime.
      if ((await emptyTrash().catch(() => [])).includes(thread)) return
      const prev = st.states.get(thread)?.value?.status
      const s = await stateOf(thread, { wait: true, fresh: true })
      if (!s) return
      // « 📌 Status: … » (echoTeamToDiscord du Worker) : un changement d'état.
      await afterTeamUpdate(thread, s, prev, { statusNote: /^📌 Status: \*\*/.test(String(m.content || '')) })
      if (m.id === thread && s.status === 'new') await postQuickReplies(thread, m.embeds?.[0]?.title || '')
      return
    }
    if (m.author?.bot || !isAdmin(m.author?.id)) return
    const text = String(m.content || '').trim()
    if (text.startsWith('//')) return   // note privée
    if (text.length > 2000) {
      await react(thread, m.id, '⚠️')
      say(thread, `⚠️ Not sent: ${text.length} characters, 2000 at most — split it into several messages.`)
      return
    }
    const photos = await photosOf(m.attachments || [])
    if (!text && !photos.ok.length) {
      if (photos.skipped) say(thread, `⚠️ Nothing sent: too big, or not a ${PHOTO_TYPES} image.`)
      return
    }
    const s = await stateOf(thread)
    if (!s) { react(thread, m.id, '❔'); return }
    try {
      const r = await call({ action: 'reply', thread, message: text, photos: photos.ok, by: byOf(m.author) })
      remember(thread, r)
      await react(thread, m.id, '✅')
      await afterTeamUpdate(thread, r, s.status)
      if (photos.skipped) say(thread, `⚠️ ${photos.skipped} attachment(s) not sent: too big, or not a JPEG, PNG or WebP image.`)
    } catch (e) {
      await react(thread, m.id, '❌')
      say(thread, `❌ Reply not sent: ${e.message}`)
    }
  }

  // ── Commandes, boutons, formulaires ─────────────────────────────────────
  const respond = (i, type, data) => rest('POST', `/interactions/${i.id}/${i.token}/callback`, data ? { type, data } : { type })
  const editOriginal = (i, data) => rest('PATCH', `/webhooks/${st.app}/${i.token}/messages/@original`, data).catch(() => null)
  const opt = (i, name) => i.data?.options?.find((o) => o.name === name)?.value
  // Champs d'un formulaire : en rangée (type 1) ou dans un Label (type 18).
  const inputs = (i) => (i.data?.components || []).flatMap((r) => r.components || (r.component ? [r.component] : []))
  const field = (i, id) => String(inputs(i).find((c) => c.custom_id === id)?.value || '').trim()
  /** Fichiers d'un champ « File Upload » : ses valeurs sont des numéros de
   *  pièces jointes, décrites dans `resolved`. */
  const uploads = (i, id) => (inputs(i).find((c) => c.custom_id === id)?.values || [])
    .map((v) => i.data?.resolved?.attachments?.[v]).filter(Boolean)
  /** Réponse différée (le Worker peut prendre plus de 3 s), visible de soi
   *  seul (de tous avec `pub`) : un texte, ou un message entier (encadrés,
   *  menu) ; refusé par Discord pour un emoji (supprimé, inconnu…), il
   *  repart tel que `plain`. */
  async function deferred(i, fn, pub = false) {
    await respond(i, 5, pub ? null : { flags: 64 })
    try {
      const r = await fn()
      const { plain, ...data } = r && typeof r === 'object' ? r : { content: String(r).slice(0, 1900) }
      const edit = (d) => rest('PATCH', `/webhooks/${st.app}/${i.token}/messages/@original`, { allowed_mentions: { parse: [] }, ...d })
      await edit(data).catch((e) => (e.code === 50035 && plain ? edit(plain) : Promise.reject(e)))
    } catch (e) {
      await editOriginal(i, { content: `❌ ${e.message}` })
    }
  }
  /** Message à emojis (`send(true)`) refait sans (`send(false)`) quand
   *  Discord en refuse un : emoji d'un rôle supprimé depuis, inconnu… */
  const withEmojiFallback = (send) => send(true).catch((e) => (e.code === 50035 ? send(false) : Promise.reject(e)))
  /** Réponse visible de la personne seule, sans mention. */
  const quiet = (content, extra = {}) => ({ flags: 64, content: String(content).slice(0, 2000), allowed_mentions: { parse: [] }, ...extra })
  const adminOnly = (i) => respond(i, 4, quiet(lang(i.locale)('admin_only')))

  const reportModal = (kind, shot) => ({
    custom_id: `report:${kind}`,
    // 45 caractères au plus (« Suggest an idea — file ignored (not an image) » : 45)
    title: `${kind === 'idea' ? 'Suggest an idea' : 'Report a bug'}${shot === 'ok' ? ' — screenshot attached' : shot === 'bad' ? ' — file ignored (not an image)' : ''}`,
    components: [
      row(textInput('text', kind === 'idea' ? 'Your idea' : 'What happened?', 2, {
        min: 5, max: 2000,
        placeholder: kind === 'idea' ? 'What would you like to see in TwitchUnblock?' : 'What you did, what you expected, what happened instead',
      })),
      row(textInput('where', 'App or website, and version (optional)', 1, { max: 60, required: false, placeholder: 'e.g. iOS app 1.3.0, or the website' })),
    ],
  })
  /** `tpl` : modèle choisi (/announce template:), qui pré-remplit le formulaire. */
  const announceModal = (tpl = null) => ({
    custom_id: 'announce',
    title: 'Announcement (app and website)',
    components: [
      row(textInput('title', 'Title (optional)', 1, { max: 80, required: false, value: tpl?.title })),
      row(textInput('message', 'Message', 2, { max: 500, required: false, value: tpl?.message })),
      row(textInput('link', 'Link (optional, https://…)', 1, { max: 300, required: false, value: tpl?.link })),
      // Boutons vers le formulaire de signalement de l'app et du site, comme
      // dans /stats (5e et dernier champ permis par Discord).
      row(textInput('action', 'Report buttons: bug, idea or both (optional)', 1, {
        max: 10, required: false, placeholder: 'bug / idea / both', value: ANNOUNCE_ACTION_WORDS[tpl?.action],
      })),
      row(textInput('hours', 'Show it for how many hours? (default 24)', 1, { max: 4, required: false })),
    ],
  })
  // Champ « Report buttons » ↔ action du Worker (cleanAnnounceAction).
  const ANNOUNCE_ACTION_WORDS = { bug: 'bug', idea: 'idea', feedback: 'both' }
  /** Mot écrit → action ; null si vide, undefined si pas compris. */
  function announceAction(v) {
    const w = String(v || '').trim().toLowerCase()
    if (!w) return null
    if (/^bugs?$/.test(w)) return 'bug'
    if (/^(ideas?|idées?|idees?|suggestions?)$/.test(w)) return 'idea'
    if (/^(both|all|feedback|les deux|2)$/.test(w)) return 'feedback'
    return undefined
  }

  const pollModal = () => ({
    custom_id: 'poll',
    title: 'Poll (app and website)',
    components: [
      row(textInput('question', 'Question', 1, { max: 140 })),
      row(textInput('options', 'Choices, one per line (2 to 20)', 2, { max: 800 })),
      row(textInput('multi', 'Several choices per person? (yes / no)', 1, { max: 3, required: false, placeholder: 'no' })),
      row(textInput('hours', 'Open for how many hours? (default 24)', 1, { max: 4, required: false })),
    ],
  })

  async function onInteraction(i) {
    const user = i.member?.user || i.user
    if (!user) return
    if (i.type === 2) return onCommand(i, user)
    if (i.type === 3) return onComponent(i, user)
    if (i.type === 4) return onAutocomplete(i, user)
    if (i.type === 5) return onModal(i, user)
  }

  /** Modèles d'annonce (/announce template:, modifiés dans /stats), gardés
   *  ici : relus par le battement (10 min) et, en arrière-plan, à chaque
   *  saisie. Discord n'attend que 3 s une réponse ; demandés au Worker avant
   *  de répondre, un Worker lent ou froid faisait « L'application n'a pas
   *  répondu ». */
  const templates = { list: [], at: 0 }
  async function refreshTemplates() {
    const r = await call({ action: 'announce-templates' })
    if (Array.isArray(r?.templates)) Object.assign(templates, { list: r.templates, at: Date.now() })
  }

  /** /announce template: : les modèles enregistrés ; /app-announce
   *  duration: les durées de /stats (et celle tapée, si elle est valable). */
  async function onAutocomplete(i, user) {
    // Pour tous : les emotes de 7TV, ses propres alertes de live.
    if (i.data?.name === 'emote') return emoteAutocomplete(i)
    if (i.data?.name === 'live-alerts') return alertsAutocomplete(i, user)
    if (!isAdmin(user.id)) return respond(i, 8, { choices: [] })
    if (i.data?.name === 'app-announce') {
      const typed = String((i.data.options?.[0]?.options || []).find((o) => o.focused)?.value || '').trim().toLowerCase()
      const own = typed && parseHours(typed) !== null && !DURATIONS.includes(typed) ? [typed] : []
      const choices = [...own, ...DURATIONS.filter((d) => d.startsWith(typed))].slice(0, 25)
        .map((d) => ({ name: d === '24h' ? '24h (default)' : d, value: d }))
      return respond(i, 8, { choices })
    }
    if (Date.now() - templates.at > 30_000) refreshTemplates().catch(() => {})
    const typed = String(i.data?.options?.find((o) => o.focused)?.value || '').toLowerCase()
    const choices = templates.list.filter((x) => String(x.name).toLowerCase().includes(typed))
      .slice(0, 25).map((x) => ({ name: String(x.name).slice(0, 100), value: String(x.id) }))
    return respond(i, 8, { choices })
  }

  /** Capture passée en option de /bug ou /idea : gardée 10 minutes, le
   *  temps de remplir le formulaire (une par personne, la dernière). Un
   *  fichier qui n'est pas une image n'est pas gardé : le titre du
   *  formulaire le dit ('ok', 'bad', ou null sans fichier). */
  function keepShot(i, user) {
    const shot = i.data?.resolved?.attachments?.[opt(i, 'screenshot')]
    const image = /^image\/(jpeg|png|webp)/.test(shot?.content_type || '')
    const now = Date.now()
    for (const [id, s] of st.shots) if (now - s.at > 10 * 60_000) st.shots.delete(id)
    if (image) st.shots.set(user.id, { at: now, att: shot })
    else st.shots.delete(user.id)
    return shot ? (image ? 'ok' : 'bad') : null
  }
  function takeShot(user) {
    const s = st.shots.get(user.id)
    st.shots.delete(user.id)
    return s && Date.now() - s.at <= 10 * 60_000 ? [s.att] : []
  }

  async function onCommand(i, user) {
    const name = i.data?.name
    if (name === 'bug' || name === 'idea') return respond(i, 9, reportModal(name, keepShot(i, user)))
    if (name === 'release-pings') return deferred(i, () => toggleReleaseRole(i, user))
    // Pour tous, dans la langue de la personne (« public » : le développeur seul).
    if (name === 'roles') return rolesCommand(i, user)
    if (name === 'download') return downloadCommand(i, user)
    if (name === 'version') return deferred(i, () => versionText(lang(i.locale)))
    if (name === 'help') return respond(i, 4, { flags: 64, ...helpMessage(i, user), allowed_mentions: { parse: [] } })
    if (name === 'live') return liveCommand(i, user, opt(i, 'channel'))
    if (name === 'top') return topCommand(i, user)
    if (name === 'my-reports') return deferred(i, () => myReports(i, user))
    if (name === 'suggest') return suggestCommand(i, user)
    if (name === 'suggestions') return deferred(i, () => topSuggestions(i, user))
    if (name === 'emote') return emoteCommand(i, user)
    if (name === 'live-alerts') return deferred(i, () => liveAlertsCommand(i, user))
    // Salon des nouveautés : être notifié ou non quand on y est remercié.
    if (name === 'shipped-mentions') return deferred(i, () => shippedMuteAnswer(lang(i.locale), user.id, i.data?.options?.[0]?.name !== 'on'))
    if (!isAdmin(user.id)) return adminOnly(i)
    switch (name) {
      case 'app-announce': return appAnnounce(i, user)
      case 'roles-config': return deferred(i, () => rolesConfig(i, user))
      case 'Add to to-do':
      case 'todo':
        return deferred(i, () => addTodo(i, user))
      case 'Add conversation to to-do':
        return deferred(i, () => pickConversation(i))
      case 'announce': {
        // Modèle choisi : formulaire pré-rempli (à relire avant d'envoyer),
        // depuis les modèles gardés (refreshTemplates).
        const id = opt(i, 'template')
        const tpl = id ? templates.list.find((x) => String(x.id) === String(id)) : null
        return respond(i, 9, announceModal(tpl))
      }
      case 'announce-clear':
        return deferred(i, async () => { await call({ action: 'announce', clear: true, by: byOf(user) }); return 'Announcement removed from the app and the website.' })
      case 'poll': return respond(i, 9, pollModal())
      case 'poll-end':
        return deferred(i, async () => {
          const r = await call({ action: 'poll-end', by: byOf(user) })
          await postPollResults(r.poll, r.results)
          return st.settings.alerts ? `Poll ended: its results are in <#${st.settings.alerts}>.` : 'Poll ended (pick an alerts channel with /setup to get its results).'
        })
      case 'setup': return deferred(i, () => setup(i))
      case 'server-setup': return deferred(i, () => serverSetup(i, user, opt(i, 'apply') === true))
      case 'roles-setup': return deferred(i, () => rolesSetup(i, user, opt(i, 'apply') === true))
      case 'onboarding': return deferred(i, () => onboardingSetup(i, user, opt(i, 'apply') === true))
      case 'summary':
        return deferred(i, async () => ((await postSummary(st.settings.alerts || i.channel_id)) ? 'Summary posted.' : 'Nothing to post.'))
      case 'status': return deferred(i, statusText)
      case 'forget-user': return forgetCommand(i, user)
      case 'delete':
      case 'block':
      case 'merge': {
        const thread = i.channel_id
        if (await parentOf(thread) !== st.forum || !(await stateOf(thread))) {
          return respond(i, 4, { flags: 64, content: 'Run this in the post of a report.' })
        }
        if (name === 'delete') {
          return respond(i, 4, {
            flags: 64,
            content: 'Delete this report for good? The user will no longer see it, and this post will be deleted.',
            components: [row(button('Delete for good', 'del:yes', 4), button('Cancel', 'del:no'))],
          })
        }
        if (name === 'block') {
          return deferred(i, async () => {
            await call({ action: 'block', thread, by: byOf(user) })
            await say(thread, '🔒 Conversation closed: the user can no longer write in this report.')
            return 'Done: the user can no longer write in this report.'
          })
        }
        return deferred(i, () => merge(thread, String(opt(i, 'into') || ''), user))
      }
    }
    return respond(i, 4, { flags: 64, content: 'Unknown command.' })
  }

  async function merge(thread, into, user = null) {
    const r = await call({ action: 'merge', thread, into, by: byOf(user) })
    if (r.intoThread) {
      await say(thread, `🔀 Merged into <#${r.intoThread}>: the user was told, and this report will follow its status.`)
      await say(r.intoThread, `🔀 Duplicate merged here: <#${thread}>.`)
    }
    await deliverDm(thread)
    // Son étiquette suit l'état repris de l'autre retour.
    const s = await stateOf(thread, { fresh: true }).catch(() => null)
    if (s) await syncTags(thread, s.status)
    // Suggestion fusionnée : sa carte le dit, ses votes sont clos.
    if (s?.suggestion?.card) await refreshCard(s.key).catch(() => {})
    await rest('PATCH', `/channels/${thread}`, { archived: true }).catch(() => {})
    return 'Merged.'
  }

  async function setup(i) {
    const use = String(opt(i, 'use') || '')
    const role = opt(i, 'role') || null
    if (use === 'announcements' && role) {
      const problem = await releaseRoleProblem(i.guild_id || st.guild, role, i.data?.resolved?.roles?.[role], true)
      if (problem) return `❌ Not set: ${problem}`
    }
    const settings = { ...((await kvGet('settings').catch(() => null)) || st.settings) }
    // Salon de votes retiré pour faire place (10 au plus) : dit dans la réponse.
    let droppedVotes = []
    let droppedAssistant = []
    if (use === 'alerts') settings.alerts = i.channel_id
    // Sans role: le rôle déjà choisi reste (il était effacé sans un mot :
    // plus de mention, bouton disparu). Pour le retirer : les choix « …stop
    // mentioning… ».
    else if (use === 'announcements') { settings.announcements = i.channel_id; settings.announcementsRole = role ?? settings.announcementsRole ?? null }
    else if (use === 'testers') { settings.testers = i.channel_id; settings.testersRole = role ?? settings.testersRole ?? null }
    else if (use === 'announcements-no-role') settings.announcementsRole = null
    else if (use === 'testers-no-role') settings.testersRole = null
    else if (use === 'testers-tv') settings.testersRoleTv = role
    else if (use === 'testers-android') settings.testersRoleAndroid = role
    else if (use === 'polls-role') settings.pollsRole = role
    else if (use === 'todo') settings.todo = i.channel_id
    // Nouveautés : l'historique (cartes déjà Done) part une seule fois, au
    // premier choix d'un salon ; changer de salon ensuite ne le refait pas.
    else if (use === 'shipped') { settings.shipped = i.channel_id; settings.shippedHistory ||= 'pending' }
    else if (use === 'shipped-off') settings.shipped = null
    else if (use === 'suggestions') settings.suggestions = i.channel_id
    // Bienvenue : choisie (ou coupée) de nouveau, l'intent est redemandée.
    else if (use === 'welcome') { settings.welcome = i.channel_id; delete settings.welcomeBlocked }
    else if (use === 'welcome-off') { settings.welcome = null; delete settings.welcomeBlocked }
    // Votes : plusieurs salons possibles (10 au plus).
    else if (use === 'votes') {
      const all = [...new Set([...(settings.votes || []), i.channel_id])]
      droppedVotes = all.slice(0, Math.max(0, all.length - 10))
      settings.votes = all.slice(-10)
    }
    else if (use === 'votes-off') settings.votes = (settings.votes || []).filter((c) => c !== i.channel_id)
    // Entraide : une question sans réponse depuis 30 min mentionne Helper.
    else if (use === 'support') settings.support = i.channel_id
    else if (use === 'support-off') settings.support = null
    // Assistant : plusieurs salons (10 au plus) ; « test » : les
    // administrateurs y ont aussi leurs réponses.
    else if (use === 'assistant' || use === 'assistant-test') {
      const all = [...new Set([...(settings.assistant || []), i.channel_id])]
      droppedAssistant = all.slice(0, Math.max(0, all.length - 10))
      settings.assistant = all.slice(-10)
      const test = new Set(settings.assistantTest || [])
      if (use === 'assistant-test') test.add(i.channel_id)
      else test.delete(i.channel_id)
      settings.assistantTest = [...test].filter((c) => settings.assistant.includes(c))
    }
    else if (use === 'assistant-off') {
      settings.assistant = (settings.assistant || []).filter((c) => c !== i.channel_id)
      settings.assistantTest = (settings.assistantTest || []).filter((c) => c !== i.channel_id)
    }
    else return 'Unknown choice.'
    await kvSet('settings', settings)
    st.settings = settings
    // Assistant choisi : le Worker doit pouvoir parler à Workers AI (liaison
    // AI, sur main) ; la doc se lit tout de suite, en arrière-plan.
    let aiProblem = null
    if (use === 'assistant' || use === 'assistant-test') {
      aiProblem = await call({ action: 'ai-usage' }).then(() => null, (e) => (e.status === 400 ? 'the Worker isn’t up to date' : e.message))
      if (!aiProblem) refreshDocs({ force: true }).catch((e) => log.warn(`Discord bridge: assistant docs — ${e.message}`))
    }
    // Autre salon à faire : sa copie dans le Worker le suit.
    if (use === 'todo') todoSoon()
    // Salon des nouveautés choisi : l'historique, s'il n'a pas encore été posté.
    const history = use === 'shipped' && settings.shippedHistory === 'pending'
    if (history) shippedHistoryRun()
    // Salon de votes choisi : les messages déjà postés reçoivent les leurs
    // (dans la file du salon, avant les nouveaux).
    if (use === 'votes') serial(i.channel_id, () => catchUpVotes(i.channel_id))
    // GUILD_MEMBERS se demande à l'identification : nouvelle session s'il
    // faut la demander, ou ne plus la demander.
    if (Boolean(intents & GUILD_MEMBERS) !== wantsMembers()) reidentify()
    // Journal d'audit du Worker (un Worker d'avant refuse : sans importance).
    call({ action: 'audit', what: 'bot.setup', detail: `${use} → #${i.channel_id}${role ? ` (role ${role})` : ''}`, by: byOf(i.member?.user || i.user) }).catch(() => {})
    // Rôle des sorties : un bouton dans le salon, pour le prendre ou le rendre.
    // (Rôle gardé d'avant compris : le salon a pu changer.)
    if (use === 'announcements' && settings.announcementsRole) await postReleasePing(i.channel_id)
    // Salon ou rôle des testeurs choisi : les boutons du salon des builds de
    // test suivent (un par rôle choisi).
    if (['testers', 'testers-tv', 'testers-android', 'testers-no-role'].includes(use) && settings.testers) {
      await postTestPing(settings.testers).catch((e) => log.warn(`Discord bridge: test pings buttons not posted (${e.message})`))
    }
    // Les rôles des sorties, des sondages et des testeurs sont dans la liste
    // de /roles ; un rôle qu'on ne peut pas donner sans risque (permissions,
    // salon qu'il ouvre…) sert aux mentions sans y être proposé.
    const offered = ['announcements', 'testers', 'testers-tv', 'testers-android', 'polls-role'].includes(use)
    if (offered || use === 'announcements-no-role' || use === 'testers-no-role') refreshRolesMessage().catch((e) => log.warn(`Discord bridge: roles message not updated (${e.message})`))
    const unsafe = offered && role && use !== 'announcements'
      ? await releaseRoleProblem(i.guild_id || st.guild, role, i.data?.resolved?.roles?.[role], true).catch(() => null) : null
    // Rôle en place (gardé s'il n'est pas donné cette fois).
    const kept = use === 'announcements' ? settings.announcementsRole : use === 'testers' ? settings.testersRole : role
    const text = {
      alerts: 'This channel now gets the alerts, the daily summary and the release-notes drafts. Keep it private.',
      announcements: kept
        ? `Published release notes will go to this channel and mention <@&${kept}> (the role must be mentionable). `
          + 'Members take or drop it with /release-pings or the button I just posted — I need “Manage Roles”, above that role.'
        : 'Published release notes will go to this channel (add a role to mention it at each release).',
      testers: `New test builds will be posted here, one message per platform${kept ? `; the iPhone ones mention <@&${kept}>` : ''}. The Apple TV and Android ones mention their own testers role (use: “Apple TV testers role”, “Android testers role”). Members take or drop these roles with the buttons I keep at the bottom of this channel.`,
      'testers-tv': role ? `Apple TV test builds will mention <@&${role}>.` : 'Apple TV test builds won’t mention anyone.',
      'testers-android': role ? `Android test builds will mention <@&${role}>.` : 'Android test builds won’t mention anyone.',
      'announcements-no-role': 'Release notes won’t mention a role anymore (same channel).',
      'testers-no-role': 'iPhone test builds won’t mention anyone anymore (same channel).',
      todo: 'To-do items will be listed here: right-click a message → Apps → “Add to to-do” (or “Add conversation to to-do” on the first message of a conversation), or /todo.',
      shipped: 'I’ll announce here every to-do card and every report that goes to “In test build” or “Done”, once per status, thanking the person who asked for it '
        + '(a mention that notifies them; they can turn it off with the button under the announcement or /shipped-mentions). '
        + 'Keep this channel read-only for members: I only need to see it, send messages and embed links.'
        + (history ? `\nI’m also posting the to-do cards already done, oldest first, one every ${Math.round(shippedPace / 1000)} seconds, without notifying anyone (once only).` : ''),
      'shipped-off': 'I won’t announce what ships anymore (the announcements already posted stay).',
      suggestions: 'Suggestions (/suggest) will be posted here as public cards that members vote on. Their report also gets a post in the forum, tagged “Suggestion”.',
      welcome: 'New members will be welcomed here, with Download, Pick roles and Help buttons. This needs the **Server Members Intent** (developer portal → your application → Bot → Privileged Gateway Intents): if it’s off, Discord refuses the connection — I then reconnect without it, turn the welcome off and say so in the alerts channel.',
      'welcome-off': 'Welcome messages are off.',
      votes: 'Every message posted in this channel now gets ✅ and ❌ so members can vote (replies included; not bots). The last 100 messages get them too — it takes about a minute.'
        + (droppedVotes.length ? `\n⚠️ 10 vote channels at most: ${droppedVotes.map((c) => `<#${c}>`).join(' ')} no longer get${droppedVotes.length > 1 ? '' : 's'} votes.` : ''),
      'votes-off': 'New messages in this channel won’t get ✅ and ❌ anymore (the ones already added stay).',
      support: settings.helperRole
        ? `A question posted here that gets no answer within 30 minutes will ping <@&${settings.helperRole}> (members take it in /roles).`
        : 'A question posted here that gets no answer within 30 minutes will ping the Helper role, once it exists: run `/roles-setup`.',
      'support-off': 'No more Helper pings.',
      'polls-role': role ? `<@&${role}> is now offered in /roles, for the polls pings.` : 'No polls role anymore.',
      assistant: 'I’ll answer questions posted here by myself, from the documentation of the apps and the website (read on GitHub, refreshed every 6 hours). '
        + 'I stay quiet when a message isn’t a question about TwitchUnblock, when the docs don’t cover it, or when it’s meant for someone else, '
        + 'and I leave admins’ messages alone (try me in a private channel with “Assistant test”). '
        + `Anyone can also mention me, or reply to one of my answers, in any channel. ${AI_DAILY_ANSWERS} answers a day at most (free Workers AI quota).`
        + (droppedAssistant.length ? `\n⚠️ 10 assistant channels at most: ${droppedAssistant.map((c) => `<#${c}>`).join(' ')} no longer get${droppedAssistant.length > 1 ? '' : 's'} answers.` : ''),
      'assistant-test': 'Test mode here: I answer everyone, admins included (the rest works as in the other assistant channels). '
        + 'Choose “Assistant: answer questions here” to switch this channel to normal mode, or “Stop the assistant”.',
      'assistant-off': (settings.assistant || []).length
        ? 'I won’t answer questions here anymore.'
        : 'I won’t answer questions here anymore. The assistant is now off everywhere, mentions included.',
    }[use]
    const out = unsafe ? `${text}\n⚠️ Not offered in /roles: ${unsafe}` : text
    return aiProblem ? `${out}\n⚠️ Workers AI isn’t reachable (${aiProblem}): the answers start once the Worker is up to date.` : out
  }

  // ── /server-setup : catégories, salons et rôles (SERVER_LAYOUT) ─────────
  /** Sans `apply` : l'aperçu seul. Avec : les rôles et salons qui manquent
   *  sont créés, les salons existants rangés dans leur catégorie (leurs
   *  noms et permissions gardés), les réglages de /setup encore vides
   *  remplis ; rien n'est supprimé. Relancée, elle ne refait que ce qui
   *  manque. */
  /** Permissions du bot sur le serveur : Discord refuse qu'il accorde ou
   *  retire dans un salon, ou donne à un rôle, une permission qu'il n'a pas
   *  lui-même. */
  async function botCan(guild, roles) {
    const meMember = st.me ? await rest('GET', `/guilds/${guild}/members/${st.me}`).catch(() => null) : null
    const mine = new Set([guild, ...(meMember?.roles || [])])
    const botPerms = roles.filter((r) => mine.has(r.id)).reduce((a, r) => a | BigInt(r.permissions || 0), 0n)
    const admin = Boolean(botPerms & (1n << 3n))
    return (bits) => (admin ? bits : bits & botPerms)
  }

  /** Rôles du plan qui manquent (seulement ceux que garde `only`), créés en
   *  bas de la liste, au-dessus de @everyone. Rend leurs identifiants par
   *  clé et les remarques (permissions que le bot n'a pas). */
  async function createMissingRoles(plan, guild, can, only = null) {
    const roleId = {}
    const notes = []
    for (const r of plan.roles) {
      if (r.id) { roleId[r.key] = r.id; continue }
      if (r.keep || (only && !only(r))) continue
      const want = r.permissions || 0n
      const made = await rest('POST', `/guilds/${guild}/roles`, {
        name: r.name, color: r.color || 0, hoist: Boolean(r.hoist), mentionable: Boolean(r.mentionable),
        permissions: String(can(want)),
      })
      if (want & ~can(want)) notes.push(`⚠️ <@&${made.id}> was created without some of its permissions (I don’t have them): add Manage Messages, Timeout Members, Kick Members, Mute and Move Members in Server Settings → Roles.`)
      r.id = made.id
      roleId[r.key] = made.id
    }
    return { roleId, notes }
  }

  async function serverSetup(i, user, apply) {
    const guild = i.guild_id || st.guild
    if (!guild) return 'Run this in the server.'
    const [channels, roles] = await Promise.all([
      rest('GET', `/guilds/${guild}/channels`),
      rest('GET', `/guilds/${guild}/roles`),
    ])
    const settings = { ...((await kvGet('settings').catch(() => null)) || st.settings) }
    const plan = serverPlan({ guild, channels, roles, settings, forum: st.forum })
    if (!apply) {
      return {
        content: '**Server setup — preview.** Nothing is deleted or renamed, and existing channels keep their permissions. Run `/server-setup apply:True` to apply.',
        embeds: [{ color: 0x9146ff, description: serverPlanLines(plan).join('\n').slice(0, 4000) }],
      }
    }
    try {
      const can = await botCan(guild, roles)
      const { roleId, notes } = await createMissingRoles(plan, guild, can)
      // Droits d'une catégorie (et des salons créés dedans). Le bot y garde
      // toujours accès : sans « Administrateur », une catégorie cachée le
      // cachait aussi.
      const bot = st.me ? [{ id: st.me, type: 1, allow: String(can(P.view | P.send | P.embed | P.attach | P.manageMessages | P.manageThreads | P.sendThreads)), deny: '0' }] : []
      const mod = roleId.moderator
      const overwrites = (access) => {
        if (access === 'readonly') {
          return [
            { id: guild, type: 0, allow: String(can(P.view)), deny: String(can(P.send | P.sendThreads | P.newThreads)) },
            ...(mod ? [{ id: mod, type: 0, allow: String(can(P.send)), deny: '0' }] : []), ...bot,
          ]
        }
        if (access === 'testers' || access === 'staff') {
          return [
            { id: guild, type: 0, allow: '0', deny: String(can(P.view)) },
            ...(access === 'testers' && roleId.tester ? [{ id: roleId.tester, type: 0, allow: String(can(P.view)), deny: '0' }] : []),
            ...(mod ? [{ id: mod, type: 0, allow: String(can(P.view)), deny: '0' }] : []), ...bot,
          ]
        }
        return []
      }
      const created = []
      const moved = []
      let rulesChannel = null
      let rolesChannel = null
      for (const [n, cat] of plan.categories.entries()) {
        if (!cat.id) {
          const made = await rest('POST', `/guilds/${guild}/channels`, { name: cat.name, type: 4, position: n, permission_overwrites: overwrites(cat.access) })
          cat.id = made.id
        } else if (cat.rename) {
          await rest('PATCH', `/channels/${cat.id}`, { name: cat.name })
        }
        for (const ch of cat.channels) {
          if (ch.id) {
            if (ch.move || ch.rename) {
              await rest('PATCH', `/channels/${ch.id}`, { ...(ch.move ? { parent_id: cat.id } : {}), ...(ch.rename ? { name: ch.rename } : {}) })
              if (ch.move) moved.push(ch.id)
            }
          } else if (ch.create) {
            const voice = ch.spec.type === 2
            const made = await rest('POST', `/guilds/${guild}/channels`, {
              name: ch.spec.name, type: voice ? 2 : 0, parent_id: cat.id,
              ...(voice || !ch.spec.topic ? {} : { topic: ch.spec.topic }),
              permission_overwrites: overwrites(cat.access),
            })
            ch.id = made.id
            created.push(made.id)
            if (ch.spec.rules) rulesChannel = made.id
          }
          if (ch.spec.roles) rolesChannel = ch.id
        }
      }
      // Réglages de /setup encore vides : les salons et rôles du plan.
      const patch = {}
      for (const cat of plan.categories) for (const ch of cat.channels) {
        if (ch.spec.key && ch.id && !settings[ch.spec.key]) patch[ch.spec.key] = ch.id
      }
      // Rôles des sorties, des sondages et des testeurs : proposés d'office
      // par /roles une fois choisis.
      for (const r of plan.roles) if (r.setting && r.id && !settings[r.setting]) patch[r.setting] = r.id
      if (Object.keys(patch).length) await saveSettings(patch)
      forgetFacts()
      // Salon des règles tout neuf : son message (le seul à poster).
      if (rulesChannel) {
        await rest('POST', `/channels/${rulesChannel}/messages`, {
          content: [
            '**📜 Rules**',
            '1. Be respectful: no insults, harassment or hate.',
            '2. No spam, self-promotion or ads.',
            '3. Keep it safe for work.',
            '4. Use the right channel: setup help in 🆘 Help, ideas with `/suggest`, bugs with `/bug`.',
            '5. Never share accounts, tokens or personal data.',
            '6. Follow Discord’s Terms of Service.',
            '',
            `Get the app: \`/download\` · Help: \`/help\` · Website: <${site}>`,
          ].join('\n'),
          allowed_mentions: { parse: [] },
        }).catch((e) => log.warn(`Discord bridge: rules message not posted (${e.message})`))
      }
      // Menu des rôles pour tous dans #roles, s'il n'y en a pas encore.
      let rolesPosted = false
      if (rolesChannel && !st.settings.rolesMsg?.id) {
        const options = roleOptions(await guildFacts(guild, true), EN)
        if (options.length) {
          const m = await withEmojiFallback((emojis) => rest('POST', `/channels/${rolesChannel}/messages`, rolesPublicMessage(options, emojis)))
          await saveSettings({ rolesMsg: { channel: rolesChannel, id: m?.id } })
          rolesPosted = true
        }
      }
      // Rôle des sorties tout juste choisi : son bouton dans les annonces.
      if (patch.announcementsRole || (patch.announcements && st.settings.announcementsRole)) {
        await postReleasePing(st.settings.announcements).catch((e) => log.warn(`Discord bridge: release pings button not posted (${e.message})`))
      }
      // Rôles des testeurs (ou leur salon) tout juste choisis : leurs boutons.
      if (st.settings.testers && (patch.testers || TEST_PLATFORMS.some((p) => patch[p.setting]))) {
        await postTestPing(st.settings.testers).catch((e) => log.warn(`Discord bridge: test pings buttons not posted (${e.message})`))
      }
      refreshRolesMessage().catch(() => {})
      call({ action: 'audit', what: 'bot.server-setup', detail: `${created.length} created, ${moved.length} moved`, by: byOf(user) }).catch(() => {})
      const set = filledLines(patch)
      return {
        content: `✅ Server set up: ${created.length} channel(s) created, ${moved.length} moved${rolesPosted ? ', roles menu posted' : ''}. Nothing was deleted.`,
        embeds: [{
          color: 0x2ecc71,
          description: [...serverPlanLines(plan), ...(set.length ? ['', `**Bot settings filled:** ${set.join(' · ')}`] : []), ...(notes.length ? ['', ...notes] : [])].join('\n').slice(0, 4000),
        }],
      }
    } catch (e) {
      if (e.code === 50013) throw new Error('Missing permissions: I need “Manage Channels” and “Manage Roles” (or Administrator), with my role above the roles I create. What was done so far stays; run it again once fixed.')
      throw e
    }
  }

  // ── /onboarding : les questions d'accueil (onboardingPlan) ──────────────
  /** Sans `apply` : l'aperçu seul. Avec : l'onboarding remplacé (Discord
   *  veut « Gérer le serveur » et « Gérer les rôles »), et les réglages de
   *  /setup encore vides remplis avec les rôles trouvés (sorties, sondages,
   *  testeurs), proposés alors d'office par /roles. Les membres gardent
   *  leurs rôles. */
  async function onboardingSetup(i, user, apply) {
    const guild = i.guild_id || st.guild
    if (!guild) return 'Run this in the server.'
    const [channels, roles, onboarding] = await Promise.all([
      rest('GET', `/guilds/${guild}/channels`),
      rest('GET', `/guilds/${guild}/roles`),
      rest('GET', `/guilds/${guild}/onboarding`).catch((e) => ({ failed: e.message })),
    ])
    if (!onboarding || onboarding.failed) return `❌ I can’t read the onboarding (${onboarding?.failed || 'no answer'}). It needs a Community server: Server Settings → Enable Community.`
    const settings = { ...((await kvGet('settings').catch(() => null)) || st.settings) }
    const plan = serverPlan({ guild, channels, roles, settings, forum: st.forum })
    const o = onboardingPlan({ onboarding, plan })
    const patch = {}
    for (const r of plan.roles) if (r.setting && r.id && !settings[r.setting]) patch[r.setting] = r.id
    const fill = Object.keys(patch).length ? ['', `**Bot settings ${apply ? 'filled' : 'to fill'}:** ${filledLines(patch).join(' · ')}`] : []
    const embeds = (color) => [{ color, description: [...onboardingPlanLines(o), ...fill].join('\n').slice(0, 4000) }]
    if (!apply) {
      return {
        content: o.unchanged
          ? `**Onboarding — already up to date.**${fill.length ? ' `/onboarding apply:True` fills the bot settings below.' : ''}`
          : '**Onboarding — preview.** Only the questions that gave just these roles are replaced; members keep their roles.'
            + `${onboarding.enabled ? '' : ' Onboarding is off on this server: turn it on in Server Settings → Onboarding once applied.'} Run \`/onboarding apply:True\` to apply.`,
        embeds: embeds(0x9146ff),
      }
    }
    if (!o.unchanged) {
      try {
        await rest('PUT', `/guilds/${guild}/onboarding`, { prompts: o.prompts, default_channel_ids: o.defaults, enabled: Boolean(onboarding.enabled), mode: onboarding.mode ?? 0 })
      } catch (e) {
        if (e.code === 50013) throw new Error('Missing permissions: I need “Manage Server” and “Manage Roles” (or Administrator), with my role above the roles the answers give.')
        if (e.code === 350000 || e.code === 350001) throw new Error(`Discord refused it (${e.message}): onboarding needs at least 7 default channels, 5 of them where everyone can talk.`)
        if (e.code === 50035) throw new Error(`Discord refused it: ${e.body || e.message}`)
        throw e
      }
    }
    if (Object.keys(patch).length) {
      await saveSettings(patch)
      if (patch.announcementsRole && st.settings.announcements) {
        await postReleasePing(st.settings.announcements).catch((e) => log.warn(`Discord bridge: release pings button not posted (${e.message})`))
      }
      if (st.settings.testers && TEST_PLATFORMS.some((p) => patch[p.setting])) {
        await postTestPing(st.settings.testers).catch((e) => log.warn(`Discord bridge: test pings buttons not posted (${e.message})`))
      }
    }
    refreshRolesMessage().catch((e) => log.warn(`Discord bridge: roles message not updated (${e.message})`))
    call({ action: 'audit', what: 'bot.onboarding', detail: `${o.made.length} question(s), ${o.replaced.length} replaced, ${o.added.length} default(s) added`, by: byOf(user) }).catch(() => {})
    return {
      content: o.unchanged ? '✅ Onboarding already up to date.' : '✅ Onboarding updated: new members get these questions, the others find them in Channels & Roles.',
      embeds: embeds(0x2ecc71),
    }
  }

  // ── /roles-setup : rôles des groupes de /roles et rôles gagnés ──────────
  // Ceux de SERVER_ROLES qui ont un groupe (plateformes, langues, entraide)
  // ou qui se gagnent (Bug Hunter, Idea Maker).
  const ROLES_SETUP = new Set(SERVER_ROLES.filter((r) => r.group || r.award).map((r) => r.key))
  /** Sans `apply` : l'aperçu. Avec : les rôles qui manquent, créés sans
   *  permission en bas de la liste, et #translations s'il n'existe pas ;
   *  les réglages encore vides remplis (ces rôles, le salon d'entraide) ;
   *  le menu de #roles suit, et les rôles gagnés vont à qui les a mérités.
   *  Contrairement à /server-setup, aucun salon existant n'est déplacé ni
   *  renommé. */
  async function rolesSetup(i, user, apply) {
    const guild = i.guild_id || st.guild
    if (!guild) return 'Run this in the server.'
    const [channels, roles] = await Promise.all([
      rest('GET', `/guilds/${guild}/channels`),
      rest('GET', `/guilds/${guild}/roles`),
    ])
    const settings = { ...((await kvGet('settings').catch(() => null)) || st.settings) }
    const plan = serverPlan({ guild, channels, roles, settings, forum: st.forum })
    const wanted = plan.roles.filter((r) => ROLES_SETUP.has(r.key))
    const community = plan.categories.find((c) => c.key === 'community')
    const translations = community?.channels.find((c) => c.spec.name === 'translations')
    const support = plan.categories.find((c) => c.key === 'help')?.channels.find((c) => c.spec.key === 'support')
    const lines = () => [
      `**Roles:** ${wanted.map((r) => (r.id ? `✓ <@&${r.id}>` : `+ ${r.emoji ? `${r.emoji} ` : ''}${r.name}`)).join(' · ')}`,
      `**Translations channel:** ${translations?.id ? `✓ <#${translations.id}>` : `+ #translations (new${community?.id ? `, in <#${community.id}>` : ''})`}`,
      `**Support channel** (Helpers pinged when a question waits 30 min): ${settings.support ? `✓ <#${settings.support}>` : support?.id ? `<#${support.id}>` : 'none yet — run `/setup use: Support` in it'}`,
    ]
    if (!apply) {
      return {
        content: '**Roles setup — preview.** Only roles (and #translations) are created: no existing channel or role is moved, renamed or changed. Run `/roles-setup apply:True` to apply, then `/onboarding` for the apps and languages questions.',
        embeds: [{ color: 0x9146ff, description: lines().join('\n').slice(0, 4000) }],
      }
    }
    try {
      const can = await botCan(guild, roles)
      const missing = wanted.filter((r) => !r.id).length
      const { notes } = await createMissingRoles(plan, guild, can, (r) => ROLES_SETUP.has(r.key))
      let made = 0
      if (translations && !translations.id) {
        const c = await rest('POST', `/guilds/${guild}/channels`, {
          name: 'translations', type: 0, topic: translations.spec.topic, ...(community?.id ? { parent_id: community.id } : {}),
        })
        translations.id = c.id
        made++
      }
      const patch = {}
      for (const r of wanted) if (r.setting && r.id && !settings[r.setting]) patch[r.setting] = r.id
      if (!settings.support && support?.id) patch.support = support.id
      if (Object.keys(patch).length) await saveSettings(patch)
      settings.support ||= patch.support
      forgetFacts()
      refreshRolesMessage().catch((e) => log.warn(`Discord bridge: roles message not updated (${e.message})`))
      awardBackfill().catch((e) => log.warn(`Discord bridge: earned roles not given (${e.message})`))
      call({ action: 'audit', what: 'bot.roles-setup', detail: `${missing} role(s), ${made} channel(s) created`, by: byOf(user) }).catch(() => {})
      const set = filledLines(patch)
      return {
        content: `✅ Roles set up: ${missing} role(s) and ${made} channel(s) created. Next: \`/onboarding\` for the apps and languages questions (a preview first); the roles menu follows.`,
        embeds: [{
          color: 0x2ecc71,
          description: [...lines(), ...(set.length ? ['', `**Bot settings filled:** ${set.join(' · ')}`] : []), ...(notes.length ? ['', ...notes] : [])].join('\n').slice(0, 4000),
        }],
      }
    } catch (e) {
      if (e.code === 50013) throw new Error('Missing permissions: I need “Manage Roles” and “Manage Channels” (or Administrator). What was done so far stays; run it again once fixed.')
      throw e
    }
  }

  // ── Bouton du rôle des sorties, toujours en bas du salon des annonces ──
  // Discord n'épingle rien en bas : après chaque nouveau message du salon
  // (notes de version publiées comprises), le bouton est reposté puis
  // l'ancien supprimé — 8 s plus tard, pour qu'une rafale de messages ne le
  // fasse reposter qu'une fois. Le message actuel est retenu dans les
  // réglages (releasePingMsg), y compris d'un redémarrage à l'autre.
  const RELEASE_PING_TEXT = '🔔 Want a ping when a new version of TwitchUnblock is out? Tap the button (tap it again to stop).'
  let releasePingTimer = null
  const isReleasePing = (m) => m.author?.id === st.me
    && (m.components || []).some((r) => (r.components || []).some((c) => c.custom_id === 'rp:toggle'))

  function noteAnnouncement(m) {
    // Ses propres boutons ne le font pas redescendre (ni ceux des testeurs,
    // si c'est le même salon : sinon chacun relançait l'autre sans fin).
    if (!st.settings.announcementsRole || isReleasePing(m) || isTestPing(m)) return
    clearTimeout(releasePingTimer)
    releasePingTimer = setTimeout(() => {
      postReleasePing(st.settings.announcements)
        .catch((e) => log.warn(`Discord bridge: release pings button not moved down (${e.message})`))
    }, 8000)
  }

  /** Le bouton posté en bas de `channel`, puis l'ancien supprimé (jamais un
   *  moment sans bouton). */
  async function postReleasePing(channel) {
    if (!channel) return
    const old = st.settings.releasePingMsg
    const m = await rest('POST', `/channels/${channel}/messages`, {
      content: RELEASE_PING_TEXT, allowed_mentions: { parse: [] },
      components: [row(button('🔔 Release pings', 'rp:toggle', 1))],
    })
    if (old?.id && old.id !== m?.id) {
      await rest('DELETE', `/channels/${old.channel || channel}/messages/${old.id}`).catch(() => {})
    } else if (!old?.id && m?.id) {
      // Boutons postés avant qu'il soit retenu : retirés des derniers messages.
      const recent = await rest('GET', `/channels/${channel}/messages?limit=50`).catch(() => null)
      for (const r of recent || []) {
        if (r.id !== m.id && isReleasePing(r)) await rest('DELETE', `/channels/${channel}/messages/${r.id}`).catch(() => {})
      }
    }
    if (!m?.id) return
    // Relus avant d'écrire (saveSettings) : un /setup fait entre-temps était
    // écrasé par la copie en mémoire.
    await saveSettings({ releasePingMsg: { channel, id: m.id } })
  }

  // ── Boutons des testeurs, toujours en bas du salon des builds de test ──
  // Comme celui des sorties : un bouton par plateforme dont le rôle des
  // testeurs est choisi (/setup), reposté en bas 8 s après chaque nouveau
  // message du salon (annonces des builds comprises), l'ancien supprimé ;
  // le message actuel est retenu dans les réglages (testPingMsg).
  const TEST_PING_TEXT = '🧪 Want a ping when a new test build is out? Tap your platform (tap it again to stop).'
  const TEST_PLATFORMS = [
    { key: 'ios', setting: 'testersRole', label: '📱 iPhone (TU Test)', name: 'iPhone' },
    { key: 'tv', setting: 'testersRoleTv', label: '📺 Apple TV', name: 'Apple TV' },
    { key: 'android', setting: 'testersRoleAndroid', label: '🤖 Android', name: 'Android' },
  ]
  let testPingTimer = null
  const isTestPing = (m) => m.author?.id === st.me
    && (m.components || []).some((r) => (r.components || []).some((c) => /^tp:/.test(c.custom_id || '')))
  const testPingButtons = () => TEST_PLATFORMS.filter((p) => st.settings[p.setting]).map((p) => button(p.label, `tp:${p.key}`, 1))

  function noteTestBuilds(m) {
    if (!testPingButtons().length || isTestPing(m) || isReleasePing(m)) return
    clearTimeout(testPingTimer)
    testPingTimer = setTimeout(() => {
      postTestPing(st.settings.testers)
        .catch((e) => log.warn(`Discord bridge: test pings buttons not moved down (${e.message})`))
    }, 8000)
  }

  /** Les boutons postés en bas de `channel`, puis l'ancien message supprimé
   *  (jamais un moment sans) ; plus aucun rôle de testeurs : l'ancien est
   *  seulement retiré. */
  async function postTestPing(channel) {
    if (!channel) return
    const old = st.settings.testPingMsg
    const buttons = testPingButtons()
    const m = buttons.length
      ? await rest('POST', `/channels/${channel}/messages`, { content: TEST_PING_TEXT, allowed_mentions: { parse: [] }, components: [row(...buttons)] })
      : null
    if (old?.id && old.id !== m?.id) await rest('DELETE', `/channels/${old.channel || channel}/messages/${old.id}`).catch(() => {})
    if (m?.id || old) await saveSettings({ testPingMsg: m?.id ? { channel, id: m.id } : null })
  }

  /** Un bouton des testeurs : le rôle de sa plateforme, pris ou rendu —
   *  revérifié avant d'être donné, comme celui des sorties. */
  async function toggleTesterRole(i, user, key) {
    const p = TEST_PLATFORMS.find((x) => x.key === key)
    const role = p ? st.settings[p.setting] : null
    if (!role || !st.guild) return 'There’s no testers role for these builds yet.'
    const has = (i.member?.roles || []).includes(role)
    if (!has) {
      const problem = await releaseRoleProblem(st.guild, role)
      if (problem) {
        log.warn(`Discord bridge: testers role not given — ${problem}`)
        return '❌ This testers role is unavailable for now (it isn’t safe to hand out) — please tell the developer.'
      }
    }
    try {
      await rest(has ? 'DELETE' : 'PUT', `/guilds/${st.guild}/members/${user.id}/roles/${role}`)
    } catch (e) {
      log.warn(`Discord bridge: testers role not changed (${e.message})`)
      return `❌ I couldn’t change your roles (${e.message}). The bot needs “Manage Roles”, and its role must be above <@&${role}>.`
    }
    return has ? `🔕 You won’t be pinged for new ${p.name} test builds anymore.` : `🧪 You’ll be pinged for each new ${p.name} test build.`
  }

  /** Rôles et salons du serveur, et rôles du bot : de quoi vérifier un rôle
   *  avant de le donner. Gardés 30 s au plus et oubliés à tout changement de
   *  rôle ou de salon (passerelle) : une rafale de choix dans /roles ne les
   *  relit pas à chaque fois. Une lecture ratée n'est pas gardée ; `fresh` :
   *  relus quoi qu'il arrive (réglages du développeur). */
  let facts = null   // { guild, at, value }
  function guildFacts(guild, fresh = false) {
    if (!fresh && facts?.guild === guild && Date.now() - facts.at < 30_000) return facts.value
    const memo = { guild, at: Date.now() }
    memo.value = Promise.all([
      rest('GET', `/guilds/${guild}/roles`).catch(() => null),
      rest('GET', `/guilds/${guild}/channels`).catch(() => null),
      st.me ? rest('GET', `/guilds/${guild}/members/${st.me}`).catch(() => null) : null,
    ]).then(([roles, channels, me]) => {
      const f = { roles: Array.isArray(roles) ? roles : null, channels: Array.isArray(channels) ? channels : null, mine: Array.isArray(me?.roles) ? me.roles : null }
      if ((!f.roles || !f.channels || !f.mine) && facts === memo) facts = null
      return f
    })
    facts = memo
    return memo.value
  }
  const forgetFacts = () => { facts = null }

  /** Pourquoi `role` ne peut pas être donné à qui le demande (rôle des
   *  sorties, /roles) ; null s'il convient. Un rôle géré (bot, Boost…), avec
   *  des permissions, ou qui ouvre un salon (droits accordés au rôle dans les
   *  permissions d'un salon) en faisait cadeau à tout le monde ; un rôle qui
   *  y retire des droits (sanction) se rendait aussi librement, sanction
   *  levée ; au-dessus du rôle le plus haut du bot, Discord refuse de le
   *  donner. `f` : guildFacts ; `known` : le rôle décrit par l'interaction
   *  (/setup, /roles-config). */
  function roleProblem(f, guild, role, known = null, t = EN) {
    if (role === guild) return t('rp_everyone')
    const info = known || f.roles?.find((r) => r.id === role)
    if (!info) return t(f.roles ? 'rp_unreadable' : 'rp_check')
    if (info.managed) return t('rp_managed', role)
    if (BigInt(info.permissions || 0) !== 0n) return t('rp_perms', role)
    if (!f.roles || !f.channels || !f.mine) return t('rp_check')
    const opens = f.channels.find((c) => (c.permission_overwrites || []).some((o) => o.id === role && (BigInt(o.allow || 0) | BigInt(o.deny || 0)) !== 0n))
    if (opens) return t('rp_access', role, opens.id)
    const position = (id) => f.roles.find((r) => r.id === id)?.position
    const top = Math.max(-1, ...f.mine.map((id) => position(id) ?? -1))
    return Number(position(role) ?? info.position) < top ? null : t('rp_above', role)
  }
  async function releaseRoleProblem(guild, role, known = null, fresh = false) {
    return roleProblem(await guildFacts(guild, fresh), guild, role, known)
  }

  /** /release-pings et le bouton du salon des sorties : le rôle mentionné à
   *  chaque sortie, pris ou rendu. Revérifié avant d'être donné : ses droits
   *  ont pu changer depuis /setup. */
  async function toggleReleaseRole(i, user) {
    const role = st.settings.announcementsRole
    if (!role || !st.guild) return 'Release pings aren’t set up yet.'
    const has = (i.member?.roles || []).includes(role)
    if (!has) {
      const problem = await releaseRoleProblem(st.guild, role)
      if (problem) {
        log.warn(`Discord bridge: release role not given — ${problem}`)
        return '❌ Release pings are unavailable for now (the role isn’t safe to hand out) — please tell the developer.'
      }
    }
    try {
      await rest(has ? 'DELETE' : 'PUT', `/guilds/${st.guild}/members/${user.id}/roles/${role}`)
    } catch (e) {
      log.warn(`Discord bridge: release role not changed (${e.message})`)
      return `❌ I couldn’t change your roles (${e.message}). The bot needs “Manage Roles”, and its role must be above <@&${role}>.`
    }
    return has ? '🔕 You won’t be pinged for new versions anymore.' : '🔔 You’ll be pinged when a new version is out.'
  }

  // ── /roles et /roles-config ─────────────────────────────────────────────
  // Rôles proposés : ceux de /setup (sorties, sondages, testeurs de chaque
  // plateforme) et le réglage selfRoles ([{ id, description, emoji }], écrit
  // par /roles-config). Le message pour tous de /roles public:true est
  // retenu (rolesMsg) et suit la liste.
  const ROLE_COOLDOWN = 5000      // un changement par personne, au plus
  const roleChanges = new Map()   // personne → dernier changement

  /** Rôles de /setup proposés d'office par /roles, dans cet ordre : pings
   *  des sorties et des sondages, testeurs de chaque plateforme. */
  const SETUP_ROLES = [
    { setting: 'announcementsRole', emoji: '🔔', desc: 'rp_desc' },
    { setting: 'pollsRole', emoji: '📊', desc: 'rp_desc_polls' },
    { setting: 'testersRole', emoji: '📱', desc: 'rp_desc_ios' },
    { setting: 'testersRoleTv', emoji: '📺', desc: 'rp_desc_tv' },
    { setting: 'testersRoleAndroid', emoji: '🤖', desc: 'rp_desc_android' },
    // Un menu à part par groupe de SERVER_ROLES (plateformes, langues,
    // entraide), rôles créés par /roles-setup.
    ...SERVER_ROLES.filter((r) => r.group).map((r) => ({ setting: r.setting, emoji: r.emoji, desc: r.desc || null, group: r.group })),
  ]
  // Groupes de /roles, dans l'ordre des menus (5 rangées au plus par message).
  const ROLE_GROUPS = [
    { key: 'pings', title: 'rg_pings', pick: 'roles_pick' },
    { key: 'apps', title: 'rg_apps', pick: 'pick_apps' },
    { key: 'langs', title: 'rg_langs', pick: 'pick_langs' },
    { key: 'help', title: 'rg_help', pick: 'pick_help' },
  ]
  // Ce que /server-setup écrivait pour les testeurs dans selfRoles, avant
  // qu'ils soient proposés d'office : remplacé par le texte traduit.
  const OLD_TESTER_DESC = new Set(['Pings for new iPhone test builds (TU Test)', 'Pings for new Apple TV test builds', 'Pings for new Android test builds'])

  /** Rôles proposés par /roles : ceux de /setup, puis ceux de /roles-config
   *  (groupe « pings », 25 au plus : un menu de Discord), puis les autres
   *  groupes. Un rôle de /setup aussi ajouté par /roles-config y prend sa
   *  description et son emoji. */
  function offeredRoles(settings = st.settings) {
    const list = (Array.isArray(settings.selfRoles) ? settings.selfRoles : []).filter((r) => r?.id)
    const auto = []
    for (const s of SETUP_ROLES) {
      const id = settings[s.setting]
      if (!id || auto.some((r) => r.id === id)) continue
      const own = list.find((r) => r.id === id)
      auto.push({ id, setup: s, group: s.group || 'pings', ...(own && !OLD_TESTER_DESC.has(own.description) ? { description: own.description, emoji: own.emoji } : {}) })
    }
    const custom = list.filter((r) => !auto.some((a) => a.id === r.id)).map((r) => ({ ...r, group: 'pings' }))
    return [...[...auto.filter((r) => r.group === 'pings'), ...custom].slice(0, 25), ...auto.filter((r) => r.group !== 'pings')]
  }

  /** Rôle proposé qui n'est plus sûr : ni montré ni donné, et le développeur
   *  le sait (salon d'alertes, une fois par jour). */
  const flagRole = (role, problem) => alertOncePerDay(`role:${role}`,
    `⚠️ **A role offered in /roles isn’t given out**: ${problem} Fix it, or remove it with /roles-config remove.`)
    .catch((e) => log.warn(`Discord bridge: ${e.message}`))

  /** Les rôles proposés qui existent et restent sûrs, prêts pour le menu
   *  (nom, description, emoji). Un rôle supprimé du serveur est passé. */
  function roleOptions(f, t) {
    if (!f.roles || !f.channels || !f.mine) throw new Error(t('rp_check'))
    const out = []
    for (const r of offeredRoles()) {
      const info = f.roles.find((x) => x.id === r.id)
      if (!info) continue
      const problem = roleProblem(f, st.guild, r.id)
      // Rôle de /setup qui ne convient pas (il ouvre un salon…) : passé sans
      // alerte, il sert encore aux mentions ; /roles-config list le signale.
      if (problem) { if (!r.setup) flagRole(r.id, problem); continue }
      out.push({ id: r.id, name: info.name, group: r.group || 'pings', description: r.description || (r.setup?.desc ? t(r.setup.desc) : ''), emoji: r.emoji || r.setup?.emoji || '' })
    }
    return out
  }

  /** Menu des rôles ; `have` (rôles de la personne) coche les siens — sans,
   *  rien n'est coché (message pour tous). */
  const rolesMenu = (custom_id, options, placeholder, { have = null, emojis = true } = {}) => ({
    type: 3, custom_id, placeholder, min_values: have ? 0 : 1, max_values: options.length,
    options: options.map((o) => ({
      label: String(o.name || o.id).slice(0, 100), value: o.id,
      ...(o.description ? { description: String(o.description).slice(0, 100) } : {}),
      ...(emojis && o.emoji ? { emoji: emojiOf(o.emoji) } : {}),
      ...(have ? { default: have.has(o.id) } : {}),
    })),
  })
  /** Un menu par groupe qui a des rôles (ROLE_GROUPS) ; `prefix` : roles:me
   *  (sa réponse à soi) ou roles:pub (message pour tous). */
  const rolesMenus = (prefix, options, t, opts) => ROLE_GROUPS
    .map((g) => [g, options.filter((o) => (o.group || 'pings') === g.key).slice(0, 25)])
    .filter(([, list]) => list.length)
    .map(([g, list]) => row(rolesMenu(`${prefix}:${g.key}`, list, t(g.pick), opts)))
  const menuOptions = (components) => (components || []).flatMap((r) => r.components || [])
    .filter((c) => c.type === 3).flatMap((c) => c.options || [])
  /** Composants d'un message, son menu recoché d'après `have`. */
  const recheck = (components, have) => (components || []).map((r) => ({
    ...r, components: (r.components || []).map((c) => (c.type === 3 ? { ...c, options: (c.options || []).map((o) => ({ ...o, default: have.has(o.value) })) } : c)),
  }))

  /** Message permanent de /roles public:true, en anglais : la liste avec les
   *  descriptions, et le même menu, où rien n'est coché — chaque rôle choisi
   *  y est pris, ou rendu si on l'avait. */
  function rolesPublicMessage(options, emojis = true) {
    const line = (o) => `${emojis && o.emoji ? `${o.emoji} ` : ''}<@&${o.id}>${o.description ? ` — ${o.description}` : ''}`
    const groups = ROLE_GROUPS.map((g) => [g, options.filter((o) => (o.group || 'pings') === g.key)]).filter(([, l]) => l.length)
    const body = groups.map(([g, l]) => `**${EN(g.title)}**\n${l.map(line).join('\n')}`).join('\n\n')
    return {
      embeds: [{
        title: '🏷️ Roles', color: 0x9146ff,
        description: (options.length
          ? `Pick a role in a menu to get it — pick it again to drop it. Only you see the answer.\n\n${body}`
          : 'No roles to pick right now.').slice(0, 4000),
      }],
      components: options.length ? rolesMenus('roles:pub', options, EN, { emojis }) : [],
      allowed_mentions: { parse: [] },
    }
  }

  /** Réglages relus, changés (`patch`) et rangés dans le Worker. */
  async function saveSettings(patch) {
    const settings = { ...((await kvGet('settings').catch(() => null)) || st.settings), ...patch }
    await kvSet('settings', settings)
    st.settings = settings
    return settings
  }

  /** Message pour tous (le dernier posté) remis à jour quand la liste
   *  change ; supprimé entre-temps, il est oublié. */
  async function refreshRolesMessage() {
    const m = st.settings.rolesMsg
    if (!m?.id || !st.guild) return
    const options = roleOptions(await guildFacts(st.guild), EN)
    try {
      await withEmojiFallback((emojis) => rest('PATCH', `/channels/${m.channel}/messages/${m.id}`, rolesPublicMessage(options, emojis)))
    } catch (e) {
      if (e.code !== 10008 && e.code !== 10003) throw e
      await saveSettings({ rolesMsg: null })
    }
  }

  /** /roles : un menu pour soi seul, ses rôles cochés ; public:true
   *  (développeur) : le message pour tous, posté dans ce salon (le précédent
   *  est supprimé). */
  function rolesCommand(i, user) {
    const t = lang(i.locale)
    const asked = opt(i, 'public') === true
    const pub = asked && isAdmin(user.id)
    return deferred(i, async () => {
      if (!st.guild || i.guild_id !== st.guild) return t('roles_none')
      const options = roleOptions(await guildFacts(st.guild), pub ? EN : t)
      if (!options.length) return `${t('roles_none')}${isAdmin(user.id) ? ` ${t('roles_none_admin')}` : ''}`
      if (pub) {
        const m = await withEmojiFallback((emojis) => rest('POST', `/channels/${i.channel_id}/messages`, rolesPublicMessage(options, emojis)))
          .catch((e) => { throw new Error(t('post_failed', e.message)) })
        const old = st.settings.rolesMsg
        await saveSettings({ rolesMsg: { channel: i.channel_id, id: m?.id } })
        if (old?.id && old.id !== m?.id) rest('DELETE', `/channels/${old.channel}/messages/${old.id}`).catch(() => {})
        call({ action: 'audit', what: 'bot.roles', detail: `menu for everyone → #${i.channel_id}`, by: byOf(user) }).catch(() => {})
        return t('posted', i.channel_id)
      }
      const have = new Set(i.member?.roles || [])
      const content = `${t('roles_intro')}${asked ? `\n${t('public_admin_only')}` : ''}`
      const menu = (emojis) => rolesMenus('roles:me', options, t, { have, emojis })
      return { content, components: menu(true), plain: { content, components: menu(false) } }
    })
  }

  /** Menus de /roles. `roles:me` (sa réponse à soi seul) : les rôles cochés
   *  sont voulus, les décochés rendus, puis le menu revient à jour.
   *  `roles:pub` (message pour tous, rien n'y est coché) : chaque rôle choisi
   *  est pris, ou rendu si on l'avait ; réponse visible de soi seul. Un
   *  changement toutes les 5 s au plus par personne. */
  async function onRolesMenu(i, user, which) {
    const t = lang(i.locale)
    const now = Date.now()
    const wait = now - (roleChanges.get(user.id) || 0) < ROLE_COOLDOWN
    if (!wait) {
      if (roleChanges.size > 5000) for (const [id, at] of roleChanges) if (now - at >= ROLE_COOLDOWN) roleChanges.delete(id)
      roleChanges.set(user.id, now)
    }
    if (which === 'pub') {
      // Le menu remis à zéro chez la personne (même message, rien ne change
      // pour les autres) : ses choix y restaient cochés, et repartaient au
      // choix suivant. Refusé (emoji supprimé…) : réponse différée.
      const reset = await respond(i, 7, { components: i.message?.components || [] }).then(() => true, () => false)
      if (!reset) await respond(i, 5, { flags: 64 })
      const data = { content: wait ? t('roles_wait') : (await changeRoles(i, user, t, true)).text, allowed_mentions: { parse: [] } }
      await (reset ? rest('POST', `/webhooks/${st.app}/${i.token}`, { ...data, flags: 64 }) : rest('PATCH', `/webhooks/${st.app}/${i.token}/messages/@original`, data))
        .catch((e) => log.warn(`Discord bridge: roles answer not sent (${e.message})`))
      return
    }
    // Trop tôt : rien ne change, le menu revient aux rôles actuels. L'intro
    // reste au-dessus de l'avis (elle disparaissait du message).
    if (wait) {
      return respond(i, 7, { content: `${t('roles_intro')}\n${t('roles_wait')}`, components: recheck(i.message?.components, new Set(i.member?.roles || [])), allowed_mentions: { parse: [] } })
    }
    await respond(i, 6)
    const r = await changeRoles(i, user, t, false)
    const content = `${t('roles_intro')}\n${r.text}`
    // Options illisibles (erreur) : le menu d'avant, recoché.
    const menu = (emojis) => (!r.options ? recheck(i.message?.components, r.have)
      : rolesMenus('roles:me', r.options, t, { have: r.have, emojis }))
    await withEmojiFallback((emojis) => rest('PATCH', `/webhooks/${st.app}/${i.token}/messages/@original`, { content, components: menu(emojis), allowed_mentions: { parse: [] } }))
      .catch((e) => log.warn(`Discord bridge: roles menu not updated (${e.message})`))
  }

  /** Rôles choisis dans un menu de /roles, donnés ou rendus un par un (PUT
   *  ou DELETE du seul rôle : renvoyer toute la liste de la personne
   *  échouait si elle avait un rôle au-dessus du bot, et écrasait un rôle
   *  donné au même moment par un autre). Seuls ceux encore proposés, sûrs à
   *  cet instant et qui changent vraiment sont touchés ; `toggle` (message
   *  pour tous) : chaque rôle choisi est pris ou rendu. Rend le texte de la
   *  réponse (ce qui a marché, ce qui a raté), les rôles de la personne
   *  après coup et les options du menu (null : illisibles). */
  async function changeRoles(i, user, t, toggle) {
    const have = new Set(i.member?.roles || [])
    try {
      if (!st.guild || i.guild_id !== st.guild) return { text: t('roles_none'), have, options: null }
      const options = roleOptions(await guildFacts(st.guild), t)
      const safe = new Set(options.map((o) => o.id))
      const offered = new Set(offeredRoles().map((r) => r.id))
      const picked = new Set(i.data?.values || [])
      // Menu pour soi : seuls les rôles qu'il montrait (un rôle ajouté à la
      // liste depuis, la personne ne l'a pas vu : il n'est pas rendu), et
      // parmi eux ceux qu'elle a cochés ou décochés — un rôle reçu ou perdu
      // ailleurs depuis l'affichage du menu reste tel quel. Coches du menu
      // illisibles : comparées à ses rôles actuels.
      // Le menu touché seulement : les autres (un par groupe) ne disent rien
      // des rôles de celui-ci.
      const own = (i.message?.components || []).flatMap((r) => r.components || []).find((c) => c.custom_id === i.data?.custom_id)
      const shown = own ? own.options || [] : menuOptions(i.message?.components)
      const ticked = shown.some((o) => 'default' in o) ? new Set(shown.filter((o) => o.default).map((o) => o.value)) : have
      const asked = new Set((toggle ? [...picked] : shown.map((o) => o.value).filter((id) => picked.has(id) !== ticked.has(id)))
        .filter((id) => offered.has(id)))
      const add = []
      const drop = []
      for (const id of asked) {
        const want = toggle ? !have.has(id) : picked.has(id)
        if (want !== have.has(id)) (want ? add : drop).push(id)
      }
      // Revérifiés à l'instant : un rôle qui n'est plus sûr n'est pas donné.
      // Le rendre, si : sinon il ne pouvait plus être retiré par /roles (un
      // refus de Discord, rôle au-dessus du bot, est dit comme un échec).
      const adds = add.filter((id) => safe.has(id))
      const drops = drop
      const skipped = add.length + drop.length - adds.length - drops.length
      // L'un après l'autre : rest attend, sur un 429, le temps demandé
      // (retry_after). Un échec n'empêche pas les autres.
      const done = []
      const failed = []
      let why = ''
      for (const id of [...adds, ...drops]) {
        const give = !have.has(id)
        const mark = `${give ? '+' : '−'}<@&${id}>`
        try {
          await rest(give ? 'PUT' : 'DELETE', `/guilds/${st.guild}/members/${user.id}/roles/${id}`)
          if (give) have.add(id)
          else have.delete(id)
          done.push(mark)
        } catch (e) {
          log.warn(`Discord bridge: role ${id} not ${give ? 'given' : 'removed'} (${e.message})`)
          failed.push(mark)
          why ||= e.message.split(' → ').pop()
        }
      }
      const lines = [done.length ? `✅ ${done.join(' ')}` : failed.length ? '' : t('roles_same')]
      if (failed.length) lines.push(t('roles_error', failed.join(' '), why))
      if (skipped) lines.push(t('roles_skipped', skipped))
      return { text: lines.filter(Boolean).join('\n'), have, options }
    } catch (e) {
      return { text: `❌ ${e.message}`, have, options: null }
    }
  }

  /** Emoji standard, ou emoji de ce serveur : avec un autre, Discord
   *  refuserait le menu. */
  async function emojiOk(s) {
    const m = s.match(CUSTOM_EMOJI)
    if (!m) return UNICODE_EMOJI.test(s)
    return Boolean(await rest('GET', `/guilds/${st.guild}/emojis/${m[3]}`).catch(() => null))
  }

  /** /roles-config add|remove|list : les rôles que propose /roles. Un rôle
   *  n'est accepté que sûr ; les rôles supprimés du serveur sortent de la
   *  liste au passage. */
  async function rolesConfig(i, user) {
    const t = lang(i.locale)
    const sub = i.data?.options?.[0]
    const arg = (name) => sub?.options?.find((o) => o.name === name)?.value
    const role = String(arg('role') || '')
    const f = await guildFacts(st.guild, true)
    const settings = { ...((await kvGet('settings').catch(() => null)) || st.settings) }
    const before = (Array.isArray(settings.selfRoles) ? settings.selfRoles : []).filter((r) => r?.id)
    const list = before.filter((r) => !f.roles || f.roles.some((x) => x.id === r.id))
    const save = async (next, detail = '') => {
      settings.selfRoles = next
      await kvSet('settings', settings)
      st.settings = settings
      if (detail) call({ action: 'audit', what: 'bot.roles', detail, by: byOf(user) }).catch(() => {})
      refreshRolesMessage().catch((e) => log.warn(`Discord bridge: roles message not updated (${e.message})`))
    }
    if (sub?.name === 'add') {
      const problem = roleProblem(f, st.guild, role, i.data?.resolved?.roles?.[role], t)
      if (problem) return `❌ ${problem}`
      const emoji = String(arg('emoji') || '').trim()
      if (emoji && !(await emojiOk(emoji))) return t('rc_bad_emoji')
      const description = String(arg('description') || '').trim().slice(0, 100)
      const at = list.findIndex((r) => r.id === role)
      // Déjà proposé : description et emoji remplacés s'ils sont donnés.
      const entry = { ...list[at], id: role, ...(description ? { description } : {}), ...(emoji ? { emoji } : {}) }
      const next = at >= 0 ? list.map((r, n) => (n === at ? entry : r)) : [...list, entry]
      const ids = new Set([...SETUP_ROLES.filter((s) => !s.group).map((s) => settings[s.setting]).filter(Boolean), ...next.map((r) => r.id)])
      if (ids.size > 25) return t('rc_full')
      await save(next, `${at >= 0 ? 'update' : 'add'} ${role}`)
      return t(at >= 0 ? 'rc_updated' : 'rc_added', role)
    }
    if (sub?.name === 'remove') {
      const next = list.filter((r) => r.id !== role)
      if (next.length !== before.length) await save(next, next.length !== list.length ? `remove ${role}` : '')
      if (SETUP_ROLES.some((s) => settings[s.setting] === role)) return t('rc_setup_stays', role)
      return t(next.length !== list.length ? 'rc_removed' : 'rc_not_listed', role)
    }
    if (list.length !== before.length) await save(list)
    const entries = offeredRoles({ ...settings, selfRoles: list })
    if (!entries.length) return t('rc_empty')
    const lines = entries.map((r) => {
      const problem = roleProblem(f, st.guild, r.id, null, t)
      const emoji = r.emoji || r.setup?.emoji || ''
      const description = r.description || (r.setup ? t(r.setup.desc) : '')
      return `- ${emoji ? `${emoji} ` : ''}<@&${r.id}>${description ? ` — ${description}` : ''}${r.setup ? ` (${t('rc_setup')})` : ''}${problem ? `\n  ⚠️ ${problem}` : ''}`
    })
    const m = settings.rolesMsg?.id ? `\n${t('rc_message', settings.rolesMsg.channel)}` : ''
    return `${t('rc_head')}\n${lines.join('\n')}${m}`.slice(0, 1900)
  }

  // ── /download, /version, /help ──────────────────────────────────────────
  /** JSON d'une adresse : l'objet, false si elle n'existe pas (404), null si
   *  la lecture a raté. */
  async function readJson(url) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'TwitchUnblock-relay' }, signal: AbortSignal.timeout(15_000) })
      if (!r.ok) {
        await r.body?.cancel().catch(() => {})
        return r.status === 404 ? false : null
      }
      return await r.json()
    } catch {
      return null
    }
  }

  /** Version d'une source AltStore (de l'app `name`, ou de la première) :
   *  false si la source n'existe pas, null si elle est illisible. */
  function sourceVersion(src, name = null) {
    if (!src) return src === false ? false : null
    const apps = Array.isArray(src.apps) ? src.apps : []
    const app = name ? apps.find((a) => a?.name === name) : apps[0]
    const v = app?.versions?.[0]?.version || app?.version
    return v ? String(v).slice(0, 40) : null
  }

  /** Android : la dernière version stable (« TwitchUnblock X.Y.N ») et le
   *  dernier build de test (« TU Test … ») s'il est plus récent — null pour
   *  celle qui n'existe pas ; null tout court si la liste est illisible. */
  function androidVersions(list) {
    if (list === false) return { stable: null, test: null }
    if (!Array.isArray(list)) return null
    const when = (r) => Date.parse(r.published_at || r.created_at || 0) || 0
    const newest = (keep) => list.filter((r) => r && !r.draft && keep(r)).sort((a, b) => when(b) - when(a))[0] || null
    const stable = newest((r) => !r.prerelease && /^TwitchUnblock \d/.test(r.name || ''))
    const test = newest((r) => r.prerelease)
    const name = (r, prefix) => String(r.name || r.tag_name || '').replace(prefix, '').trim().slice(0, 40) || null
    return {
      stable: stable ? name(stable, /^TwitchUnblock\s+/) : null,
      test: test && (!stable || when(test) > when(stable)) ? name(test, /^TU Test\s+/) : null,
    }
  }

  /** Extension : la version de sa dernière release (étiquette
   *  connect-vX.Y.Z) — false s'il n'y en a pas, null si la liste est
   *  illisible. */
  function extVersion(list) {
    if (list === false) return false
    if (!Array.isArray(list)) return null
    const when = (r) => Date.parse(r.published_at || r.created_at || 0) || 0
    const rel = list.filter((r) => r && !r.draft && !r.prerelease && /^connect-v\d+\.\d+\.\d+$/.test(r.tag_name || ''))
      .sort((a, b) => when(b) - when(a))[0]
    return rel ? rel.tag_name.slice('connect-v'.length) : false
  }

  /** Dernières versions, lues sur GitHub (sources brutes ; releases
   *  d'Android par l'API publique, sans jeton) et sur le site, gardées
   *  10 min — 1 min quand une lecture a raté. Une version illisible vaut
   *  null (« inconnue ») ; une source ou une sortie qui n'existe pas, false. */
  let versionsMemo = null   // { at, ttl, value }
  function latestVersions() {
    if (versionsMemo && Date.now() - versionsMemo.at < versionsMemo.ttl) return versionsMemo.value
    const memo = { at: Date.now(), ttl: 10 * 60_000 }
    memo.value = Promise.all([
      readJson(IOS_SOURCE), readJson(testSource), readJson(TV_TEST_SOURCE), readJson(TV_STABLE_SOURCE),
      repos.android ? readJson(`${github}/repos/${repos.android}/releases?per_page=30`) : false,
      siteVersion().catch(() => null),
      repos.web ? readJson(`${github}/repos/${repos.web}/releases?per_page=20`) : false,
      readJson(AMO_API),
    ]).then(([main, test, tv, tvStable, apks, web, webRels, amo]) => {
      const v = {
        at: memo.at,
        ios: sourceVersion(main, 'TwitchUnblock'),
        iosTest: sourceVersion(test) || sourceVersion(main, 'TU Test'),
        tvTest: sourceVersion(tv),
        tvStable: sourceVersion(tvStable),
        android: androidVersions(apks),
        web: web || null,
        // Extension : sa dernière release (le zip) et sa version sur Firefox
        // Add-ons ; un objet, pour qu'AMO injoignable ne fasse pas tout relire.
        ext: { zip: extVersion(webRels), amo: amo ? String(amo.current_version?.version || '').slice(0, 20) || null : amo },
      }
      if (Object.values(v).includes(null)) memo.ttl = 60_000
      return v
    })
    versionsMemo = memo
    return memo.value
  }

  /** /version, dans la langue de la personne. */
  async function versionText(t) {
    const v = await latestVersions()
    const b = (x) => (x ? `**${x}**` : t(x === false ? 'v_none' : 'v_unknown'))
    const a = v.android
    const android = !a ? t('v_unknown')
      : a.stable ? `${b(a.stable)}${a.test ? ` · ${t('v_test')} ${b(a.test)}` : ''}`
        : a.test ? t('v_test_only', b(a.test)) : t('v_none')
    return [
      t('v_head'),
      `📱 ${t('v_ios')} ${b(v.ios)} · ${t('v_tu_test')} ${b(v.iosTest)}`,
      `📺 ${t('v_tv')} ${t('v_test')} ${b(v.tvTest)}${v.tvStable ? ` · ${t('v_stable')} ${b(v.tvStable)}` : ''}`,
      `🤖 ${t('v_android')} ${android}`,
      `🌐 ${t('v_web')} ${b(v.web)}`,
      `🧩 ${t('v_ext')} ${b(v.ext?.zip)}${v.ext?.amo && v.ext.amo !== v.ext.zip ? ` · Firefox Add-ons ${b(v.ext.amo)}` : ''}`,
      `-# ${t('v_checked')} <t:${Math.floor(v.at / 1000)}:R>`,
    ].join('\n')
  }

  /** /download : un encadré par plateforme et, dessous, une rangée de
   *  boutons (liens) par plateforme, dans le même ordre (cinq au plus, la
   *  limite de Discord). L'Apple TV n'y a que la source de ses versions
   *  stables : celle des builds de test est dans l'annonce de chacun. */
  function downloadMessage(t, v) {
    const link = (emoji, label, url) => ({ type: 2, style: 5, label, url, emoji: { name: emoji } })
    const code = (url) => `\`\`\`\n${url}\n\`\`\`\n`
    const embed = (title, description) => ({ title, description: description.trim().slice(0, 4000), color: 0x9146ff })
    const a = v?.android
    const android = !a ? '' : `\n${a.stable ? t('dl_latest', a.stable) : a.test ? t('dl_android_test_only', a.test) : t('dl_android_none')}`
    // Source des versions stables de l'Apple TV : montrée, sauf quand on sait
    // qu'elle n'existe pas encore.
    const tvStable = v?.tvStable !== false
    const tv = tvStable ? `${t('dl_tv_source')}\n${code(TV_STABLE_SOURCE)}${v?.tvStable ? t('dl_latest', v.tvStable) : ''}` : t('dl_tv_no_stable')
    // Extension : la version de sa release ; Firefox Add-ons en retard le
    // temps de la relecture de Mozilla, c'est dit.
    const x = v?.ext
    const ext = x?.zip ? `\n${t('dl_latest', x.zip)}${x.amo && compareVersions(x.amo, x.zip) < 0 ? ` · ${t('dl_ext_amo', x.amo)}` : ''}` : ''
    return {
      embeds: [
        embed(t('dl_ios_title'), `${t('dl_ios', IOS_SOURCE)}${v?.ios ? `\n${t('dl_latest', v.ios)}${v.iosTest ? ` · TU Test **${v.iosTest}**` : ''}` : ''}`),
        embed(t('dl_tv_title'), `${t('dl_tv')}\n${tv}\n${t('dl_tv_testers')}`),
        embed(t('dl_android_title'), `${t('dl_android')}${android}`),
        embed(t('dl_web_title'), t('dl_web')),
        embed(t('dl_ext_title'), `${t('dl_ext')}${ext}`),
      ],
      components: [
        row(link('📱', t('b_add_source'), ADD_SOURCE), link('📱', t('b_ipa'), IPA)),
        ...(tvStable ? [row(link('📺', t('b_tv_source'), TV_STABLE_SOURCE))] : []),
        row(link('🤖', t('b_apk'), APK_RELEASES)),
        row(link('🌐', t('b_site'), site), link('🐳', t('b_selfhost'), SELF_HOST)),
        row(link('🦊', t('b_amo'), AMO_PAGE), link('🧩', t('b_ext_zip'), EXT_RELEASE), link('📖', t('b_ext_guide'), EXT_GUIDE)),
      ],
    }
  }

  /** /download : pour soi, dans sa langue ; public:true (développeur) :
   *  posté dans ce salon, en anglais. */
  function downloadCommand(i, user) {
    const t = lang(i.locale)
    const asked = opt(i, 'public') === true
    const pub = asked && isAdmin(user.id)
    return deferred(i, async () => {
      const v = await latestVersions()
      if (!pub) return { ...downloadMessage(t, v), content: asked ? t('public_admin_only') : '' }
      await rest('POST', `/channels/${i.channel_id}/messages`, { ...downloadMessage(EN, v), allowed_mentions: { parse: [] } })
        .catch((e) => { throw new Error(t('post_failed', e.message)) })
      return t('posted', i.channel_id)
    })
  }

  /** /help : les commandes utiles à la personne (celles du développeur, à
   *  lui seul). */
  function helpMessage(i, user) {
    const t = lang(i.locale)
    const admin = isAdmin(user.id)
    const cmd = (c) => c.split(' · ').map((x) => `\`${x}\``).join(' · ')
    const mine = [
      ['/bug', 'h_bug'], ['/idea', 'h_idea'], ['/suggest', 'h_suggest'], ['/suggestions top', 'h_suggestions'], ['/my-reports', 'h_my_reports'],
      ['/live', 'h_live'], ['/top', 'h_top'], ['/live-alerts', 'h_live_alerts'], ['/emote', 'h_emote'],
      ...(admin || offeredRoles().length ? [['/roles', 'h_roles']] : []),
      ...(admin || st.settings.announcementsRole ? [['/release-pings', 'h_release_pings']] : []),
      ...(admin || st.settings.shipped ? [['/shipped-mentions', 'h_shipped_mentions']] : []),
      ['/download', 'h_download'], ['/version', 'h_version'], ['/help', 'h_help'],
    ]
    // Ailleurs que sur le serveur du bot (autres serveurs, MP) : celles de
    // partout seules (ANYWHERE), pour le développeur aussi.
    const here = i.guild_id === st.guild
    const usable = ([c]) => here || ANYWHERE.has(c.slice(1).split(' ')[0])
    const lines = [t('h_head'), ...mine.filter(usable).map(([c, k]) => `${cmd(c)} — ${t(k)}`), `-# ${t('h_replies')}`]
    // Commandes du développeur dans un encadré (4 096 caractères) : à la
    // suite du message (2 000 au plus), les dernières étaient coupées.
    const own = admin ? [t('h_admin'), ...ADMIN_HELP.filter(usable).map(([c, k]) => `${cmd(c)} — ${t(k)}`)] : []
    return {
      content: lines.join('\n').slice(0, 1900),
      ...(own.length ? { embeds: [{ color: 0x9146ff, description: own.join('\n').slice(0, 4000) }] } : {}),
    }
  }

  // ── Petits outils des commandes pour tous ───────────────────────────────
  const sec = (ms) => Math.floor(Number(ms) / 1000)
  /** Texte d'autrui dans du Markdown : sur une ligne, sans mise en forme ni
   *  lien masqué ([texte](adresse)) ni mention. */
  const md = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().replace(/[\\`*_~|[\]<>]/g, '\\$&')
  const discordLink = (...ids) => `https://discord.com/channels/${st.guild}/${ids.join('/')}`
  const linkButton = (label, url, emoji) => ({ type: 2, style: 5, label, url, emoji: { name: emoji } })
  /** Lignes jointes dans `max` caractères : celles de `tail` toujours, celles
   *  de `lines` tant qu'elles tiennent (dans l'ordre). */
  function fit(lines, tail = [], max = 1900) {
    const out = []
    let size = tail.join('\n').length
    for (const l of lines) {
      if (size + l.length + 1 > max) break
      out.push(l)
      size += l.length + 1
    }
    return [...out, ...tail].join('\n')
  }

  // ── /live et /top ───────────────────────────────────────────────────────
  // Données du Worker (actions live et top : la GQL publique de Twitch),
  // gardées 60 s par chaîne (par recherche pour /top) ; une lecture au
  // Worker toutes les 5 s au plus par personne — une réponse gardée ne
  // compte pas. Réponses visibles de la personne seule (de tous avec
  // public:True), dans sa langue.
  const LOOKUP_TTL = 60_000
  const LOOKUP_COOLDOWN = 5000
  const liveCache = new Map()   // chaîne → { at, value: promesse }
  const topCache = new Map()    // « catégorie|langue » → { at, value: promesse }
  const lookups = new Map()     // personne → dernière lecture au Worker
  // public:True : une réponse publique toutes les 10 s au plus par personne,
  // comme /emote (une réponse gardée ne lit pas le Worker : sans ça, elle
  // pourrait remplir un salon) ; plus tôt, elle est pour soi seul.
  const PUBLIC_COOLDOWN = 10_000
  const publicPosts = new Map() // personne → dernière réponse publique
  function wantsPublic(i, user) {
    if (opt(i, 'public') !== true) return false
    const now = Date.now()
    if (now - (publicPosts.get(user.id) || 0) < PUBLIC_COOLDOWN) return false
    if (publicPosts.size > 5000) for (const [id, at] of publicPosts) if (now - at >= PUBLIC_COOLDOWN) publicPosts.delete(id)
    publicPosts.set(user.id, now)
    return true
  }
  // « Open in the app » : une adresse https du Worker qui renvoie vers l'app
  // (twitchunblock://live/<chaîne>) — Discord n'accepte que des liens http(s).
  const openInApp = /^https:\/\//i.test(worker)
  if (!openInApp) log.warn('Discord bridge: FEEDBACK_WORKER isn’t an https address — /live and /top won’t have “Open in the app”')

  /** Réponse gardée, ou lue au Worker (`load`) ; null quand la personne doit
   *  attendre. Une lecture ratée n'est pas gardée. */
  function lookup(cache, key, user, load) {
    const now = Date.now()
    const hit = cache.get(key)
    if (hit && now - hit.at < LOOKUP_TTL) return hit.value
    if (now - (lookups.get(user.id) || 0) < LOOKUP_COOLDOWN) return null
    if (lookups.size > 5000) for (const [id, at] of lookups) if (now - at >= LOOKUP_COOLDOWN) lookups.delete(id)
    if (cache.size > 500) for (const [k, v] of cache) if (now - v.at >= LOOKUP_TTL) cache.delete(k)
    lookups.set(user.id, now)
    const value = load()
    cache.set(key, { at: now, value })
    value.catch(() => { if (cache.get(key)?.value === value) cache.delete(key) })
    return value
  }
  /** Échec d'une lecture au Worker, dans la langue de la personne. */
  const lookupError = (t, e) => (e.data?.reason === 'busy' ? t('live_busy') : e.data?.reason === 'twitch' ? t('live_error') : `❌ ${e.message}`)

  /** Nom de chaîne tapé (« xqc », « @xqc », un lien twitch.tv), en minuscules ; null s'il n'en est pas un. */
  function channelName(raw) {
    const s = String(raw || '').trim().replace(/^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '')
    return /^[a-z0-9_]{1,25}$/i.test(s) ? s.toLowerCase() : null
  }
  const liveButtons = (t, login) => row(linkButton(t('b_watch'), `${site}/${login}`, '🌐'),
    ...(openInApp ? [linkButton(t('b_app'), `${worker}/api/open/live?channel=${login}`, '📱')] : []))
  const uptime = (t, startedAt) => {
    const started = Date.parse(startedAt || '')
    if (!Number.isFinite(started)) return null
    const mins = Math.max(0, Math.floor((Date.now() - started) / 60_000))
    return t('dur', Math.floor(mins / 60), mins % 60)
  }

  /** Encadré de /live (et du menu de /top) : le direct, ou « hors ligne »
   *  avec la date du dernier. */
  function liveMessage(t, d) {
    if (!d?.found) return t('live_none', md(d?.login || '?'))
    const s = d.live
    const author = { name: d.name, url: `${site}/${d.login}`, ...(d.avatar ? { icon_url: d.avatar } : {}) }
    if (!s) {
      const last = Date.parse(d.lastLive || '')
      return {
        embeds: [{
          author, color: 0x6b7280, ...(d.avatar ? { thumbnail: { url: d.avatar } } : {}),
          description: `${t('live_offline', md(d.name))}${Number.isFinite(last) ? `\n${t('live_last', `<t:${sec(last)}:R>`)}` : ''}`,
        }],
        components: [liveButtons(t, d.login)],
      }
    }
    return {
      embeds: [{
        author: { ...author, name: `${d.name} · ${t('live_tag')}` },
        title: String(s.title || d.name).slice(0, 256), url: `${site}/${d.login}`, color: 0xeb0400,
        fields: [
          { name: t('f_category'), value: s.game || '—', inline: true },
          { name: t('f_viewers'), value: t.num(s.viewers), inline: true },
          { name: t('f_uptime'), value: uptime(t, s.startedAt) || '—', inline: true },
        ],
        // Vignette relue chaque minute : Discord garde une image par adresse.
        ...(s.thumb ? { image: { url: `${s.thumb}${s.thumb.includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 60_000)}` } } : {}),
      }],
      components: [liveButtons(t, d.login)],
    }
  }

  /** /live channel: — et un direct choisi dans le menu de /top. */
  function liveCommand(i, user, raw) {
    const t = lang(i.locale)
    const login = channelName(raw)
    if (!login) return respond(i, 4, quiet(t('live_bad')))
    const data = lookup(liveCache, login, user, () => call({ action: 'live', login }))
    if (!data) return respond(i, 4, quiet(t('live_wait')))
    return deferred(i, () => data.then((d) => liveMessage(t, d), (e) => lookupError(t, e)), wantsPublic(i, user))
  }

  /** /top [category] [language]. */
  function topCommand(i, user) {
    const t = lang(i.locale)
    const category = String(opt(i, 'category') || '').replace(/\s+/g, ' ').trim().slice(0, 100)
    const language = TOP_LANGUAGES.includes(opt(i, 'language')) ? opt(i, 'language') : ''
    const data = lookup(topCache, `${category.toLowerCase()}|${language}`, user, () => call({ action: 'top', category, language }))
    if (!data) return respond(i, 4, quiet(t('live_wait')))
    return deferred(i, () => data.then((d) => topMessage(t, d, category), (e) => lookupError(t, e)), wantsPublic(i, user))
  }

  /** /top : les directs en liste (liens vers le site et vers l'app), et un
   *  menu qui ouvre l'encadré de l'un d'eux, celui de /live. */
  function topMessage(t, d, asked) {
    if (d?.notFound) return t('top_cat_none', md(asked))
    const list = Array.isArray(d?.streams) ? d.streams : []
    if (!list.length) return t('top_none')
    const now = Date.now()
    // Le menu ouvre l'encadré sans relire le Worker : ces directs sont gardés.
    for (const s of list) {
      const hit = liveCache.get(s.login)
      if (!hit || now - hit.at >= LOOKUP_TTL) {
        liveCache.set(s.login, { at: now, value: Promise.resolve({ found: true, login: s.login, name: s.name, avatar: s.avatar, live: s, lastLive: null }) })
      }
    }
    const lines = list.map((s, n) => {
      const app = openInApp ? ` · [📱](${worker}/api/open/live?channel=${s.login})` : ''
      const time = uptime(t, s.startedAt)
      return `**${n + 1}. [${md(s.name)}](${site}/${s.login})**${app} — ${md(String(s.title || '').slice(0, 90)) || '—'}\n`
        + `${s.game ? `${md(s.game)} · ` : ''}👁 ${t.num(s.viewers)}${time ? ` · ⏱ ${time}` : ''}`
    })
    return {
      embeds: [{
        title: `🔥 ${t('top_title')}${d.category ? ` — ${d.category}` : ''}${d.language ? ` · ${t.language(d.language)}` : ''}`.slice(0, 256),
        description: lines.join('\n').slice(0, 4000), color: 0x9146ff,
      }],
      components: [row({
        type: 3, custom_id: 'top:pick', placeholder: t('top_pick'),
        options: list.map((s, n) => ({
          label: `${n + 1}. ${s.name}`.slice(0, 100), value: s.login,
          description: `${s.game ? `${s.game} · ` : ''}👁 ${t.num(s.viewers)}`.slice(0, 100),
        })),
      })],
    }
  }

  // ── /my-reports et /suggestions top ─────────────────────────────────────
  /** Peut-il ouvrir ce salon ? Droits du serveur puis du salon (rôles, puis
   *  le membre lui-même), comme Discord les calcule ; non si on ne sait pas. */
  function canView(f, member, channel) {
    const id = member?.user?.id
    if (!id || !channel) return false
    if (id === st.owner) return true
    const c = f?.channels?.find((x) => x.id === channel)
    if (!c || !f.roles) return false
    const mine = new Set(member.roles || [])
    let perms = 0n
    for (const r of f.roles) if (r.id === st.guild || mine.has(r.id)) perms |= BigInt(r.permissions || 0)
    if (perms & 8n) return true   // administrateur
    const ow = c.permission_overwrites || []
    const apply = (o) => { if (o) perms = (perms & ~BigInt(o.deny || 0)) | BigInt(o.allow || 0) }
    apply(ow.find((o) => o.id === st.guild))
    const roles = ow.filter((o) => Number(o.type) === 0 && mine.has(o.id))
    apply({ allow: roles.reduce((a, o) => a | BigInt(o.allow || 0), 0n), deny: roles.reduce((a, o) => a | BigInt(o.deny || 0), 0n) })
    apply(ow.find((o) => Number(o.type) === 1 && o.id === id))
    return Boolean(perms & 1024n)   // voir le salon
  }
  /** Le forum des retours est privé : son lien n'est donné qu'à qui peut l'ouvrir. */
  const forumVisible = async (i, user) => isAdmin(user.id)
    || (Boolean(st.guild && st.forum && i.guild_id === st.guild) && canView(await guildFacts(st.guild), i.member, st.forum))
  /** Liens d'un retour : sa carte publique (suggestion), son post du forum. */
  function reportLinks(t, x, seeForum) {
    const links = []
    if (x.card?.c && x.card?.m) links.push(`[${t('mr_card')}](${discordLink(x.card.c, x.card.m)})`)
    if (seeForum && x.thread) links.push(`[${t('mr_post')}](${discordLink(x.thread)})`)
    return links.length ? ` · ${links.join(' · ')}` : ''
  }

  // Chaque lecture parcourt tous les retours en D1 : réponses du Worker
  // gardées 60 s, celle de /suggestions top pour tous, celles de /my-reports
  // par membre. Un retour, une suggestion ou un vote d'un membre fait relire
  // les siennes (et /suggestions top) ; un changement d'état d'une
  // suggestion, /suggestions top ; une suppression ou un effacement
  // (/delete, /forget-user, corbeille), tout. Une lecture ratée n'est pas
  // gardée.
  const READ_TTL = 60_000
  const reads = new Map()   // « top » ou « mr:<membre> » → { at, value: promesse }
  function keptRead(key, load) {
    const now = Date.now()
    const hit = reads.get(key)
    if (hit && now - hit.at < READ_TTL) return hit.value
    if (reads.size > 5000) for (const [k, v] of reads) if (now - v.at >= READ_TTL) reads.delete(k)
    const value = load()
    reads.set(key, { at: now, value })
    value.catch(() => { if (reads.get(key)?.value === value) reads.delete(key) })
    return value
  }
  /** Après un envoi ou un vote de `who` : ses /my-reports relus, et
   *  /suggestions top avec `top`. */
  function readsChanged(who, top = true) {
    reads.delete(`mr:${who}`)
    if (top) reads.delete('top')
  }

  /** /my-reports : ce que la personne a envoyé depuis Discord — le sien seul,
   *  d'après l'interaction. */
  async function myReports(i, user) {
    const t = lang(i.locale)
    let r
    try { r = await keptRead(`mr:${user.id}`, () => call({ action: 'my-reports', du: user.id })) } catch (e) { return lookupError(t, e) }
    const items = Array.isArray(r?.items) ? r.items : []
    if (!items.length) return t('mr_none')
    const seeForum = await forumVisible(i, user)
    const lines = items.map((x) => `- **${md(x.title) || '—'}** — ${t(x.suggestion ? 'k_suggestion' : `k_${x.kind}`)} · <t:${sec(x.at)}:d> · `
      + `${x.merged ? t('mr_merged') : t(`s_${x.status}`)}${x.suggestion ? ` · 👍 ${t.num(x.votes)}` : ''}${reportLinks(t, x, seeForum)}`)
    return fit([t('mr_head'), ...lines], [...(r.more ? [`-# ${t('mr_more')}`] : []), `-# ${t('h_replies')}`])
  }

  /** /suggestions top : les 10 suggestions ouvertes les plus votées. */
  async function topSuggestions(i, user) {
    const t = lang(i.locale)
    let r
    try { r = await keptRead('top', () => call({ action: 'suggestions', du: user.id })) } catch (e) { return lookupError(t, e) }
    const items = Array.isArray(r?.items) ? r.items : []
    if (!items.length) return t('st_none')
    const seeForum = await forumVisible(i, user)
    return fit([t('st_head'), ...items.map((x, n) => `**${n + 1}.** 👍 ${t.num(x.votes)} — **${md(x.title) || '—'}** · ${t(`s_${x.status}`)}${reportLinks(t, x, seeForum)}`)])
  }

  // ── /suggest : suggestions publiques et votes ───────────────────────────
  // Une suggestion est un retour (Worker : forum, /stats, /my-reports,
  // réponses en message privé) avec une carte publique, en anglais, dans le
  // salon des suggestions (/setup ; à défaut, celui de la commande) : 👍 N
  // pour voter (un vote par membre, un second appui le retire ; compté par
  // le Worker), Planned / Done / Declined pour le développeur — l'état du
  // retour, donc l'étiquette de son post. Le Worker tient le délai entre
  // deux suggestions d'une personne et les plafonds du jour ; le bot retient
  // le dernier envoi pour refuser tout de suite, formulaire pas encore rempli.
  const SUGGEST_COOLDOWN = 10 * 60_000
  const suggested = new Map()   // personne → dernier envoi
  const votePace = new Map()    // personne → dernier vote (un toutes les 2 s)
  const CARD_STATUS = { new: 'Open', seen: 'Open', accepted: 'Planned', progress: 'In progress', test: 'In test build', done: 'Done', refused: 'Declined' }
  const CARD_COLORS = { accepted: 0x3b82f6, progress: 0x3b82f6, done: 0x2ecc71, refused: 0x6b7280 }
  let tagTriedAt = 0

  function suggestCommand(i, user) {
    const t = lang(i.locale)
    const last = suggested.get(user.id) || 0
    if (Date.now() - last < SUGGEST_COOLDOWN) return respond(i, 4, quiet(t('sg_wait', `<t:${sec(last + SUGGEST_COOLDOWN)}:R>`)))
    return respond(i, 9, {
      custom_id: 'suggest',
      title: t('sg_modal').slice(0, 45),
      components: [
        row(textInput('title', t('sg_title'), 1, { min: 5, max: 100, placeholder: t('sg_title_ph') })),
        row(textInput('text', t('sg_desc'), 2, { min: 10, max: 1500, placeholder: t('sg_desc_ph') })),
      ],
    })
  }

  /** Carte publique d'une suggestion. `s` : { title, text, author, avatar }
   *  pour une nouvelle, et { status, votes, open, merged } ; `base` : son
   *  encadré, quand elle est refaite (le texte reste le même). */
  function suggestionCard(key, s, base = null) {
    const status = s.status || 'new'
    const open = s.open ?? !['done', 'refused'].includes(status)
    const embed = base ? {
      title: base.title, description: base.description,
      ...(base.author?.name ? { author: { name: base.author.name, ...(base.author.icon_url ? { icon_url: base.author.icon_url } : {}) } } : {}),
      ...(base.timestamp ? { timestamp: base.timestamp } : {}),
    } : {
      title: `💡 ${s.title}`.slice(0, 256),
      // Écrit par un membre : ni lien masqué ni mention. La barre oblique
      // inverse aussi : « \[x\](adresse) » redevenait un lien masqué.
      description: String(s.text || '').replace(/[\\[\]<>]/g, '\\$&').slice(0, 4000),
      author: { name: `Suggestion from ${s.author}`.slice(0, 256), ...(s.avatar ? { icon_url: s.avatar } : {}) },
      timestamp: new Date().toISOString(),
    }
    const state = s.merged ? 'Merged into another suggestion' : `Status: ${CARD_STATUS[status] || status}`
    return {
      embeds: [{ ...embed, color: CARD_COLORS[status] || 0x9146ff, footer: { text: `${state} · ${open ? 'one vote per member — tap 👍 again to take yours back' : 'voting closed'}` } }],
      components: [row(
        { type: 2, style: open ? 1 : 2, label: String(Math.max(0, Number(s.votes) || 0)), emoji: { name: '👍' }, custom_id: `sv:${key}`, disabled: !open },
        button('Planned', `ss:${key}:accepted`), button('Done', `ss:${key}:done`, 3), button('Declined', `ss:${key}:refused`, 4),
      )],
      allowed_mentions: { parse: [] },
    }
  }
  /** Carte refaite (votes, état), son texte gardé. */
  const editCard = (channel, message, key, s) => (channel && message?.id
    ? rest('PATCH', `/channels/${channel}/messages/${message.id}`, suggestionCard(key, s, message.embeds?.[0] || {}))
      .catch((e) => log.warn(`Discord bridge: suggestion card not updated (${e.message})`))
    : Promise.resolve())
  /** Carte d'une suggestion qui n'est plus là : plus de boutons. */
  const retireCard = (channel, message) => (channel && message?.id
    ? rest('PATCH', `/channels/${channel}/messages/${message.id}`, { components: [] }).catch(() => {})
    : Promise.resolve())
  /** Suggestion supprimée, vue en appuyant sur sa carte : la carte perd ses
   *  boutons, et la corbeille est vidée tout de suite (la carte y attend
   *  peut-être : suppression faite dans /stats, sans post à prévenir). */
  async function cardGone(i) {
    await retireCard(i.channel_id, i.message)
    emptyTrash().catch((e) => log.warn(`Discord bridge: trash — ${e.message}`))
  }

  /** Carte relue (votes, état) après un changement venu d'ailleurs :
   *  étiquette du post, réponse rapide, /stats, fusion. */
  async function refreshCard(key) {
    reads.delete('top')
    const s = await call({ action: 'suggestion', key })
    if (!s?.card?.c || !s.card.m) return
    const m = await rest('GET', `/channels/${s.card.c}/messages/${s.card.m}`).catch(() => null)
    if (m) await editCard(s.card.c, m, key, s)
  }

  /** Formulaire de /suggest envoyé : le retour (Worker), sa carte publique,
   *  l'étiquette de son post, un message privé pour les réponses. */
  async function submitSuggestion(i, user) {
    const t = lang(i.locale)
    const title = field(i, 'title').replace(/\s+/g, ' ')
    const text = field(i, 'text')
    let r
    try {
      r = await call({ action: 'suggest', user: { id: user.id, name: user.global_name || user.username }, title, description: text })
    } catch (e) {
      const why = e.data?.reason
      const retryAt = Number(e.data?.retryAt) || Date.now() + SUGGEST_COOLDOWN
      if (why === 'cooldown') suggested.set(user.id, retryAt - SUGGEST_COOLDOWN)
      const head = why === 'cooldown' ? t('sg_wait', `<t:${sec(retryAt)}:R>`)
        : why === 'daily' ? t('sg_daily') : why === 'paused' ? t('sg_paused') : t('sg_failed', e.message)
      // Le formulaire est perdu : son texte, à recopier.
      return `${head}\n${t('sg_keep')}\n\`\`\`\n${`${title}\n\n${text}`.replace(/`/g, 'ˋ').slice(0, 1600)}\n\`\`\``
    }
    const now = Date.now()
    if (suggested.size > 5000) for (const [id, at] of suggested) if (now - at >= SUGGEST_COOLDOWN) suggested.delete(id)
    suggested.set(user.id, now)
    // Salon des suggestions (/setup) ; à défaut, celui de la commande, si la
    // personne peut y écrire (droits du salon, donnés par l'interaction) :
    // sinon le bot postait sa carte dans un salon en lecture seule (règles,
    // annonces).
    const own = BigInt(i.member?.permissions || 0) & ([10, 11, 12].includes(i.channel?.type) ? 1n << 38n : 1n << 11n)
    const channel = st.settings.suggestions || (own ? i.channel_id : null)
    const card = !channel ? null : await rest('POST', `/channels/${channel}/messages`, suggestionCard(r.key, {
      title, text, author: user.global_name || user.username || 'a member',
      avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64` : null, votes: 0,
    })).catch((e) => { log.warn(`Discord bridge: suggestion card not posted in ${channel} (${e.message})`); return null })
    if (card?.id) await call({ action: 'suggest-card', key: r.key, channel, message: card.id }).catch((e) => log.warn(`Discord bridge: suggestion card not saved (${e.message})`))
    readsChanged(user.id)   // carte comprise
    // Son post du forum (l'ordre des événements du post est gardé) : étiquette et lien.
    if (r.thread) {
      serial(r.thread, () => markSuggestion(r.thread, card?.id ? discordLink(channel, card.id) : null))
        .catch((e) => log.warn(`Discord bridge: suggestion post not tagged (${e.message})`))
    }
    const dm = await sendDm(user.id, `💡 Thanks for your suggestion “${title}”! Members can vote for it, and the developer’s replies will arrive here — answer with the buttons (text or screenshots).`, r.key)
      .then(() => true, () => false)
    return `${card?.id ? t('sg_sent', channel) : t('sg_sent_nocard')}${dm ? t('sg_dm') : t('sg_dm_off')}`
  }

  /** Post du forum d'une suggestion : l'étiquette « Suggestion » (créée si
   *  elle manque et si le bot en a le droit), son état gardé (« New » s'il
   *  n'en a pas encore), et le lien de sa carte. */
  async function markSuggestion(thread, link) {
    if (!st.suggestionTag && st.forum && Date.now() - tagTriedAt > 3600_000) {
      tagTriedAt = Date.now()
      await ensureTags(await rest('GET', `/channels/${st.forum}`).catch(() => null))
    }
    let cur = st.threads.get(thread)
    if (!cur) {
      const c = await rest('GET', `/channels/${thread}`).catch(() => null)
      cur = c?.applied_tags || []
      if (c?.parent_id === st.forum) st.threads.set(thread, cur)
    }
    const tag = st.suggestionTag
    if (tag && !cur.includes(tag)) {
      const next = [tag, ...cur]
      const fresh = st.tagOf.get('new')
      if (fresh && !cur.some((x) => st.stateOf.has(x))) next.push(fresh)
      const tags = next.slice(0, MAX_TAGS)
      st.expected.set(thread, tags)
      try {
        await rest('PATCH', `/channels/${thread}`, { applied_tags: tags })
        st.threads.set(thread, tags)
      } catch (e) {
        st.expected.delete(thread)
        log.warn(`Discord bridge: suggestion tag not set on post ${thread} (${e.message})`)
      }
    }
    if (link) await say(thread, `🗳️ Public card, where members vote: ${link}`)
  }

  /** 👍 N : le vote de la personne, posé ou retiré (Worker), la carte à jour
   *  et une réponse pour elle seule. Votes d'une carte l'un après l'autre :
   *  son compteur suit le dernier. */
  async function onVote(i, user, key) {
    const t = lang(i.locale)
    const now = Date.now()
    if (now - (votePace.get(user.id) || 0) < 2000) return respond(i, 4, quiet(t('v_wait')))
    if (votePace.size > 5000) for (const [id, at] of votePace) if (now - at >= 2000) votePace.delete(id)
    votePace.set(user.id, now)
    await respond(i, 6)
    const reply = (content) => rest('POST', `/webhooks/${st.app}/${i.token}`, quiet(content))
      .catch((e) => log.warn(`Discord bridge: vote answer not sent (${e.message})`))
    return serial(`card:${key}`, async () => {
      let r
      try {
        r = await call({ action: 'suggest-vote', key, du: user.id })
      } catch (e) {
        const why = e.data?.reason
        if (why === 'closed') await editCard(i.channel_id, i.message, key, e.data)
        if (why === 'gone') await cardGone(i)
        if (why === 'closed' || why === 'gone') readsChanged(user.id)
        return reply(why === 'closed' ? t('v_closed') : why === 'gone' ? t('v_gone') : why === 'busy' || why === 'daily' ? t('v_wait') : `❌ ${e.message}`)
      }
      readsChanged(user.id)
      await editCard(i.channel_id, i.message, key, r)
      return reply(t(r.voted ? 'v_added' : 'v_removed', t.num(r.votes)))
    })
  }

  /** Planned / Done / Declined (développeur) : l'état du retour, puis la
   *  carte, l'étiquette du post, la question du correctif et le message
   *  privé à l'auteur, comme pour une étiquette posée à la main. */
  async function onSuggestionStatus(i, user, key, status) {
    const t = lang(i.locale)
    if (!['accepted', 'done', 'refused'].includes(status)) return respond(i, 6)
    await respond(i, 6)
    const reply = (content) => rest('POST', `/webhooks/${st.app}/${i.token}`, quiet(content)).catch(() => {})
    return serial(`card:${key}`, async () => {
      let r
      try {
        r = await call({ action: 'suggest-status', key, status, by: byOf(user) })
      } catch (e) {
        if (e.data?.reason === 'gone') await cardGone(i)
        return reply(e.data?.reason === 'gone' ? t('v_gone') : `❌ ${e.message}`)
      }
      reads.delete('top')
      await editCard(i.channel_id, i.message, key, r)
      if (r.thread && !r.unchanged) {
        await serial(r.thread, async () => {
          remember(r.thread, r)
          await afterTeamUpdate(r.thread, r, r.prev, { card: false })
        }).catch((e) => log.warn(`Discord bridge: suggestion post not updated (${e.message})`))
      }
      return reply(t(r.unchanged ? 'ss_same' : 'ss_set', t(`s_${r.status}`)))
    })
  }

  // ── /app-announce : l'annonce des apps et du site, après un aperçu ──────
  // La même action que /announce et /stats (Worker : mêmes champs, durée de
  // 1 min à 30 jours, mêmes limites, journal d'audit) ; rien ne part sans
  // « Publish ». Aperçus gardés 15 min, en mémoire.
  const previews = new Map()   // identifiant → { title, message, link, hours, at, by }
  const PREVIEW_TTL = 15 * 60_000
  const DURATIONS = ['1h', '6h', '24h', '3d', '7d', '30d']

  /** « 30m », « 6h », « 3d » (« 2 j », « 1.5h »…) en heures — 24 sans rien ;
   *  null hors de 1 minute à 30 jours. */
  function parseHours(raw) {
    const s = String(raw ?? '').trim().toLowerCase().replace(',', '.')
    if (!s) return 24
    const m = s.match(/^(\d+(?:\.\d+)?)\s*(m|mins?|minutes?|h|hours?|d|days?|j|jours?)?$/)
    if (!m) return null
    const n = Number(m[1])
    const unit = (m[2] || 'h')[0]
    const hours = unit === 'm' ? n / 60 : unit === 'd' || unit === 'j' ? n * 24 : n
    return hours >= 1 / 60 - 1e-9 && hours <= 720 ? hours : null
  }

  function appAnnounce(i, user) {
    const t = lang(i.locale)
    const sub = i.data?.options?.[0]
    const arg = (name) => String(sub?.options?.find((o) => o.name === name)?.value ?? '').trim()
    if (sub?.name === 'clear') {
      return deferred(i, async () => { await call({ action: 'announce', clear: true, by: byOf(user) }); return t('aa_cleared') })
    }
    const message = arg('text').slice(0, 500)
    const title = arg('title').slice(0, 80)
    const link = arg('link').slice(0, 300)
    const hours = parseHours(arg('duration'))
    if (hours === null) return respond(i, 4, quiet(t('aa_bad_duration')))
    if (link && !/^https:\/\/[^\s]+$/i.test(link)) return respond(i, 4, quiet(t('aa_bad_link')))
    const now = Date.now()
    for (const [id, p] of previews) if (now - p.at > PREVIEW_TTL) previews.delete(id)
    const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`
    previews.set(id, { title, message, link, hours, at: now, by: user.id })
    return deferred(i, async () => {
      // L'annonce en cours (route publique des apps), qu'elle remplacerait.
      const cur = (await readJson(`${worker}/api/announcement`))?.announcement
      const lines = [t('aa_preview', `<t:${sec(now + hours * 3600_000)}:f>`), ...(cur ? [t('aa_replaces', md(cur.title || cur.message))] : [])]
      return {
        content: lines.join('\n'),
        embeds: [{ ...(title ? { title } : {}), ...(message ? { description: message } : {}), color: 0x9146ff, ...(link ? { fields: [{ name: '🔗', value: link }] } : {}) }],
        components: [row(button(t('b_publish'), `aa:pub:${id}`, 3), button(t('b_cancel'), `aa:no:${id}`))],
      }
    })
  }

  /** Publish / Cancel de l'aperçu (développeur ; visible de lui seul). */
  async function onAnnouncePreview(i, user, choice, id) {
    const t = lang(i.locale)
    const p = previews.get(id)
    const none = { parse: [] }
    if (choice !== 'pub') {
      previews.delete(id)
      return respond(i, 7, { content: t('aa_cancelled'), embeds: [], components: [], allowed_mentions: none })
    }
    // Plus vieux que 15 min (il restait en mémoire jusqu'au /app-announce
    // suivant, et se publiait encore des heures après) ou d'un autre : expiré.
    if (!p || Date.now() - p.at > PREVIEW_TTL || p.by !== user.id) {
      return respond(i, 7, { content: t('aa_expired'), embeds: [], components: [], allowed_mentions: none })
    }
    previews.delete(id)   // un seul envoi, même sur un double appui
    await respond(i, 6)
    try {
      const r = await call({ action: 'announce', title: p.title, message: p.message, link: p.link, hours: p.hours, by: byOf(user) })
      await editOriginal(i, { content: t('aa_published', `<t:${sec(r.announcement.until)}:f>`), components: [], allowed_mentions: none })
    } catch (e) {
      previews.set(id, p)   // l'aperçu reste, pour réessayer
      await editOriginal(i, { content: `❌ ${e.message}`, components: i.message?.components || [], allowed_mentions: none })
    }
  }

  // ── Bienvenue (/setup use: Welcome) ─────────────────────────────────────
  // GUILD_MEMBER_ADD n'arrive qu'avec l'intent privilégié GUILD_MEMBERS, à
  // activer dans le portail : demandée seulement quand un salon de bienvenue
  // est choisi. Refusée par Discord (fermeture 4014), le bot se reconnecte
  // sans elle, coupe la bienvenue (welcomeBlocked, jusqu'au prochain /setup)
  // et prévient dans le salon d'alertes. Arrivées regroupées sur quelques
  // secondes (un message pour plusieurs, qui ne mentionne qu'eux) ; plus de
  // 10 en une minute (raid) : plus aucun message jusqu'à 10 min après la
  // dernière arrivée.
  const WELCOME_RAID = 10
  const welcome = { pending: [], timer: null, joins: [], quietUntil: 0 }
  const wantsMembers = () => Boolean(st.settings.welcome && !st.settings.welcomeBlocked)

  /** Nouvelle session (identification), pour demander GUILD_MEMBERS ou ne
   *  plus la demander. */
  function reidentify() {
    session = null
    seq = null
    if (ws) hangUp(ws)
  }

  /** 4014 avec GUILD_MEMBERS demandée : l'intent n'est pas activée. */
  function membersRefused() {
    st.settings = { ...st.settings, welcomeBlocked: true }
    log.warn('Discord bridge: Discord refused the Server Members intent — welcome messages turned off, reconnecting without it')
    saveSettings({ welcomeBlocked: true }).catch((e) => log.warn(`Discord bridge: welcome setting not saved (${e.message})`))
    alert('⚠️ **Welcome messages are off**: Discord refused the **Server Members Intent**, so I reconnected without it. Turn it on (developer portal → your application → Bot → Privileged Gateway Intents), then run `/setup use: Welcome messages for new members` again in the welcome channel.')
  }

  function onMemberJoin(d) {
    const u = d.user
    if (!u?.id || u.bot || !wantsMembers()) return
    const now = Date.now()
    welcome.joins = [...welcome.joins.filter((at) => now - at < 60_000), now]
    if (welcome.joins.length > WELCOME_RAID || now < welcome.quietUntil) {
      if (now >= welcome.quietUntil) alert(`🚨 **${welcome.joins.length} members joined within a minute** — no welcome messages until 10 minutes after the last arrival.`)
      welcome.quietUntil = now + 10 * 60_000
      welcome.pending = []
      clearTimeout(welcome.timer)
      welcome.timer = null
      return
    }
    welcome.pending.push(u.id)
    welcome.timer ??= setTimeout(() => flushWelcome().catch((e) => log.warn(`Discord bridge: welcome not posted (${e.message})`)), welcomeDelay)
  }

  async function flushWelcome() {
    const ids = [...new Set(welcome.pending)].slice(0, WELCOME_RAID)
    welcome.pending = []
    welcome.timer = null
    const channel = st.settings.welcome
    if (!ids.length || !channel || !wantsMembers() || Date.now() < welcome.quietUntil) return
    const who = ids.map((id) => `<@${id}>`)
    const names = who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who.at(-1)}` : who[0]
    const roles = offeredRoles().length > 0
    await rest('POST', `/channels/${channel}/messages`, {
      content: `👋 Welcome to the TwitchUnblock server, ${names}! TwitchUnblock lets you watch Twitch lives and VODs on iPhone, Apple TV, Android and the web. `
        + `**Download** shows how to install it${roles ? ', **Pick roles** lets you choose your roles' : ''} and **Help** lists what I can do.`,
      // Seuls les nouveaux venus sont mentionnés.
      allowed_mentions: { parse: [], users: ids },
      components: [row(
        { ...button('Download', 'wl:dl', 1), emoji: { name: '📥' } },
        ...(roles ? [{ ...button('Pick roles', 'wl:roles'), emoji: { name: '🏷️' } }] : []),
        { ...button('Help', 'wl:help'), emoji: { name: '📖' } },
      )],
    })
  }

  /** Pied d'une carte du salon à faire : qui l'a ajoutée, avec son avatar. */
  const todoFooter = (user) => ({
    text: `Added by ${user.global_name || user.username}`,
    ...(user.avatar ? { icon_url: `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64` } : {}),
  })

  /** « Add to to-do » (menu d'un message) et /todo : une carte dans le salon
   *  des choses à faire (todoEmbed), avec ses boutons. Le message d'origine
   *  reçoit 📝 : la personne voit que son idée est notée. */
  async function addTodo(i, user) {
    const channel = st.settings.todo
    if (!channel) return 'Pick the to-do channel first: run /setup there with “To-do list”.'
    const footer = todoFooter(user)
    let embed
    if (i.data?.type === 3) {
      const m = i.data?.resolved?.messages?.[i.data?.target_id]
      if (!m) return '❌ Message not found.'
      const author = m.author || {}
      // Message d'un MP : « @me » à la place du serveur.
      const link = `https://discord.com/channels/${i.guild_id || '@me'}/${m.channel_id}/${m.id}`
      const text = String(m.content || '').trim() || String(m.embeds?.[0]?.description || '').trim()
      const files = m.attachments || []
      // 1re image jointe, montrée dans la carte (pas une cachée en spoiler).
      const pic = files.find((a) => !/^SPOILER_/i.test(a.filename || '')
        && (/^image\//.test(a.content_type || '') || /\.(png|jpe?g|gif|webp)$/i.test(a.filename || '')))
      const name = mdName(author.username || author.global_name || 'Unknown')
      embed = todoEmbed({
        ...todoTitleText(text),
        reporter: author.id ? `<@${author.id}> (${name})` : name,
        // Salon du message : celui de l'interaction (le menu s'ouvre dans
        // le salon du message), que Discord joint avec son nom.
        where: channelLink(channelLabel(i.channel), i.guild_id, m.channel_id),
        source: `[Jump to message](${link})${filesNote(files.length)}`,
        image: pic?.url,
        footer,
        timestamp: m.timestamp || new Date().toISOString(),
      })
      // 📝 sur le serveur du bot seulement : ailleurs (MP, autre serveur),
      // il ne peut pas réagir, ou ce ne serait pas sa place.
      if (i.guild_id === st.guild) react(m.channel_id, m.id, '📝')
    } else {
      const text = String(opt(i, 'text') || '').trim()
      if (!text) return 'Nothing to add.'
      embed = todoEmbed({ ...todoTitleText(text), footer, timestamp: new Date().toISOString() })
    }
    await rest('POST', `/channels/${channel}/messages`, { embeds: [embed], components: todoButtons('open'), allowed_mentions: { parse: [] } })
    todoSoon()
    return `📝 Added to <#${channel}>.`
  }

  /** Formulaire « Edit » d'une carte : son titre et son texte (ceux d'une
   *  carte d'avant : tirés de son texte). */
  function todoEditModal(m) {
    const e = m?.embeds?.[0] || {}
    const base = isTodoCard(e) ? { title: e.title || '', text: e.description || '' }
      : todoTitleText(todoFromMessage(m, { me: st.me, guild: st.guild, channel: m?.channel_id })?.text || e.description || '')
    return {
      custom_id: 'todoedit',
      title: 'Edit the to-do card',
      components: [
        row(textInput('title', 'Title', 1, { max: 256, value: base.title })),
        row(textInput('text', 'Details', 2, { max: TODO_TEXT_CARD, required: false, value: base.text })),
      ],
    }
  }

  /** « Add conversation to to-do » (menu du premier message) : les messages
   *  qui le suivent, proposés dans un menu (pour soi seul) pour choisir le
   *  dernier ; addTodoConversation fait la carte. */
  async function pickConversation(i) {
    if (!st.settings.todo) return 'Pick the to-do channel first: run /setup there with “To-do list”.'
    const first = i.data?.resolved?.messages?.[i.data?.target_id]
    if (!first) return '❌ Message not found.'
    // Les messages qui suivent, dans l'ordre (gardés : ceux des personnes).
    const list = await rest('GET', `/channels/${first.channel_id}/messages?after=${first.id}&limit=50`)
    const after = (Array.isArray(list) ? list : []).filter((m) => conversationMessage(m, first.id)).sort(byId)
    if (!after.length) return 'No message after this one yet: use “Add to to-do” for a single message.'
    return conversationPicker(first, after)
  }

  /** Carte « Conversation » : les messages de `first` à `last` (inclus) du
   *  salon `channel`, une seule carte ; 📝 sur le premier. */
  async function addTodoConversation(channel, first, last, user) {
    const todo = st.settings.todo
    if (!todo) return 'Pick the to-do channel first: run /setup there with “To-do list”.'
    if (![channel, first, last].every((v) => /^\d{5,25}$/.test(String(v || ''))) || BigInt(last) <= BigInt(first)) {
      return '❌ Pick a message after the first one.'
    }
    const head = await rest('GET', `/channels/${channel}/messages/${first}`)
    const after = await rest('GET', `/channels/${channel}/messages?after=${first}&limit=100`)
    const list = [head, ...(Array.isArray(after) ? after : [])]
      .filter((m) => m && BigInt(m.id) <= BigInt(last) && conversationMessage(m, first))
      .sort(byId)
    const where = channelLink(channelLabel(await rest('GET', `/channels/${channel}`).catch(() => null)), st.guild, channel)
    const embed = conversationEmbed(list, { guild: st.guild, by: todoFooter(user), where })
    await rest('POST', `/channels/${todo}/messages`, { embeds: [embed], components: todoButtons('open'), allowed_mentions: { parse: [] } })
    react(channel, first, '📝')
    todoSoon()
    return `📝 Conversation (${list.length} messages) added to <#${todo}>.`
  }

  // ── Copie de la liste à faire dans le Worker (todo_mirror) ──────────────
  // Relue dans le salon (TODO_PAGES pages de 100 messages au plus) quelques
  // secondes après un ajout, un Done ou un Reopen (une fois pour une
  // rafale), à la connexion, puis toutes les 15 min (cartes supprimées ou
  // modifiées à la main). Écrite seulement quand elle a changé : son
  // empreinte reste ici (après un redémarrage, une écriture). Une relecture
  // à la fois ; une erreur attend la suivante sans rien gêner d'autre.
  const todoSync = { print: null, timer: null, running: null, again: false, failed: '' }
  // Pièces jointes des cartes ouvertes, par message d'origine : { list,
  // expires, retryAt? } (todoAttachments). Oubliées avec leur carte.
  const todoFiles = new Map()
  let todoFilesFailed = ''

  /** Ajoute leurs pièces jointes (`attachments`) aux cartes ouvertes qui en
   *  annoncent, liens encore valides seulement (voir TODO_FILES_*). Ne lève
   *  jamais d'erreur : un message illisible est retenté plus tard, et une
   *  même erreur n'est notée qu'une fois au journal. */
  async function attachTodoFiles(open) {
    const keep = new Set()
    let fetched = 0
    for (const x of open.filter((y) => y.files && y.origin).slice(0, TODO_FILES_ITEMS)) {
      const [, channel, message] = /\/(\d{5,25})\/(\d{5,25})$/.exec(x.origin) || []
      if (!message) continue
      // Conversation : ses messages relus d'un coup, à partir du premier.
      const last = x.last ? /\/(\d{5,25})$/.exec(x.last)?.[1] : null
      keep.add(message)
      const now = Date.now()
      let c = todoFiles.get(message)
      if ((!c || c.expires - now < TODO_FILES_RENEW) && (c?.retryAt || 0) <= now && fetched < TODO_FILES_FETCH) {
        fetched++
        try {
          c = last
            ? conversationAttachments(await rest('GET', `/channels/${channel}/messages?after=${BigInt(message) - 1n}&limit=100`), message, last, now)
            : todoAttachments(await rest('GET', `/channels/${channel}/messages/${message}`), now)
          todoFilesFailed = ''
        } catch (e) {
          // La cause seule (« 403 (50001) ») : le chemin change d'un message à l'autre.
          const why = String(e.message).replace(/^GET \S+ → /, '')
          if (why !== todoFilesFailed) log.warn(`Discord bridge: to-do attachments not read (${why})`)
          todoFilesFailed = why
          c = { list: c?.list || [], expires: c?.expires || 0, retryAt: now + TODO_FILES_RETRY }
        }
        todoFiles.set(message, c)
      }
      if (c?.list.length && c.expires > now) x.attachments = c.list
    }
    for (const id of todoFiles.keys()) if (!keep.has(id)) todoFiles.delete(id)
  }

  async function writeTodoMirror() {
    const channel = st.settings.todo
    if (!channel || !st.me || !st.guild) return
    // Cartes marquées depuis l'outil du développeur d'abord : la relecture
    // qui suit les voit déjà changées (pas besoin de todoSoon ici).
    await runTodoActions()
    const open = []
    const done = []
    let before = ''
    let full = false
    for (let page = 0; page < TODO_PAGES; page++) {
      const list = await rest('GET', `/channels/${channel}/messages?limit=100${before ? `&before=${before}` : ''}`)
      if (!Array.isArray(list)) throw new Error('unexpected answer from Discord')
      for (const m of list) {
        const x = todoFromMessage(m, { me: st.me, guild: st.guild, channel })
        if (x) (x.done ? done : open).push(x)
      }
      full = list.length === 100
      if (!full) break
      before = list.at(-1).id
    }
    await attachTodoFiles(open)
    const mirror = fitTodoMirror({ at: new Date().toISOString(), channel, open, done, partial: full })
    const { at, ...content } = mirror
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(content)))
    const print = Buffer.from(digest).toString('hex')
    if (print === todoSync.print) return
    await kvSet(TODO_MIRROR_KEY, mirror)
    todoSync.print = print
  }

  /** Relit le salon et copie si besoin ; demandée pendant qu'une relecture
   *  tourne, elle est refaite juste après. Ne lève jamais d'erreur, et une
   *  même erreur n'est notée qu'une fois au journal. */
  function syncTodoMirror() {
    if (todoSync.running) { todoSync.again = true; return todoSync.running }
    todoSync.running = writeTodoMirror()
      .then(() => { todoSync.failed = '' })
      .catch((e) => {
        if (e.message !== todoSync.failed) log.warn(`Discord bridge: to-do copy not updated (${e.message})`)
        todoSync.failed = e.message
      })
      .finally(() => {
        todoSync.running = null
        if (todoSync.again && !stopped) { todoSync.again = false; syncTodoMirror() }
      })
    return todoSync.running
  }

  /** Relecture dans quelques secondes : une seule pour une rafale de Done,
   *  et la carte tout juste changée est alors à jour chez Discord. */
  function todoSoon(delay = 3000) {
    if (!st.settings.todo || stopped) return
    clearTimeout(todoSync.timer)
    todoSync.timer = setTimeout(syncTodoMirror, delay)
    todoSync.timer.unref?.()
  }

  // ── Cartes marquées depuis l'outil du développeur (todo_actions) ────────
  // Demandes relues toutes les 2 min (une lecture) et avant chaque relecture
  // du salon. Chaque carte est rebâtie exactement comme par ses boutons Done
  // / Reopen (todoUpdate, et les boutons de son état), si c'est bien une carte du
  // bot dans le salon à faire ; déjà dans cet état, elle reste telle quelle.
  // Introuvable (supprimée, autre salon, pas une carte du bot) : demande
  // abandonnée, notée une fois au journal. Les demandes traitées sont
  // ensuite retirées par le Worker, à l'identique (`todo-actions-done`) :
  // celles arrivées entre-temps restent pour le passage suivant. Discord ou
  // le Worker en panne : rien n'est retiré, tout est repris au passage
  // suivant (une carte déjà changée n'est pas refaite), et une même erreur
  // n'est notée qu'une fois.
  const todoActs = { running: null, failed: '', missing: new Set() }

  /** Message que Discord ne trouve pas (supprimé, d'un autre salon) ou dont
   *  l'identifiant est refusé : la carte est introuvable. Le reste (salon
   *  fermé au bot, panne) attend le passage suivant. */
  const unknownMessage = (e) => e.code === 10008 || e.code === 50035 || (e.status === 404 && e.code !== 10003)

  /** Applique les demandes ; rend leur nombre (0 : rien à faire). */
  async function applyTodoActions() {
    const channel = st.settings.todo
    if (!channel || !st.me || !st.guild) return 0
    const { cards, entries } = todoActionPlan(await kvGet(TODO_ACTIONS_KEY))
    if (!entries.length) return 0
    for (const { id, state } of cards) {
      let m = null
      try {
        m = await rest('GET', `/channels/${channel}/messages/${id}`)
      } catch (e) {
        if (!unknownMessage(e)) throw e
      }
      const card = m && todoFromMessage(m, { me: st.me, guild: st.guild, channel })
      if (!card) {
        if (!todoActs.missing.has(id)) log.warn(`Discord bridge: to-do card ${id} (from the developer’s tool) not found in the to-do channel — request dropped`)
        if (todoActs.missing.size > 1000) todoActs.missing.clear()
        todoActs.missing.add(id)
        continue
      }
      // Déjà dans cet état : rien. Done / Reopen : une carte « Won't do »
      // compte déjà comme fermée, une carte « In test build » comme ouverte.
      // « Won't do » : seulement si elle ne l'est pas déjà (une carte faite
      // peut y passer, un doublon par exemple).
      if (state === 'test' ? card.status === 'test'
        : state === 'wontdo' ? card.status === 'wontdo'
          : card.done === (state === 'done')) continue
      // Ce que font les boutons Done / Reopen / In test build / Won't do
      // (onComponent, `todo`), sans interaction — annonce comprise.
      const updated = todoUpdate(m, state, { me: st.me, guild: st.guild, channel })
      await rest('PATCH', `/channels/${channel}/messages/${id}`, updated)
      announceCard({ ...m, channel_id: channel, embeds: updated.embeds }).catch(shippedFailed)
    }
    await call({ action: 'todo-actions-done', items: entries })
    return entries.length
  }

  /** Un passage à la fois ; ne lève jamais d'erreur. */
  function runTodoActions() {
    todoActs.running ??= applyTodoActions()
      .then((n) => { todoActs.failed = ''; return n })
      .catch((e) => {
        if (e.message !== todoActs.failed) log.warn(`Discord bridge: to-do cards from the developer’s tool not updated (${e.message})`)
        todoActs.failed = e.message
        return 0
      })
      .finally(() => { todoActs.running = null })
    return todoActs.running
  }

  /** Toutes les 2 min ; la copie de la liste suit (todoSoon) quand des
   *  demandes ont été traitées. */
  async function watchTodoActions() {
    if (await runTodoActions()) todoSoon()
  }

  // ── Salon des nouveautés (/setup use: Shipped) ──────────────────────────
  // Annonces une à une (file « shipped »), SHIPPED_GAP ms d'écart, chacune
  // vérifiée contre le dernier état annoncé (`shipped_seen`) juste avant de
  // partir : un même passage à Done venu par deux chemins ne part qu'une
  // fois. Mémoire illisible (Worker en panne) : rien ne part, noté au journal.
  const shipped = { seen: null, mute: null, loading: null, history: null, failed: '' }
  const staff = (id) => isAdmin(id) || id === st.me

  async function shippedLoad() {
    if (shipped.seen && shipped.mute) return
    shipped.loading ??= Promise.all([kvGet(SHIPPED_SEEN_KEY), kvGet(SHIPPED_MUTE_KEY)])
      .then(([seen, mute]) => {
        shipped.seen = shippedSeenMap(seen)
        shipped.mute = new Set((Array.isArray(mute) ? mute : []).map(String).filter(validId))
      })
      .finally(() => { shipped.loading = null })
    await shipped.loading
  }

  /** Annonce `state` pour l'élément `key` si c'est à faire (shouldAnnounce) :
   *  `build()` (lu seulement alors) rend { title, url?, linkLabel?, kind?,
   *  people?, from?, at? }, ou null pour ne rien poster. Rend true si posté. */
  function announceShipped(key, state, build, { history = false } = {}) {
    if (!st.settings.shipped || !SHIPPED_CODES[state]) return Promise.resolve(false)
    return serial('shipped', async () => {
      const channel = st.settings.shipped
      if (!channel) return false
      await shippedLoad()
      if (!shouldAnnounce(shipped.seen.get(key), state)) return false
      const item = await build()
      if (!item) return false
      await rest('POST', `/channels/${channel}/messages`, shippedMessage({ ...item, state, muted: shipped.mute, history }))
      shipped.failed = ''
      shipped.seen.delete(key)
      shipped.seen.set(key, SHIPPED_CODES[state])
      await kvSet(SHIPPED_SEEN_KEY, fitShippedSeen(shipped.seen))
        .catch((e) => log.warn(`Discord bridge: shipped announcements — memory not saved (${e.message})`))
      if (!history && shippedGap) await sleep(shippedGap)
      return true
    })
  }
  /** Erreur d'une annonce : notée une fois (la même ne se répète pas) ;
   *  refusée par Discord (droits du salon), dite aussi dans les alertes. */
  const shippedFailed = (e, what = 'shipped announcement not posted') => {
    if (e.message === shipped.failed) return
    shipped.failed = e.message
    log.warn(`Discord bridge: ${what} (${e.message})`)
    if (e.status === 403 && st.settings.shipped) {
      alert(`⚠️ I can’t post in the shipped channel <#${st.settings.shipped}> (${String(e.message).replace(/^\S+ \S+ → /, '')}): let me see it, send messages and embed links there.`)
    }
  }

  /** Personnes (pas les bots) qui ont écrit dans une conversation de la
   *  liste à faire, retrouvées par ses liens (premier et dernier message). */
  async function conversationPeople({ first, last }) {
    const [, channel, from] = /\/(\d{5,25})\/(\d{5,25})$/.exec(first) || []
    const to = /\/(\d{5,25})$/.exec(last)?.[1]
    if (!from || !to) return null
    const list = await rest('GET', `/channels/${channel}/messages?after=${BigInt(from) - 1n}&limit=100`)
    const ids = (Array.isArray(list) ? list : [])
      .filter((m) => validId(m?.id) && BigInt(m.id) >= BigInt(from) && BigInt(m.id) <= BigInt(to) && conversationMessage(m, from))
      .sort(byId).map((m) => String(m.author?.id || '')).filter(validId)
    return [...new Set(ids)].map((id) => ({ id }))
  }

  /** Nom affiché d'un membre (ou, parti du serveur, de son compte), sûr en
   *  Markdown ; null si Discord ne le donne pas. Pour l'historique, qui
   *  écrit les noms sans mention. */
  async function displayName(id) {
    const m = st.guild ? await rest('GET', `/guilds/${st.guild}/members/${id}`).catch(() => null) : null
    const u = m?.user || await rest('GET', `/users/${id}`).catch(() => null)
    const name = String(m?.nick || u?.global_name || u?.username || '').trim()
    return name ? mdName(name) : null
  }

  /** Annonce d'une carte de la liste à faire (`m` : la carte telle qu'elle
   *  est après son changement) : son titre, son lien, qui l'a demandée (pas
   *  le développeur). */
  function announceCard(m, { history = false } = {}) {
    const c = shippedCard(m, { me: st.me, guild: st.guild, channel: m?.channel_id || st.settings.todo })
    if (!c) return Promise.resolve(false)
    return announceShipped(`c${c.id}`, c.status, async () => {
      let people = c.people
      // Conversation : qui y a écrit, mentionné ; illisible (MP, salon fermé
      // au bot) : les noms de la carte, sans mention.
      if (c.conversation) {
        const found = await conversationPeople(c.conversation).catch(() => null)
        if (found?.length) people = found
      }
      people = people.filter((p) => !(p.id && staff(String(p.id))))
      if (history) people = await Promise.all(people.map(async (p) => (p.name || !validId(p.id) ? p : { ...p, name: await displayName(p.id) })))
      return {
        title: c.title, url: c.url, kind: 'card', people,
        ...(history && c.at ? { at: c.at } : {}),
      }
    }, { history })
  }

  /** Annonce d'un retour passé à In test build ou Done (afterTeamUpdate). */
  function announceReport(thread, s) {
    return announceShipped(`r${s.key || thread}`, s.status, async () => {
      // Premier message du post (le retour publié par le Worker) : même
      // identifiant que le post.
      const head = await rest('GET', `/channels/${thread}/messages/${thread}`).catch(() => null)
      return shippedReportItem({ s, head, guild: st.guild, staff })
    })
  }

  /** Historique, une fois (au premier choix du salon, `shippedHistory`
   *  « pending ») : les cartes déjà Done, de la plus ancienne à la plus
   *  récente, une toutes les `shippedPace` ms, sans notifier personne, puis
   *  « done ». Interrompu (redémarrage, salon retiré, erreur de Discord) :
   *  repris au démarrage suivant, sans reposter celles déjà annoncées. */
  function shippedHistoryRun() {
    shipped.history ??= (async () => {
      const todo = st.settings.todo
      if (!st.me || !st.guild) return
      const cards = []
      if (todo) {
        let before = ''
        for (let page = 0; page < SHIPPED_HISTORY_PAGES; page++) {
          const list = await rest('GET', `/channels/${todo}/messages?limit=100${before ? `&before=${before}` : ''}`)
          if (!Array.isArray(list)) throw new Error('unexpected answer from Discord')
          for (const m of list) if (shippedCard(m, { me: st.me, guild: st.guild, channel: todo })?.status === 'done') cards.push(m)
          if (list.length < 100) break
          before = list.at(-1).id
        }
      }
      cards.sort(byId)
      let posted = 0
      for (const m of cards) {
        if (stopped || !st.settings.shipped) return
        if (await announceCard({ ...m, channel_id: m.channel_id || todo }, { history: true })) {
          posted++
          await sleep(shippedPace)
        }
      }
      if (stopped || !st.settings.shipped) return
      await saveSettings({ shippedHistory: 'done' })
      log.log(`Discord bridge: shipped history — ${posted} done to-do card(s) posted`)
    })()
      .catch((e) => shippedFailed(e, 'shipped history stopped — it resumes at the next start'))
      .finally(() => { shipped.history = null })
    return shipped.history
  }

  /** Coupe (`off`) ou remet les notifications des annonces pour `id` ; rend
   *  false si c'était déjà le cas. */
  function setShippedMute(id, off) {
    return serial('shipped-mute', async () => {
      await shippedLoad()
      if (shipped.mute.has(id) === off) return false
      if (off && shipped.mute.size >= SHIPPED_MUTE_MAX) throw new Error('too many people')
      const next = new Set(shipped.mute)
      if (off) next.add(id)
      else next.delete(id)
      await kvSet(SHIPPED_MUTE_KEY, [...next])
      shipped.mute = next
      return true
    })
  }

  /** Réponse (pour la personne seule, dans sa langue) après un choix : ce
   *  qui est fait, et le bouton pour revenir en arrière. */
  async function shippedMuteAnswer(t, id, off) {
    const where = st.settings.shipped ? `<#${st.settings.shipped}>` : t('sm_channel')
    try {
      const changed = await setShippedMute(id, off)
      return {
        content: t(off ? (changed ? 'sm_off' : 'sm_already_off') : (changed ? 'sm_on' : 'sm_already_on'), where),
        components: [row({ type: 2, style: 2, label: t(off ? 'b_sm_on' : 'b_sm_off'), emoji: { name: off ? '🔔' : '🔕' }, custom_id: off ? 'shm:on' : 'shm:off' })],
      }
    } catch (e) {
      log.warn(`Discord bridge: shipped mentions not saved (${e.message})`)
      return { content: t('sm_failed') }
    }
  }

  /** Bouton 🔕 / 🔔 : sous une annonce, seulement pour les personnes qu'elle
   *  mentionne (les autres : la commande) ; dans la réponse pour soi seul,
   *  il bascule de nouveau. */
  async function onShippedMention(i, user, which) {
    const t = lang(i.locale)
    const off = which !== 'on'
    if (Number(i.message?.flags || 0) & 64) {
      await respond(i, 6)
      return editOriginal(i, { components: [], ...(await shippedMuteAnswer(t, user.id, off)), allowed_mentions: { parse: [] } })
    }
    if (!mentionedIds(i.message?.content).includes(user.id)) return respond(i, 4, quiet(t('sm_not_you')))
    return deferred(i, () => shippedMuteAnswer(t, user.id, off))
  }

  const publishing = new Set()   // brouillons de notes en cours de publication
  async function onComponent(i, user) {
    const [kind, a, b] = String(i.data?.custom_id || '').split(':')
    // Boutons d'un message privé : « Reply » (texte seul) et « Send
    // screenshots » (captures, texte facultatif).
    if (kind === 'ur') {
      return respond(i, 9, {
        custom_id: `ureply:${a}`,
        title: 'Reply to the developer',
        components: [row(textInput('text', 'Your message', 2, { min: 1, max: 2000 }))],
      })
    }
    if (kind === 'us') {
      return respond(i, 9, {
        custom_id: `ushots:${a}`,
        title: 'Send screenshots to the developer',
        components: [
          labelled('Screenshots', fileUpload('pics'), `${PHOTO_TYPES} — up to ${MAX_PHOTOS}`),
          labelled('Message (optional)', { type: 4, custom_id: 'text', style: 2, required: false, max_length: 2000 }),
        ],
      })
    }
    if (kind === 'rp') return deferred(i, () => toggleReleaseRole(i, user))
    if (kind === 'tp') return deferred(i, () => toggleTesterRole(i, user, a))
    if (kind === 'roles') return onRolesMenu(i, user, a)
    // Menu de /top, vote d'une suggestion, boutons du message de bienvenue
    // (les réponses de /download, /roles et /help, pour soi seul).
    if (kind === 'top') return liveCommand(i, user, i.data?.values?.[0])
    if (kind === 'sv') return onVote(i, user, a)
    // 🔕 / 🔔 du salon des nouveautés (pour la personne mentionnée).
    if (kind === 'shm') return onShippedMention(i, user, a)
    if (kind === 'wl') {
      if (a === 'dl') return downloadCommand(i, user)
      if (a === 'roles') return rolesCommand(i, user)
      return respond(i, 4, { flags: 64, ...helpMessage(i, user), allowed_mentions: { parse: [] } })
    }
    if (!isAdmin(user.id)) return adminOnly(i)
    const thread = i.channel_id
    switch (kind) {
      case 'ss': return onSuggestionStatus(i, user, a, b)
      case 'aa': return onAnnouncePreview(i, user, a, b)
      // Carte du salon à faire : un état (In test build, Done, Won't do,
      // Reopen) ou son formulaire Edit. « In progress » (cartes de ce midi)
      // vaut « In test build ».
      case 'todo': {
        if (a === 'edit') return respond(i, 9, todoEditModal(i.message))
        const to = a === 'progress' ? 'test' : a
        if (!Object.hasOwn(TODO_STATUSES, to) || !i.message) return respond(i, 4, quiet('Unknown action.'))
        const updated = todoUpdate(i.message, to, { me: st.me, guild: st.guild, channel: i.channel_id })
        await respond(i, 7, updated)
        todoSoon()
        // In test build ou Done : annoncée dans le salon des nouveautés.
        announceCard({ ...i.message, channel_id: i.channel_id, embeds: updated.embeds }).catch(shippedFailed)
        return
      }
      // Dernier message choisi dans le menu de « Add conversation to to-do »
      // (pickConversation) : le menu laisse place au résultat.
      case 'todoconv': {
        await respond(i, 6)
        const text = await addTodoConversation(a, b, i.data?.values?.[0], user)
          .catch((e) => `❌ Not added: ${e.message}`)
        await editOriginal(i, { content: text, components: [], allowed_mentions: { parse: [] } })
        return
      }
      case 'qr': {
        const q = QUICK[Number(a)]
        if (!q) return
        await respond(i, 6)
        try {
          const prev = (await stateOf(thread))?.status
          const r = await call({ action: 'reply', thread, message: q.text, ...(q.status ? { status: q.status } : {}), by: byOf(user) })
          remember(thread, r)
          await editOriginal(i, { content: `${i.message?.content || ''}\n✅ Sent: “${q.label}”`.slice(0, 1900), components: i.message?.components })
          await afterTeamUpdate(thread, r, prev)
        } catch (e) {
          await say(thread, `❌ Reply not sent: ${e.message}`)
        }
        return
      }
      case 'fx': {
        await respond(i, 6)
        try {
          await call({ action: 'fix', thread, platform: a, by: byOf(user) })
          const where = { ios: 'the app', web: 'the website', both: 'the app and the website', tvos: 'the Apple TV app', android: 'the Android app' }[a]
          await editOriginal(i, { content: where ? `✅ I’ll tell the user when the fix is live in ${where}.` : 'OK, I won’t tell the user.', components: [] })
        } catch (e) {
          await editOriginal(i, { content: `❌ ${e.message}`, components: [] })
        }
        return
      }
      case 'del': {
        if (a !== 'yes') return respond(i, 7, { content: 'Cancelled.', components: [] })
        await respond(i, 6)
        let r
        try {
          r = await call({ action: 'delete', thread, by: byOf(user) })
        } catch (e) {
          await editOriginal(i, { content: `❌ ${e.message}`, components: [] })
          return
        }
        forget(thread)
        reads.clear()
        // Carte publique d'une suggestion : dans la corbeille du Worker, vidée tout de suite.
        if (r?.card) emptyTrash().catch((e) => log.warn(`Discord bridge: trash — ${e.message}`))
        await editOriginal(i, { content: 'Deleted.', components: [] })
        try {
          await rest('DELETE', `/channels/${thread}`)
        } catch (e) {
          await rest('PATCH', `/channels/${thread}`, { archived: true, locked: true }).catch(() => {})
          await editOriginal(i, { content: `Report deleted, but this post couldn’t be (${e.message}): it’s closed instead — delete it by hand.`, components: [] })
        }
        return
      }
      case 'rel': {
        const head = String(i.message?.content || '').split('\n')[0]
        if (a === 'del') {
          await kvSet(`draft_${b}`, null, 60).catch(() => {})
          call({ action: 'audit', what: 'release.discard', detail: b, by: byOf(user) }).catch(() => {})
          return respond(i, 7, { content: `${head}\n🗑️ Discarded.`, components: [] })
        }
        const channel = st.settings.announcements
        if (!channel) return respond(i, 4, { flags: 64, content: 'Pick the announcements channel first: run /setup there with “Release announcements”.' })
        if (publishing.has(b)) return respond(i, 4, { flags: 64, content: 'Already being published.' })
        publishing.add(b)
        await respond(i, 6)
        try {
          const draft = await kvGet(`draft_${b}`).catch(() => null)
          if (!draft?.text) return editOriginal(i, { content: `${head}\n❌ This draft expired.`, components: [] })
          // Rôle des sorties, et celui de la plateforme des notes de version
          // (« iPhone & iPad », « Website »…) ; résultats d'un sondage : le
          // rôle des sorties seul.
          const platform = DRAFT_PLATFORM_ROLE[String(b).split('-')[0]]
          const roles = [...new Set([st.settings.announcementsRole, platform && st.settings[platform]].filter(Boolean))]
          await sendChunks(channel, (roles.length ? `${roles.map((r) => `<@&${r}>`).join(' ')} ` : '') + draft.text,
            { allowed_mentions: { parse: [], roles } })
          await kvSet(`draft_${b}`, null, 60).catch(() => {})
          call({ action: 'audit', what: 'release.publish', detail: b, by: byOf(user) }).catch(() => {})
          await editOriginal(i, { content: `${head}\n✅ Published in <#${channel}>.`, components: [] })
        } catch (e) {
          await editOriginal(i, { content: `${head}\n❌ Not published: ${e.message}`, components: i.message?.components })
        } finally {
          publishing.delete(b)
        }
        return
      }
      case 'fg': return forgetConfirm(i, user, a, b)
    }
  }

  async function onModal(i, user) {
    const [kind, a] = String(i.data?.custom_id || '').split(':')
    if (kind === 'suggest') return deferred(i, () => submitSuggestion(i, user))
    // « Edit » d'une carte du salon à faire : titre et texte changés sur
    // place, son état gardé.
    if (kind === 'todoedit') {
      if (!isAdmin(user.id)) return adminOnly(i)
      const title = field(i, 'title')
      if (!i.message || !title) return respond(i, 4, quiet('❌ Card not found, or the title is empty.'))
      const ctx = { me: st.me, guild: st.guild, channel: i.channel_id }
      const status = todoFromMessage(i.message, ctx)?.status || 'open'
      await respond(i, 7, todoUpdate(i.message, status, ctx, { title, text: field(i, 'text') }))
      todoSoon()
      return
    }
    if (kind === 'report') {
      return deferred(i, async () => {
        const what = a === 'idea' ? 'idea' : 'report'
        // Capture de l'option de la commande : téléchargée maintenant (son
        // lien expire), rangée par le Worker avec le retour.
        const photos = await photosOf(takeShot(user), { reduce: true })
        const r = await call({
          action: 'create', kind: a === 'idea' ? 'idea' : 'bug',
          message: field(i, 'text'), where: field(i, 'where'), photos: photos.ok,
          user: { id: user.id, name: user.global_name || user.username },
        })
        readsChanged(user.id, false)   // son /my-reports
        const dm = await sendDm(user.id, `👋 Thanks for your ${what}! It was sent to the developer — their replies will arrive here, and you can answer with the buttons (text or screenshots).`, r.key)
          .then(() => true, () => false)
        return `Thanks! Your ${what} was sent to the developer.` + (dm
          ? ' Replies will come in a direct message.'
          : ' I couldn’t send you a direct message: allow DMs from this server’s members (Privacy settings) to get the replies.')
          + skippedNote(photos.skipped) + unsavedNote(photos.ok.length, r)
      })
    }
    if (kind === 'ureply') {
      return deferred(i, async () => {
        await call({ action: 'userReply', key: a, du: user.id, message: field(i, 'text') })
        return 'Sent! The developer will see it.'
      })
    }
    if (kind === 'ushots') {
      return deferred(i, async () => {
        const text = field(i, 'text')
        const photos = await photosOf(uploads(i, 'pics'), { reduce: true })
        if (!text && !photos.ok.length) {
          return photos.skipped ? `❌ Nothing sent: the file was too big, or not a ${PHOTO_TYPES} image.` : '❌ Attach a screenshot (or use “Reply” to write a message).'
        }
        const r = await call({ action: 'userReply', key: a, du: user.id, message: text, photos: photos.ok })
        return 'Sent! The developer will see it.' + skippedNote(photos.skipped) + unsavedNote(photos.ok.length, r)
      })
    }
    if (kind === 'announce') {
      if (!isAdmin(user.id)) return adminOnly(i)
      const buttons = announceAction(field(i, 'action'))
      if (buttons === undefined) {
        return respond(i, 4, { flags: 64, content: '❌ Nothing published: in “Report buttons”, write bug, idea or both (or leave it empty).' })
      }
      return deferred(i, async () => {
        const r = await call({
          action: 'announce', title: field(i, 'title'), message: field(i, 'message'),
          link: field(i, 'link'), ...(buttons ? { buttons } : {}), hours: Number(field(i, 'hours')) || 24, by: byOf(user),
        })
        return `Announcement live in the app and on the website until <t:${Math.floor(r.announcement.until / 1000)}:f>.`
      })
    }
    if (kind === 'poll') {
      if (!isAdmin(user.id)) return adminOnly(i)
      return deferred(i, async () => {
        const r = await call({
          action: 'poll', question: field(i, 'question'), options: field(i, 'options'),
          multi: /^(y|yes|o|oui|1|true)$/i.test(String(field(i, 'multi') || '').trim()),
          hours: Number(field(i, 'hours')) || 24, by: byOf(user),
        })
        return `Poll live in the app and on the website until <t:${Math.floor(r.poll.until / 1000)}:f>: “${r.poll.question}” (${r.poll.options.length} choices${r.poll.multi ? ', several per person' : ', one per person'}). Its results will be posted in the alerts channel when it ends, or with /poll-end.`
      })
    }
  }

  /** Résultats d'un sondage fini, une fois : dans le salon d'alertes, avec
   *  « Publish » vers le salon des annonces, comme les notes de version. Un
   *  à la fois : /poll-end et le passage des 10 min, au même moment, les
   *  postaient deux fois. `poll_done` : les derniers sondages postés (le
   *  dernier seul, avant ; une lecture ratée abandonne, sans doublon). */
  function postPollResults(poll, results) {
    return serial('poll-results', () => postPollResultsOnce(poll, results))
  }
  async function postPollResultsOnce(poll, results) {
    if (!poll) return
    const done = await kvGet('poll_done')
    const ids = Array.isArray(done) ? done : done ? [done] : []
    if (ids.includes(poll.id)) return
    const markDone = () => kvSet('poll_done', [...ids, poll.id].slice(-20), 30 * 86400)
    const voters = results?.voters || 0
    const lines = poll.options.map((o, n) => {
      const c = results?.counts?.[n] || 0
      return `- ${o} — **${voters ? Math.round((c / voters) * 100) : 0}%** (${c})`
    })
    const text = `📊 **Poll results — ${poll.question}**\n${lines.join('\n')}\n\n${voters} ${voters === 1 ? 'voter' : 'voters'}${poll.multi ? ' · several choices per person' : ''}`
    if (!st.settings.alerts) {
      log.log(`Discord bridge: poll ${poll.id} ended (no /setup alerts channel for its results)`)
      await markDone()
      return
    }
    const id = `poll-${poll.id}`.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 50)
    await kvSet(`draft_${id}`, { text }, 30 * 86400)
    await sendChunks(st.settings.alerts, text)
    // Marqué posté une fois le texte parti seulement : une erreur de Discord
    // le laissait « posté » sans qu'il le soit, et il n'était jamais reposté.
    await markDone()
    const where = st.settings.announcements ? `<#${st.settings.announcements}>` : 'the announcements channel (pick it with /setup)'
    await say(st.settings.alerts, `📝 **Poll results draft**\n“Publish” posts the text above in ${where}.`, {
      components: [row(button('Publish', `rel:pub:${id}`, 3), button('Discard', `rel:del:${id}`, 4))],
    })
  }

  /** Sondage arrivé au bout de sa durée : ses résultats (toutes les 10 min).
   *  D'abord ceux du précédent, fini puis remplacé avant ce passage
   *  (`previous`, Worker à jour) : un sondage lancé moins de 10 min après la
   *  fin de l'autre, sans /poll-end, les faisait perdre. */
  async function checkPoll() {
    const r = await call({ action: 'poll-state' })
    if (r?.previous?.poll) await postPollResults(r.previous.poll, r.previous.results)
    if (r?.poll?.ended) await postPollResults(r.poll, r.results)
  }

  // ── Surveillance ────────────────────────────────────────────────────────
  async function alert(text) {
    if (st.settings.alerts) await sendChunks(st.settings.alerts, text).catch((e) => log.warn(`Discord bridge: alert not posted (${e.message})`))
    else log.warn(`Discord bridge alert (no /setup alerts channel): ${text}`)
  }

  /** Workers (principal et secours), ntfy, webhook : prévenu à la panne,
   *  puis au retour. */
  async function watchHealth() {
    // État gardé en mémoire : relu dans le Worker lui-même, il revenait vide
    // pendant sa panne — l'alerte repartait toutes les 5 min, et le retour
    // n'était jamais annoncé. La copie du Worker ne sert qu'après un redémarrage.
    if (!st.alerts) st.alerts = (await kvGet('alerts').catch(() => null)) || null
    const prev = st.alerts || {}
    const next = { ...prev }
    // La racine répond sans base de données (un Worker de secours n'en a
    // pas : /api/push/key y vaut 503) et passe en 429 au quota du jour.
    const probe = async (base) => {
      try {
        const r = await fetch(`${base}/`, { signal: AbortSignal.timeout(15_000) })
        return r.ok ? null : `HTTP ${r.status}${r.status === 429 ? ' — daily request quota reached?' : ''}`
      } catch {
        return 'unreachable'
      }
    }
    const checks = [['w:main', 'Main Worker', worker], ...fallbacks.map((f, n) => [`w:fb${n}`, 'Fallback Worker', f])]
    for (const [id, name, base] of checks) {
      const problem = await probe(base)
      if (problem && !prev[id]) { await alert(`⚠️ **${name} failing**: ${problem}\n<${base}>`); next[id] = Date.now() }
      if (!problem && prev[id]) { await alert(`✅ **${name} is back** after ${Math.max(1, Math.round((Date.now() - prev[id]) / 60000))} min.`); next[id] = 0 }
    }
    const h = await call({ action: 'health' }).catch(() => null)
    if (h) {
      const until = h.ntfy?.until || 0
      if (until && !prev.ntfy) {
        await alert(`⚠️ **ntfy notifications paused** until <t:${Math.floor(until / 1000)}:t> (${h.ntfy.code === 42908 ? 'daily quota reached' : `429${h.ntfy.code ? `, code ${h.ntfy.code}` : ''}`}).`)
        next.ntfy = until
      }
      if (!until && prev.ntfy) { await alert('✅ **ntfy notifications are going out again.**'); next.ntfy = 0 }
      const hook = h.webhook
      if (hook && hook.ok === false && !['missing'].includes(hook.detail) && hook.at && hook.at !== prev.hookAt) {
        await alert(`⚠️ **Discord webhook delivery failed**: HTTP ${hook.status || '—'}${hook.detail ? ` — ${hook.detail}` : ''}`)
        next.hookAt = hook.at
      }
    }
    st.alerts = next
    if (JSON.stringify(next) !== JSON.stringify(prev)) await kvSet('alerts', next).catch(() => {})
  }

  /** CI de l'app, du site et de l'app Android : un échec, une alerte (une
   *  seule fois). Mémoire illisible (Worker injoignable) : passage abandonné
   *  — prise pour un premier passage, elle refaisait l'alerte des échecs déjà
   *  signalés. */
  async function watchActions() {
    const stored = await kvGet('runs')
    const seen = stored || { since: Date.now() - 15 * 60_000, ids: [] }
    let changed = false
    // Départ par dépôt : Android, ajouté après coup (ses échecs n'étaient
    // jamais signalés), compte à partir de maintenant, sans rejouer les
    // échecs d'avant.
    if (!seen.from) seen.from = { [repos.ios]: seen.since, [repos.web]: seen.since }
    for (const [name, repo] of [['iOS app', repos.ios], ['Website', repos.web], ['Android app', repos.android]]) {
      if (!repo) continue
      if (!seen.from[repo]) { seen.from[repo] = stored ? Date.now() : seen.since; changed = true }
      const since = Math.max(seen.since, seen.from[repo])
      const data = await gh(`/repos/${repo}/actions/runs?per_page=15&status=completed`)
      for (const run of data?.workflow_runs || []) {
        if (run.conclusion !== 'failure' || seen.ids.includes(run.id) || Date.parse(run.updated_at) < since) continue
        await alert(`❌ **${name} — “${run.name}” failed** on \`${run.head_branch}\` (\`${String(run.head_sha).slice(0, 7)}\`)\n<${run.html_url}>`)
        seen.ids.push(run.id)
        changed = true
      }
    }
    if (changed) { seen.ids = seen.ids.slice(-100); await kvSet('runs', seen) }
    else if (!stored) await kvSet('runs', seen)
  }

  async function siteVersion() {
    const src = await fetchText(`${site}/assets/js/usage.js?ts=${Date.now()}`)
    return src?.match(/SITE_VERSION = '([^']+)'/)?.[1] || null
  }

  /** Brouillon des notes de version dans le salon privé ; « Publish » le
   *  poste dans le salon des annonces. */
  async function draftRelease(kind, v, rel) {
    let text
    if (kind === 'ios') {
      const items = bullets(rel?.body)
      text = `**TwitchUnblock ${v} — iOS app**\n${items.join('\n') || '- Improvements and fixes'}\n\nUpdate from your source (Feather, SideStore, AltStore…) or download the IPA: <${rel.html_url}>`
    } else {
      const src = await fetchText(`${site}/assets/js/changelog.js?ts=${Date.now()}`)
      const items = src ? changelogItems(src, v) : []
      text = `**TwitchUnblock website — ${v}**\n${items.map((x) => `- ${x}`).join('\n') || '- Improvements and fixes'}\n\n<${site}>`
    }
    if (!st.settings.alerts) { log.log(`Discord bridge: new ${kind} version ${v} (no /setup alerts channel for its draft)`); return }
    const id = `${kind}-${v}`.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 50)
    await kvSet(`draft_${id}`, { text }, 30 * 86400)
    await sendChunks(st.settings.alerts, text)
    const where = st.settings.announcements ? `<#${st.settings.announcements}>` : 'the announcements channel (pick it with /setup)'
    await say(st.settings.alerts, `📝 **Release notes draft — ${kind === 'ios' ? 'iOS app' : 'website'} ${v}**\n“Publish” posts the text above in ${where}.`, {
      components: [row(button('Publish', `rel:pub:${id}`, 3), button('Discard', `rel:del:${id}`, 4))],
    })
  }

  /** Nouveau build de test dans le salon des testeurs (/setup testers) : un
   *  message par plateforme, qui ne mentionne que ses testeurs à elle
   *  (/setup ; sans rôle choisi, personne). iPhone : « TU Test », dans la
   *  source principale ; Apple TV : sa source de test pour ATVLoadly (la
   *  même app que la stable, donc une autre source) ; Android : l'APK. */
  async function postTestBuild(rel, platform = /^tv-test-/.test(rel.tag_name || '') ? 'tv' : 'ios') {
    const channel = st.settings.testers
    if (!channel) return
    const role = { ios: st.settings.testersRole, tv: st.settings.testersRoleTv, android: st.settings.testersRoleAndroid }[platform] || null
    const items = bullets(rel.body).slice(0, 12)
    const head = {
      ios: `📱 **New iPhone test build: ${rel.name}**`,
      tv: `📺 **New Apple TV test build: ${rel.name}**`,
      android: `🤖 **New Android test build: ${rel.name}**`,
    }[platform]
    const how = {
      ios: `Update **TU Test** from the main source <${IOS_SOURCE}> (AltStore, SideStore, Feather…), or download the IPA: <${rel.html_url}>`,
      tv: `Add the Apple TV test source <${TV_TEST_SOURCE}> in ATVLoadly for automatic updates, or install it with Xcode (see the README): <${rel.html_url}>`,
      android: `Download the APK (phones, tablets and Android TV): <${rel.html_url}>`,
    }[platform]
    await sendChunks(channel, `${role ? `<@&${role}> ` : ''}${head}\n${items.join('\n')}\n\n${how}`,
      { allowed_mentions: role ? { parse: [], roles: [role] } : { parse: [] } })
  }

  /** Sorties : app (GitHub, versions stables et de test) et site (version
   *  en ligne). Nouvelle version stable : brouillon des notes, et le Worker
   *  prévient les retours qui l'attendaient. La première fois, on retient.
   *  Mémoire illisible (Worker injoignable) : passage abandonné — prise
   *  pour un premier passage, les sorties parues entre-temps étaient notées
   *  sans brouillon ni annonce aux testeurs. */
  async function watchReleases() {
    const seen = (await kvGet('seen')) || {}
    const next = { ...seen }
    const rels = await gh(`/repos/${repos.ios}/releases?per_page=50`)
    if (Array.isArray(rels)) {
      // La plus récemment publiée de chaque sorte : l'API ne les trie pas par
      // date (tv-test-10 arrivait après tv-test-6, et n'était jamais annoncée).
      const latest = (keep) => rels.filter(keep)
        .sort((a, b) => Date.parse(b.published_at || b.created_at || 0) - Date.parse(a.published_at || a.created_at || 0))[0]
      const stable = latest((r) => !r.prerelease && !r.draft && /^TwitchUnblock \d/.test(r.name || ''))
      const test = latest((r) => r.prerelease && /^test-/.test(r.tag_name || ''))
      const tv = latest((r) => r.prerelease && /^tv-test-/.test(r.tag_name || ''))
      if (stable) {
        const v = stable.name.replace(/^TwitchUnblock\s+/, '').trim()
        if (!seen.ios || compareVersions(v, seen.ios) > 0) {
          if (seen.ios) await draftRelease('ios', v, stable)
          next.ios = v
        }
      }
      const num = (tag) => Number(String(tag || '').match(/(\d+)$/)?.[1]) || 0
      if (test && num(test.tag_name) > num(seen.iosTest)) { if (seen.iosTest) await postTestBuild(test); next.iosTest = test.tag_name }
      if (tv && num(tv.tag_name) > num(seen.tvTest)) { if (seen.tvTest) await postTestBuild(tv, 'tv'); next.tvTest = tv.tag_name }
      // App Apple TV stable (« TwitchUnblock TV 0.1.N ») : retenue pour
      // prévenir les retours qui attendaient son correctif, sans brouillon.
      const tvStable = latest((r) => !r.prerelease && !r.draft && /^TwitchUnblock TV \d/.test(r.name || ''))
      const tvos = tvStable?.name.replace(/^TwitchUnblock TV\s+/, '').trim()
      if (tvos && (!seen.tvos || compareVersions(tvos, seen.tvos) > 0)) next.tvos = tvos
    }
    // App Android (son dépôt), version stable « TwitchUnblock X.Y.N » : pareil.
    const apks = repos.android ? await gh(`/repos/${repos.android}/releases?per_page=20`) : null
    if (Array.isArray(apks)) {
      const stable = apks.filter((r) => !r.prerelease && !r.draft && /^TwitchUnblock \d/.test(r.name || ''))
        .sort((a, b) => Date.parse(b.published_at || b.created_at || 0) - Date.parse(a.published_at || a.created_at || 0))[0]
      const android = stable?.name.replace(/^TwitchUnblock\s+/, '').trim()
      if (android && (!seen.android || compareVersions(android, seen.android) > 0)) next.android = android
      // Build de test Android (« TU Test 0.1.N », étiquette test-N) : annoncé
      // aux testeurs Android, comme ceux de l'iPhone et de l'Apple TV.
      const anum = (tag) => Number(String(tag || '').match(/(\d+)$/)?.[1]) || 0
      const atest = apks.filter((r) => r.prerelease && !r.draft && /^test-/.test(r.tag_name || ''))
        .sort((x, y) => anum(y.tag_name) - anum(x.tag_name))[0]
      if (atest && anum(atest.tag_name) > anum(seen.androidTest)) {
        if (seen.androidTest) await postTestBuild(atest, 'android')
        next.androidTest = atest.tag_name
      }
    }
    const web = await siteVersion()
    if (web && (!seen.web || compareVersions(web, seen.web) > 0)) {
      if (seen.web) await draftRelease('web', web)
      next.web = web
    }
    if (JSON.stringify(next) !== JSON.stringify(seen)) await kvSet('seen', next)
    if (next.ios || next.web || next.tvos || next.android) {
      const r = await call({ action: 'released', ios: next.ios, web: next.web, tvos: next.tvos, android: next.android }).catch(() => null)
      if (r?.notified) log.log(`Discord bridge: ${r.notified} user(s) told their fix is live`)
    }
  }

  /** Posts « Done » ou « Declined » sans activité depuis un jour :
   *  archivés (une réponse de la personne les rouvre). */
  async function tidy() {
    if (!st.guild || !st.forum) return
    const data = await rest('GET', `/guilds/${st.guild}/threads/active`).catch(() => null)
    const now = Date.now()
    for (const th of data?.threads || []) {
      if (th.parent_id !== st.forum) continue
      const status = (th.applied_tags || []).map((t) => st.stateOf.get(t)).find(Boolean)
      if (status !== 'done' && status !== 'refused') continue
      if (now - snowflakeTime(th.last_message_id || th.id) < 24 * 3600_000) continue
      await rest('PATCH', `/channels/${th.id}`, { archived: true }).catch((e) => log.warn(`Discord bridge: post ${th.id} not archived (${e.message})`))
    }
  }

  /** Résumé du jour : retours à traiter, fréquentation de la veille,
   *  notifications, versions. */
  async function postSummary(channel, { needWorker = false } = {}) {
    if (!channel) return false
    const [fb, statsText, seen] = await Promise.all([
      call({ action: 'summary' }).catch(() => null),
      fetchText(`${worker}/api/stats`),
      kvGet('seen').catch(() => null),
    ])
    let stats = null
    try { stats = statsText ? JSON.parse(statsText) : null } catch {}
    // Résumé du matin, Worker injoignable (ni retours ni stats) : rien n'est
    // posté (null), l'horloge réessaie plus tard (voir summaryClock).
    if (needWorker && !fb && !stats) return null
    const lines = [`☀️ **Daily summary** — <t:${Math.floor(Date.now() / 1000)}:D>`]
    if (fb) {
      lines.push(`**Reports**: ${fb.awaitingCount} awaiting your reply · ${fb.new24h} new in 24 h · ${fb.open} open`)
      for (const a of fb.awaiting.slice(0, 8)) {
        lines.push(`• ${a.thread ? `<#${a.thread}>` : `\`${a.key}\``} “${a.excerpt}” — waiting since <t:${Math.floor(a.since / 1000)}:R>`)
      }
    }
    if (stats) {
      const y = new Date(Date.now() - 86400_000).toISOString().slice(0, 10)
      const act = stats.activeDaily?.find((d) => d.date === y)
      const nw = stats.daily?.find((d) => d.date === y)
      const pu = stats.push?.daily?.find((d) => d.date === y)
      const fresh = nw ? (nw.newIos || 0) + (nw.newWeb || 0) + (nw.newTv || 0) + (nw.newAndroid || 0) : 0
      if (act) lines.push(`**Users yesterday**: ${act.total} active (iOS ${act.ios} · web ${act.web} · Apple TV ${act.tvos || 0} · Android ${act.android || 0})${nw ? ` · ${fresh} new` : ''}`)
      if (pu) lines.push(`**Live notifications sent yesterday**: ${(pu.ok_web || 0) + (pu.ok_ntfy || 0)} (web ${pu.ok_web || 0} · ntfy ${pu.ok_ntfy || 0})`)
    }
    if (seen) {
      lines.push(`**Versions**: app ${seen.ios || '?'} · website ${seen.web || '?'}${seen.tvos ? ` · Apple TV ${seen.tvos}` : ''}`
        + `${seen.android ? ` · Android ${seen.android}` : ''}${seen.iosTest ? ` · latest test build ${seen.iosTest}` : ''}`)
    }
    if (lines.length === 1) return false
    await sendChunks(channel, lines.join('\n'))
    return true
  }

  function localTime(d = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: summaryTz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(d)
    const get = (t) => parts.find((p) => p.type === t)?.value
    return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) }
  }

  /** Prochain essai du résumé du jour après un raté (Worker, Discord). */
  let summaryRetryAt = 0
  async function summaryClock() {
    const now = localTime()
    // Dès l'heure prévue et jusqu'à minuit : seule l'heure exacte était
    // essayée, et un bot arrêté pendant cette heure-là perdait le résumé.
    if (now.hour < summaryHour || st.summaryDay === now.day || !st.settings.alerts || Date.now() < summaryRetryAt) return
    st.summaryDay = now.day
    if ((await kvGet('summary_day').catch(() => null)) === now.day) return
    await kvSet('summary_day', now.day)
    let posted = null
    try {
      posted = await postSummary(st.settings.alerts, { needWorker: true })
    } catch (e) {
      log.log(`Discord bridge: daily summary not posted (${e.message})`)
    }
    if (posted !== null) return
    // Raté : marques retirées, nouvel essai dans 10 min (la marque était
    // posée avant le travail, et le résumé perdu pour la journée).
    st.summaryDay = null
    summaryRetryAt = Date.now() + 10 * 60_000
    await kvSet('summary_day', '').catch(() => {})
  }

  /** Posts des retours supprimés dans /stats (liste `trash` écrite par le
   *  Worker, qui ne peut pas les supprimer lui-même), et cartes publiques des
   *  suggestions supprimées ou effacées (« card:<salon>:<message>:<suggestion> ») :
   *  supprimés ici, au mot du Worker et toutes les 10 min. Rend ceux qui sont partis. */
  async function emptyTrash() {
    if (!st.forum) return []
    const list = await kvGet('trash').catch(() => null)
    if (!Array.isArray(list) || !list.length) return []
    const done = []
    for (const t of list.slice(0, 50)) {
      const id = String(t)
      const card = /^card:(\d{5,25}):(\d{5,25}):(fb_[a-z0-9]+_[0-9a-f]+)$/.exec(id)
      if (card) {
        if (await trashCard(card[1], card[2], card[3])) done.push(t)
        continue
      }
      if (!/^\d{5,25}$/.test(id)) { done.push(t); continue }
      try {
        // Seulement un post du forum des retours : tout autre salon ou fil
        // que le bot peut gérer, mis dans la liste, était supprimé.
        const parent = st.threads.has(id) ? st.forum : (await rest('GET', `/channels/${id}`))?.parent_id || null
        if (parent !== st.forum) {
          log.warn(`Discord bridge: ${id} isn’t a post of the reports forum — not deleted`)
          done.push(t)
          continue
        }
        await rest('DELETE', `/channels/${id}`)
      } catch (e) {
        // Déjà supprimé (10003) : rien à faire ; autre refus : retenté plus tard.
        if (e.code !== 10003) { log.warn(`Discord bridge: post ${id} not deleted (${e.message})`); continue }
      }
      forget(id)
      done.push(t)
    }
    if (done.length) {
      reads.clear()   // /my-reports et /suggestions top gardés : sans ce qui est parti
      // Retirés sur place par le Worker : relue puis réécrite ici, la liste
      // perdait un post qu'il y ajoutait entre les deux. Worker d'avant
      // (action inconnue : 400), comme avant. Pas mise à jour : ces posts,
      // déjà partis (10003), en sortiront au passage suivant.
      await call({ action: 'trash-done', ids: done.map(String) }).catch(async (e) => {
        if (e.status !== 400) throw e
        const now = (await kvGet('trash').catch(() => null)) || []
        await kvSet('trash', now.filter((t) => !done.includes(t)), 7 * 86400)
      }).catch((e) => log.warn(`Discord bridge: trash list not updated (${e.message})`))
      log.log(`Discord bridge: ${done.length} post(s) or suggestion card(s) of deleted reports removed`)
    }
    return done
  }

  /** Carte d'une suggestion supprimée (corbeille) : supprimée seulement si
   *  c'est bien une carte de suggestion postée par le bot — celle de cette
   *  suggestion (son bouton 👍), ou une carte déjà retirée (sans boutons).
   *  Sans cette vérification, tout message que le bot peut supprimer, mis
   *  dans la liste, partirait. Vrai quand elle n'est plus à traiter ; faux :
   *  retentée plus tard. */
  async function trashCard(channel, message, key) {
    if (!st.me) return false   // pas encore connecté : auteur invérifiable
    try {
      const m = await rest('GET', `/channels/${channel}/messages/${message}`)
      const buttons = (m?.components || []).flatMap((r) => r.components || [])
      const ours = m?.author?.id === st.me && /^Suggestion from /.test(String(m.embeds?.[0]?.author?.name || ''))
        && (buttons.some((b) => b.custom_id === `sv:${key}`) || !buttons.length)
      if (!ours) {
        log.warn(`Discord bridge: message ${message} isn’t the card of this suggestion — not deleted`)
        return true
      }
      await rest('DELETE', `/channels/${channel}/messages/${message}`)
    } catch (e) {
      // Déjà supprimée (message ou salon inconnu) : rien à faire ; autre refus : retentée plus tard.
      if (e.code !== 10008 && e.code !== 10003) { log.warn(`Discord bridge: suggestion card ${message} not deleted (${e.message})`); return false }
    }
    return true
  }

  async function heartbeat() {
    emptyTrash().catch((e) => log.warn(`Discord bridge: trash — ${e.message}`))
    // Worker plus ancien (sans sondages ni modèles) : refus attendu, rien à signaler.
    checkPoll().catch(() => {})
    refreshTemplates().catch(() => {})
    const c = await call({ action: 'config' })
    if (c.forum !== st.forum || c.guild !== st.guild) {
      log.log(`Discord bridge: the webhook moved to channel ${c.forum}`)
      const newGuild = c.guild !== st.guild
      Object.assign(st, { forum: c.forum, guild: c.guild, labels: c.labels || st.labels })
      if (newGuild) {
        const g = await rest('GET', `/guilds/${c.guild}`).catch(() => null)
        st.owner = g?.owner_id || null
        await registerCommands()
      }
      st.threads.clear()
      st.parents.clear()
      st.states.clear()
      const forum = await rest('GET', `/channels/${c.forum}`).catch(() => null)
      st.forumType = forum?.type ?? null
      await ensureTags(forum)
    }
    // Retours dont l'envoi a raté (Discord injoignable…) : rattrapés.
    backfill()
  }

  /** Celles de partout (globales, ANYWHERE) d'abord, puis celles du serveur.
   *  Globales refusées (Discord injoignable, app qui ne les accepte pas) :
   *  les anciennes sont retirées et toutes vont sur le serveur, comme avant,
   *  jusqu'au prochain démarrage (pas de commande en double sur le serveur). */
  async function registerCommands() {
    if (!st.app || !st.guild) return
    let anywhere = true
    try {
      await rest('PUT', `/applications/${st.app}/commands`, GLOBAL_COMMANDS)
    } catch (e) {
      anywhere = false
      log.warn(`Discord bridge: commands for other servers and DMs not registered (${e.message}) — this server gets them all`)
      await rest('PUT', `/applications/${st.app}/commands`, []).catch(() => {})
    }
    try {
      await rest('PUT', `/applications/${st.app}/guilds/${st.guild}/commands`, anywhere ? GUILD_COMMANDS : COMMANDS)
      log.log(`Discord bridge: ${COMMANDS.length} slash commands ready${anywhere ? ` (${GLOBAL_COMMANDS.length} usable anywhere)` : ''}`)
    } catch (e) {
      log.warn(`Discord bridge: slash commands not registered (${e.message}) — invite the bot again with the applications.commands scope (README)`)
    }
  }

  // ── Exploitation : pics, base, tâche planifiée, quotas, versions ───────
  // Une alerte par mesure et par jour (UTC) au plus : mémoire `ops_alerts`
  // gardée par le Worker (un redémarrage ne les refait pas), avec l'état de
  // la tâche planifiée (muette depuis…).
  const num = (n) => Number(n || 0).toLocaleString('en-US')
  const pct = (n, max) => (max > 0 ? Math.round((Number(n || 0) / max) * 100) : 0)
  const mb = (bytes) => `${(Number(bytes || 0) / 1048576).toFixed(1)} MB`
  const ago = (ms) => `<t:${Math.floor(ms / 1000)}:R>`
  function dur(ms) {
    const m = Math.floor(Math.max(0, ms) / 60_000)
    if (m < 1) return `${Math.round(Math.max(0, ms) / 1000)} s`
    if (m < 60) return `${m} min`
    const h = Math.floor(m / 60)
    return h < 48 ? `${h} h ${m % 60} min` : `${Math.floor(h / 24)} d ${h % 24} h`
  }
  let opsMemo = null
  let opsLoad = null   // lecture de la mémoire, une seule, attendue par tous
  async function opsAlerts() {
    const day = new Date().toISOString().slice(0, 10)
    // watchOps et watchQuotas partent ensemble au démarrage : chacun lisait
    // la mémoire et posait sa propre copie, l'alerte notée par l'un était
    // perdue, et refaite au passage suivant.
    opsLoad ??= kvGet('ops_alerts').catch(() => null)
    const stored = await opsLoad
    opsMemo ??= stored || {}
    if (opsMemo.day !== day) opsMemo = { ...opsMemo, day, sent: [] }
    return opsMemo
  }
  const saveOpsAlerts = () => kvSet('ops_alerts', opsMemo, 3 * 86400)
    .catch((e) => log.warn(`Discord bridge: alerts memory not saved (${e.message})`))
  /** Alerte `id` une fois par jour (UTC) au plus. */
  async function alertOncePerDay(id, text) {
    const memo = await opsAlerts()
    if (memo.sent.includes(id)) return
    memo.sent = [...memo.sent, id].slice(-100)
    await alert(text)
    await saveOpsAlerts()
  }

  /** État du Worker, toutes les 5 min : plafonds du jour à 80 %, base à 70 %
   *  de sa taille maximale, tâche planifiée muette depuis 5 min (puis
   *  revenue). Worker d'avant (action inconnue : 400) : rien. */
  async function watchOps() {
    const o = await call({ action: 'ops' }).catch((e) => { if (e.status === 400) return null; throw e })
    if (!Array.isArray(o?.caps)) return
    for (const c of o.caps) {
      if (!(c.max > 0) || c.n < 0.8 * c.max) continue
      await alertOncePerDay(`cap:${c.id}`, `📈 **${c.label}: ${pct(c.n, c.max)}% of today’s cap** (${num(c.n)} / ${num(c.max)}, UTC day). Past it, more are refused until midnight UTC.`)
    }
    if (o.db?.max > 0 && o.db.bytes >= 0.7 * o.db.max) {
      await alertOncePerDay('db', `🗄️ **Database at ${pct(o.db.bytes, o.db.max)}%** of D1’s ${mb(o.db.max)} (free plan): ${mb(o.db.bytes)}. New reports stop at ${mb(o.db.pauseAt)}; once full, nothing can be written any more (backups, counts, notifications).`)
    }
    // Tâche planifiée : muette depuis 5 min, puis revenue (une alerte chacune).
    const last = Number(o.cron?.at) || 0
    if (!last) return   // jamais notée (Worker tout juste à jour)
    const memo = await opsAlerts()
    const silent = Date.now() - last > 5 * 60_000
    if (silent && !memo.cron) {
      memo.cron = last
      await alert(`⏱️ **Scheduled task silent**: no run since ${ago(last)} — live notifications and the relay watch are stopped. Check the Worker’s Cron Trigger (Cloudflare → Workers & Pages → the Worker → Settings → Triggers).`)
      await saveOpsAlerts()
    } else if (!silent && memo.cron) {
      const gap = Date.now() - memo.cron
      memo.cron = 0
      await alert(`✅ **Scheduled task running again** (silent for about ${dur(gap)}).`)
      await saveOpsAlerts()
    }
  }

  // Quotas gratuits de Cloudflare, par jour UTC, pour tout le compte du Worker
  // principal (le secours est sur un autre compte). Sans jeton : coupé.
  const cfOn = /^[0-9a-f]{32}$/i.test(String(cloudflare.account || '')) && Boolean(cloudflare.token)
  const CF_QUOTAS = [
    ['requests', 'Worker requests', 100_000, 'past it, the main Worker answers 1027 until midnight UTC and the apps switch to the fallback'],
    ['rowsRead', 'D1 rows read', 5_000_000, 'past it, D1 refuses reads until midnight UTC'],
    ['rowsWritten', 'D1 rows written', 100_000, 'past it, D1 refuses writes until midnight UTC (backups, reports, counts, notifications)'],
  ]
  /** Requêtes des Workers et lignes D1 lues et écrites du jour, par l'API
   *  GraphQL Analytics (jeton en lecture seule). Valeurs écrites dans la
   *  requête : dates calculées ici, compte vérifié (32 caractères hexa). */
  /** Une requête GraphQL Analytics sur le compte (`fields` : ses champs) →
   *  le compte ; lève avec le message de Cloudflare. */
  async function cfAccount(fields) {
    const query = `{ viewer { accounts(filter: { accountTag: "${cloudflare.account}" }) { ${fields} } } }`
    const r = await fetch(cloudflareApi, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cloudflare.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(20_000),
    })
    const j = await r.json().catch(() => null)
    if (!r.ok || j?.errors?.length) throw new Error(String(j?.errors?.[0]?.message || `HTTP ${r.status}`).slice(0, 200))
    const acc = j?.data?.viewer?.accounts?.[0]
    if (!acc) throw new Error('account not found (CLOUDFLARE_ACCOUNT_ID, or the token’s account)')
    return acc
  }
  async function cfQuotas() {
    const now = new Date()
    const day = now.toISOString().slice(0, 10)
    const until = now.toISOString().replace(/\.\d+Z$/, 'Z')
    const acc = await cfAccount(`
      workers: workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: "${day}T00:00:00Z", datetime_leq: "${until}" }) { sum { requests } }
      d1: d1AnalyticsAdaptiveGroups(limit: 10000, filter: { date_geq: "${day}", date_leq: "${day}" }) { sum { rowsRead rowsWritten } }`)
    const sum = (list, k) => (Array.isArray(list) ? list : []).reduce((n, g) => n + (Number(g?.sum?.[k]) || 0), 0)
    return { at: Date.now(), day, requests: sum(acc.workers, 'requests'), rowsRead: sum(acc.d1, 'rowsRead'), rowsWritten: sum(acc.d1, 'rowsWritten') }
  }
  /** Les requêtes D1 qui ont lu le plus de lignes aujourd'hui (UTC) :
   *  [{ query, rowsRead, count }], 5 au plus. Requête à part : refusée
   *  (jeton sans ce droit, jeu de données absent), les quotas restent. */
  async function cfTopReads() {
    const day = new Date().toISOString().slice(0, 10)
    const acc = await cfAccount(`
      top: d1QueriesAdaptiveGroups(limit: 5, filter: { date_geq: "${day}", date_leq: "${day}" }, orderBy: [sum_rowsRead_DESC]) {
        count sum { rowsRead } dimensions { query }
      }`)
    return (Array.isArray(acc.top) ? acc.top : []).map((g) => ({
      query: String(g?.dimensions?.query || ''), rowsRead: Number(g?.sum?.rowsRead) || 0, count: Number(g?.count) || 0,
    }))
  }
  /** Dernière lecture des quotas et réponse du Worker à son envoi : niveau
   *  de la réserve (0 rien, 1 réserve, 2 lecture partie au secours) et
   *  seuils (worker.js, « Réserve du quota du jour »). */
  let quotaSeen = { at: 0, day: '', requests: 0, level: 0, reserveAt: 0, playbackAt: 0, daily: 0 }
  /** Toutes les 5 min : quotas relus toutes les 15 min, toutes les 5 passé
   *  70 % des requêtes ; chiffre des requêtes envoyé au Worker, qui garde
   *  une réserve pour l'essentiel ; une alerte par quota et par jour passé
   *  70 %, puis à l'entrée dans chaque niveau de la réserve. */
  async function watchQuotas() {
    if (!cfOn) return
    const hot = quotaSeen.day === new Date().toISOString().slice(0, 10) && quotaSeen.requests >= 0.7 * CF_QUOTAS[0][2]
    if (Date.now() - quotaSeen.at < (hot ? 4 : 14) * 60_000) return
    let q
    try {
      q = await cfQuotas()
    } catch (e) {
      log.warn(`Discord bridge: Cloudflare quotas unreadable (${e.message})`)
      return
    }
    // Worker d'avant (action inconnue : 400) : pas de réserve, rien à dire.
    const r = await call({ action: 'quota', day: q.day, requests: q.requests, at: q.at })
      .catch((e) => { if (e.status !== 400) log.warn(`Discord bridge: quota not sent to the Worker (${e.message})`); return null })
    quotaSeen = { at: Date.now(), day: q.day, requests: q.requests, level: Number(r?.level) || 0,
                  reserveAt: Number(r?.reserveAt) || 0, playbackAt: Number(r?.playbackAt) || 0, daily: Number(r?.daily) || 0 }
    for (const [id, label, max, note] of CF_QUOTAS) {
      const n = q[id]
      if (n >= 0.7 * max) await alertOncePerDay(`cf:${id}`, `☁️ **Cloudflare quota at ${pct(n, max)}%**: ${label} — ${num(n)} of ${num(max)} today (UTC, free plan); ${note}.`)
    }
    if (quotaSeen.level >= 1) {
      await alertOncePerDay('cf:reserve', `🛟 **Quota reserve on** (${num(q.requests)} requests, from ${num(quotaSeen.reserveAt)}): until midnight UTC, the new versions stop their automatic calls (counts, announcements, polls), and the apps send channel points through the fallback Worker.`)
    }
    if (quotaSeen.level >= 2) {
      await alertOncePerDay('cf:playback', `🛟 **Playback moved off the main Worker** (${num(q.requests)} requests, from ${num(quotaSeen.playbackAt)}): lives and VODs go through the fallback Worker and the relays until midnight UTC; the rest is kept for backups, reports, pairing, notifications and this bot.`)
    }
  }
  /** Ligne de /status : la réserve du jour, si elle a commencé. */
  const quotaReserveText = () => {
    if (quotaSeen.day !== new Date().toISOString().slice(0, 10) || !quotaSeen.level) return ''
    return quotaSeen.level >= 2 ? ' · 🛟 playback moved to the fallback Worker' : ' · 🛟 quota reserve on'
  }

  // Versions : l'image du relais (GIT_SHA) et le Worker (version_metadata)
  // face aux derniers commits de GitHub (API publique, sans jeton), toutes
  // les 30 min. Une alerte par version manquée, quand le retard dure encore
  // 30 min après avoir été vu (le temps d'une construction, d'un déploiement).
  // Pour le relais, seuls comptent ses fichiers : un changement du site seul
  // (public/) ne le concerne pas.
  const RELAY_PATHS = /^(worker\.js|Dockerfile|\.dockerignore|docker\/)/
  const WORKER_PATHS = /^(worker\.js|wrangler\.toml)$/
  const SHA = /^[0-9a-f]{7,40}$/
  let lastVersions = null   // { at, relay, worker } : pour /status
  /** Retard constaté (`target` : le commit attendu) → { target, since, sent } ;
   *  null quand c'est à jour. */
  async function lag(prev, target, text) {
    if (!target) return null
    const p = prev?.target === target ? prev : { target, since: Date.now(), sent: false }
    if (p.sent || Date.now() - p.since < 30 * 60_000) return p
    await alert(text())
    return { ...p, sent: true }
  }
  /** Mémoire illisible (Worker injoignable) : passage abandonné. */
  async function watchVersions() {
    const prev = (await kvGet('version_alerts')) || {}
    const next = { ...prev }
    const out = { at: Date.now(), relay: null, worker: null }
    if (SHA.test(version)) {
      const ref = branch || 'main'
      const cmp = await gh(`/repos/${repos.web}/compare/${version}...${encodeURIComponent(ref)}`)
      if (cmp) {
        const head = cmp.commits?.length ? cmp.commits[cmp.commits.length - 1].sha : null
        const stale = Boolean(head) && (cmp.files || []).some((f) => RELAY_PATHS.test(f.filename || ''))
        out.relay = { sha: version, branch: ref, head, ahead: Number(cmp.ahead_by) || 0, stale }
        next.relay = await lag(prev.relay, stale ? head : null, () => `⬆️ **VPS not up to date**: the relay runs \`${version.slice(0, 7)}\`, \`${ref}\` is at \`${head.slice(0, 7)}\` (${plural(out.relay.ahead, 'commit')} ahead, the relay’s files changed). In the relay’s folder: \`docker compose pull && docker compose up -d\`.`)
      }
    }
    const v = (await call({ action: 'ops' }).catch(() => null))?.version
    if (v) {
      let latest = null
      let stale = false
      if (SHA.test(v.tag || '')) {
        // Étiquette = commit déployé (image Docker) : comparaison exacte.
        const cmp = await gh(`/repos/${repos.web}/compare/${v.tag}...main`)
        if (cmp) {
          latest = cmp.commits?.length ? cmp.commits[cmp.commits.length - 1].sha : null
          stale = Boolean(latest) && (cmp.files || []).some((f) => WORKER_PATHS.test(f.filename || ''))
        }
      } else if (v.timestamp) {
        // Cloudflare : la date de la version face au dernier commit de main qui change worker.js.
        const list = await gh(`/repos/${repos.web}/commits?sha=main&path=worker.js&per_page=1`)
        const c = Array.isArray(list) ? list[0] : null
        if (c?.sha) {
          latest = c.sha
          stale = Date.parse(c.commit?.committer?.date || '') > Date.parse(v.timestamp) + 60_000
        }
      }
      out.worker = { id: v.id || null, tag: v.tag || null, deployedAt: Date.parse(v.timestamp || '') || null, latest, stale }
      next.worker = await lag(prev.worker, stale ? latest : null, () => `⬆️ **Worker not up to date**: the last change to \`worker.js\` on \`main\` (\`${latest.slice(0, 7)}\`) is newer than the deployed version${out.worker.deployedAt ? ` (${ago(out.worker.deployedAt)})` : ''}. Check the Worker’s builds (Cloudflare → Workers & Pages → the Worker → Deployments).`)
    }
    lastVersions = out
    if (JSON.stringify(next) !== JSON.stringify(prev)) await kvSet('version_alerts', next)
  }

  /** La racine d'un Worker répond-elle, et en combien de temps ? */
  async function probeWorker(base) {
    const t0 = Date.now()
    try {
      const r = await fetch(`${base}/`, { signal: AbortSignal.timeout(15_000) })
      await r.body?.cancel().catch(() => {})
      return { ok: r.ok, ms: Date.now() - t0, problem: r.ok ? null : `HTTP ${r.status}${r.status === 429 ? ' (daily quota?)' : ''}` }
    } catch {
      return { ok: false, ms: null, problem: 'unreachable' }
    }
  }

  /** /status : l'état du serveur en un message. Quotas de Cloudflare relus ;
   *  versions : la dernière comparaison (30 min au plus). */
  async function statusText() {
    const now = Date.now()
    const [o, probes, q, top, assistantLine] = await Promise.all([
      call({ action: 'ops' }).catch((e) => ({ error: e.status === 400 ? 'the Worker isn’t up to date' : e.message })),
      Promise.all([['main', worker], ...fallbacks.map((f) => ['fallback', f])].map(async ([kind, base]) => ({ kind, ...(await probeWorker(base)) }))),
      cfOn ? cfQuotas().catch((e) => ({ at: Date.now(), error: e.message })) : null,
      cfOn ? cfTopReads().catch((e) => ({ error: e.message })) : null,
      assistantStatus().catch((e) => `**Assistant**: unavailable (${e.message})`),
    ])
    const L = [`📟 **Status** — <t:${Math.floor(now / 1000)}:f>`]
    L.push(`**Workers**: ${probes.map((p) => `${p.kind} ${p.ok ? '✅' : `❌ ${p.problem}`}${p.ms !== null ? ` (${p.ms} ms)` : ''}`).join(' · ')}`)
    if (o.error) L.push(`**Worker state**: unavailable (${o.error})`)
    else {
      L.push(`**Database**: ${mb(o.db?.bytes)} of ${mb(o.db?.max)} (${pct(o.db?.bytes, o.db?.max)}%)`)
      const n = o.ntfy || {}
      L.push(`**ntfy**: ${num(n.sentToday)}${n.quota ? ` / ${num(n.quota)}` : ''} sent today (${n.route === 'relay' ? 'through the relay' : 'direct'})`
        + (n.pausedUntil ? ` · ⏸️ paused until <t:${Math.floor(n.pausedUntil / 1000)}:t>${n.code === 42908 ? ' (daily quota reached)' : ''}` : ''))
      const lane = (k) => {
        const x = o.queue?.[k] || {}
        return `${k} ${num(x.n)}${x.n && x.oldest ? ` (oldest ${ago(x.oldest)})` : ''}`
      }
      L.push(`**Notification queue**: ${lane('web')} · ${lane('ntfy')}`)
      const last = Number(o.cron?.at) || 0
      L.push(`**Scheduled task**: ${last ? `last run ${ago(last)}${now - last > 5 * 60_000 ? ' ⚠️' : ''}` : 'no run recorded yet'}`)
      const busy = (o.caps || []).filter((c) => c.n > 0 && c.max > 0).sort((a, b) => b.n / b.max - a.n / a.max).slice(0, 6)
      L.push(`**Daily caps** (UTC): ${busy.length ? busy.map((c) => `${c.label} ${num(c.n)}/${num(c.max)}`).join(' · ') : 'nothing used yet'}`)
    }
    const vr = lastVersions?.relay
    const relayV = SHA.test(version)
      ? `\`${version.slice(0, 7)}\`${vr ? (vr.stale ? ` ⚠️ \`${vr.branch}\` is at \`${String(vr.head).slice(0, 7)}\`` : ' ✅') : ''}`
      : 'unknown (image built without GIT_SHA)'
    const wv = o.error ? null : o.version
    const vw = lastVersions?.worker
    const workerV = wv
      ? `\`${String(wv.tag || wv.id).slice(0, 8)}\`${wv.timestamp ? ` deployed ${ago(Date.parse(wv.timestamp))}` : ''}${vw ? (vw.stale ? ' ⚠️ behind main' : ' ✅') : ''}`
      : 'unknown (no version_metadata)'
    L.push(`**Versions**: relay ${relayV} · Worker ${workerV}${lastVersions ? ` · compared with GitHub ${ago(lastVersions.at)}` : ''}`)
    L.push(`**Bot**: ${gw.state === 'ready' && gw.readyAt ? `connected for ${dur(now - gw.readyAt)}` : gw.state}`
      + `${gw.lastAck ? ` · last heartbeat ack ${dur(now - gw.lastAck)} ago` : ''} · relay up for ${dur(process.uptime() * 1000)}`)
    L.push(assistantLine)
    if (!cfOn) L.push('**Cloudflare quotas**: off — set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in the relay’s .env')
    else if (q?.error) L.push(`**Cloudflare quotas**: unreadable (${q.error})`)
    else L.push(`**Cloudflare quotas** (today, UTC, free plan): ${CF_QUOTAS.map(([id, label, max]) => `${label} ${num(q[id])} / ${num(max)} (${pct(q[id], max)}%)`).join(' · ')}${quotaReserveText()}`)
    // En dernier, raccourcies pour que tout tienne dans le message (1 900).
    if (cfOn) L.push(topReadsText(top, 1900 - L.join('\n').length - 1))
    return L.join('\n')
  }
  /** Les requêtes D1 qui lisent le plus aujourd'hui (cfTopReads), en `room`
   *  caractères au plus : début de chaque requête, lignes lues, appels. */
  function topReadsText(top, room) {
    const title = '**D1 rows read by query**'
    if (!top || top.error) return `${title}: unavailable (${String(top?.error || 'no answer').slice(0, 100)})`.slice(0, Math.max(0, room))
    if (!top.length) return `${title}: nothing recorded yet today`.slice(0, Math.max(0, room))
    const sql = (s, n) => {
      const t = String(s || '?').replace(/\s+/g, ' ').replace(/`/g, "'").trim()
      return t.length > n ? `${t.slice(0, n - 1)}…` : t
    }
    for (const width of [90, 70, 50, 35, 20]) {
      const text = [`${title} (top ${top.length} today, UTC):`, ...top.map((t, i) =>
        `${i + 1}. \`${sql(t.query, width)}\` — ${num(t.rowsRead)} rows · ${num(t.count)} ${t.count === 1 ? 'call' : 'calls'}`)].join('\n')
      if (text.length <= room) return text
    }
    return `${title}: too long to show here`.slice(0, Math.max(0, room))
  }

  // ── /forget-user ─────────────────────────────────────────────────────────
  // Aperçu d'abord (rien n'est effacé), puis « Erase for good ». Le texte que
  // rend l'aperçu (`who` : chaque @pseudo y est déjà l'identifiant du compte
  // montré) est gardé ici 10 min, sous un jeton dans l'identifiant du bouton
  // (100 caractères au plus pour lui) : la confirmation efface ce compte-là,
  // sans chercher le pseudo une seconde fois.
  const forgets = new Map()   // jeton → { who, at }
  const FORGET_LABELS = {
    sync: 'backup (history, progress)', settings: 'synced settings', usage: 'usage entries', votes: 'poll votes',
    reactions: 'reactions', reports: 'reports', pictures: 'pictures', posts: 'Discord posts', cards: 'suggestion cards',
    subscriptions: 'notification subscriptions', channels: 'followed channels',
  }
  const FORGET_HINT = 'ℹ️ Reports and notification subscriptions aren’t tied to a Twitch account or an install: add the report’s post (link or ID) or the person’s @Discord account, and their ntfy topic (tu-…) for the iOS app’s notifications.'
  function forgetSummary(r) {
    const found = Object.entries(r.found || {}).filter(([, n]) => n > 0).map(([k, n]) => `${FORGET_LABELS[k] || k} ${num(n)}`)
    return [
      `**Recognised**: ${(r.targets || []).map((x) => x.label).join(' · ') || 'nothing'}`,
      `**${r.dry ? 'Found' : 'Erased'}**: ${found.join(' · ') || 'nothing stored'}`,
      ...(r.unknown?.length ? [`**Not recognised**: ${r.unknown.join(' · ')}`] : []),
    ].join('\n')
  }
  // Worker d'avant : l'action inconnue tombe sur « Bad post ID ».
  const FORGET_OUTDATED = 'the Worker isn’t up to date (it can’t erase yet): update it first.'
  const forgetError = (e) => (e.status === 400 && /post ID/i.test(e.message) ? FORGET_OUTDATED : e.message)

  async function forgetCommand(i, user) {
    const who = String(opt(i, 'who') || '').slice(0, 1000)
    await respond(i, 5, { flags: 64 })
    try {
      const r = await call({ action: 'forget', who, dry: true, by: byOf(user) })
      const any = Object.values(r.found || {}).some((n) => n > 0)
      // Sans `who`, le Worker d'avant chercherait le pseudo à nouveau.
      if (any && typeof r.who !== 'string') throw new Error(FORGET_OUTDATED)
      let components = []
      if (any) {
        const now = Date.now()
        for (const [k, f] of forgets) if (now - f.at > 10 * 60_000) forgets.delete(k)
        const id = crypto.randomUUID().slice(0, 8)
        forgets.set(id, { who: r.who, at: now })
        components = [row(button('Erase for good', `fg:yes:${id}`, 4), button('Cancel', `fg:no:${id}`))]
      }
      const head = any ? '🧹 **Erase this person’s data?** Preview — nothing is erased yet.' : '🧹 Nothing stored for this — nothing to erase.'
      await editOriginal(i, { content: `${head}\n${forgetSummary(r)}\n${FORGET_HINT}`.slice(0, 1900), components })
    } catch (e) {
      await editOriginal(i, { content: `❌ ${forgetError(e)}` })
    }
  }

  async function forgetConfirm(i, user, choice, id) {
    const f = forgets.get(id)
    forgets.delete(id)
    if (choice !== 'yes') return respond(i, 7, { content: 'Cancelled — nothing was erased.', components: [] })
    if (!f || Date.now() - f.at > 10 * 60_000) return respond(i, 7, { content: 'This preview expired: run /forget-user again.', components: [] })
    await respond(i, 6)
    try {
      const r = await call({ action: 'forget', who: f.who, dry: false, by: byOf(user) })
      reads.clear()
      // Ce que le bot garde lui-même (alertes de live, score, rôles gagnés,
      // choix des notifications du salon des nouveautés).
      const own = await forgetMember(String(f.who).match(/\d{15,25}/g) || []).catch(() => 0)
      // Posts Discord des retours et cartes des suggestions : dans la
      // corbeille du Worker, vidée tout de suite.
      if (r.found?.posts || r.found?.cards) emptyTrash().catch((e) => log.warn(`Discord bridge: trash — ${e.message}`))
      await editOriginal(i, { content: `✅ **Erased.**\n${forgetSummary(r)}${own ? `\n${own} item(s) kept by the bot itself (live alerts, earned roles, shipped mentions setting)` : ''}`.slice(0, 1900), components: [] })
    } catch (e) {
      await editOriginal(i, { content: `❌ Not erased: ${forgetError(e)}`, components: [] })
    }
  }

  // ── Rôles gagnés : Bug Hunter, Idea Maker ───────────────────────────────
  // Un /bug (Bug Hunter) ou une idée, suggestion comprise (Idea Maker),
  // envoyés depuis Discord qui passent à « Fait » : le rôle va à leur
  // auteur. `awards_given` (mémoire du Worker) retient ceux déjà donnés :
  // rien n'est redemandé, et un rôle retiré à la main ne revient pas.
  const AWARD_ROLES = Object.fromEntries(SERVER_ROLES.filter((r) => r.award).map((r) => [r.award, r.setting]))
  let awarded = null   // « membre:genre », relus une fois
  const award = (du, kind) => serial('awards', () => awardOnce(String(du || ''), kind))
  async function awardOnce(du, kind) {
    const role = st.settings[AWARD_ROLES[kind]]
    if (!role || !st.guild || !/^\d{5,25}$/.test(du)) return false
    awarded ||= new Set((await kvGet('awards_given')) || [])
    const key = `${du}:${kind}`
    if (awarded.has(key)) return false
    const problem = roleProblem(await guildFacts(st.guild), st.guild, role)
    if (problem) { log.warn(`Discord bridge: earned role not given — ${problem}`); return false }
    try {
      await rest('PUT', `/guilds/${st.guild}/members/${du}/roles/${role}`)
    } catch (e) {
      // Membre absent du serveur (10007) : pas noté, il le reçoit s'il revient
      // (rattrapage à la connexion du bot). Compte supprimé (10013) : noté,
      // sans nouvel essai.
      if (e.code === 10007) return false
      if (e.code !== 10013) { log.warn(`Discord bridge: earned role not given to ${du} (${e.message})`); return false }
    }
    awarded.add(key)
    await kvSet('awards_given', [...awarded].slice(-5000)).catch((e) => log.warn(`Discord bridge: earned roles memory — ${e.message}`))
    return true
  }
  /** Retours faits plus tôt : leurs auteurs Discord reçoivent leur rôle (à
   *  la connexion, et après /roles-setup). */
  async function awardBackfill() {
    if (!st.guild || !Object.values(AWARD_ROLES).some((s) => st.settings[s])) return
    const r = await call({ action: 'awards' })
    let n = 0
    for (const a of r?.awards || []) if (await award(a.du, a.kind)) n++
    if (n) log.log(`Discord bridge: ${n} earned role(s) given for reports done earlier`)
  }

  // ── Entraide : une question sans réponse depuis 30 min mentionne Helper ──
  // Dans le salon choisi avec /setup « Support ». Une question : le message
  // d'un membre (ni Helper ni le développeur) qui ne répond pas à quelqu'un
  // d'autre ; elle a sa réponse quand un Helper écrit, ou quand quelqu'un
  // d'autre y répond ou mentionne son auteur. Une mention groupée par
  // passage (chaque minute), en mémoire seulement.
  const SUPPORT_WAIT = 30 * 60_000
  const supportQuestions = new Map()   // message → { author, channel, at }
  function noteSupport(m) {
    const helper = st.settings.helperRole
    if (!helper || m.author?.bot || m.webhook_id || (m.type !== 0 && m.type !== 19)) return
    const author = m.author?.id
    const staff = isAdmin(author) || (m.member?.roles || []).includes(helper)
    const to = m.referenced_message
    const mentioned = new Set((m.mentions || []).map((u) => u.id))
    for (const [id, q] of supportQuestions) {
      if (q.author !== author && (staff || to?.id === id || mentioned.has(q.author))) supportQuestions.delete(id)
    }
    if (staff || (to && to.author?.id !== author)) return
    if ([...supportQuestions.values()].some((q) => q.author === author)) return
    if (supportQuestions.size >= 200) supportQuestions.delete(supportQuestions.keys().next().value)
    supportQuestions.set(m.id, { author, channel: m.channel_id, at: Date.now() })
  }
  async function checkSupport() {
    if (!supportQuestions.size) return
    const now = Date.now()
    const due = [...supportQuestions].filter(([, q]) => now - q.at >= SUPPORT_WAIT)
    for (const [id] of due) supportQuestions.delete(id)
    const helper = st.settings.helperRole
    const waiting = due.filter(([, q]) => q.channel === st.settings.support)
    if (!helper || !waiting.length) return
    await rest('POST', `/channels/${st.settings.support}/messages`, {
      content: `🆘 <@&${helper}> ${waiting.length > 1 ? `${waiting.length} questions here have` : 'this question has'} been waiting for 30 minutes — can someone help?`,
      message_reference: { message_id: waiting[0][0], fail_if_not_exists: false },
      allowed_mentions: { parse: [], roles: [helper], replied_user: false },
    }).catch((e) => log.warn(`Discord bridge: Helper ping not sent (${e.message})`))
  }

  // ── Assistant : réponses automatiques tirées de la doc (Workers AI) ─────
  // Dans les salons choisis avec /setup « Assistant » (et leurs fils), le bot
  // répond seul aux questions sur les apps et le site ; ailleurs sur le
  // serveur, quand on le mentionne ou qu'on répond à l'une de ses réponses
  // (question de suite, avec l'échange d'avant). La doc (README et
  // DOCUMENTATION des trois dépôts, branche par défaut, sans les sections
  // pour développeurs) est relue toutes les 6 h et découpée en passages ;
  // chacun reçoit son vecteur (bge-m3, par le Worker ; seuls les passages
  // nouveaux ou changés). Pour une question : son vecteur, les 8 passages
  // les plus proches, puis la réponse (Gemma 4, par le Worker : worker.js,
  // aiBotTool) — ou rien : le modèle répond NONE quand ce n'est pas une
  // question sur l'app (et, sans mention, quand la doc n'y répond pas).
  // Jamais aux bots, ni aux administrateurs (sauf mention, ou salon
  // « Assistant test »), ni à un message qui répond à quelqu'un d'autre ou
  // le mentionne. Plafonds : AI_DAILY_ANSWERS réponses par jour,
  // AI_USER_DAILY par personne, une toutes les 30 s par personne ; quota du
  // jour du Worker atteint : silence jusqu'à minuit UTC (un mot, une fois, à
  // qui le mentionne). Tout est en mémoire : les questions ne sont gardées
  // nulle part.
  const AI_DAILY_ANSWERS = 200
  const AI_USER_DAILY = 15
  const AI_USER_GAP = 30_000
  const AI_TOP = 8
  // Marque des réponses de l'assistant (une réponse à l'une d'elles : question
  // de suite, même après un redémarrage).
  const AI_MARK = '🤖 Automatic answer from the docs'
  const AI_FOOTER = `-# ${AI_MARK} — it can be wrong. Still stuck? /bug`
  const AI_DOCS = [
    { title: 'iPhone & iPad app (also Apple TV and Mac)', repo: repos.ios, files: ['README.md', 'DOCUMENTATION.md'],
      ask: /\b(iphone|ipad|ios|ipados|apple ?tv|tvos|mac|macos|sidestore|altstore|livecontainer)\b/i },
    { title: 'Android app (phone & TV)', repo: repos.android, files: ['README.md'],
      ask: /\b(android|apk|google ?tv|fire ?tv)\b/i },
    { title: 'Website (also the Connect extension and LG TV)', repo: repos.web, files: ['README.md', 'DOCUMENTATION.md'],
      ask: /\b(site|website|web|navigateur|browser|chrome|firefox|edge|pc|ordinateur|computer|lg|webos)\b/i },
  ]
  // App nommée dans la question : ses passages gagnent ça sur les autres
  // (à proximité presque égale, la doc d'une autre app passait devant).
  const AI_APP_BOOST = 0.05
  // Sections pour développeurs : construire, signer, déployer, héberger…
  const AI_SKIP = [/^build/i, /^construire/i, /^clé de signature/i, /^contributors/i, /^credits/i,
    /^repository layout/i, /^configuration/i, /^deployment/i]
  const docs = { passages: [], vectors: new Map(), at: 0, error: null, failedAt: 0, loading: null }
  const ai = { day: '', answers: 0, quiet: 0, pausedUntil: 0, users: new Map(), told: new Set(), memory: new Map() }
  const assistantOn = () => (st.settings.assistant || []).length > 0
  const utcMidnight = () => {
    const d = new Date()
    d.setUTCHours(24, 0, 0, 0)
    return d.getTime()
  }
  const hashText = (s) => {
    let h = 0x811c9dc5
    for (let n = 0; n < s.length; n++) h = Math.imul(h ^ s.charCodeAt(n), 0x01000193) >>> 0
    return `${h.toString(36)}.${s.length}`
  }
  /** Vecteur de norme 1 : le produit scalaire de deux d'entre eux est leur cosinus. */
  const unit = (v) => {
    const out = Float32Array.from(v)
    let sum = 0
    for (const x of out) sum += x * x
    const norm = Math.sqrt(sum) || 1
    for (let n = 0; n < out.length; n++) out[n] /= norm
    return out
  }
  const dot = (a, b) => {
    let s = 0
    for (let n = 0; n < a.length && n < b.length; n++) s += a[n] * b[n]
    return s
  }
  const withoutFooter = (s) => String(s || '').split('\n').filter((l) => !l.includes(AI_MARK)).join('\n').trim()

  /** Action de l'assistant envoyée au Worker. Quota du jour atteint : plus
   *  rien jusqu'à minuit UTC. */
  async function aiCall(body) {
    try {
      return await call(body)
    } catch (e) {
      if (e.status === 429 && e.data?.reason === 'quota') ai.pausedUntil = Number(e.data.retryAt) || utcMidnight()
      throw e
    }
  }

  /** Doc relue sur GitHub ; les passages nouveaux ou changés vont au Worker
   *  pour leur vecteur, 16 par appel. Un fichier illisible garde ses
   *  passages d'avant. Rien quand l'assistant n'est dans aucun salon. */
  async function refreshDocs({ force = false } = {}) {
    if ((!force && !assistantOn()) || Date.now() < ai.pausedUntil) return
    docs.loading ||= (async () => {
      const passages = []
      let read = 0
      for (const d of AI_DOCS) {
        for (const file of d.files) {
          const where = `${d.repo}/${file}`
          const text = await fetchText(`${rawBase}/${d.repo}/HEAD/${file}`)
          if (text === null) {
            passages.push(...docs.passages.filter((p) => p.where === where))
            continue
          }
          read++
          for (const p of docPassages(text, { skip: AI_SKIP })) {
            const head = [d.title, p.path].filter(Boolean).join(' › ')
            passages.push({ where, head, text: p.text, hash: hashText(`${head}\n${p.text}`) })
          }
        }
      }
      if (!read && !passages.length) throw new Error('documentation unreachable (GitHub)')
      const missing = [...new Map(passages.filter((p) => !docs.vectors.has(p.hash)).map((p) => [p.hash, p])).values()]
      for (let n = 0; n < missing.length; n += 16) {
        const batch = missing.slice(n, n + 16)
        const r = await aiCall({ action: 'ai-embed', texts: batch.map((p) => `${p.head}\n${p.text}`) })
        batch.forEach((p, k) => docs.vectors.set(p.hash, unit(r.vectors[k])))
      }
      const keep = new Set(passages.map((p) => p.hash))
      for (const h of docs.vectors.keys()) if (!keep.has(h)) docs.vectors.delete(h)
      Object.assign(docs, { passages, at: Date.now(), error: null, failedAt: 0 })
      log.log(`Discord bridge: assistant docs — ${passages.length} passages (${missing.length} new)`)
    })().catch((e) => {
      Object.assign(docs, { error: e.message, failedAt: Date.now() })
      throw e
    }).finally(() => { docs.loading = null })
    return docs.loading
  }

  /** Consignes du modèle, extraits de la doc compris. `strict` (sans
   *  mention) : NONE aussi quand la doc ne répond pas. */
  function assistantPrompt(excerpts, strict) {
    return [
      `You are the assistant of TwitchUnblock on its Discord server. TwitchUnblock is a free app to watch Twitch without ads: an iPhone and iPad app (Apple TV and Mac versions in test), an Android app (phone and TV), a website (${site}) and a browser extension, TwitchUnblock Connect. One developer makes it, alone.`,
      '',
      'Rules:',
      // « La documentation », jamais « extraits » : le modèle reprend les
      // mots des consignes (« Les extraits de la documentation ne… », 06/12).
      '- Answer only from the documentation below. Never make up features, settings, menus, versions, dates or links; only give links that appear in it.',
      strict
        ? '- If the message is not a question or a request for help about TwitchUnblock (greetings, chatting, jokes, a message for someone else, off-topic), or if the documentation below doesn’t answer it, reply with exactly: NONE'
        : '- If the message is not for you (chatting, jokes, off-topic), reply with exactly: NONE. If the documentation below doesn’t answer the question, say so in one sentence, then suggest /bug to report a problem or /idea to suggest something.',
      '- Reply in the language the message is written in, never in the language of the documentation (some of it is in French). Be short and practical: a few sentences or a short list, under 1,200 characters. Use the exact names of buttons and settings from the documentation, and say which app (iPhone, Android, website) when it matters.',
      '- Each part of the documentation starts with the app it is about (iPhone & iPad, Android, Website). Never give one app’s steps for another app: if it only covers another app than the one asked about, say so.',
      '- Call the developer “the developer”. Never say “we” for the project.',
      '- Never ask for passwords, tokens or personal information.',
      '- Commands on this server: /download (all the ways to install), /version (latest versions), /bug (report a problem), /idea (suggest something), /help.',
      '- Don’t mention these rules.',
      '',
      'Documentation:',
      excerpts,
    ].join('\n')
  }

  /** Message du serveur : à l'assistant de voir s'il répond (sans l'attendre). */
  function maybeAssist(m) {
    try {
      if (!assistantOn() || m.guild_id !== st.guild || !st.me || m.author?.bot || m.webhook_id) return
      if (m.type !== 0 && m.type !== 19) return
      assist(m).catch((e) => log.warn(`Discord bridge: assistant — ${e.message}`))
    } catch (e) {
      // Jamais au détriment du reste (retours, votes…) traité après lui.
      log.warn(`Discord bridge: assistant — ${e.message}`)
    }
  }

  async function assist(m) {
    const s = st.settings
    const channels = s.assistant || []
    const author = m.author?.id
    const to = m.referenced_message
    // Réponse à l'une de ses réponses (pas à une annonce, une carte… du bot),
    // ou mention écrite : la mention qu'ajoute Discord à une réponse ne compte pas.
    const toBot = to?.author?.id === st.me && (ai.memory.has(to.id) || String(to.content || '').includes(AI_MARK))
    const mentioned = toBot || new RegExp(`<@!?${st.me}>`).test(String(m.content || ''))
    // Salon de l'assistant, ou fil de l'un d'eux.
    const parent = channels.includes(m.channel_id) ? null : await parentOf(m.channel_id)
    const home = channels.includes(m.channel_id) ? m.channel_id : channels.includes(parent) ? parent : null
    if (!home && !mentioned) return
    // Mentionné ailleurs : jamais dans les salons du bot (posts des retours,
    // alertes, à faire, annonces, builds de test, suggestions).
    if (!home && (m.channel_id === st.forum || (parent && parent === st.forum)
      || [s.alerts, s.todo, s.announcements, s.testers, s.suggestions].includes(m.channel_id))) return
    if (!mentioned) {
      if (isAdmin(author) && !(s.assistantTest || []).includes(home)) return
      // Pour quelqu'un d'autre : réponse à son message, ou mention.
      if (to && to.author?.id !== author) return
      if (m.mention_everyone || (m.mention_roles || []).length || (m.mentions || []).some((u) => u.id !== author)) return
    }
    const text = String(m.content || '').replace(/<a?:\w+:\d+>/g, ' ').replace(/<@[!&]?\d+>|<#\d+>/g, ' ')
      .replace(/\s+/g, ' ').trim()
    if (text.length < (mentioned ? 2 : 12) || (!mentioned && !askLike(text))) return

    const now = Date.now()
    const day = new Date(now).toISOString().slice(0, 10)
    if (ai.day !== day) Object.assign(ai, { day, answers: 0, quiet: 0, users: new Map(), told: new Set() })
    if (now < ai.pausedUntil) {
      if (mentioned) await quotaNotice(m)
      return
    }
    const mine = ai.users.get(author) || { n: 0, at: 0 }
    if (ai.answers >= AI_DAILY_ANSWERS || mine.n >= AI_USER_DAILY || now - mine.at < AI_USER_GAP) {
      if (mentioned) react(m.channel_id, m.id, '⏳')
      return
    }
    mine.at = now
    ai.users.set(author, mine)
    const reply = { message_reference: { message_id: m.id, fail_if_not_exists: false } }
    try {
      if (mentioned) rest('POST', `/channels/${m.channel_id}/typing`).catch(() => {})
      if (!docs.passages.length) {
        if (docs.failedAt && now - docs.failedAt < 10 * 60_000) throw new Error(`documentation not ready (${docs.error})`)
        await refreshDocs({ force: true })
      }
      // Question de suite : l'échange d'avant (en mémoire, ou le texte de la
      // réponse après un redémarrage) aide à retrouver les passages.
      const before = toBot ? (ai.memory.get(to.id) || { q: '', a: withoutFooter(to.content) }) : null
      const query = [before?.q || before?.a?.slice(0, 600), text].filter(Boolean).join('\n')
      const qv = unit((await aiCall({ action: 'ai-embed', texts: [query.slice(0, 1500)] })).vectors[0])
      const named = AI_DOCS.filter((d) => d.ask.test(query)).map((d) => `${d.repo}/`)
      const seen = new Set()
      const ranked = []
      let best = 0   // sans le bonus : c'est lui que le seuil regarde
      for (const p of docs.passages) {
        const v = docs.vectors.get(p.hash)
        if (!v || seen.has(p.hash)) continue
        seen.add(p.hash)
        const score = dot(qv, v)
        best = Math.max(best, score)
        ranked.push({ p, score, rank: score + (named.some((r) => p.where.startsWith(r)) ? AI_APP_BOOST : 0) })
      }
      ranked.sort((a, b) => b.rank - a.rank)
      const top = ranked.slice(0, AI_TOP)
      if (!top.length || (!mentioned && best < aiMinScore)) { ai.quiet++; return }
      const excerpts = top.map((x, n) => `[${n + 1}] ${x.p.head}\n${x.p.text}`).join('\n\n')
      const content = [
        before?.q ? `Earlier question: ${before.q.slice(0, 800)}` : '',
        before?.a ? `Your earlier answer: ${before.a.slice(0, 1200)}` : '',
        `${before ? 'New message' : 'Message'}: ${text.slice(0, 1500)}`,
      ].filter(Boolean).join('\n\n')
      const r = await aiCall({ action: 'ai-answer', system: assistantPrompt(excerpts, !mentioned), messages: [{ role: 'user', content }], maxTokens: 450 })
      let answer = String(r.text || '').trim()
      if (!answer || /^\W*NONE\b/.test(answer)) { ai.quiet++; return }
      answer = answer.replace(/@(everyone|here)/gi, '@\u200b$1')
      // Réponse coupée (longueur maximale) ou trop longue pour un message :
      // jusqu'à la dernière phrase entière.
      const room = 1990 - AI_FOOTER.length
      if (answer.length > room || r.finish === 'length') {
        const head = answer.slice(0, room - 1)
        const end = Math.max(head.lastIndexOf('\n'), head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '))
        answer = end > head.length / 2 ? head.slice(0, end + 1).trim() : `${head.trim()}…`
      }
      const sent = await rest('POST', `/channels/${m.channel_id}/messages`, {
        content: `${answer}\n${AI_FOOTER}`,
        ...reply,
        allowed_mentions: { parse: [], replied_user: true },
      })
      ai.answers++
      mine.n++
      if (sent?.id) {
        ai.memory.set(sent.id, { q: text.slice(0, 800), a: answer })
        if (ai.memory.size > 300) ai.memory.delete(ai.memory.keys().next().value)
      }
      log.log(`Discord bridge: assistant answered in #${m.channel_id} (closest passage ${best.toFixed(2)}, ${r.usage?.in ?? '?'} + ${r.usage?.out ?? '?'} tokens)`)
    } catch (e) {
      if (Date.now() < ai.pausedUntil) {
        if (mentioned) await quotaNotice(m)
        return
      }
      if (mentioned) say(m.channel_id, '⚠️ I can’t answer right now — try again in a few minutes.', reply)
      throw e
    }
  }

  /** Quota du jour atteint : un mot à qui mentionne le bot, une fois par jour. */
  async function quotaNotice(m) {
    if (ai.told.has(m.author.id)) return
    ai.told.add(m.author.id)
    await say(m.channel_id, `😴 I’ve used up my free answers for today — back <t:${Math.floor(ai.pausedUntil / 1000)}:R>. `
      + 'Meanwhile: /download, /help, or /bug to report a problem.', { message_reference: { message_id: m.id, fail_if_not_exists: false } })
  }

  /** Ligne de /status. */
  async function assistantStatus() {
    const s = st.settings
    if (!assistantOn()) return '**Assistant**: off (`/setup use: Assistant` in a channel)'
    const u = await call({ action: 'ai-usage' }).catch((e) => ({ error: e.status === 400 ? 'the Worker isn’t up to date' : e.message }))
    const today = ai.day === new Date().toISOString().slice(0, 10)
    const where = s.assistant.map((c) => `<#${c}>${(s.assistantTest || []).includes(c) ? ' (test)' : ''}`).join(' ')
    return `**Assistant**: ${where} · ${num(today ? ai.answers : 0)} answers today (${num(today ? ai.quiet : 0)} left alone)`
      + (u.error ? ` · Workers AI: ${u.error}` : ` · Workers AI ${num(u.neurons)} / ${num(u.cap)} neurons (UTC)`)
      + (Date.now() < ai.pausedUntil ? ` · ⏸️ until <t:${Math.floor(ai.pausedUntil / 1000)}:t>` : '')
      + ` · docs: ${docs.passages.length ? `${num(docs.passages.length)} passages, read ${ago(docs.at)}` : 'not read yet'}`
      + (docs.error ? ` ⚠️ ${docs.error}` : '')
  }

  // ── Plus gros live du moment, pour le statut du bot ─────────────────────
  // Le top mondial de Twitch (action top du Worker, un appel), gardé 5 min,
  // une lecture à la fois. Avant, le jeu /higher-lower (retiré) en voulait
  // de toutes tailles : huit appels, le top de sept langues en plus.
  const pool = { at: 0, list: [], loading: null }
  function streamPool() {
    if (Date.now() - pool.at < 5 * 60_000 && pool.list.length) return Promise.resolve(pool.list)
    pool.loading ||= call({ action: 'top', language: '' })
      .then((r) => {
        const list = Array.isArray(r?.streams) ? r.streams : []
        if (list.length) Object.assign(pool, { at: Date.now(), list: [...list].sort((a, b) => b.viewers - a.viewers) })
        return pool.list
      }, () => pool.list)
      .finally(() => { pool.loading = null })
    return pool.loading
  }

  // ── Statut du bot : pastille violette « en stream », texte qui tourne ──
  // Type Streaming (1) : Discord n'affiche la pastille violette qu'avec un
  // lien twitch.tv — celui du plus gros live du moment (le bouton du profil
  // y mène). Le texte change toutes les 2 min : ce live, /live-alerts, le
  // site ; le stock des lives est relu pour lui toutes les 10 min au plus.
  // Envoyé à l'identification et à chaque changement (op 3).
  let activity = null   // { name, url }
  let presenceTurn = 0
  const presence = () => ({ since: null, status: 'online', afk: false, activities: activity ? [{ type: 1, ...activity }] : [] })
  const compactNum = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
  const siteHost = (() => { try { return new URL(site).host } catch { return site } })()
  async function updatePresence() {
    const list = Date.now() - pool.at < 10 * 60_000 && pool.list.length ? pool.list : await streamPool()
    const top = list[0]
    if (!top) return
    const texts = [
      `🔴 ${top.name} · ${compactNum.format(top.viewers)} viewers`,
      '🔔 /live-alerts · a DM when your streamer goes live',
      `📺 Twitch without ads · ${siteHost}`,
    ]
    const next = { name: texts[presenceTurn++ % texts.length].slice(0, 120), url: `https://www.twitch.tv/${top.login}` }
    if (activity?.name === next.name && activity?.url === next.url) return
    activity = next
    send(3, presence())
  }

  // ── /emote : une emote 7TV postée dans le salon ─────────────────────────
  // GQL v3 de 7TV (publique) ; ni privées ou non listées, ni marquées
  // contenu sexuel, épilepsie, « edgy » ou refusées sur Twitch. GIF si
  // animée, PNG sinon (Discord n'anime pas le WebP partout). Recherches
  // gardées 10 min, emotes vues gardées pour l'envoi (autocomplétion) ;
  // une emote toutes les 10 s par personne.
  const SEVENTV_GQL = 'https://7tv.io/v3/gql'
  const EMOTE_FIELDS = 'id name animated flags listed owner { username display_name } host { files { name format } }'
  const EMOTE_HIDDEN = (1 << 0) | (1 << 16) | (1 << 17) | (1 << 18) | (1 << 24)
  const EMOTE_COOLDOWN = 10_000
  const emoteSearches = new Map()   // texte → { at, value: promesse }
  const emoteCache = new Map()      // id → emote
  const emotePosts = new Map()      // personne → dernière emote postée
  async function seventv(query, variables) {
    const r = await fetch(SEVENTV_GQL, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'TwitchUnblock-relay' },
      body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(2500),
    })
    if (!r.ok) throw new Error(`7TV → ${r.status}`)
    return r.json()
  }
  /** Emote prête à poster, ou null (cachée, ou sans GIF ni PNG). */
  function emoteOf(e) {
    if (!e?.listed || Number(e.flags) & EMOTE_HIDDEN || !/^[0-9A-Za-z]{20,30}$/.test(String(e.id || ''))) return null
    const files = new Set((e.host?.files || []).map((f) => f.name))
    const file = (e.animated ? ['4x.gif', '3x.gif', '2x.gif'] : ['4x.png', '3x.png', '2x.png']).find((f) => files.has(f))
    if (!file) return null
    const out = {
      id: e.id, name: String(e.name || '').slice(0, 100), animated: Boolean(e.animated),
      owner: String(e.owner?.display_name || e.owner?.username || '').slice(0, 40), url: `https://cdn.7tv.app/emote/${e.id}/${file}`,
    }
    if (emoteCache.size > 2000) emoteCache.clear()
    emoteCache.set(out.id, out)
    return out
  }
  function searchEmotes(query) {
    const key = query.toLowerCase()
    const now = Date.now()
    const hit = emoteSearches.get(key)
    if (hit && now - hit.at < 10 * 60_000) return hit.value
    if (emoteSearches.size > 500) emoteSearches.clear()
    const value = seventv(`query($q: String!) { emotes(query: $q, page: 1, limit: 25, filter: { exact_match: false, case_sensitive: false, ignore_tags: true }) { items { ${EMOTE_FIELDS} } } }`, { q: query })
      .then((j) => (j?.data?.emotes?.items || []).map(emoteOf).filter(Boolean))
    emoteSearches.set(key, { at: now, value })
    value.catch(() => { if (emoteSearches.get(key)?.value === value) emoteSearches.delete(key) })
    return value
  }
  async function emoteAutocomplete(i) {
    const typed = String(i.data?.options?.find((o) => o.focused)?.value || '').trim().slice(0, 100)
    const list = typed.length < 2 ? [] : await Promise.race([searchEmotes(typed).catch(() => []), sleep(2000).then(() => [])])
    return respond(i, 8, {
      choices: list.slice(0, 25).map((e) => ({ name: `${e.name}${e.animated ? ' · animated' : ''}${e.owner ? ` · by ${e.owner}` : ''}`.slice(0, 100), value: `7tv:${e.id}` })),
    })
  }
  async function emoteCommand(i, user) {
    const t = lang(i.locale)
    const raw = String(opt(i, 'name') || '').trim().slice(0, 100)
    const now = Date.now()
    if (now - (emotePosts.get(user.id) || 0) < EMOTE_COOLDOWN) return respond(i, 4, quiet(t('em_wait')))
    const find = async () => {
      const id = raw.match(/^7tv:([0-9A-Za-z]{20,30})$/)?.[1]
      if (id) return emoteCache.get(id) || emoteOf((await seventv(`query($id: ObjectID!) { emote(id: $id) { ${EMOTE_FIELDS} } }`, { id }))?.data?.emote)
      if (!raw) return null
      const list = await searchEmotes(raw)
      return list.find((x) => x.name === raw) || list.find((x) => x.name.toLowerCase() === raw.toLowerCase()) || null
    }
    const lookup = find().then((found) => ({ found }), () => ({ failed: true }))
    // 7TV lent : réponse différée (publique, comme l'emote) avant les 3 s de
    // Discord, puis le message édité — sinon « L'application ne répond pas ».
    const slow = await Promise.race([lookup.then(() => false), new Promise((r) => setTimeout(() => r(true), 1500))])
    if (slow) await respond(i, 5, null)
    const reply = (data) => {
      if (!slow) return respond(i, 4, data)
      const { flags, ...rest } = data   // visibilité fixée par la réponse différée
      return editOriginal(i, rest)
    }
    const { found: e, failed } = await lookup
    if (failed) return reply(quiet(t('em_error')))
    if (!e) return reply(quiet(t('em_none', md(raw.replace(/^7tv:/, '')))))
    if (emotePosts.size > 5000) for (const [k, at] of emotePosts) if (now - at >= EMOTE_COOLDOWN) emotePosts.delete(k)
    emotePosts.set(user.id, now)
    return reply({
      embeds: [{ color: 0x9146ff, image: { url: e.url }, footer: { text: `${e.name} · 7TV${e.owner ? ` · by ${e.owner}` : ''}` } }],
      allowed_mentions: { parse: [] },
    })
  }

  // ── /live-alerts : un message privé quand une chaîne passe en live ──────
  // Abonnements dans `live_alerts` ({ membre: { c: [chaînes], l: langue } }),
  // 25 chaînes par membre, 500 en tout. Toutes les 2 min, l'état de toutes
  // les chaînes suivies (action lives du Worker, 100 par appel) ; une alerte
  // par nouveau live, reconnu à son heure de début — `live_seen` garde la
  // dernière de chaque chaîne, d'un redémarrage à l'autre. Un live relancé
  // dans les 30 min n'alerte pas de nouveau.
  const ALERTS_PER_MEMBER = 25
  const ALERTS_MAX_CHANNELS = 500
  const ALERT_AGAIN = 30 * 60_000
  let alerts = null     // relus une fois
  let liveSeen = null   // chaîne → début de son live ('' : hors ligne)
  const alertedAt = new Map()
  const loadAlerts = async () => (alerts ||= (await kvGet('live_alerts')) || {})
  const alertChannels = () => [...new Set(Object.values(alerts || {}).flatMap((a) => a?.c || []))]
  /** Abonnements changés l'un après l'autre, puis rangés. */
  const editAlerts = (fn) => serial('live_alerts', async () => {
    await loadAlerts()
    fn(alerts)
    await kvSet('live_alerts', alerts)
  })
  async function dmMember(userId, payload) {
    let ch = dmChannels.get(userId)
    if (!ch) {
      ch = (await rest('POST', '/users/@me/channels', { recipient_id: userId }))?.id
      if (!ch) throw new Error('no DM channel')
      dmChannels.set(userId, ch)
    }
    return rest('POST', `/channels/${ch}/messages`, { allowed_mentions: { parse: [] }, ...payload })
  }
  async function liveAlertsCommand(i, user) {
    const t = lang(i.locale)
    const sub = i.data?.options?.[0]
    const arg = (name) => sub?.options?.find((o) => o.name === name)?.value
    await loadAlerts()
    const mine = alerts[user.id]?.c || []
    if (sub?.name === 'list') {
      if (!mine.length) return t('la_none')
      return fit([t('la_head'), ...mine.map((l) => `- [${md(l)}](${site}/${l})`)])
    }
    const login = channelName(arg('channel'))
    if (!login) return t('live_bad')
    if (sub?.name === 'remove') {
      if (!mine.includes(login)) return t('la_not_followed', md(login))
      await editAlerts((all) => {
        const c = (all[user.id]?.c || []).filter((x) => x !== login)
        if (c.length) all[user.id] = { ...all[user.id], c }
        else delete all[user.id]
      })
      return t('la_removed', md(login))
    }
    if (mine.includes(login)) return t('la_already', md(login))
    if (mine.length >= ALERTS_PER_MEMBER) return t('la_full', ALERTS_PER_MEMBER)
    if (!alertChannels().includes(login) && alertChannels().length >= ALERTS_MAX_CHANNELS) return t('la_server_full')
    let d
    try { d = await call({ action: 'live', login }) } catch (e) { return lookupError(t, e) }
    if (!d?.found) return t('live_none', md(login))
    // Premier abonnement : un message privé d'essai ; refusé, rien n'est gardé.
    if (!mine.length && !(await dmMember(user.id, { content: t('la_dm_hello', md(d.name)) }).then(() => true, () => false))) return t('la_dm_off')
    // Un live déjà en cours n'alerte pas.
    liveSeen ||= (await kvGet('live_seen').catch(() => null)) || {}
    liveSeen[d.login] = d.live?.startedAt || ''
    await editAlerts((all) => {
      all[user.id] = { c: [...new Set([...(all[user.id]?.c || []), d.login])].slice(0, ALERTS_PER_MEMBER), l: String(i.locale || 'en').slice(0, 10) }
    })
    kvSet('live_seen', liveSeen).catch(() => {})
    return t(d.live ? 'la_added_live' : 'la_added', md(d.name))
  }
  async function alertsAutocomplete(i, user) {
    const typed = String((i.data?.options?.[0]?.options || []).find((o) => o.focused)?.value || '').toLowerCase()
    const all = await loadAlerts().catch(() => ({}))
    const mine = all[user.id]?.c || []
    return respond(i, 8, { choices: mine.filter((l) => l.includes(typed)).slice(0, 25).map((l) => ({ name: l, value: l })) })
  }
  async function watchLiveAlerts() {
    await loadAlerts()
    const channels = alertChannels().slice(0, ALERTS_MAX_CHANNELS)
    if (!channels.length) return
    liveSeen ||= (await kvGet('live_seen').catch(() => null)) || {}
    const found = new Map()
    for (let n = 0; n < channels.length; n += 100) {
      const r = await call({ action: 'lives', logins: channels.slice(n, n + 100) })
        .catch((e) => { log.warn(`Discord bridge: live alerts — ${e.message}`); return null })
      for (const c of r?.channels || []) found.set(c.login, c)
    }
    if (!found.size) return
    const now = Date.now()
    const news = []
    let changed = false
    for (const login of channels) {
      const c = found.get(login)
      if (!c) continue
      const started = c.live?.startedAt || ''
      const before = liveSeen[login]
      if (before === started) continue
      liveSeen[login] = started
      changed = true
      if (!started) continue
      // Chaîne jamais vue (mémoire perdue) : seulement un live tout juste lancé.
      if (before === undefined && now - Date.parse(started) > 10 * 60_000) continue
      if (now - (alertedAt.get(login) || 0) < ALERT_AGAIN) continue
      alertedAt.set(login, now)
      news.push(c)
    }
    // Liste relue juste avant le ménage : une chaîne ajoutée par /live-alerts
    // pendant ce passage perdait son « déjà en live » noté, et alertait au suivant.
    const followed = new Set(alertChannels())
    for (const login of Object.keys(liveSeen)) if (!followed.has(login)) { delete liveSeen[login]; changed = true }
    if (changed) await kvSet('live_seen', liveSeen).catch((e) => log.warn(`Discord bridge: live alerts memory — ${e.message}`))
    for (const c of news) await notifyLive(c)
  }
  /** Un nouveau live : un message privé à chacun de ses abonnés, dans sa
   *  langue — l'encadré de /live, avec ses boutons. */
  async function notifyLive(c) {
    // MP fermés (50007) ou compte supprimé (10013) : désabonné — il restait
    // abonné pour toujours, un envoi raté à chaque live.
    const gone = []
    for (const [member, a] of Object.entries(alerts || {})) {
      if (!a?.c?.includes(c.login)) continue
      const t = lang(a.l)
      const msg = liveMessage(t, { found: true, lastLive: null, ...c })
      await dmMember(member, { content: t('la_now_live', md(c.name)), ...(typeof msg === 'string' ? {} : msg) })
        .catch((e) => {
          if (e?.code === 50007 || e?.code === 10013) gone.push(member)
          else log.warn(`Discord bridge: live alert to ${member} not sent (${e.message})`)
        })
      await sleep(300)
    }
    if (!gone.length) return
    await editAlerts((all) => { for (const id of gone) delete all[id] })
      .catch((e) => log.warn(`Discord bridge: live alerts — ${e.message}`))
    log.log(`Discord bridge: live alerts — ${gone.length} member(s) unsubscribed (DMs closed or account gone)`)
  }

  /** /forget-user : ce que le bot garde lui-même de ces membres (alertes de
   *  live, rôles gagnés déjà donnés) part aussi. Rend le
   *  nombre d'éléments effacés. */
  async function forgetMember(ids) {
    if (!ids.length) return 0
    let n = 0
    await editAlerts((all) => { for (const id of ids) if (all[id]) { delete all[id]; n++ } })
    await serial('awards', async () => {
      awarded ||= new Set((await kvGet('awards_given')) || [])
      const gone = [...awarded].filter((x) => ids.includes(x.split(':')[0]))
      if (!gone.length) return
      for (const x of gone) awarded.delete(x)
      await kvSet('awards_given', [...awarded])
      n += gone.length
    })
    // Choix « pas de notification » du salon des nouveautés.
    for (const id of ids) if (await setShippedMute(String(id), false)) n++
    return n
  }

  /** État de la passerelle pour /health du relais : `ok` faux quand le bot est
   *  arrêté (jeton refusé…), pas connecté depuis plus de 5 min, ou sans accusé
   *  de battement depuis trois battements. */
  function health() {
    const now = Date.now()
    const late = gw.state === 'ready' && gw.interval > 0 && gw.lastAck > 0 && now - gw.lastAck > 3 * gw.interval
    const stuck = gw.state !== 'ready' && now - gw.since > 5 * 60_000
    return { state: gw.state, ok: gw.state !== 'stopped' && !late && !stuck, since: gw.since, readyAt: gw.readyAt || null, lastAck: gw.lastAck || null }
  }

  function startTimers() {
    if (!timers || intervals.length) return
    const every = (ms, fn) => {
      const h = setInterval(() => { if (!stopped) fn().catch((e) => log.warn(`Discord bridge: ${fn.name} — ${e.message}`)) }, ms)
      h.unref?.()
      intervals.push(h)
    }
    every(10 * 60_000, heartbeat)
    every(10 * 60_000, watchReleases)
    every(5 * 60_000, watchHealth)
    every(10 * 60_000, watchActions)
    every(60 * 60_000, tidy)
    every(60_000, summaryClock)
    every(5 * 60_000, watchOps)
    // Lit lui-même toutes les 15 min, toutes les 5 passé 70 % (réserve du quota).
    every(5 * 60_000, watchQuotas)
    every(30 * 60_000, watchVersions)
    // Copie de la liste à faire : cartes supprimées ou modifiées à la main.
    every(15 * 60_000, syncTodoMirror)
    // Cartes marquées depuis l'outil du développeur (todo_actions).
    every(TODO_ACTIONS_EVERY, watchTodoActions)
    // Questions sans réponse (Helper), alertes de live, statut du bot.
    every(60_000, checkSupport)
    every(2 * 60_000, watchLiveAlerts)
    every(2 * 60_000, updatePresence)
    // Doc de l'assistant relue (seulement s'il est dans un salon).
    every(6 * 60 * 60_000, refreshDocs)
    const first = setTimeout(() => {
      for (const fn of [watchReleases, watchActions, watchHealth, tidy, watchOps, watchQuotas, watchVersions, watchLiveAlerts, refreshDocs]) fn().catch((e) => log.warn(`Discord bridge: ${fn.name} — ${e.message}`))
    }, 30_000)
    first.unref?.()
    intervals.push(first)
  }

  // Événements d'un même post traités l'un après l'autre : en parallèle, deux
  // écritures dans le Worker pouvaient s'écraser (réponse perdue, ✅ affiché).
  const queues = new Map()
  function serial(key, fn) {
    const run = (queues.get(key) || Promise.resolve()).catch(() => {}).then(fn)
    queues.set(key, run)
    run.catch(() => {}).finally(() => { if (queues.get(key) === run) queues.delete(key) })
    return run
  }

  async function dispatch(t, d) {
    switch (t) {
      case 'READY':
        session = { id: d.session_id, resume: d.resume_gateway_url }
        st.me = d.user?.id
        st.app = d.application?.id || d.user?.id
        retries = 0
        gwState('ready')
        gw.readyAt = Date.now()
        log.log(`Discord bridge: connected (${d.user?.username || '?'})`)
        if (st.guild && !(d.guilds || []).some((g) => g.id === st.guild)) {
          log.warn('Discord bridge: the bot isn’t on the webhook’s server — invite it (README, “Discord bot”)')
        }
        await registerCommands()
        updatePresence().catch(() => {})
        // Scores de l'ancien jeu /higher-lower (retiré le 22/11/2026) : effacés
        // de la mémoire du bot (la valeur vide expire dans la minute). À
        // retirer une fois passé sur les serveurs.
        kvGet('hl_scores').then((v) => v && kvSet('hl_scores', null, 60)).catch(() => {})
        // Copie de la liste à faire relue à chaque connexion (écrite si elle a changé).
        syncTodoMirror()
        // Historique du salon des nouveautés interrompu (redémarrage) : repris.
        if (st.settings.shipped && st.settings.shippedHistory === 'pending') shippedHistoryRun()
        break
      case 'RESUMED':
        retries = 0
        gwState('ready')
        break
      case 'GUILD_CREATE':
        if (d.id === st.guild) {
          // Messages des salons de votes postés pendant l'arrêt.
          for (const channel of st.settings.votes || []) serial(channel, () => catchUpVotes(channel))
          await onGuild(d)
          // Retours faits plus tôt : rôles gagnés donnés après coup.
          awardBackfill().catch((e) => log.warn(`Discord bridge: earned roles — ${e.message}`))
        }
        break
      case 'CHANNEL_UPDATE':
        if (d.id === st.forum) readTags(d)
        if (d.guild_id === st.guild) forgetFacts()
        break
      // Rôles ou droits des salons changés : la vérification des rôles à
      // donner les relit (guildFacts).
      case 'CHANNEL_CREATE':
      case 'CHANNEL_DELETE':
      case 'GUILD_ROLE_CREATE':
      case 'GUILD_ROLE_UPDATE':
      case 'GUILD_ROLE_DELETE':
        if (d.guild_id === st.guild) forgetFacts()
        break
      case 'THREAD_CREATE':
        if (d.parent_id === st.forum) st.threads.set(d.id, d.applied_tags || [])
        break
      case 'THREAD_UPDATE':
        await serial(d.id, () => onThreadUpdate(d))
        break
      case 'THREAD_DELETE':
        forget(d.id)
        break
      case 'THREAD_LIST_SYNC':
        for (const th of d.threads || []) if (th.parent_id === st.forum) st.threads.set(th.id, th.applied_tags || [])
        break
      case 'MESSAGE_CREATE':
        await serial(d.channel_id, () => onMessage(d))
        break
      case 'MESSAGE_DELETE':
        supportQuestions.delete(d.id)
        break
      // Seulement avec GUILD_MEMBERS (bienvenue choisie avec /setup).
      case 'GUILD_MEMBER_ADD':
        if (d.guild_id === st.guild) onMemberJoin(d)
        break
      case 'INTERACTION_CREATE':
        await onInteraction(d)
        break
    }
  }

  // ── Passerelle (WebSocket) ──────────────────────────────────────────────
  const send = (op, d) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ op, d })) }

  // Connexions déjà relancées (par leur « close » ou par hangUp) : une
  // relance chacune, jamais deux connexions en même temps.
  const relaunched = new WeakSet()

  /** Ferme `sock` et, si son « close » n'est pas arrivé 5 s plus tard, relance
   *  la connexion sans l'attendre : sur une connexion à moitié ouverte, il
   *  pouvait traîner des minutes, et le bot restait sourd. */
  function hangUp(sock) {
    clearInterval(beatTimer)
    clearTimeout(firstBeat)
    try { sock?.close(4000) } catch {}
    setTimeout(() => {
      if (!sock || ws !== sock || relaunched.has(sock) || stopped) return
      relaunched.add(sock)
      connect()
    }, 5000)
  }

  function beat() {
    // Pas d'accusé depuis le dernier battement : connexion morte, on reprend.
    if (!acked) { hangUp(ws); return }
    acked = false
    send(1, seq)
  }

  function onPayload(p) {
    if (p.s != null) seq = p.s
    switch (p.op) {
      case 10: {   // Hello
        clearInterval(beatTimer)
        clearTimeout(firstBeat)
        acked = true
        const every = p.d.heartbeat_interval
        Object.assign(gw, { interval: every, lastAck: Date.now() })
        firstBeat = setTimeout(beat, Math.random() * every)
        beatTimer = setInterval(beat, every)
        if (session) send(6, { token, session_id: session.id, seq })
        else {
          // GUILD_MEMBERS (privilégiée) seulement pour la bienvenue.
          intents = INTENTS | (wantsMembers() ? GUILD_MEMBERS : 0)
          send(2, { token, intents, presence: presence(), properties: { os: 'linux', browser: 'twitchunblock-relay', device: 'twitchunblock-relay' } })
        }
        break
      }
      case 11: acked = true; gw.lastAck = Date.now(); break
      case 1: send(1, seq); break
      case 7: ws.close(4000); break   // Discord demande de se reconnecter
      case 9:                         // session invalide : reprise ou nouvelle
        if (!p.d) { session = null; seq = null }
        setTimeout(() => ws.close(4000), 1000 + Math.random() * 4000)
        break
      case 0:
        dispatch(p.t, p.d).catch((e) => log.warn(`Discord bridge: ${p.t} — ${e.message}`))
        break
    }
  }

  function connect() {
    if (stopped) return
    gwState('connecting')
    const url = session?.resume ? `${session.resume.replace(/\/+$/, '')}/?v=10&encoding=json` : gateway
    const sock = new WebSocket(url)
    ws = sock
    // Toujours pas « ready » après helloTimeout (aucune réponse de Discord, ou
    // reprise jamais confirmée) : connexion abandonnée et refaite. Restée en
    // attente, elle ne se fermait jamais d'elle-même et le bot restait hors
    // ligne (« connecting » pendant 17 h, le 12/12).
    const guard = setTimeout(() => {
      if (ws !== sock || relaunched.has(sock) || stopped || gw.state === 'ready') return
      log.warn(`Discord bridge: no answer from Discord in ${Math.round(helloTimeout / 1000)} s — reconnecting`)
      hangUp(sock)
    }, helloTimeout)
    guard.unref?.()
    sock.addEventListener('message', (ev) => {
      if (ws !== sock) return   // connexion remplacée (hangUp) : plus écoutée
      try { onPayload(JSON.parse(String(ev.data))) } catch (e) { log.warn(`Discord bridge: unreadable message (${e.message})`) }
    })
    sock.addEventListener('error', () => {})   // suivi de « close »
    sock.addEventListener('close', (ev) => {
      if (ws !== sock || relaunched.has(sock)) return
      relaunched.add(sock)
      clearInterval(beatTimer)
      clearTimeout(firstBeat)
      if (stopped) return
      // Intent privilégiée refusée alors que GUILD_MEMBERS était demandée :
      // l'intent « Server Members » n'est pas activée dans le portail. Le bot
      // repart sans elle (bienvenue coupée) au lieu de s'arrêter ; sans elle,
      // un nouveau 4014 vise MESSAGE_CONTENT, et arrête tout comme avant.
      if (ev.code === 4014 && intents & GUILD_MEMBERS) {
        session = null
        seq = null
        intents = INTENTS
        membersRefused()
        setTimeout(connect, 1000)
        return
      }
      if (FATAL.has(ev.code)) {
        stopped = true
        gwState('stopped')
        log.error(`Discord bridge stopped: ${FATAL.get(ev.code)}`)
        return
      }
      // Numéro de séquence ou session périmés : nouvelle session.
      if (ev.code === 4007 || ev.code === 4009) { session = null; seq = null }
      setTimeout(connect, Math.min(60_000, 1000 * 2 ** Math.min(retries++, 6)))
    })
  }

  async function start() {
    while (!stopped) {
      try {
        const c = await call({ action: 'config' })
        st.forum = c.forum
        st.guild = c.guild
        st.labels = c.labels || {}
        st.settings = (await kvGet('settings')) || {}
        refreshTemplates().catch(() => {})
        // Boutons des testeurs jamais postés (salon et rôles déjà choisis) :
        // postés une fois, sans attendre un nouveau message du salon.
        if (st.settings.testers && !st.settings.testPingMsg && TEST_PLATFORMS.some((p) => st.settings[p.setting])) {
          postTestPing(st.settings.testers).catch((e) => log.warn(`Discord bridge: test pings buttons not posted (${e.message})`))
        }
        break
      } catch (e) {
        log.warn(`Discord bridge: the Worker doesn’t answer (${e.message}) — trying again in 1 min`
          + (e.status === 403 || e.status === 404 ? ' (same FEEDBACK_BOT_SECRET on both sides? Worker up to date?)' : ''))
        await sleep(60_000)
      }
    }
    connect()
    startTimers()
  }

  start()
  return {
    stop() {
      stopped = true
      for (const h of intervals) { clearInterval(h); clearTimeout(h) }
      clearTimeout(todoSync.timer)
      ws?.close(1000)
    },
    // Passerelle Discord, pour /health du relais.
    health,
    // Pour le banc : les tâches périodiques, à la demande.
    run: { watchReleases, watchHealth, watchActions, tidy, postSummary, summaryClock, heartbeat, watchOps, watchQuotas, watchVersions, statusText, syncTodoMirror, watchTodoActions },
  }
}
