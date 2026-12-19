// Textes de la page des apps (/apps) dans les 7 langues du site.
// **gras** est le seul balisage (page.js). Chaque langue a la même forme
// que le français : mêmes appareils, autant d'étapes, mêmes groupes
// (tools/apps-check.mjs le vérifie).

export const LANGS = ['fr', 'en', 'es', 'it', 'ru', 'zh-Hant', 'ar']

/**
 * Appareils d'une fonctionnalité qui n'est pas dans les apps iPhone et
 * Android et sur le site (une puce par appareil) ; null : dans les trois.
 * Mêmes positions que `groups` ci-dessous.
 */
export const CHIPS = [
  [null, null, null, null, null, null, null],
  [null, null, null, null],
  [null, null, null, null],
  [['ios', 'android'], null, null, null, null],
  [['atv', 'androidtv', 'lg'], null],
  [null, null],
]

export const TEXTS = {
  fr: {
    langName: 'Français',
    title: 'TwitchUnblock : les apps et leur installation',
    desc: 'TwitchUnblock : les lives et VODs Twitch sans abonnement, avec le vrai chat. Toutes les fonctionnalités, et comment l’installer sur iPhone, iPad, Android, Apple TV, TV LG, Mac ou dans un navigateur.',
    lang: 'Langue',
    openSite: 'Ouvrir le site',
    h1: 'Twitch en entier, sans abonnement.',
    lede: 'Les lives et les VODs en qualité maximale, avec le vrai chat et moins de pubs. **Gratuit et open source**, sur ton téléphone, ta télé et ton navigateur. Rien à configurer : installe, connecte-toi à Twitch si tu veux, et regarde.',
    installTitle: 'Installer TwitchUnblock',
    copy: 'Copier',
    copied: 'Adresse copiée',
    copyFail: 'Copie impossible : l’adresse est sélectionnée, copie-la à la main.',
    test: 'En test',
    act: { addSource: 'Ajouter la source', ipa: 'Télécharger l’IPA', apk: 'Télécharger l’APK', webosbrew: 'Homebrew Channel', lgReleases: 'Fichiers .ipk', playcover: 'PlayCover', openSite: 'Ouvrir TwitchUnblock', firefox: 'Pour Firefox', chrome: 'Pour Chrome, Edge et Brave' },
    chip: { ios: 'iPhone', android: 'Android', web: 'Site', atv: 'Apple TV', androidtv: 'Android TV', lg: 'TV LG' },
    devices: {
      ios: {
        name: 'iPhone et iPad', short: 'SideStore, AltStore, Feather…', req: 'iOS 16 ou plus',
        intro: 'TwitchUnblock n’est pas sur l’App Store : il s’installe avec une app d’installation, qui le met ensuite à jour toute seule.',
        steps: [
          'Installe une app qui lit les sources AltStore : **SideStore**, **AltStore**, **Feather**, **LiveContainer**, **StikStore** ou **TrollApps**.',
          'Ajoute la source TwitchUnblock : le bouton l’ouvre dans ton app, ou copie son adresse.',
          'Installe **TwitchUnblock** depuis la source. Les nouvelles versions y arrivent toutes seules.',
        ],
        extra: [
          '**Sideloadly ou TrollStore** : télécharge l’IPA et ouvre-le avec ton outil.',
          '**TU Test**, dans la même source : les nouveautés en avant-première, installées à côté de l’app normale.',
        ],
      },
      android: {
        name: 'Android', short: 'Téléphone, tablette, Android TV', req: 'Android 7.0 ou plus',
        intro: 'Une seule app pour les téléphones, les tablettes et Android TV.',
        steps: [
          'Télécharge le dernier fichier **TwitchUnblock-….apk** dans la page des versions.',
          'Ouvre-le et, si Android le demande, autorise l’installation depuis cette source.',
        ],
        extra: [
          '**Android TV, Google TV, Fire TV** : installe l’app **Downloader**, tape l’adresse de l’APK (son lien dans la page des versions), puis installe-le.',
          '**TU Test** (versions test-N) : les versions de test, une app à part installée à côté de la normale.',
        ],
      },
      atv: {
        name: 'Apple TV', short: 'ATVLoadly', req: 'tvOS 16 ou plus',
        intro: 'L’app Apple TV est encore en test. AltStore, SideStore et Feather ne savent pas installer d’apps sur l’Apple TV.',
        steps: [
          'Installe **ATVLoadly** (ou un autre outil qui installe des apps sur l’Apple TV), ou passe par **Xcode** sur un Mac relié à l’Apple TV.',
          'Ajoute la source Apple TV de TwitchUnblock dans ATVLoadly.',
          'Installe **TwitchUnblock TV** : ATVLoadly le met à jour depuis cette source.',
        ],
        extra: ['Connexion à Twitch avec un code ou un QR code, sur **twitch.tv/activate**.'],
      },
      lg: {
        name: 'TV LG', short: 'webOS, Homebrew Channel', req: 'Mode développeur ou TV rootée',
        intro: 'L’app n’est pas sur le LG Content Store : la TV doit être en mode développeur ou rootée.',
        steps: [
          'Installe le **Homebrew Channel** (webosbrew) sur la TV.',
          'Dans le Homebrew Channel, ouvre **Réglages → Ajouter un dépôt** et colle cette adresse.',
          'Installe **TwitchUnblock** depuis sa page : les nouvelles versions y apparaissent aussi.',
        ],
        extra: ['**Sans Homebrew Channel** : le fichier .ipk se télécharge dans les versions du site, et s’installe en mode développeur depuis un ordinateur.'],
      },
      mac: {
        name: 'Mac', short: 'PlayCover', req: 'Puce Apple (M1 ou plus)',
        steps: [
          'Installe **PlayCover**, qui ouvre les apps iPhone sur Mac.',
          'Télécharge l’IPA de TwitchUnblock.',
          'Ouvre l’IPA avec PlayCover, puis lance TwitchUnblock.',
        ],
        extra: ['**Mac Intel** : utilise le site dans ton navigateur.'],
      },
      web: {
        name: 'Navigateur', short: 'Rien à installer', req: 'Chrome, Edge, Firefox, Safari…',
        steps: [
          'Ouvre TwitchUnblock dans ton navigateur : ça marche tout de suite, sur ordinateur comme sur téléphone.',
          'Pour l’avoir comme une app : **Installer** dans Chrome ou Edge, ou **Partager → Sur l’écran d’accueil** dans Safari sur iPhone. Les notifications de live arrivent alors même site fermé.',
          'Pour les points de chaîne, les drops et les prédictions, ajoute l’extension **TwitchUnblock Connect** à ton navigateur d’ordinateur.',
        ],
        extra: ['Tes chaînes suivies et tes réglages s’exportent dans un fichier, à importer sur un autre appareil (site ou apps).'],
      },
    },
    featuresTitle: 'Ce que fait TwitchUnblock',
    featuresLede: 'Les puces indiquent les appareils qui ont une fonctionnalité ; sans puce, elle est dans les apps iPhone et Android et sur le site. Les apps TV gardent l’essentiel pour regarder.',
    groups: [
      { title: 'Regarder', items: [
        ['Sans abonnement', 'Tous les lives et toutes les VODs en qualité maximale : jusqu’en 1440p quand la chaîne le diffuse.'],
        ['Moins de pubs', 'Les pubs reconnues sont coupées avant la lecture. Pendant une pause pub, le direct continue sur une autre source ou en 360p. Abonné ou Turbo ? Aucune pub, par ton compte.'],
        ['Les sources dans ton ordre', 'Le relais de Moldavie, Twitch officiel ou ta propre source : si l’une ne répond pas, la suivante prend le relais.'],
        ['Un vrai lecteur', 'Image dans l’image, mini-lecteur, son en arrière-plan, minuteur de veille, vitesse de lecture, ±10 s et faible latence.'],
        ['Multi-live', 'Jusqu’à quatre lives et VODs côte à côte.'],
        ['Téléchargements', 'Une VOD entière ou un passage, pour la regarder hors ligne.'],
        ['Toutes les diffusions', 'Même les VODs non listées ou supprimées tant que Twitch les garde, avec les passages coupés sur la barre, les chapitres et les clips.'],
      ] },
      { title: 'Le chat', items: [
        ['Le vrai chat Twitch', 'Lire, écrire et répondre, avec les emotes Twitch, BTTV, FFZ et 7TV, les badges et les derniers messages.'],
        ['Tout ce qui s’y passe', 'Sondages, prédictions, trains de la Hype, raids et messages épinglés. Sur une VOD, le chat est rejoué en même temps que la vidéo.'],
        ['Pour les modérateurs', 'Qui est dans le chat, et de quoi supprimer un message, exclure ou bannir.'],
        ['À ta façon', 'Taille, disposition, heure des messages et filtres : bots, commandes, mots masqués, subs offerts.'],
      ] },
      { title: 'Avec ton compte Twitch (facultatif)', items: [
        ['Points de chaîne', 'Ton solde et les récompenses de la chaîne, avec les coffres bonus récupérés pour toi. Sur le site, avec l’extension TwitchUnblock Connect.'],
        ['Drops et prédictions', 'Les drops avancent pendant que tu regardes et se récupèrent d’une touche ; tu paries sur les prédictions avec tes points.'],
        ['Tes chaînes suivies', 'Et les notifications quand elles passent en live. Sans compte, tu peux aussi suivre des chaînes sur l’appareil.'],
        ['Ta progression partout', 'Les VODs reprennent où tu t’es arrêté, sur tous tes appareils connectés au même compte.'],
      ] },
      { title: 'Trouver quoi regarder', items: [
        ['Découvrir', 'Un fil de lives à faire défiler, Live, Suivies ou Clips, chacun avec un aperçu muet.'],
        ['Accueil, catégories et recherche', 'Tes chaînes en direct, le top des lives, les catégories, les plannings et la recherche pendant que tu tapes.'],
        ['Aperçu du direct', 'La page d’une chaîne en direct joue un aperçu muet, comme sur Twitch.'],
        ['Fais le tri', 'Épingle tes streamers, masque des chaînes, des catégories ou des tags.'],
        ['Ta rétrospective Twitch', 'Ton année sur Twitch : ton temps de visionnage et tes chaînes préférées.'],
      ] },
      { title: 'Sur la télé', items: [
        ['Faites pour la télécommande', 'Apple TV, Android TV, Google TV, Fire TV et TV LG : accueil en rangées et lecteur plein écran.'],
        ['Connexion avec un code', 'La télé affiche un code à taper sur twitch.tv/activate depuis ton téléphone : pas de mot de passe à saisir à la télécommande.'],
      ] },
      { title: 'À ton image', items: [
        ['Thèmes et icônes', 'Couleurs et fonds au choix ; dans l’app iPhone, sept icônes et Liquid Glass sur iOS 26.'],
        ['Jusqu’à 8 langues', 'Français, anglais, espagnol, italien, russe, chinois traditionnel, japonais et arabe, selon l’appareil.'],
      ] },
    ],
    foot: {
      me: 'Je développe TwitchUnblock seul, avec des assistants de code IA. Je relis et teste chaque version, mais il reste des bugs : signale-les sur Discord ou avec le bouton de signalement du site et des apps.',
      notTwitch: 'TwitchUnblock est un projet indépendant, sans lien avec Twitch.',
      links: 'Liens', codeIos: 'Code de l’app iPhone', codeAndroid: 'Code de l’app Android', codeWeb: 'Code du site',
    },
  },

  en: {
    langName: 'English',
    title: 'TwitchUnblock: the apps and how to install them',
    desc: 'TwitchUnblock: Twitch lives and VODs without a subscription, with the real chat. Every feature, and how to install it on iPhone, iPad, Android, Apple TV, LG TV, Mac or in a browser.',
    lang: 'Language',
    openSite: 'Open the website',
    h1: 'All of Twitch, no subscription.',
    lede: 'Lives and VODs at full quality, with the real chat and fewer ads. **Free and open source**, on your phone, your TV and your browser. Nothing to set up: install it, sign in with Twitch if you want, and watch.',
    installTitle: 'Install TwitchUnblock',
    copy: 'Copy',
    copied: 'Address copied',
    copyFail: 'Can’t copy: the address is selected, copy it by hand.',
    test: 'In test',
    act: { addSource: 'Add the source', ipa: 'Download the IPA', apk: 'Download the APK', webosbrew: 'Homebrew Channel', lgReleases: '.ipk files', playcover: 'PlayCover', openSite: 'Open TwitchUnblock', firefox: 'For Firefox', chrome: 'For Chrome, Edge and Brave' },
    chip: { ios: 'iPhone', android: 'Android', web: 'Website', atv: 'Apple TV', androidtv: 'Android TV', lg: 'LG TV' },
    devices: {
      ios: {
        name: 'iPhone and iPad', short: 'SideStore, AltStore, Feather…', req: 'iOS 16 or later',
        intro: 'TwitchUnblock isn’t on the App Store: you install it with a sideloading app, which then keeps it up to date.',
        steps: [
          'Install an app that reads AltStore sources: **SideStore**, **AltStore**, **Feather**, **LiveContainer**, **StikStore** or **TrollApps**.',
          'Add the TwitchUnblock source: the button opens it in your app, or copy its address.',
          'Install **TwitchUnblock** from the source. New versions arrive there on their own.',
        ],
        extra: [
          '**Sideloadly or TrollStore**: download the IPA and open it with your tool.',
          '**TU Test**, in the same source: new features early, installed next to the normal app.',
        ],
      },
      android: {
        name: 'Android', short: 'Phone, tablet, Android TV', req: 'Android 7.0 or later',
        intro: 'One app for phones, tablets and Android TV.',
        steps: [
          'Download the latest **TwitchUnblock-….apk** from the releases page.',
          'Open it and, if Android asks, allow installs from this source.',
        ],
        extra: [
          '**Android TV, Google TV, Fire TV**: install the **Downloader** app, type in the APK’s address (its link on the releases page), then install it.',
          '**TU Test** (test-N releases): test builds, a separate app installed next to the normal one.',
        ],
      },
      atv: {
        name: 'Apple TV', short: 'ATVLoadly', req: 'tvOS 16 or later',
        intro: 'The Apple TV app is still in test. AltStore, SideStore and Feather can’t install apps on an Apple TV.',
        steps: [
          'Install **ATVLoadly** (or another tool that installs apps on an Apple TV), or use **Xcode** on a Mac paired with the Apple TV.',
          'Add TwitchUnblock’s Apple TV source in ATVLoadly.',
          'Install **TwitchUnblock TV**: ATVLoadly keeps it up to date from this source.',
        ],
        extra: ['Sign in to Twitch with a code or a QR code, at **twitch.tv/activate**.'],
      },
      lg: {
        name: 'LG TV', short: 'webOS, Homebrew Channel', req: 'Developer Mode or a rooted TV',
        intro: 'The app isn’t on the LG Content Store: the TV needs Developer Mode or root.',
        steps: [
          'Install the **Homebrew Channel** (webosbrew) on the TV.',
          'In the Homebrew Channel, open **Settings → Add repository** and paste this address.',
          'Install **TwitchUnblock** from its page: new versions show up there too.',
        ],
        extra: ['**Without the Homebrew Channel**: download the .ipk file from the website’s releases and install it in Developer Mode from a computer.'],
      },
      mac: {
        name: 'Mac', short: 'PlayCover', req: 'Apple silicon (M1 or later)',
        steps: [
          'Install **PlayCover**, which runs iPhone apps on a Mac.',
          'Download the TwitchUnblock IPA.',
          'Open the IPA with PlayCover, then launch TwitchUnblock.',
        ],
        extra: ['**Intel Mac**: use the website in your browser.'],
      },
      web: {
        name: 'Browser', short: 'Nothing to install', req: 'Chrome, Edge, Firefox, Safari…',
        steps: [
          'Open TwitchUnblock in your browser: it works right away, on a computer or a phone.',
          'To have it as an app: **Install** in Chrome or Edge, or **Share → Add to Home Screen** in Safari on iPhone. Live notifications then arrive even with the site closed.',
          'For channel points, drops and predictions, add the **TwitchUnblock Connect** extension to your desktop browser.',
        ],
        extra: ['Your followed channels and settings export to a file, to import on another device (website or apps).'],
      },
    },
    featuresTitle: 'What TwitchUnblock does',
    featuresLede: 'Chips show which devices have a feature; without chips, it’s in the iPhone app, the Android app and on the website. The TV apps keep the essentials for watching.',
    groups: [
      { title: 'Watching', items: [
        ['No subscription', 'Every live and every VOD at full quality: up to 1440p when the channel streams it.'],
        ['Fewer ads', 'The ads it recognizes are cut before playback. During an ad break, the live keeps going on another source or in 360p. Subscribed or on Turbo? No ads at all, through your account.'],
        ['Sources in your order', 'The Moldova relay, official Twitch or your own source: if one doesn’t answer, the next one takes over.'],
        ['A real player', 'Picture in picture, mini player, background audio, sleep timer, playback speed, ±10 s and low latency.'],
        ['Multi-live', 'Up to four lives and VODs side by side.'],
        ['Downloads', 'A whole VOD or just a part, to watch offline.'],
        ['Every broadcast', 'Even unlisted or deleted VODs while Twitch still has them, with muted parts on the progress bar, chapters and clips.'],
      ] },
      { title: 'Chat', items: [
        ['The real Twitch chat', 'Read, send and reply, with Twitch, BTTV, FFZ and 7TV emotes, badges and recent messages.'],
        ['Everything that happens in it', 'Polls, predictions, hype trains, raids and pinned messages. On a VOD, the chat replays in sync with the video.'],
        ['For moderators', 'Who’s in the chat, and tools to delete a message, timeout or ban.'],
        ['Your way', 'Size, layout, timestamps and filters: bots, commands, muted words, gifted subs.'],
      ] },
      { title: 'With your Twitch account (optional)', items: [
        ['Channel points', 'Your balance and the channel’s rewards, with bonus chests claimed for you. On the website, with the TwitchUnblock Connect extension.'],
        ['Drops and predictions', 'Drops progress while you watch and you claim them in a tap; bet on predictions with your points.'],
        ['Your followed channels', 'And notifications when they go live. Without an account, you can follow channels on the device too.'],
        ['Your progress everywhere', 'VODs resume where you stopped, on every device signed in to the same account.'],
      ] },
      { title: 'Finding something to watch', items: [
        ['Discover', 'A feed of lives to swipe through, Live, Following or Clips, each with a muted preview.'],
        ['Home, categories and search', 'Your channels that are live, the top lives, categories, schedules and search as you type.'],
        ['Live preview', 'A live channel’s page plays a muted preview, like on Twitch.'],
        ['Sort things out', 'Pin your streamers, and hide channels, categories or tags.'],
        ['Your Twitch recap', 'Your year on Twitch: your watch time and your favourite channels.'],
      ] },
      { title: 'On the TV', items: [
        ['Made for the remote', 'Apple TV, Android TV, Google TV, Fire TV and LG TV: home in rows and a full-screen player.'],
        ['Sign in with a code', 'The TV shows a code to type at twitch.tv/activate on your phone: no password to enter with the remote.'],
      ] },
      { title: 'Make it yours', items: [
        ['Themes and icons', 'Colours and backgrounds to choose from; in the iPhone app, seven icons and Liquid Glass on iOS 26.'],
        ['Up to 8 languages', 'English, French, Spanish, Italian, Russian, Traditional Chinese, Japanese and Arabic, depending on the device.'],
      ] },
    ],
    foot: {
      me: 'I make TwitchUnblock on my own, with AI coding assistants. I review and test every version, but bugs remain: report them on Discord or with the report button in the website and the apps.',
      notTwitch: 'TwitchUnblock is an independent project, not affiliated with Twitch.',
      links: 'Links', codeIos: 'iPhone app code', codeAndroid: 'Android app code', codeWeb: 'Website code',
    },
  },

  es: {
    langName: 'Español',
    title: 'TwitchUnblock: las apps y cómo instalarlas',
    desc: 'TwitchUnblock: directos y VODs de Twitch sin suscripción, con el chat real. Todas las funciones y cómo instalarlo en iPhone, iPad, Android, Apple TV, TV LG, Mac o en un navegador.',
    lang: 'Idioma',
    openSite: 'Abrir la web',
    h1: 'Todo Twitch, sin suscripción.',
    lede: 'Directos y VODs en calidad máxima, con el chat real y menos anuncios. **Gratis y de código abierto**, en tu móvil, tu tele y tu navegador. Nada que configurar: instálalo, conéctate a Twitch si quieres y a ver.',
    installTitle: 'Instalar TwitchUnblock',
    copy: 'Copiar',
    copied: 'Dirección copiada',
    copyFail: 'No se puede copiar: la dirección está seleccionada, cópiala a mano.',
    test: 'En pruebas',
    act: { addSource: 'Añadir la fuente', ipa: 'Descargar la IPA', apk: 'Descargar el APK', webosbrew: 'Homebrew Channel', lgReleases: 'Archivos .ipk', playcover: 'PlayCover', openSite: 'Abrir TwitchUnblock', firefox: 'Para Firefox', chrome: 'Para Chrome, Edge y Brave' },
    chip: { ios: 'iPhone', android: 'Android', web: 'Web', atv: 'Apple TV', androidtv: 'Android TV', lg: 'TV LG' },
    devices: {
      ios: {
        name: 'iPhone y iPad', short: 'SideStore, AltStore, Feather…', req: 'iOS 16 o posterior',
        intro: 'TwitchUnblock no está en la App Store: se instala con una app de instalación (sideload), que luego lo mantiene al día.',
        steps: [
          'Instala una app que lea fuentes de AltStore: **SideStore**, **AltStore**, **Feather**, **LiveContainer**, **StikStore** o **TrollApps**.',
          'Añade la fuente de TwitchUnblock: el botón la abre en tu app, o copia su dirección.',
          'Instala **TwitchUnblock** desde la fuente. Las nuevas versiones llegan solas.',
        ],
        extra: [
          '**Sideloadly o TrollStore**: descarga la IPA y ábrela con tu herramienta.',
          '**TU Test**, en la misma fuente: las novedades antes que nadie, instalada junto a la app normal.',
        ],
      },
      android: {
        name: 'Android', short: 'Móvil, tableta, Android TV', req: 'Android 7.0 o posterior',
        intro: 'Una sola app para móviles, tabletas y Android TV.',
        steps: [
          'Descarga el último **TwitchUnblock-….apk** de la página de versiones.',
          'Ábrelo y, si Android lo pide, permite instalar desde esta fuente.',
        ],
        extra: [
          '**Android TV, Google TV, Fire TV**: instala la app **Downloader**, escribe la dirección del APK (su enlace en la página de versiones) e instálalo.',
          '**TU Test** (versiones test-N): versiones de prueba, una app aparte instalada junto a la normal.',
        ],
      },
      atv: {
        name: 'Apple TV', short: 'ATVLoadly', req: 'tvOS 16 o posterior',
        intro: 'La app de Apple TV sigue en pruebas. AltStore, SideStore y Feather no saben instalar apps en el Apple TV.',
        steps: [
          'Instala **ATVLoadly** (u otra herramienta que instale apps en el Apple TV), o usa **Xcode** en un Mac emparejado con el Apple TV.',
          'Añade la fuente Apple TV de TwitchUnblock en ATVLoadly.',
          'Instala **TwitchUnblock TV**: ATVLoadly lo actualiza desde esta fuente.',
        ],
        extra: ['Conexión a Twitch con un código o un código QR, en **twitch.tv/activate**.'],
      },
      lg: {
        name: 'TV LG', short: 'webOS, Homebrew Channel', req: 'Modo desarrollador o TV rooteada',
        intro: 'La app no está en la LG Content Store: la tele necesita el modo desarrollador o root.',
        steps: [
          'Instala el **Homebrew Channel** (webosbrew) en la tele.',
          'En el Homebrew Channel, abre **Ajustes → Añadir repositorio** y pega esta dirección.',
          'Instala **TwitchUnblock** desde su página: las nuevas versiones también aparecen ahí.',
        ],
        extra: ['**Sin Homebrew Channel**: descarga el archivo .ipk de las versiones de la web e instálalo en modo desarrollador desde un ordenador.'],
      },
      mac: {
        name: 'Mac', short: 'PlayCover', req: 'Chip de Apple (M1 o posterior)',
        steps: [
          'Instala **PlayCover**, que abre apps de iPhone en el Mac.',
          'Descarga la IPA de TwitchUnblock.',
          'Abre la IPA con PlayCover y luego inicia TwitchUnblock.',
        ],
        extra: ['**Mac con Intel**: usa la web en tu navegador.'],
      },
      web: {
        name: 'Navegador', short: 'Nada que instalar', req: 'Chrome, Edge, Firefox, Safari…',
        steps: [
          'Abre TwitchUnblock en tu navegador: funciona al momento, en ordenador y en móvil.',
          'Para tenerla como app: **Instalar** en Chrome o Edge, o **Compartir → Añadir a pantalla de inicio** en Safari en iPhone. Así los avisos de directo llegan aunque la web esté cerrada.',
          'Para los puntos de canal, los drops y las predicciones, añade la extensión **TwitchUnblock Connect** a tu navegador de ordenador.',
        ],
        extra: ['Tus canales seguidos y tus ajustes se exportan a un archivo, para importarlos en otro dispositivo (web o apps).'],
      },
    },
    featuresTitle: 'Qué hace TwitchUnblock',
    featuresLede: 'Las etiquetas indican qué dispositivos tienen una función; sin etiqueta, está en la app de iPhone, la de Android y en la web. Las apps de TV se quedan con lo esencial para ver.',
    groups: [
      { title: 'Ver', items: [
        ['Sin suscripción', 'Todos los directos y todos los VODs en calidad máxima: hasta 1440p cuando el canal lo emite.'],
        ['Menos anuncios', 'Los anuncios que reconoce se cortan antes de reproducirse. Durante una pausa publicitaria, el directo sigue en otra fuente o en 360p. ¿Suscrito o con Turbo? Ningún anuncio, con tu cuenta.'],
        ['Las fuentes en tu orden', 'El relé de Moldavia, Twitch oficial o tu propia fuente: si una no responde, la siguiente toma el relevo.'],
        ['Un reproductor de verdad', 'Imagen en imagen, minirreproductor, sonido en segundo plano, temporizador, velocidad de reproducción, ±10 s y baja latencia.'],
        ['Multi-live', 'Hasta cuatro directos y VODs lado a lado.'],
        ['Descargas', 'Un VOD entero o solo una parte, para verlo sin conexión.'],
        ['Todas las emisiones', 'Incluso los VODs no listados o borrados mientras Twitch los conserve, con las partes silenciadas en la barra, los capítulos y los clips.'],
      ] },
      { title: 'El chat', items: [
        ['El chat real de Twitch', 'Leer, escribir y responder, con emotes de Twitch, BTTV, FFZ y 7TV, insignias y mensajes recientes.'],
        ['Todo lo que pasa en él', 'Encuestas, predicciones, Hype Trains, raids y mensajes fijados. En un VOD, el chat se reproduce sincronizado con el vídeo.'],
        ['Para moderadores', 'Quién está en el chat, y herramientas para borrar un mensaje, expulsar temporalmente o banear.'],
        ['A tu manera', 'Tamaño, disposición, hora de los mensajes y filtros: bots, comandos, palabras ocultas, suscripciones regaladas.'],
      ] },
      { title: 'Con tu cuenta de Twitch (opcional)', items: [
        ['Puntos de canal', 'Tu saldo y las recompensas del canal, con los cofres de bonificación reclamados por ti. En la web, con la extensión TwitchUnblock Connect.'],
        ['Drops y predicciones', 'Los drops avanzan mientras ves y se reclaman con un toque; apuesta en las predicciones con tus puntos.'],
        ['Tus canales seguidos', 'Y avisos cuando empiezan un directo. Sin cuenta, también puedes seguir canales en el dispositivo.'],
        ['Tu progreso en todas partes', 'Los VODs se reanudan donde lo dejaste, en todos los dispositivos conectados a la misma cuenta.'],
      ] },
      { title: 'Encontrar qué ver', items: [
        ['Descubrir', 'Un feed de directos para deslizar, Live, Seguidos o Clips, cada uno con una vista previa sin sonido.'],
        ['Inicio, categorías y búsqueda', 'Tus canales en directo, el top de directos, las categorías, los horarios y la búsqueda mientras escribes.'],
        ['Vista previa del directo', 'La página de un canal en directo reproduce una vista previa sin sonido, como en Twitch.'],
        ['Pon orden', 'Fija a tus streamers y oculta canales, categorías o etiquetas.'],
        ['Tu resumen de Twitch', 'Tu año en Twitch: tu tiempo de visualización y tus canales favoritos.'],
      ] },
      { title: 'En la tele', items: [
        ['Hechas para el mando', 'Apple TV, Android TV, Google TV, Fire TV y TV LG: inicio en filas y reproductor a pantalla completa.'],
        ['Conexión con un código', 'La tele muestra un código para escribir en twitch.tv/activate desde tu móvil: ninguna contraseña que teclear con el mando.'],
      ] },
      { title: 'A tu gusto', items: [
        ['Temas e iconos', 'Colores y fondos a elegir; en la app de iPhone, siete iconos y Liquid Glass en iOS 26.'],
        ['Hasta 8 idiomas', 'Español, inglés, francés, italiano, ruso, chino tradicional, japonés y árabe, según el dispositivo.'],
      ] },
    ],
    foot: {
      me: 'Hago TwitchUnblock yo solo, con asistentes de programación con IA. Reviso y pruebo cada versión, pero quedan errores: avísame en Discord o con el botón de reporte de la web y las apps.',
      notTwitch: 'TwitchUnblock es un proyecto independiente, sin relación con Twitch.',
      links: 'Enlaces', codeIos: 'Código de la app de iPhone', codeAndroid: 'Código de la app de Android', codeWeb: 'Código de la web',
    },
  },

  it: {
    langName: 'Italiano',
    title: 'TwitchUnblock: le app e come installarle',
    desc: 'TwitchUnblock: dirette e VOD di Twitch senza abbonamento, con la vera chat. Tutte le funzioni e come installarlo su iPhone, iPad, Android, Apple TV, TV LG, Mac o in un browser.',
    lang: 'Lingua',
    openSite: 'Apri il sito',
    h1: 'Tutto Twitch, senza abbonamento.',
    lede: 'Dirette e VOD alla massima qualità, con la vera chat e meno pubblicità. **Gratis e open source**, sul telefono, sulla TV e nel browser. Niente da configurare: installalo, accedi a Twitch se vuoi, e guarda.',
    installTitle: 'Installa TwitchUnblock',
    copy: 'Copia',
    copied: 'Indirizzo copiato',
    copyFail: 'Impossibile copiare: l’indirizzo è selezionato, copialo a mano.',
    test: 'In test',
    act: { addSource: 'Aggiungi la sorgente', ipa: 'Scarica l’IPA', apk: 'Scarica l’APK', webosbrew: 'Homebrew Channel', lgReleases: 'File .ipk', playcover: 'PlayCover', openSite: 'Apri TwitchUnblock', firefox: 'Per Firefox', chrome: 'Per Chrome, Edge e Brave' },
    chip: { ios: 'iPhone', android: 'Android', web: 'Sito', atv: 'Apple TV', androidtv: 'Android TV', lg: 'TV LG' },
    devices: {
      ios: {
        name: 'iPhone e iPad', short: 'SideStore, AltStore, Feather…', req: 'iOS 16 o successivo',
        intro: 'TwitchUnblock non è sull’App Store: si installa con un’app di installazione (sideload), che poi lo tiene aggiornato.',
        steps: [
          'Installa un’app che legge le sorgenti AltStore: **SideStore**, **AltStore**, **Feather**, **LiveContainer**, **StikStore** o **TrollApps**.',
          'Aggiungi la sorgente di TwitchUnblock: il pulsante la apre nella tua app, oppure copia il suo indirizzo.',
          'Installa **TwitchUnblock** dalla sorgente. Le nuove versioni arrivano da sole.',
        ],
        extra: [
          '**Sideloadly o TrollStore**: scarica l’IPA e aprila con il tuo strumento.',
          '**TU Test**, nella stessa sorgente: le novità in anteprima, installata accanto all’app normale.',
        ],
      },
      android: {
        name: 'Android', short: 'Telefono, tablet, Android TV', req: 'Android 7.0 o successivo',
        intro: 'Un’unica app per telefoni, tablet e Android TV.',
        steps: [
          'Scarica l’ultimo **TwitchUnblock-….apk** dalla pagina delle versioni.',
          'Aprilo e, se Android lo chiede, consenti l’installazione da questa fonte.',
        ],
        extra: [
          '**Android TV, Google TV, Fire TV**: installa l’app **Downloader**, digita l’indirizzo dell’APK (il suo link nella pagina delle versioni), poi installalo.',
          '**TU Test** (versioni test-N): versioni di prova, un’app separata installata accanto a quella normale.',
        ],
      },
      atv: {
        name: 'Apple TV', short: 'ATVLoadly', req: 'tvOS 16 o successivo',
        intro: 'L’app per Apple TV è ancora in test. AltStore, SideStore e Feather non sanno installare app sull’Apple TV.',
        steps: [
          'Installa **ATVLoadly** (o un altro strumento che installa app sull’Apple TV), oppure usa **Xcode** su un Mac associato all’Apple TV.',
          'Aggiungi la sorgente Apple TV di TwitchUnblock in ATVLoadly.',
          'Installa **TwitchUnblock TV**: ATVLoadly lo aggiorna da questa sorgente.',
        ],
        extra: ['Accesso a Twitch con un codice o un codice QR, su **twitch.tv/activate**.'],
      },
      lg: {
        name: 'TV LG', short: 'webOS, Homebrew Channel', req: 'Modalità sviluppatore o TV con root',
        intro: 'L’app non è sul LG Content Store: la TV deve essere in modalità sviluppatore o avere il root.',
        steps: [
          'Installa l’**Homebrew Channel** (webosbrew) sulla TV.',
          'Nell’Homebrew Channel, apri **Impostazioni → Aggiungi repository** e incolla questo indirizzo.',
          'Installa **TwitchUnblock** dalla sua pagina: anche le nuove versioni compaiono lì.',
        ],
        extra: ['**Senza Homebrew Channel**: scarica il file .ipk dalle versioni del sito e installalo in modalità sviluppatore da un computer.'],
      },
      mac: {
        name: 'Mac', short: 'PlayCover', req: 'Chip Apple (M1 o successivo)',
        steps: [
          'Installa **PlayCover**, che apre le app per iPhone sul Mac.',
          'Scarica l’IPA di TwitchUnblock.',
          'Apri l’IPA con PlayCover, poi avvia TwitchUnblock.',
        ],
        extra: ['**Mac con Intel**: usa il sito nel browser.'],
      },
      web: {
        name: 'Browser', short: 'Niente da installare', req: 'Chrome, Edge, Firefox, Safari…',
        steps: [
          'Apri TwitchUnblock nel browser: funziona subito, su computer e su telefono.',
          'Per averlo come un’app: **Installa** in Chrome o Edge, oppure **Condividi → Aggiungi alla schermata Home** in Safari su iPhone. Le notifiche delle dirette arrivano anche a sito chiuso.',
          'Per i punti canale, i drop e le previsioni, aggiungi l’estensione **TwitchUnblock Connect** al browser del computer.',
        ],
        extra: ['I canali seguiti e le impostazioni si esportano in un file, da importare su un altro dispositivo (sito o app).'],
      },
    },
    featuresTitle: 'Cosa fa TwitchUnblock',
    featuresLede: 'Le etichette indicano quali dispositivi hanno una funzione; senza etichetta, è nell’app per iPhone, in quella per Android e sul sito. Le app per TV tengono l’essenziale per guardare.',
    groups: [
      { title: 'Guardare', items: [
        ['Senza abbonamento', 'Tutte le dirette e tutti i VOD alla massima qualità: fino a 1440p quando il canale lo trasmette.'],
        ['Meno pubblicità', 'Le pubblicità che riconosce vengono tagliate prima della riproduzione. Durante una pausa pubblicitaria, la diretta continua su un’altra sorgente o in 360p. Abbonato o con Turbo? Nessuna pubblicità, con il tuo account.'],
        ['Le sorgenti nel tuo ordine', 'Il relay in Moldavia, Twitch ufficiale o una tua sorgente: se una non risponde, subentra la successiva.'],
        ['Un vero lettore', 'Picture in picture, mini lettore, audio in background, timer di spegnimento, velocità di riproduzione, ±10 s e basso ritardo.'],
        ['Multi-live', 'Fino a quattro dirette e VOD fianco a fianco.'],
        ['Download', 'Un VOD intero o solo una parte, da guardare offline.'],
        ['Tutte le trasmissioni', 'Anche i VOD non in elenco o eliminati finché Twitch li conserva, con le parti silenziate sulla barra, i capitoli e le clip.'],
      ] },
      { title: 'La chat', items: [
        ['La vera chat di Twitch', 'Leggi, scrivi e rispondi, con le emote di Twitch, BTTV, FFZ e 7TV, i badge e i messaggi recenti.'],
        ['Tutto quello che succede', 'Sondaggi, previsioni, Hype Train, raid e messaggi fissati. Su un VOD, la chat viene riprodotta in sincronia con il video.'],
        ['Per i moderatori', 'Chi c’è in chat, e gli strumenti per eliminare un messaggio, sospendere o bannare.'],
        ['A modo tuo', 'Dimensione, disposizione, orari dei messaggi e filtri: bot, comandi, parole nascoste, abbonamenti regalati.'],
      ] },
      { title: 'Con il tuo account Twitch (facoltativo)', items: [
        ['Punti canale', 'Il tuo saldo e i premi del canale, con i forzieri bonus riscattati per te. Sul sito, con l’estensione TwitchUnblock Connect.'],
        ['Drop e previsioni', 'I drop avanzano mentre guardi e si riscattano con un tocco; scommetti sulle previsioni con i tuoi punti.'],
        ['I tuoi canali seguiti', 'E le notifiche quando vanno in diretta. Senza account, puoi anche seguire canali sul dispositivo.'],
        ['I tuoi progressi ovunque', 'I VOD riprendono da dove eri rimasto, su tutti i dispositivi collegati allo stesso account.'],
      ] },
      { title: 'Trovare cosa guardare', items: [
        ['Scopri', 'Un feed di dirette da scorrere, Live, Seguiti o Clip, ognuna con un’anteprima senza audio.'],
        ['Home, categorie e ricerca', 'I tuoi canali in diretta, le dirette più viste, le categorie, i programmi e la ricerca mentre scrivi.'],
        ['Anteprima della diretta', 'La pagina di un canale in diretta riproduce un’anteprima senza audio, come su Twitch.'],
        ['Fai ordine', 'Fissa i tuoi streamer e nascondi canali, categorie o tag.'],
        ['Il tuo riepilogo Twitch', 'Il tuo anno su Twitch: il tempo di visione e i canali preferiti.'],
      ] },
      { title: 'Sulla TV', items: [
        ['Fatte per il telecomando', 'Apple TV, Android TV, Google TV, Fire TV e TV LG: home a righe e lettore a schermo intero.'],
        ['Accesso con un codice', 'La TV mostra un codice da digitare su twitch.tv/activate dal telefono: nessuna password da inserire col telecomando.'],
      ] },
      { title: 'A tuo gusto', items: [
        ['Temi e icone', 'Colori e sfondi a scelta; nell’app per iPhone, sette icone e Liquid Glass su iOS 26.'],
        ['Fino a 8 lingue', 'Italiano, inglese, francese, spagnolo, russo, cinese tradizionale, giapponese e arabo, a seconda del dispositivo.'],
      ] },
    ],
    foot: {
      me: 'Sviluppo TwitchUnblock da solo, con assistenti di programmazione IA. Rivedo e provo ogni versione, ma restano dei bug: segnalali su Discord o con il pulsante di segnalazione del sito e delle app.',
      notTwitch: 'TwitchUnblock è un progetto indipendente, non legato a Twitch.',
      links: 'Link', codeIos: 'Codice dell’app per iPhone', codeAndroid: 'Codice dell’app per Android', codeWeb: 'Codice del sito',
    },
  },

  ru: {
    langName: 'Русский',
    title: 'TwitchUnblock: приложения и их установка',
    desc: 'TwitchUnblock: эфиры и VOD с Twitch без подписки, с настоящим чатом. Все возможности и как установить на iPhone, iPad, Android, Apple TV, LG TV, Mac или в браузере.',
    lang: 'Язык',
    openSite: 'Открыть сайт',
    h1: 'Весь Twitch без подписки.',
    lede: 'Эфиры и VOD в максимальном качестве, с настоящим чатом и меньшим количеством рекламы. **Бесплатно и с открытым кодом** — на телефоне, телевизоре и в браузере. Ничего настраивать не нужно: установи, войди в Twitch, если хочешь, и смотри.',
    installTitle: 'Установить TwitchUnblock',
    copy: 'Копировать',
    copied: 'Адрес скопирован',
    copyFail: 'Не удалось скопировать: адрес выделен, скопируй его вручную.',
    test: 'Тест',
    act: { addSource: 'Добавить источник', ipa: 'Скачать IPA', apk: 'Скачать APK', webosbrew: 'Homebrew Channel', lgReleases: 'Файлы .ipk', playcover: 'PlayCover', openSite: 'Открыть TwitchUnblock', firefox: 'Для Firefox', chrome: 'Для Chrome, Edge и Brave' },
    chip: { ios: 'iPhone', android: 'Android', web: 'Сайт', atv: 'Apple TV', androidtv: 'Android TV', lg: 'LG TV' },
    devices: {
      ios: {
        name: 'iPhone и iPad', short: 'SideStore, AltStore, Feather…', req: 'iOS 16 или новее',
        intro: 'TwitchUnblock нет в App Store: он ставится через приложение для установки (сайдлоад), которое потом само его обновляет.',
        steps: [
          'Установи приложение, которое читает источники AltStore: **SideStore**, **AltStore**, **Feather**, **LiveContainer**, **StikStore** или **TrollApps**.',
          'Добавь источник TwitchUnblock: кнопка откроет его в твоём приложении, или скопируй адрес.',
          'Установи **TwitchUnblock** из источника. Новые версии будут приходить сами.',
        ],
        extra: [
          '**Sideloadly или TrollStore**: скачай IPA и открой его в своём инструменте.',
          '**TU Test** в том же источнике: новинки раньше всех, ставится рядом с обычным приложением.',
        ],
      },
      android: {
        name: 'Android', short: 'Телефон, планшет, Android TV', req: 'Android 7.0 или новее',
        intro: 'Одно приложение для телефонов, планшетов и Android TV.',
        steps: [
          'Скачай последний **TwitchUnblock-….apk** на странице версий.',
          'Открой его и, если Android спросит, разреши установку из этого источника.',
        ],
        extra: [
          '**Android TV, Google TV, Fire TV**: установи приложение **Downloader**, введи адрес APK (его ссылка на странице версий) и установи.',
          '**TU Test** (версии test-N): тестовые сборки, отдельное приложение рядом с обычным.',
        ],
      },
      atv: {
        name: 'Apple TV', short: 'ATVLoadly', req: 'tvOS 16 или новее',
        intro: 'Приложение для Apple TV пока в тесте. AltStore, SideStore и Feather не умеют ставить приложения на Apple TV.',
        steps: [
          'Установи **ATVLoadly** (или другой инструмент для установки приложений на Apple TV) либо используй **Xcode** на Mac, связанном с Apple TV.',
          'Добавь источник TwitchUnblock для Apple TV в ATVLoadly.',
          'Установи **TwitchUnblock TV**: ATVLoadly будет обновлять его из этого источника.',
        ],
        extra: ['Вход в Twitch по коду или QR-коду на **twitch.tv/activate**.'],
      },
      lg: {
        name: 'LG TV', short: 'webOS, Homebrew Channel', req: 'Режим разработчика или root',
        intro: 'Приложения нет в LG Content Store: телевизору нужен режим разработчика или root.',
        steps: [
          'Установи **Homebrew Channel** (webosbrew) на телевизор.',
          'В Homebrew Channel открой **Настройки → Добавить репозиторий** и вставь этот адрес.',
          'Установи **TwitchUnblock** с его страницы: новые версии тоже появятся там.',
        ],
        extra: ['**Без Homebrew Channel**: скачай файл .ipk в версиях сайта и установи его в режиме разработчика с компьютера.'],
      },
      mac: {
        name: 'Mac', short: 'PlayCover', req: 'Чип Apple (M1 или новее)',
        steps: [
          'Установи **PlayCover** — он запускает приложения для iPhone на Mac.',
          'Скачай IPA TwitchUnblock.',
          'Открой IPA в PlayCover, затем запусти TwitchUnblock.',
        ],
        extra: ['**Mac на Intel**: пользуйся сайтом в браузере.'],
      },
      web: {
        name: 'Браузер', short: 'Ничего не нужно ставить', req: 'Chrome, Edge, Firefox, Safari…',
        steps: [
          'Открой TwitchUnblock в браузере: всё работает сразу, на компьютере и на телефоне.',
          'Чтобы он был как приложение: **Установить** в Chrome или Edge либо **Поделиться → На экран «Домой»** в Safari на iPhone. Тогда уведомления об эфирах приходят даже при закрытом сайте.',
          'Для баллов канала, дропсов и прогнозов добавь расширение **TwitchUnblock Connect** в браузер на компьютере.',
        ],
        extra: ['Отслеживаемые каналы и настройки выгружаются в файл, который можно загрузить на другом устройстве (сайт или приложения).'],
      },
    },
    featuresTitle: 'Что умеет TwitchUnblock',
    featuresLede: 'Метки показывают, на каких устройствах есть функция; без меток она есть в приложениях для iPhone и Android и на сайте. Приложения для ТВ оставляют главное для просмотра.',
    groups: [
      { title: 'Просмотр', items: [
        ['Без подписки', 'Все эфиры и все VOD в максимальном качестве: до 1440p, если канал так вещает.'],
        ['Меньше рекламы', 'Распознанная реклама вырезается до воспроизведения. Во время рекламной паузы эфир идёт дальше через другой источник или в 360p. Есть подписка или Turbo? Рекламы нет совсем — через твой аккаунт.'],
        ['Источники в твоём порядке', 'Ретранслятор в Молдове, официальный Twitch или твой собственный источник: если один не отвечает, его сменяет следующий.'],
        ['Настоящий плеер', 'Картинка в картинке, мини-плеер, звук в фоне, таймер сна, скорость воспроизведения, ±10 с и низкая задержка.'],
        ['Мульти-эфир', 'До четырёх эфиров и VOD рядом.'],
        ['Загрузки', 'Весь VOD или только часть — для просмотра офлайн.'],
        ['Все трансляции', 'Даже скрытые и удалённые VOD, пока Twitch их хранит, с заглушёнными участками на полосе, главами и клипами.'],
      ] },
      { title: 'Чат', items: [
        ['Настоящий чат Twitch', 'Читай, пиши и отвечай, с эмодзи Twitch, BTTV, FFZ и 7TV, значками и последними сообщениями.'],
        ['Всё, что в нём происходит', 'Опросы, прогнозы, Hype Train, рейды и закреплённые сообщения. На VOD чат воспроизводится синхронно с видео.'],
        ['Для модераторов', 'Кто в чате, и инструменты: удалить сообщение, тайм-аут, бан.'],
        ['Как тебе удобно', 'Размер, расположение, время сообщений и фильтры: боты, команды, скрытые слова, подаренные подписки.'],
      ] },
      { title: 'С аккаунтом Twitch (по желанию)', items: [
        ['Баллы канала', 'Твой баланс и награды канала, бонусные сундуки собираются за тебя. На сайте — с расширением TwitchUnblock Connect.'],
        ['Дропсы и прогнозы', 'Дропсы копятся, пока смотришь, и забираются одним касанием; ставь баллы на прогнозы.'],
        ['Отслеживаемые каналы', 'И уведомления, когда они начинают эфир. Без аккаунта каналы можно отслеживать и на устройстве.'],
        ['Прогресс везде', 'VOD продолжаются с того места, где ты остановился, на всех устройствах с тем же аккаунтом.'],
      ] },
      { title: 'Что посмотреть', items: [
        ['Обзор', 'Лента эфиров для пролистывания — Эфиры, Отслеживаемые или Клипы, каждый с превью без звука.'],
        ['Главная, категории и поиск', 'Твои каналы в эфире, топ эфиров, категории, расписания и поиск по мере ввода.'],
        ['Превью эфира', 'Страница канала в эфире показывает превью без звука, как на Twitch.'],
        ['Наведи порядок', 'Закрепляй стримеров, скрывай каналы, категории или теги.'],
        ['Твои итоги Twitch', 'Твой год на Twitch: время просмотра и любимые каналы.'],
      ] },
      { title: 'На телевизоре', items: [
        ['Сделаны для пульта', 'Apple TV, Android TV, Google TV, Fire TV и LG TV: главная в рядах и полноэкранный плеер.'],
        ['Вход по коду', 'Телевизор показывает код, который вводится на twitch.tv/activate с телефона: никаких паролей с пульта.'],
      ] },
      { title: 'Под себя', items: [
        ['Темы и иконки', 'Цвета и фоны на выбор; в приложении для iPhone — семь иконок и Liquid Glass на iOS 26.'],
        ['До 8 языков', 'Русский, английский, французский, испанский, итальянский, традиционный китайский, японский и арабский — в зависимости от устройства.'],
      ] },
    ],
    foot: {
      me: 'Я делаю TwitchUnblock один, с помощью ИИ-ассистентов для программирования. Я проверяю и тестирую каждую версию, но ошибки остаются: сообщай о них в Discord или кнопкой отчёта на сайте и в приложениях.',
      notTwitch: 'TwitchUnblock — независимый проект, не связанный с Twitch.',
      links: 'Ссылки', codeIos: 'Код приложения для iPhone', codeAndroid: 'Код приложения для Android', codeWeb: 'Код сайта',
    },
  },

  'zh-Hant': {
    langName: '繁體中文',
    title: 'TwitchUnblock：App 與安裝方式',
    desc: 'TwitchUnblock：不用訂閱就能看 Twitch 直播和 VOD，還有真正的聊天室。所有功能，以及在 iPhone、iPad、Android、Apple TV、LG 電視、Mac 或瀏覽器上的安裝方式。',
    lang: '語言',
    openSite: '開啟網站',
    h1: '完整的 Twitch，不用訂閱。',
    lede: '最高畫質的直播和 VOD，有真正的聊天室，廣告也更少。**免費且開源**，手機、電視、瀏覽器都能用。不必設定：安裝後想登入 Twitch 就登入，然後開始看。',
    installTitle: '安裝 TwitchUnblock',
    copy: '複製',
    copied: '已複製網址',
    copyFail: '無法複製：網址已選取，請手動複製。',
    test: '測試中',
    act: { addSource: '加入來源', ipa: '下載 IPA', apk: '下載 APK', webosbrew: 'Homebrew Channel', lgReleases: '.ipk 檔案', playcover: 'PlayCover', openSite: '開啟 TwitchUnblock', firefox: 'Firefox 版', chrome: 'Chrome、Edge 和 Brave 版' },
    chip: { ios: 'iPhone', android: 'Android', web: '網站', atv: 'Apple TV', androidtv: 'Android TV', lg: 'LG 電視' },
    devices: {
      ios: {
        name: 'iPhone 和 iPad', short: 'SideStore、AltStore、Feather…', req: 'iOS 16 以上',
        intro: 'TwitchUnblock 不在 App Store 上：要用側載 App 安裝，之後它會自動更新。',
        steps: [
          '安裝能讀取 AltStore 來源的 App：**SideStore**、**AltStore**、**Feather**、**LiveContainer**、**StikStore** 或 **TrollApps**。',
          '加入 TwitchUnblock 的來源：按鈕會在你的 App 中開啟它，或複製網址。',
          '從來源安裝 **TwitchUnblock**。新版本會自動送達。',
        ],
        extra: [
          '**Sideloadly 或 TrollStore**：下載 IPA，再用你的工具開啟。',
          '同一個來源中的 **TU Test**：搶先體驗新功能，與一般版並存安裝。',
        ],
      },
      android: {
        name: 'Android', short: '手機、平板、Android TV', req: 'Android 7.0 以上',
        intro: '一個 App 支援手機、平板和 Android TV。',
        steps: [
          '在版本頁面下載最新的 **TwitchUnblock-….apk**。',
          '開啟它；若 Android 詢問，允許從這個來源安裝。',
        ],
        extra: [
          '**Android TV、Google TV、Fire TV**：安裝 **Downloader** App，輸入 APK 的網址（版本頁面中的連結），然後安裝。',
          '**TU Test**（test-N 版本）：測試版，是與一般版並存的另一個 App。',
        ],
      },
      atv: {
        name: 'Apple TV', short: 'ATVLoadly', req: 'tvOS 16 以上',
        intro: 'Apple TV 版仍在測試中。AltStore、SideStore 和 Feather 無法在 Apple TV 上安裝 App。',
        steps: [
          '安裝 **ATVLoadly**（或其他能在 Apple TV 上安裝 App 的工具），或使用與 Apple TV 配對的 Mac 上的 **Xcode**。',
          '在 ATVLoadly 中加入 TwitchUnblock 的 Apple TV 來源。',
          '安裝 **TwitchUnblock TV**：ATVLoadly 會從這個來源更新它。',
        ],
        extra: ['在 **twitch.tv/activate** 輸入代碼或掃描 QR 碼登入 Twitch。'],
      },
      lg: {
        name: 'LG 電視', short: 'webOS、Homebrew Channel', req: '開發人員模式或已 root 的電視',
        intro: '這個 App 不在 LG Content Store 上：電視需要開發人員模式或 root。',
        steps: [
          '在電視上安裝 **Homebrew Channel**（webosbrew）。',
          '在 Homebrew Channel 中開啟 **設定 → 新增儲存庫**，貼上這個網址。',
          '從它的頁面安裝 **TwitchUnblock**：新版本也會出現在那裡。',
        ],
        extra: ['**沒有 Homebrew Channel**：從網站的版本頁面下載 .ipk 檔，再用電腦以開發人員模式安裝。'],
      },
      mac: {
        name: 'Mac', short: 'PlayCover', req: 'Apple 晶片（M1 以上）',
        steps: [
          '安裝 **PlayCover**，它能在 Mac 上執行 iPhone App。',
          '下載 TwitchUnblock 的 IPA。',
          '用 PlayCover 開啟 IPA，再啟動 TwitchUnblock。',
        ],
        extra: ['**Intel Mac**：請在瀏覽器中使用網站。'],
      },
      web: {
        name: '瀏覽器', short: '不必安裝', req: 'Chrome、Edge、Firefox、Safari…',
        steps: [
          '在瀏覽器中開啟 TwitchUnblock：電腦和手機都能馬上使用。',
          '想當成 App 使用：在 Chrome 或 Edge 中按 **安裝**，或在 iPhone 的 Safari 中按 **分享 → 加入主畫面**。這樣即使網站關閉，也會收到直播通知。',
          '想用頻道點數、掉寶和預測，請在電腦瀏覽器加入 **TwitchUnblock Connect** 擴充功能。',
        ],
        extra: ['追隨的頻道和設定可以匯出成檔案，再匯入到其他裝置（網站或 App）。'],
      },
    },
    featuresTitle: 'TwitchUnblock 能做什麼',
    featuresLede: '標籤表示哪些裝置有這項功能；沒有標籤的功能，在 iPhone App、Android App 和網站上都有。電視 App 保留觀看所需的核心功能。',
    groups: [
      { title: '觀看', items: [
        ['不用訂閱', '所有直播和 VOD 都是最高畫質：頻道有播出時最高可達 1440p。'],
        ['更少廣告', '辨識出的廣告會在播放前剪掉。廣告時段中，直播會改用其他來源或以 360p 繼續播放。有訂閱或 Turbo？透過你的帳號完全沒有廣告。'],
        ['依你的順序選來源', '摩爾多瓦中繼、Twitch 官方或你自己的來源：一個沒回應，就換下一個。'],
        ['真正的播放器', '子母畫面、迷你播放器、背景播放、睡眠定時、播放速度、±10 秒和低延遲。'],
        ['多重直播', '最多四個直播和 VOD 並排觀看。'],
        ['下載', '整部 VOD 或其中一段，離線觀看。'],
        ['所有直播紀錄', '只要 Twitch 還保留，連未公開或已刪除的 VOD 也能看，進度條上標出靜音片段，還有章節和剪輯。'],
      ] },
      { title: '聊天室', items: [
        ['真正的 Twitch 聊天室', '閱讀、傳送和回覆，支援 Twitch、BTTV、FFZ 和 7TV 表情符號、徽章和最近的訊息。'],
        ['聊天室裡的一切', '投票、預測、Hype Train、突襲和置頂訊息。看 VOD 時，聊天室會與影片同步重播。'],
        ['給管理員', '誰在聊天室裡，以及刪除訊息、禁言和封鎖的工具。'],
        ['照你的方式', '大小、版面、訊息時間，以及篩選：機器人、指令、隱藏字詞、贈送的訂閱。'],
      ] },
      { title: '使用你的 Twitch 帳號（可選）', items: [
        ['頻道點數', '你的點數和頻道獎勵，額外寶箱會自動幫你領取。網站上需要 TwitchUnblock Connect 擴充功能。'],
        ['掉寶和預測', '觀看時掉寶進度會累積，一按就能領取；用點數參與預測。'],
        ['你追隨的頻道', '以及開台通知。沒有帳號，也能在裝置上追隨頻道。'],
        ['進度到處同步', 'VOD 會從你上次停下的地方繼續，所有登入同一帳號的裝置都一樣。'],
      ] },
      { title: '找想看的', items: [
        ['探索', '可以滑動瀏覽的直播動態：直播、追隨中或剪輯，每個都有靜音預覽。'],
        ['首頁、分類和搜尋', '你正在直播的頻道、熱門直播、分類、時間表，以及邊打字邊搜尋。'],
        ['直播預覽', '直播中的頻道頁面會播放靜音預覽，和 Twitch 一樣。'],
        ['整理一下', '釘選你的實況主，隱藏頻道、分類或標籤。'],
        ['你的 Twitch 年度回顧', '你在 Twitch 的一年：觀看時間和最愛的頻道。'],
      ] },
      { title: '在電視上', items: [
        ['為遙控器打造', 'Apple TV、Android TV、Google TV、Fire TV 和 LG 電視：分列的首頁和全螢幕播放器。'],
        ['用代碼登入', '電視會顯示一組代碼，用手機到 twitch.tv/activate 輸入：不必用遙控器打密碼。'],
      ] },
      { title: '打造你的風格', items: [
        ['主題和圖示', '可選擇顏色和背景；iPhone App 有七種圖示，iOS 26 上還有 Liquid Glass。'],
        ['最多 8 種語言', '繁體中文、英文、法文、西班牙文、義大利文、俄文、日文和阿拉伯文，依裝置而定。'],
      ] },
    ],
    foot: {
      me: '我一個人開發 TwitchUnblock，並使用 AI 程式助理。我會檢查並測試每個版本，但仍有錯誤：請在 Discord 回報，或使用網站和 App 中的回報按鈕。',
      notTwitch: 'TwitchUnblock 是獨立專案，與 Twitch 無關。',
      links: '連結', codeIos: 'iPhone App 程式碼', codeAndroid: 'Android App 程式碼', codeWeb: '網站程式碼',
    },
  },

  ar: {
    langName: 'العربية',
    title: 'TwitchUnblock: التطبيقات وطريقة تثبيتها',
    desc: 'TwitchUnblock: بث Twitch المباشر وفيديوهاته المسجّلة بلا اشتراك، مع الدردشة الحقيقية. كل الميزات، وطريقة التثبيت على iPhone وiPad وAndroid وApple TV وتلفاز LG وMac أو في المتصفح.',
    lang: 'اللغة',
    openSite: 'فتح الموقع',
    h1: 'Twitch كاملًا، بلا اشتراك.',
    lede: 'البث المباشر والفيديوهات المسجّلة بأعلى جودة، مع الدردشة الحقيقية وإعلانات أقل. **مجاني ومفتوح المصدر**، على هاتفك وتلفازك ومتصفحك. لا شيء لإعداده: ثبّته، وسجّل الدخول إلى Twitch إن أردت، وشاهد.',
    installTitle: 'تثبيت TwitchUnblock',
    copy: 'نسخ',
    copied: 'تم نسخ العنوان',
    copyFail: 'تعذّر النسخ: العنوان محدّد، انسخه يدويًا.',
    test: 'تجريبي',
    act: { addSource: 'إضافة المصدر', ipa: 'تنزيل ملف IPA', apk: 'تنزيل ملف APK', webosbrew: 'Homebrew Channel', lgReleases: 'ملفات ipk.', playcover: 'PlayCover', openSite: 'فتح TwitchUnblock', firefox: 'لـ Firefox', chrome: 'لـ Chrome وEdge وBrave' },
    chip: { ios: 'iPhone', android: 'Android', web: 'الموقع', atv: 'Apple TV', androidtv: 'Android TV', lg: 'تلفاز LG' },
    devices: {
      ios: {
        name: 'iPhone وiPad', short: 'SideStore وAltStore وFeather…', req: 'iOS 16 أو أحدث',
        intro: 'TwitchUnblock غير موجود في App Store: يُثبَّت عبر تطبيق تثبيت جانبي، يتولّى تحديثه بعد ذلك.',
        steps: [
          'ثبّت تطبيقًا يقرأ مصادر AltStore: **SideStore** أو **AltStore** أو **Feather** أو **LiveContainer** أو **StikStore** أو **TrollApps**.',
          'أضف مصدر TwitchUnblock: الزر يفتحه في تطبيقك، أو انسخ عنوانه.',
          'ثبّت **TwitchUnblock** من المصدر. ستصل الإصدارات الجديدة تلقائيًا.',
        ],
        extra: [
          '**Sideloadly أو TrollStore**: نزّل ملف IPA وافتحه بأداتك.',
          '**TU Test** في المصدر نفسه: الميزات الجديدة قبل الجميع، ويُثبَّت بجانب التطبيق العادي.',
        ],
      },
      android: {
        name: 'Android', short: 'هاتف، جهاز لوحي، Android TV', req: 'Android 7.0 أو أحدث',
        intro: 'تطبيق واحد للهواتف والأجهزة اللوحية وAndroid TV.',
        steps: [
          'نزّل أحدث ملف **TwitchUnblock-….apk** من صفحة الإصدارات.',
          'افتحه، وإذا طلب Android ذلك، اسمح بالتثبيت من هذا المصدر.',
        ],
        extra: [
          '**Android TV وGoogle TV وFire TV**: ثبّت تطبيق **Downloader**، واكتب عنوان ملف APK (رابطه في صفحة الإصدارات)، ثم ثبّته.',
          '**TU Test** (إصدارات test-N): إصدارات تجريبية، تطبيق منفصل يُثبَّت بجانب العادي.',
        ],
      },
      atv: {
        name: 'Apple TV', short: 'ATVLoadly', req: 'tvOS 16 أو أحدث',
        intro: 'تطبيق Apple TV ما زال تجريبيًا. لا تستطيع AltStore وSideStore وFeather تثبيت التطبيقات على Apple TV.',
        steps: [
          'ثبّت **ATVLoadly** (أو أداة أخرى تثبّت التطبيقات على Apple TV)، أو استخدم **Xcode** على جهاز Mac مقترن بـ Apple TV.',
          'أضف مصدر TwitchUnblock الخاص بـ Apple TV في ATVLoadly.',
          'ثبّت **TwitchUnblock TV**: يحدّثه ATVLoadly من هذا المصدر.',
        ],
        extra: ['تسجيل الدخول إلى Twitch برمز أو برمز QR على **twitch.tv/activate**.'],
      },
      lg: {
        name: 'تلفاز LG', short: 'webOS وHomebrew Channel', req: 'وضع المطوّر أو تلفاز مع روت',
        intro: 'التطبيق غير موجود في LG Content Store: يحتاج التلفاز إلى وضع المطوّر أو الروت.',
        steps: [
          'ثبّت **Homebrew Channel** (webosbrew) على التلفاز.',
          'في Homebrew Channel، افتح **الإعدادات ← إضافة مستودع** والصق هذا العنوان.',
          'ثبّت **TwitchUnblock** من صفحته: ستظهر الإصدارات الجديدة هناك أيضًا.',
        ],
        extra: ['**بدون Homebrew Channel**: نزّل ملف ipk. من إصدارات الموقع وثبّته في وضع المطوّر من حاسوب.'],
      },
      mac: {
        name: 'Mac', short: 'PlayCover', req: 'شريحة Apple (M1 أو أحدث)',
        steps: [
          'ثبّت **PlayCover**، الذي يشغّل تطبيقات iPhone على Mac.',
          'نزّل ملف IPA الخاص بـ TwitchUnblock.',
          'افتح ملف IPA بـ PlayCover، ثم شغّل TwitchUnblock.',
        ],
        extra: ['**Mac بمعالج Intel**: استخدم الموقع في متصفحك.'],
      },
      web: {
        name: 'المتصفح', short: 'لا شيء لتثبيته', req: 'Chrome وEdge وFirefox وSafari…',
        steps: [
          'افتح TwitchUnblock في متصفحك: يعمل فورًا، على الحاسوب والهاتف.',
          'لاستخدامه كتطبيق: **تثبيت** في Chrome أو Edge، أو **مشاركة ← إضافة إلى الشاشة الرئيسية** في Safari على iPhone. عندها تصل إشعارات البث حتى والموقع مغلق.',
          'لنقاط القناة والدروبس والتوقعات، أضف إضافة **TwitchUnblock Connect** إلى متصفح حاسوبك.',
        ],
        extra: ['تُصدَّر قنواتك المتابَعة وإعداداتك إلى ملف، لاستيراده على جهاز آخر (الموقع أو التطبيقات).'],
      },
    },
    featuresTitle: 'ماذا يفعل TwitchUnblock',
    featuresLede: 'تبيّن الوسوم الأجهزة التي تملك الميزة؛ وبدون وسم، فهي في تطبيق iPhone وتطبيق Android وعلى الموقع. تحتفظ تطبيقات التلفاز بالأساسيات للمشاهدة.',
    groups: [
      { title: 'المشاهدة', items: [
        ['بلا اشتراك', 'كل البث المباشر وكل الفيديوهات المسجّلة بأعلى جودة: حتى 1440p حين تبثّ القناة بها.'],
        ['إعلانات أقل', 'تُقطع الإعلانات التي يتعرّف عليها قبل التشغيل. وأثناء فاصل إعلاني، يستمر البث عبر مصدر آخر أو بجودة 360p. مشترك أو لديك Turbo؟ بلا أي إعلانات، عبر حسابك.'],
        ['المصادر بترتيبك', 'مرحّل مولدوفا، أو Twitch الرسمي، أو مصدرك الخاص: إن لم يستجب أحدها، يتولّى التالي.'],
        ['مشغّل حقيقي', 'صورة داخل صورة، ومشغّل مصغّر، وصوت في الخلفية، ومؤقت نوم، وسرعة التشغيل، و±10 ثوانٍ، وزمن تأخير منخفض.'],
        ['البث المتعدد', 'حتى أربعة بثوث وفيديوهات جنبًا إلى جنب.'],
        ['التنزيلات', 'فيديو كامل أو جزء منه، لمشاهدته دون اتصال.'],
        ['كل البثوث', 'حتى الفيديوهات غير المدرجة أو المحذوفة ما دام Twitch يحتفظ بها، مع الأجزاء المكتومة على الشريط، والفصول والمقاطع.'],
      ] },
      { title: 'الدردشة', items: [
        ['دردشة Twitch الحقيقية', 'اقرأ واكتب وردّ، مع رموز Twitch وBTTV وFFZ و7TV التعبيرية، والشارات والرسائل الأخيرة.'],
        ['كل ما يجري فيها', 'الاستطلاعات والتوقعات وقطارات الحماس والغارات والرسائل المثبّتة. وفي الفيديو المسجّل، تُعاد الدردشة متزامنة مع الفيديو.'],
        ['للمشرفين', 'من في الدردشة، وأدوات لحذف رسالة أو الإيقاف المؤقت أو الحظر.'],
        ['على طريقتك', 'الحجم والتخطيط وتوقيت الرسائل، ومرشّحات: الروبوتات والأوامر والكلمات المخفية والاشتراكات المُهداة.'],
      ] },
      { title: 'مع حسابك على Twitch (اختياري)', items: [
        ['نقاط القناة', 'رصيدك ومكافآت القناة، مع جمع صناديق المكافأة نيابةً عنك. على الموقع، مع إضافة TwitchUnblock Connect.'],
        ['الدروبس والتوقعات', 'تتقدّم الدروبس أثناء المشاهدة وتُستلم بلمسة؛ وراهِن في التوقعات بنقاطك.'],
        ['قنواتك المتابَعة', 'وإشعارات حين تبدأ البث. وبدون حساب، يمكنك أيضًا متابعة القنوات على الجهاز.'],
        ['تقدّمك في كل مكان', 'تُستأنف الفيديوهات من حيث توقفت، على كل الأجهزة المسجّلة بالحساب نفسه.'],
      ] },
      { title: 'العثور على ما تشاهده', items: [
        ['اكتشف', 'خلاصة بثوث للتمرير: مباشر أو المتابَعة أو مقاطع، ولكل منها معاينة مكتومة الصوت.'],
        ['الرئيسية والفئات والبحث', 'قنواتك التي تبث الآن، وأكثر البثوث مشاهدة، والفئات، والجداول، والبحث أثناء الكتابة.'],
        ['معاينة البث', 'تعرض صفحة القناة التي تبث مباشرة معاينة مكتومة الصوت، كما في Twitch.'],
        ['رتّب الأمور', 'ثبّت صنّاع المحتوى المفضلين، وأخفِ قنوات أو فئات أو وسومًا.'],
        ['ملخّص سنتك على Twitch', 'سنتك على Twitch: وقت المشاهدة وقنواتك المفضلة.'],
      ] },
      { title: 'على التلفاز', items: [
        ['مصمّمة لجهاز التحكم', 'Apple TV وAndroid TV وGoogle TV وFire TV وتلفاز LG: رئيسية في صفوف ومشغّل بملء الشاشة.'],
        ['تسجيل الدخول برمز', 'يعرض التلفاز رمزًا تكتبه على twitch.tv/activate من هاتفك: لا كلمة مرور تُكتب بجهاز التحكم.'],
      ] },
      { title: 'على ذوقك', items: [
        ['السمات والأيقونات', 'ألوان وخلفيات للاختيار؛ وفي تطبيق iPhone سبع أيقونات وLiquid Glass على iOS 26.'],
        ['حتى 8 لغات', 'العربية والإنجليزية والفرنسية والإسبانية والإيطالية والروسية والصينية التقليدية واليابانية، حسب الجهاز.'],
      ] },
    ],
    foot: {
      me: 'أطوّر TwitchUnblock وحدي، بمساعدة مساعدي برمجة بالذكاء الاصطناعي. أراجع كل إصدار وأختبره، لكن تبقى بعض الأخطاء: أبلغ عنها على Discord أو بزر الإبلاغ في الموقع والتطبيقات.',
      notTwitch: 'TwitchUnblock مشروع مستقل، لا علاقة له بـ Twitch.',
      links: 'روابط', codeIos: 'شيفرة تطبيق iPhone', codeAndroid: 'شيفرة تطبيق Android', codeWeb: 'شيفرة الموقع',
    },
  },
}
