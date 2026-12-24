// engine texts first (i18n.js). only what it lacks lives here, in the same languages
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { deviceLang, lang, setLang, t as engineT } from '../../public/assets/js/i18n.js'

const LANG_ORDER = ['en', 'fr', 'es', 'it', 'ru', 'zh-Hant', 'ar']

/** one per language, in LANG_ORDER */
const UI = {
  reconnect: ['Reconnect', 'Reconnecter', 'Reconectar', 'Riconnetti', 'Подключиться снова', '重新連線', 'إعادة الاتصال'],
  signIn: ['Log in', 'Se connecter', 'Iniciar sesión', 'Accedi', 'Войти', '登入', 'تسجيل الدخول'],
  backupSub: [
    'Your channels, the videos you left halfway and your settings, in one file. Import it in another browser or in the apps.',
    'Tes chaînes, les VODs à reprendre et tes réglages, dans un seul fichier. Importe-le dans un autre navigateur ou dans les apps.',
    'Tus canales, los videos que dejaste a medias y tus ajustes, en un solo archivo. Impórtalo en otro navegador o en las apps.',
    'I tuoi canali, i video lasciati a metà e le tue impostazioni, in un solo file. Importalo in un altro browser o nelle app.',
    'Ваши каналы, недосмотренные видео и настройки в одном файле. Импортируйте его в другом браузере или в приложениях.',
    '你的頻道、未看完的影片和設定，都存在一個檔案裡。可以在其他瀏覽器或 App 中匯入。',
    'قنواتك والفيديوهات التي لم تكملها وإعداداتك في ملف واحد. استورده في متصفح آخر أو في التطبيقات.',
  ],
  backupReplaces: [
    'Importing adds to what you have here. Only your settings are replaced.',
    'L’import s’ajoute à ce que tu as ici. Seuls tes réglages sont remplacés.',
    'Al importar, se suma a lo que ya tienes aquí. Solo se reemplazan tus ajustes.',
    'L’importazione si aggiunge a ciò che hai qui. Solo le impostazioni vengono sostituite.',
    'Импорт дополнит то, что уже есть здесь. Заменятся только настройки.',
    '匯入會加到你現有的內容中，只有設定會被取代。',
    'يُضاف الاستيراد إلى ما لديك هنا. تُستبدل إعداداتك فقط.',
  ],
  backupImported: [
    'File imported. New channels: {n}. Videos to continue: {v}.',
    'Fichier importé. Nouvelles chaînes : {n}. VODs à reprendre : {v}.',
    'Archivo importado. Canales nuevos: {n}. Videos por continuar: {v}.',
    'File importato. Nuovi canali: {n}. Video da continuare: {v}.',
    'Файл импортирован. Новых каналов: {n}. Видео для продолжения: {v}.',
    '檔案已匯入。新頻道：{n}。可繼續觀看的影片：{v}。',
    'تم استيراد الملف. قنوات جديدة: {n}. فيديوهات للمتابعة: {v}.',
  ],
  noFollowed: ['No followed channels', 'Aucune chaîne suivie', 'No sigues ningún canal', 'Nessun canale seguito', 'Нет отслеживаемых каналов', '沒有追隨的頻道', 'لا توجد قنوات متابَعة'],
  removeWatched: ['Remove from Continue watching', 'Retirer de Reprendre', 'Quitar de Seguir viendo', 'Rimuovi da Continua a guardare', 'Убрать из «Продолжить просмотр»', '從繼續觀看中移除', 'إزالة من متابعة المشاهدة'],
  previous: ['Previous', 'Précédent', 'Anterior', 'Precedente', 'Назад', '上一個', 'السابق'],
  retry: ['Try again', 'Réessayer', 'Reintentar', 'Riprova', 'Повторить', '重試', 'إعادة المحاولة'],
  trending: ['Trending', 'Tendances', 'Tendencias', 'Tendenze', 'В тренде', '熱門', 'الرائج'],
  explore: ['Browse', 'Explorer', 'Explorar', 'Esplora', 'Обзор', '瀏覽', 'استكشاف'],
  exploreSub: ['Live categories, most watched first.', 'Catégories en live, les plus regardées d’abord.', 'Categorías en directo, de más a menos espectadores.', 'Categorie in diretta, dalle più viste.', 'Категории в эфире, сначала самые популярные.', '直播中的分類，依觀眾人數排序。', 'الفئات المباشرة، الأكثر مشاهدة أولًا.'],
  exploreCategories: ['Browse categories', 'Explorer les catégories', 'Explorar categorías', 'Esplora le categorie', 'Смотреть категории', '瀏覽分類', 'استكشاف الفئات'],
  channels: ['Channels', 'Chaînes', 'Canales', 'Canali', 'Каналы', '頻道', 'القنوات'],
  searchPlaceholder: ['Search a channel or category', 'Chercher une chaîne ou une catégorie', 'Buscar canal o categoría', 'Cerca un canale o una categoria', 'Найти канал или категорию', '搜尋頻道或分類', 'ابحث عن قناة أو فئة'],
  clearSearch: ['Clear search', 'Effacer la recherche', 'Borrar la búsqueda', 'Cancella la ricerca', 'Очистить поиск', '清除搜尋', 'مسح البحث'],
  expandList: ['Expand the list', 'Agrandir la liste', 'Expandir la lista', 'Espandi l’elenco', 'Развернуть список', '展開清單', 'توسيع القائمة'],
  collapseList: ['Collapse the list', 'Réduire la liste', 'Contraer la lista', 'Riduci l’elenco', 'Свернуть список', '收合清單', 'طي القائمة'],
  loadFailed: ['Couldn’t load this. Check your connection and reload.', 'Chargement impossible. Vérifie ta connexion et recharge la page.', 'No se pudo cargar. Revisa tu conexión y recarga.', 'Caricamento non riuscito. Controlla la connessione e ricarica.', 'Не удалось загрузить. Проверьте соединение и обновите страницу.', '無法載入。請檢查網路連線後重新整理。', 'تعذّر التحميل. تحقق من اتصالك وأعد تحميل الصفحة.'],
  offlineTitle: ['{c} is offline', '{c} est hors ligne', '{c} no está en directo', '{c} è offline', '{c} не в эфире', '{c} 目前離線', '{c} غير متصل'],
  backHome: ['Back to home', 'Retour à l’accueil', 'Volver al inicio', 'Torna alla home', 'На главную', '回首頁', 'العودة إلى الرئيسية'],
  noCategory: ['No category', 'Sans catégorie', 'Sin categoría', 'Senza categoria', 'Без категории', '無分類', 'بدون فئة'],
  views: ['{n} views', '{n} vues', '{n} vistas', '{n} visualizzazioni', '{n} просмотров', '{n} 次觀看', '{n} مشاهدة'],
  seeClips: ['See clips', 'Voir les clips', 'Ver clips', 'Vedi le clip', 'Смотреть клипы', '查看剪輯', 'عرض المقاطع'],
  clipsAllTime: ['See clips from all time', 'Voir les clips de toujours', 'Ver clips de siempre', 'Vedi le clip di sempre', 'Клипы за всё время', '查看所有時間的剪輯', 'عرض مقاطع كل الأوقات'],
  clipRange: ['Time range', 'Période', 'Periodo', 'Periodo', 'Период', '時間範圍', 'الفترة'],
  watchLive: ['Watch live', 'Voir le live', 'Ver en directo', 'Guarda in diretta', 'Смотреть эфир', '觀看直播', 'شاهد البث المباشر'],
  extensionSample: ['Sample image. The live panel opens on Twitch.', 'Image d’exemple. Le panneau en direct s’ouvre sur Twitch.', 'Imagen de ejemplo. El panel en vivo se abre en Twitch.', 'Immagine di esempio. Il pannello dal vivo si apre su Twitch.', 'Пример изображения. Живая панель открывается на Twitch.', '範例圖片。即時面板會在 Twitch 開啟。', 'صورة توضيحية. تُفتح اللوحة المباشرة على Twitch.'],
  chooseChannels: ['Choose channels', 'Choisir des chaînes', 'Elegir canales', 'Scegli i canali', 'Выбрать каналы', '選擇頻道', 'اختر القنوات'],
  multiEmpty: ['Watch up to {n} videos at once', 'Regarde jusqu’à {n} vidéos à la fois', 'Mira hasta {n} vídeos a la vez', 'Guarda fino a {n} video insieme', 'Смотрите до {n} видео сразу', '同時觀看最多 {n} 部影片', 'شاهد حتى {n} فيديوهات معًا'],
  adBackup: ['Avoid ad breaks', 'Éviter les pubs', 'Evitar los anuncios', 'Evita le pubblicità', 'Обходить рекламу', '避開廣告', 'تجنّب الإعلانات'],
  adBackupSub: ['Tries another source in your quality, then one without ads at 360p. Yours comes back after the break.', 'Essaie une autre source dans ta qualité, puis une sans pub en 360p. La tienne revient après la pause.', 'Prueba otra fuente en tu calidad y luego una sin anuncios a 360p. La tuya vuelve al terminar la pausa.', 'Prova un’altra sorgente nella tua qualità, poi una senza pubblicità a 360p. La tua torna dopo la pausa.', 'Пробует другой источник в вашем качестве, затем источник без рекламы в 360p. После паузы вернётся ваш.', '先以你的畫質嘗試其他來源，再改用無廣告的 360p。廣告結束後回到原本的來源。', 'يجرّب مصدرًا آخر بجودتك، ثم مصدرًا بلا إعلانات بدقة 360p. ويعود مصدرك بعد الفاصل.'],
  syncSettingsSub: ['Chat settings, VOD speed, and pinned and hidden channels: the same on every device with this account (website and iPhone app).', 'Réglages du chat, vitesse des VODs, chaînes épinglées et masquées : les mêmes sur tous les appareils connectés à ce compte (site et app iPhone).', 'Ajustes del chat, velocidad de los VODs y canales fijados y ocultos: los mismos en todos los dispositivos con esta cuenta (sitio y app de iPhone).', 'Impostazioni della chat, velocità dei VOD e canali fissati e nascosti: gli stessi su tutti i dispositivi con questo account (sito e app per iPhone).', 'Настройки чата, скорость VOD, закреплённые и скрытые каналы: одинаковые на всех устройствах с этим аккаунтом (сайт и приложение для iPhone).', '聊天室設定、VOD 播放速度、釘選與隱藏的頻道：登入此帳號的所有裝置都相同（網站與 iPhone App）。', 'إعدادات الدردشة وسرعة تسجيلات البث والقنوات المثبتة والمخفية: نفسها على كل الأجهزة التي تستخدم هذا الحساب (الموقع وتطبيق iPhone).'],
  askBug: ['What happened?', 'Que s’est-il passé ?', '¿Qué pasó?', 'Che cosa è successo?', 'Что произошло?', '發生了什麼事？', 'ماذا حدث؟'],
  askBugHint: ['Add the channel or VOD, and what you expected.', 'Ajoute la chaîne ou la VOD, et ce que tu attendais.', 'Agrega el canal o VOD y qué esperabas.', 'Aggiungi il canale o il VOD e che cosa ti aspettavi.', 'Укажите канал или VOD и чего вы ожидали.', '請附上頻道或 VOD，以及你預期的結果。', 'أضف القناة أو VOD وما كنت تتوقعه.'],
  askIdea: ['What’s your idea?', 'Quelle est ton idée ?', '¿Cuál es tu idea?', 'Qual è la tua idea?', 'В чём ваша идея?', '你有什麼想法？', 'ما فكرتك؟'],
  askIdeaHint: ['Say what it would help you do.', 'Dis à quoi elle te servirait.', 'Cuenta para qué te serviría.', 'Spiega a che cosa ti servirebbe.', 'Расскажите, чем она вам поможет.', '說說它能幫你做什麼。', 'اذكر كيف ستفيدك.'],
  askOther: ['What do you want to say?', 'Que veux-tu dire ?', '¿Qué quieres decir?', 'Che cosa vuoi dire?', 'Что вы хотите сказать?', '你想說什麼？', 'ماذا تريد أن تقول؟'],
  askOtherHint: ['A question, a thank you, anything else.', 'Une question, un merci, autre chose.', 'Una pregunta, un gracias, lo que sea.', 'Una domanda, un grazie, qualsiasi cosa.', 'Вопрос, благодарность, что угодно.', '問題、感謝或其他任何事。', 'سؤال أو شكر أو أي شيء آخر.'],
  contactHint: ['So the developer can reply to you there.', 'Pour que le développeur puisse t’y répondre.', 'Para que el desarrollador te responda ahí.', 'Così lo sviluppatore può risponderti lì.', 'Чтобы разработчик мог ответить вам там.', '方便開發者在那裡回覆你。', 'ليتمكن المطوّر من الرد عليك هناك.'],
  nothingHidden: ['Nothing hidden. The crossed-out eye on a channel or category hides it.', 'Rien de masqué. L’œil barré d’une chaîne ou d’une catégorie la masque.', 'Nada oculto. El ojo tachado de un canal o una categoría lo oculta.', 'Niente di nascosto. L’occhio barrato di un canale o una categoria lo nasconde.', 'Ничего не скрыто. Перечёркнутый глаз на канале или категории скрывает их.', '沒有隱藏的項目。點頻道或分類上劃掉的眼睛即可隱藏。', 'لا شيء مخفي. العين المشطوبة على قناة أو فئة تخفيها.'],
  allHidden: ['You’ve hidden every live channel here.', 'Tu as masqué toutes les chaînes en live ici.', 'Ocultaste todos los canales en directo de aquí.', 'Hai nascosto tutti i canali in diretta qui.', 'Вы скрыли здесь все каналы в эфире.', '你已隱藏這裡所有直播中的頻道。', 'أخفيت كل القنوات المباشرة هنا.'],
  photoUnreadable: ['Couldn’t open that image. Try a JPG or PNG.', 'Impossible d’ouvrir cette image. Essaie un JPG ou un PNG.', 'No se pudo abrir esa imagen. Prueba con un JPG o PNG.', 'Impossibile aprire l’immagine. Prova con un JPG o un PNG.', 'Не удалось открыть изображение. Попробуйте JPG или PNG.', '無法開啟該圖片。請改用 JPG 或 PNG。', 'تعذّر فتح الصورة. جرّب JPG أو PNG.'],
  removePhoto: ['Remove screenshot', 'Retirer la capture', 'Quitar captura', 'Rimuovi lo screenshot', 'Убрать скриншот', '移除截圖', 'إزالة لقطة الشاشة'],
  tourFollowing: [
    'The channels you follow, live ones first. No account needed: use “{follow}” on any channel.',
    'Les chaînes que tu suis, les lives d’abord. Pas besoin de compte : utilise « {follow} » sur une chaîne.',
    'Los canales que sigues, primero los que están en directo. No necesitas cuenta: usa «{follow}» en cualquier canal.',
    'I canali che segui, prima quelli in diretta. Non serve un account: usa «{follow}» su qualsiasi canale.',
    'Каналы, которые вы отслеживаете: сначала те, что в эфире. Аккаунт не нужен: нажмите «{follow}» на любом канале.',
    '你追隨的頻道，直播中的排在前面。不需要帳號：在任何頻道點「{follow}」即可。',
    'القنوات التي تتابعها، والمباشرة أولًا. لا تحتاج إلى حساب: استخدم «{follow}» في أي قناة.',
  ],
  tourBrowse: [
    '{explore} has every category. {multi} plays up to {n} channels at once.',
    '{explore} réunit toutes les catégories. {multi} lit jusqu’à {n} chaînes à la fois.',
    '{explore} reúne todas las categorías. {multi} reproduce hasta {n} canales a la vez.',
    '{explore} raccoglie tutte le categorie. {multi} riproduce fino a {n} canali insieme.',
    '«{explore}»: все категории. «{multi}»: до {n} каналов одновременно.',
    '「{explore}」有所有分類。「{multi}」可同時播放最多 {n} 個頻道。',
    '«{explore}»: كل الفئات. «{multi}»: حتى {n} قنوات في الوقت نفسه.',
  ],
  tourAccount: [
    'Logging in is optional: it brings the channels you follow and lets you chat. Your settings are here too, and so is this tour.',
    'La connexion est facultative : elle récupère les chaînes que tu suis et te permet d’écrire dans le chat. Tes réglages sont ici aussi, avec cette visite.',
    'Iniciar sesión es opcional: trae los canales que sigues y te deja escribir en el chat. Aquí también están tus ajustes y este recorrido.',
    'L’accesso è facoltativo: porta i canali che segui e ti fa scrivere in chat. Qui trovi anche le impostazioni e questo tour.',
    'Входить не обязательно: вход загрузит каналы, которые вы отслеживаете, и позволит писать в чат. Здесь же настройки и этот тур.',
    '登入為選用：可帶入你追隨的頻道，並在聊天室發言。設定和這個導覽也在這裡。',
    'تسجيل الدخول اختياري: يجلب القنوات التي تتابعها ويتيح لك الكتابة في الدردشة. هنا أيضًا إعداداتك وهذه الجولة.',
  ],
} satisfies Record<string, string[]>

type UiKey = keyof typeof UI

/** our own texts */
export function ui(key: UiKey, params: Record<string, string> = {}) {
  const i = LANG_ORDER.indexOf(lang())
  const text = UI[key][i] ?? UI[key][0]
  return Object.entries(params).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, () => v), text)
}

/** engine texts, by i18n.js key */
export const t = engineT as (key: string, params?: Record<string, string | number>) => string
export { lang }

const listeners = new Set<() => void>()
export function subscribeLang(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

// counts changes: from "device" to that same language, lang() stays equal
let changes = 0

/** redraws the caller when the language changes */
export function useLang() {
  useSyncExternalStore(subscribeLang, () => changes)
  return lang()
}

/** switches everything without a reload. '' is the device language */
export function changeLang(id: string) {
  const apply = () => {
    setLang(id || deviceLang())
    changes++
    for (const fn of listeners) fn()
  }
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (isStill || !document.startViewTransition) return apply()
  document.startViewTransition(() => flushSync(apply))
}
