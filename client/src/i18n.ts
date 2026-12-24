// only what the engine's i18n.js lacks, in the same languages
import { useSyncExternalStore } from 'react'
import { deviceLang, lang, setLang, t as engineT } from '../../public/assets/js/i18n.js'
import { resizeBoxes } from './lib/resizeBoxes'

const LANG_ORDER = ['en', 'fr', 'es', 'it', 'ru', 'zh-Hant', 'ar']

// in LANG_ORDER
const UI = {
  reconnect: ['Reconnect', 'Reconnecter', 'Reconectar', 'Riconnetti', 'Подключиться снова', '重新連線', 'إعادة الاتصال'],
  raidFollowing: ['Raiding {u}', 'Raid vers {u}', 'Raid a {u}', 'Raid verso {u}', 'Рейд на {u}', '揪團前往 {u}', 'غارة إلى {u}'],
  watchTarget: ['Watch {u}', 'Voir {u}', 'Ver a {u}', 'Guarda {u}', 'Смотреть {u}', '觀看 {u}', 'مشاهدة {u}'],
  progressBar: ['Progress bar', 'Barre de progression', 'Barra de progreso', 'Barra di avanzamento', 'Шкала времени', '進度列', 'شريط التقدم'],
  notRecorded: ['This live isn’t recorded', 'Ce direct n’est pas enregistré', 'Este directo no se graba', 'Questa diretta non viene registrata', 'Эфир не записывается', '這場直播沒有錄影', 'هذا البث غير مسجّل'],
  remove: ['Remove', 'Retirer', 'Quitar', 'Rimuovi', 'Удалить', '移除', 'إزالة'],
  openLink: ['Open link', 'Ouvrir le lien', 'Abrir enlace', 'Apri link', 'Открыть ссылку', '開啟連結', 'فتح الرابط'],
  hiddenTagsN: ['Tags ({n})', 'Tags ({n})', 'Etiquetas ({n})', 'Tag ({n})', 'Теги ({n})', '標籤（{n}）', 'العلامات ({n})'],
  hiddenPeopleN: ['People ({n})', 'Personnes ({n})', 'Personas ({n})', 'Persone ({n})', 'Люди ({n})', '使用者（{n}）', 'الأشخاص ({n})'],
  hiddenEmotesN: ['Emotes ({n})', 'Émoticônes ({n})', 'Emoticonos ({n})', 'Emoticon ({n})', 'Смайлики ({n})', '表情符號（{n}）', 'الإيموتات ({n})'],
  mutedWordsN: ['Muted words ({n})', 'Mots masqués ({n})', 'Palabras silenciadas ({n})', 'Parole nascoste ({n})', 'Скрытые слова ({n})', '隱藏字詞（{n}）', 'الكلمات المخفية ({n})'],
  signIn: ['Log in', 'Se connecter', 'Iniciar sesión', 'Accedi', 'Войти', '登入', 'تسجيل الدخول'],
  backupSub: [
    'Your channels, unfinished videos and settings in one file.',
    'Tes chaînes, tes VODs à reprendre et tes réglages dans un seul fichier.',
    'Tus canales, vídeos a medias y ajustes en un archivo.',
    'I tuoi canali, i video a metà e le impostazioni in un solo file.',
    'Каналы, недосмотренные видео и настройки в одном файле.',
    '頻道、未看完的影片和設定，都在一個檔案裡。',
    'قنواتك والفيديوهات غير المكتملة وإعداداتك في ملف واحد.',
  ],
  backupReplaces: ['Importing adds your channels and replaces your settings.', 'L’import ajoute tes chaînes et remplace tes réglages.', 'Importar añade tus canales y reemplaza tus ajustes.', 'L’importazione aggiunge i canali e sostituisce le impostazioni.', 'Импорт добавит каналы и заменит настройки.', '匯入會加入頻道並取代設定。', 'يضيف الاستيراد قنواتك ويستبدل إعداداتك.'],
  backupImported: [
    'File imported. New channels: {n}. Videos to continue: {v}.',
    'Fichier importé. Nouvelles chaînes : {n}. VODs à reprendre : {v}.',
    'Archivo importado. Canales nuevos: {n}. Vídeos a medias: {v}.',
    'File importato. Nuovi canali: {n}. Video da continuare: {v}.',
    'Файл импортирован. Новых каналов: {n}. Видео для продолжения: {v}.',
    '檔案已匯入。新頻道：{n}。可繼續觀看的影片：{v}。',
    'تم استيراد الملف. قنوات جديدة: {n}. فيديوهات للمتابعة: {v}.',
  ],
  helpTitle: ['Help us improve TwitchUnblock', 'Aide-nous à améliorer TwitchUnblock', 'Ayúdanos a mejorar TwitchUnblock', 'Aiutaci a migliorare TwitchUnblock', 'Помогите нам улучшить TwitchUnblock', '協助我們改進 TwitchUnblock', 'ساعدنا في تحسين TwitchUnblock'],
  helpText: [
    'Every report counts: a bug, an idea, anything. Send it from here and we’ll reply soon.',
    'Chaque signalement compte : un bug, une idée, n’importe quoi. Envoie-le d’ici et nous te répondrons vite.',
    'Cada reporte cuenta: un error, una idea, lo que sea. Envíalo desde aquí y te responderemos pronto.',
    'Ogni segnalazione conta: un bug, un’idea, qualsiasi cosa. Inviala da qui e ti risponderemo presto.',
    'Важно каждое обращение: ошибка, идея, что угодно. Отправьте его отсюда, и мы скоро ответим.',
    '每則回報都很重要：錯誤、想法，什麼都可以。從這裡送出，我們會盡快回覆。',
    'كل تقرير مهم: خلل أو فكرة أو أي شيء آخر. أرسله من هنا وسنرد عليك قريبًا.',
  ],
  noFollowed: ['No followed channels', 'Aucune chaîne suivie', 'No sigues ningún canal', 'Nessun canale seguito', 'Нет отслеживаемых каналов', '沒有追隨的頻道', 'لا توجد قنوات متابَعة'],
  removeWatched: ['Remove', 'Retirer', 'Quitar', 'Rimuovi', 'Убрать', '移除', 'إزالة'],
  previous: ['Previous', 'Précédent', 'Anterior', 'Precedente', 'Назад', '上一個', 'السابق'],
  // the engine calls it teal, for the apps
  accentCyan: ['Cyan', 'Cyan', 'Cian', 'Ciano', 'Голубой', '青色', 'سماوي'],
  retry: ['Try again', 'Réessayer', 'Reintentar', 'Riprova', 'Повторить', '重試', 'إعادة المحاولة'],
  trending: ['Trending', 'Tendances', 'Tendencias', 'Tendenze', 'В тренде', '熱門', 'الرائج'],
  likedChannels: ['Live channels we think you’ll like', 'Chaînes qui pourraient te plaire', 'Canales que te podrían gustar', 'Canali che potrebbero piacerti', 'Каналы, которые вам понравятся', '你可能會喜歡的頻道', 'قنوات قد تعجبك'],
  likedCategories: ['Categories we think you’ll like', 'Catégories qui pourraient te plaire', 'Categorías que te podrían gustar', 'Categorie che potrebbero piacerti', 'Категории, которые вам понравятся', '你可能會喜歡的分類', 'فئات قد تعجبك'],
  categoryChannels: ['Recommended {name} channels', 'Chaînes {name} recommandées', 'Recomendados de {name}', 'Consigliati di {name}', 'Рекомендуемые каналы: {name}', '推薦的 {name} 頻道', 'قنوات {name} المقترحة'],
  explore: ['Browse', 'Explorer', 'Explorar', 'Esplora', 'Обзор', '瀏覽', 'استكشاف'],
  exploreCategories: ['Browse categories', 'Explorer les catégories', 'Explorar categorías', 'Esplora le categorie', 'Смотреть категории', '瀏覽分類', 'استكشاف الفئات'],
  liveChannels: ['Live channels', 'Chaînes en live', 'Canales en directo', 'Canali in diretta', 'Каналы в эфире', '直播中的頻道', 'قنوات مباشرة'],
  sortBy: ['Sort by', 'Trier par', 'Ordenar por', 'Ordina per', 'Сортировка', '排序方式', 'الترتيب حسب'],
  sortMost: ['Most viewers', 'Plus de spectateurs', 'Más espectadores', 'Più spettatori', 'Больше зрителей', '觀眾最多', 'الأكثر مشاهدة'],
  sortFewest: ['Fewest viewers', 'Moins de spectateurs', 'Menos espectadores', 'Meno spettatori', 'Меньше зрителей', '觀眾最少', 'الأقل مشاهدة'],
  sortRecent: ['Recently started', 'Tout juste lancés', 'Recién iniciados', 'Iniziati da poco', 'Недавно начались', '最近開播', 'بدأت مؤخرًا'],
  sortName: ['A to Z', 'A-Z', 'A-Z', 'A-Z', 'По алфавиту', '依名稱', 'أبجديًا'],
  channels: ['Channels', 'Chaînes', 'Canales', 'Canali', 'Каналы', '頻道', 'القنوات'],
  searchPlaceholder: ['Search a channel or category', 'Chercher une chaîne ou une catégorie', 'Buscar canal o categoría', 'Cerca un canale o una categoria', 'Найти канал или категорию', '搜尋頻道或分類', 'ابحث عن قناة أو فئة'],
  clearSearch: ['Clear search', 'Effacer la recherche', 'Borrar búsqueda', 'Cancella la ricerca', 'Очистить поиск', '清除搜尋', 'مسح البحث'],
  expandList: ['Expand the list', 'Agrandir la liste', 'Expandir lista', 'Espandi l’elenco', 'Развернуть список', '展開清單', 'توسيع القائمة'],
  collapseList: ['Collapse the list', 'Réduire la liste', 'Contraer lista', 'Riduci l’elenco', 'Свернуть список', '收合清單', 'طي القائمة'],
  loadFailed: ['Couldn’t load this. Check your connection and reload.', 'Chargement impossible. Vérifie ta connexion et recharge la page.', 'No se pudo cargar. Revisa tu conexión y recarga.', 'Caricamento non riuscito. Controlla la connessione e ricarica.', 'Не удалось загрузить. Проверьте соединение и обновите страницу.', '無法載入。請檢查網路連線後重新整理。', 'تعذّر التحميل. تحقق من اتصالك وأعد تحميل الصفحة.'],
  offlineTitle: ['{c} is offline', '{c} est hors ligne', '{c} no está en directo', '{c} è offline', '{c} не в эфире', '{c} 目前離線', '{c} غير متصل'],
  backHome: ['Back to home', 'Retour à l’accueil', 'Volver al inicio', 'Torna alla home', 'На главную', '回首頁', 'العودة إلى الرئيسية'],
  noCategory: ['No category', 'Sans catégorie', 'Sin categoría', 'Senza categoria', 'Без категории', '無分類', 'بدون فئة'],
  views: ['{n} views', '{n} vues', '{n} vistas', '{n} visualizzazioni', '{n} просмотров', '{n} 次觀看', '{n} مشاهدة'],
  seeClips: ['See clips', 'Voir les clips', 'Ver clips', 'Vedi le clip', 'Смотреть клипы', '查看剪輯', 'عرض المقاطع'],
  clipsAllTime: ['See clips from all time', 'Voir les clips de toujours', 'Ver clips de siempre', 'Vedi le clip di sempre', 'Клипы за всё время', '查看所有時間的剪輯', 'عرض مقاطع كل الأوقات'],
  clipRange: ['Time range', 'Période', 'Periodo', 'Periodo', 'Период', '時間範圍', 'الفترة'],
  watchLive: ['Watch live', 'Voir le live', 'Ver en directo', 'Guarda in diretta', 'Смотреть эфир', '觀看直播', 'شاهد البث المباشر'],
  extensionSample: ['Sample image. The panel opens on Twitch.', 'Image d’exemple. Le panneau s’ouvre sur Twitch.', 'Imagen de ejemplo. El panel se abre en Twitch.', 'Immagine di esempio. Il pannello si apre su Twitch.', 'Пример изображения. Панель открывается на Twitch.', '範例圖片。面板會在 Twitch 開啟。', 'صورة توضيحية. تُفتح اللوحة على Twitch.'],
  emotesTier: ['Tier {n}', 'Niveau {n}', 'Nivel {n}', 'Livello {n}', 'Уровень {n}', '第 {n} 級', 'المستوى {n}'],
  emotesFollower: ['Followers', 'Followers', 'Seguidores', 'Follower', 'Фолловеры', '追隨者', 'المتابعون'],
  chooseChannels: ['Choose channels', 'Choisir des chaînes', 'Elegir canales', 'Scegli i canali', 'Выбрать каналы', '選擇頻道', 'اختر القنوات'],
  lastLive: ['Last live: {ago}', 'Dernier live : {ago}', 'Último directo: {ago}', 'Ultima diretta: {ago}', 'Последний эфир: {ago}', '上次直播：{ago}', 'آخر بث: {ago}'],
  mentionSound: ['Sound on mentions', 'Son quand on te mentionne', 'Sonido al mencionarte', 'Suono quando ti menzionano', 'Звук при упоминании', '被提及時播放音效', 'صوت عند الإشارة إليك'],
  adBackup: ['Avoid ads', 'Éviter les pubs', 'Evitar anuncios', 'Evita le pubblicità', 'Обходить рекламу', '避開廣告', 'تجنّب الإعلانات'],
  adBackupSub: [
    'Switches source during ads, at 360p if needed.',
    'Change de source pendant les pubs, en 360p si besoin.',
    'Cambia de fuente durante los anuncios, a 360p si hace falta.',
    'Cambia sorgente durante la pubblicità, a 360p se serve.',
    'Меняет источник во время рекламы, при необходимости на 360p.',
    '廣告期間切換來源，必要時使用 360p。',
    'يبدّل المصدر أثناء الإعلانات، وبدقة 360p عند الحاجة.',
  ],
  syncSettingsSub: [
    'Chat, VOD speed, and pinned and hidden channels, on all your devices.',
    'Chat, vitesse des VODs, chaînes épinglées et masquées, sur tous tes appareils.',
    'Chat, velocidad de VODs y canales fijados y ocultos, en todos tus dispositivos.',
    'Chat, velocità dei VOD e canali fissati e nascosti, su tutti i dispositivi.',
    'Чат, скорость VOD, закреплённые и скрытые каналы на всех устройствах.',
    '在所有裝置上同步聊天室、VOD 速度、釘選與隱藏的頻道。',
    'الدردشة وسرعة VOD والقنوات المثبتة والمخفية، على كل أجهزتك.',
  ],
  askBug: ['What happened?', 'Que s’est-il passé ?', '¿Qué pasó?', 'Che cosa è successo?', 'Что произошло?', '發生了什麼事？', 'ماذا حدث؟'],
  askIdea: ['What’s your idea?', 'Quelle est ton idée ?', '¿Cuál es tu idea?', 'Qual è la tua idea?', 'В чём ваша идея?', '你有什麼想法？', 'ما فكرتك؟'],
  askOther: ['What do you want to say?', 'Que veux-tu dire ?', '¿Qué quieres decir?', 'Che cosa vuoi dire?', 'Что вы хотите сказать?', '你想說什麼？', 'ماذا تريد أن تقول؟'],
  nothingHidden: ['Nothing hidden', 'Rien de masqué', 'Nada oculto', 'Niente di nascosto', 'Ничего не скрыто', '沒有隱藏的項目', 'لا شيء مخفي'],
  allHidden: ['You’ve hidden every live channel here.', 'Tu as masqué toutes les chaînes en live ici.', 'Ocultaste todos los canales en directo de aquí.', 'Hai nascosto tutti i canali in diretta qui.', 'Вы скрыли здесь все каналы в эфире.', '你已隱藏這裡所有直播中的頻道。', 'أخفيت كل القنوات المباشرة هنا.'],
  photoUnreadable: ['Couldn’t open that image. Try a JPG or PNG.', 'Impossible d’ouvrir cette image. Essaie un JPG ou un PNG.', 'No se pudo abrir esa imagen. Prueba con un JPG o PNG.', 'Impossibile aprire l’immagine. Prova con un JPG o un PNG.', 'Не удалось открыть изображение. Попробуйте JPG или PNG.', '無法開啟該圖片。請改用 JPG 或 PNG。', 'تعذّر فتح الصورة. جرّب JPG أو PNG.'],
  removePhoto: ['Remove screenshot', 'Retirer la capture', 'Quitar captura', 'Rimuovi schermata', 'Убрать скриншот', '移除截圖', 'إزالة لقطة الشاشة'],
  tourFollowing: [
    'Live ones first. You can follow without an account.',
    'Les lives d’abord. Tu peux suivre sans compte.',
    'Primero los que están en directo. Puedes seguir sin cuenta.',
    'Prima quelli in diretta. Puoi seguire senza account.',
    'Сначала те, что в эфире. Отслеживать можно без аккаунта.',
    '直播中的排在前面。不用帳號也能追隨。',
    'المباشرة أولًا. يمكنك المتابعة دون حساب.',
  ],
  tourBrowse: [
    'Every category, and up to {n} channels at once.',
    'Toutes les catégories, et jusqu’à {n} chaînes à la fois.',
    'Todas las categorías, y hasta {n} canales a la vez.',
    'Tutte le categorie, e fino a {n} canali insieme.',
    'Все категории и до {n} каналов одновременно.',
    '所有分類，還能同時觀看最多 {n} 個頻道。',
    'كل الفئات، وحتى {n} قنوات معًا.',
  ],
  tourAccount: [
    'Log in to chat and see the channels you follow. It’s optional.',
    'Connecte-toi pour écrire dans le chat et retrouver tes chaînes. C’est facultatif.',
    'Inicia sesión para chatear y ver los canales que sigues. Es opcional.',
    'Accedi per scrivere in chat e vedere i canali che segui. È facoltativo.',
    'Войдите, чтобы писать в чат и видеть свои каналы. Это не обязательно.',
    '登入即可聊天並查看追隨的頻道，可自由選擇。',
    'سجّل الدخول للدردشة ورؤية القنوات التي تتابعها. هذا اختياري.',
  ],
  tourWelcome: [
    'Twitch at full quality, with the real chat and no subscription.',
    'Twitch en qualité maximale, avec le vrai chat et sans abonnement.',
    'Twitch en máxima calidad, con el chat real y sin suscripción.',
    'Twitch alla massima qualità, con la chat vera e senza abbonamento.',
    'Twitch в максимальном качестве, с настоящим чатом и без подписки.',
    '最高畫質的 Twitch，有真正的聊天室，無需訂閱。',
    'Twitch بأعلى جودة، مع الدردشة الحقيقية ودون اشتراك.',
  ],
  tourChannel: [
    'Lives, clips and VODs, even recently deleted ones.',
    'Lives, clips et VODs, même supprimées récemment.',
    'Directos, clips y VODs, incluso los borrados hace poco.',
    'Dirette, clip e VOD, anche quelli eliminati da poco.',
    'Эфиры, клипы и VOD, даже недавно удалённые.',
    '直播、剪輯和 VOD，連最近刪除的也有。',
    'البث والمقاطع وVOD، حتى المحذوفة حديثًا.',
  ],
  lowLatencySub: [
    'About 4 s behind instead of 10. It may stutter.',
    'Environ 4 s de retard au lieu de 10. Ça peut saccader.',
    'Unos 4 s de retraso en vez de 10. Puede haber cortes.',
    'Circa 4 s di ritardo invece di 10. Può andare a scatti.',
    'Задержка около 4 с вместо 10. Возможны рывки.',
    '延遲約 4 秒，而非 10 秒。可能會卡頓。',
    'تأخير نحو 4 ث بدلًا من 10. قد يتقطّع البث.',
  ],
  bgSaverSub: ['Lowers the quality while the tab is hidden.', 'Baisse la qualité quand l’onglet est caché.', 'Baja la calidad mientras la pestaña está oculta.', 'Riduce la qualità quando la scheda è nascosta.', 'Снижает качество, пока вкладка скрыта.', '分頁隱藏時降低畫質。', 'يخفض الجودة عندما تكون علامة التبويب مخفية.'],
  chatSyncSub: ['Delays the chat to match the video.', 'Retarde le chat pour suivre la vidéo.', 'Retrasa el chat para que vaya con la imagen.', 'Ritarda la chat per seguire il video.', 'Задерживает чат, чтобы он совпадал с видео.', '延遲聊天室，與影片同步。', 'يؤخر الدردشة لتطابق الفيديو.'],
  shareUsageSub: [
    'Visits, plays and ads, with your language, device, Connect extension and, if you’re logged in, Twitch account. Never which channels. Turning it off deletes it all.',
    'Visites, lectures et pubs, avec ta langue, ton appareil, l’extension Connect et, si tu es connecté, ton compte Twitch. Jamais les chaînes. Le désactiver supprime tout.',
    'Visitas, reproducciones y anuncios, con tu idioma, dispositivo, extensión Connect y, si iniciaste sesión, tu cuenta de Twitch. Nunca los canales. Al desactivarlo, se borra todo.',
    'Visite, riproduzioni e pubblicità, con lingua, dispositivo, estensione Connect e, se hai effettuato l’accesso, account Twitch. Mai i canali. Se lo disattivi, si cancella tutto.',
    'Визиты, просмотры и реклама, а также язык, устройство, расширение Connect и, если вы вошли, аккаунт Twitch. Каналы не передаются. При отключении всё удаляется.',
    '造訪、播放和廣告，以及語言、裝置、Connect 擴充功能，登入時還有你的 Twitch 帳號，絕不包含頻道。關閉後全部刪除。',
    'الزيارات والتشغيل والإعلانات، مع لغتك وجهازك وإضافة Connect، وحسابك على Twitch إذا سجّلت الدخول. دون القنوات أبدًا. عند إيقافه يُحذف كل شيء.',
  ],
  reportSignSub: ['We’ll see you’re {login}.', 'Nous verrons que tu es {login}.', 'Veremos que eres {login}.', 'Vedremo che sei {login}.', 'Мы увидим, что вы {login}.', '我們會看到你是 {login}。', 'سنرى أنك {login}.'],
  noReports: ['No reports yet', 'Aucun signalement', 'Aún no hay reportes', 'Ancora nessuna segnalazione', 'Пока нет обращений', '還沒有回報', 'لا توجد تقارير بعد'],
  logSub: [
    'The last 50 errors. They go with your reports.',
    'Les 50 dernières erreurs. Elles accompagnent tes signalements.',
    'Los últimos 50 errores. Se envían con tus reportes.',
    'Gli ultimi 50 errori. Vengono inviati con le segnalazioni.',
    'Последние 50 ошибок. Отправляются с вашими обращениями.',
    '最近 50 個錯誤，會隨回報一起送出。',
    'آخر 50 خطأ. تُرسل مع تقاريرك.',
  ],
  detailedLogSub: [
    'Turn it on, then repeat the bug. It goes with your report, without passwords.',
    'Active-le, puis reproduis le bug. Il part avec ton signalement, sans mots de passe.',
    'Actívalo y repite el error. Se envía con tu reporte, sin contraseñas.',
    'Attivalo e ripeti il bug. Va con la segnalazione, senza password.',
    'Включите и повторите ошибку. Журнал уйдёт с обращением, без паролей.',
    '開啟後重現問題。日誌會隨回報送出，絕不含密碼。',
    'فعّله ثم كرّر الخطأ. يُرسل مع تقريرك، دون كلمات المرور.',
  ],
  installSub: [
    'Add the site to your Home Screen, then log in to bring your channels.',
    'Ajoute le site à l’écran d’accueil, puis connecte-toi pour retrouver tes chaînes.',
    'Añade el sitio a la pantalla de inicio e inicia sesión para traer tus canales.',
    'Aggiungi il sito alla schermata Home, poi accedi per ritrovare i tuoi canali.',
    'Добавьте сайт на экран «Домой» и войдите, чтобы загрузить каналы.',
    '將網站加入主畫面，再登入以帶入你的頻道。',
    'أضف الموقع إلى الشاشة الرئيسية، ثم سجّل الدخول لجلب قنواتك.',
  ],
  pushLost: [
    'Notifications stopped. Turn them off and on again.',
    'Notifications interrompues. Désactive-les puis réactive-les.',
    'Las notificaciones se detuvieron. Desactívalas y actívalas de nuevo.',
    'Notifiche interrotte. Disattivale e riattivale.',
    'Уведомления остановились. Выключите и снова включите их.',
    '通知已停止。請關閉後再開啟。',
    'توقفت الإشعارات. أوقفها ثم شغّلها من جديد.',
  ],
  pushCapped: ['Up to {n} channels, pinned first.', '{n} chaînes maximum, les épinglées d’abord.', 'Máximo {n} canales, primero los fijados.', 'Massimo {n} canali, prima quelli fissati.', 'До {n} каналов, сначала закреплённые.', '最多 {n} 個頻道，釘選優先。', 'حتى {n} قناة، المثبتة أولًا.'],
  downloadTooBig: [
    'Too big for this browser. Pick a shorter part or a lower quality, or use Chrome or Edge on a computer.',
    'Trop lourd pour ce navigateur. Choisis un extrait plus court ou une qualité plus basse, ou utilise Chrome ou Edge sur ordinateur.',
    'Demasiado grande para este navegador. Elige un fragmento más corto o menos calidad, o usa Chrome o Edge en PC.',
    'Troppo grande per questo browser. Scegli una parte più corta o una qualità inferiore, oppure usa Chrome o Edge su un computer.',
    'Слишком большой файл для этого браузера. Выберите фрагмент короче или качество ниже либо откройте Chrome или Edge на компьютере.',
    '對此瀏覽器來說太大。請選較短的片段或較低的畫質，或在電腦上使用 Chrome 或 Edge。',
    'كبير جدًا على هذا المتصفح. اختر جزءًا أقصر أو جودة أقل، أو استخدم Chrome أو Edge على كمبيوتر.',
  ],
  downloadNote: [
    'Keep this tab open until it’s done. The file plays in VLC.',
    'Laisse cet onglet ouvert jusqu’à la fin. Le fichier se lit avec VLC.',
    'Deja esta pestaña abierta hasta que termine. El archivo se abre con VLC.',
    'Tieni aperta questa scheda fino alla fine. Il file si apre con VLC.',
    'Не закрывайте вкладку до конца загрузки. Файл открывается в VLC.',
    '完成前請保持此分頁開啟。檔案可用 VLC 播放。',
    'أبقِ علامة التبويب مفتوحة حتى النهاية. يعمل الملف في VLC.',
  ],
  downloadSoundSub: ['Only for a day or two after the live.', 'Seulement un jour ou deux après le live.', 'Solo uno o dos días después del directo.', 'Solo per uno o due giorni dopo la diretta.', 'Только день или два после эфира.', '僅限直播後一兩天內。', 'ليوم أو يومين فقط بعد البث.'],
  unlistedHint: [
    'Deleted or hidden on Twitch. It can stop working.',
    'Supprimée ou masquée sur Twitch. Elle peut cesser de fonctionner.',
    'Borrado u oculto en Twitch. Puede dejar de funcionar.',
    'Eliminato o nascosto su Twitch. Può smettere di funzionare.',
    'Удалено или скрыто на Twitch. Может перестать работать.',
    '已在 Twitch 刪除或隱藏，可能會失效。',
    'محذوف أو مخفي على Twitch. قد يتوقف عن العمل.',
  ],
  connectTitle: ['Connect extension', 'Extension Connect', 'Extensión Connect', 'Estensione Connect', 'Расширение Connect', 'Connect 擴充功能', 'إضافة Connect'],
  connectPitch: [
    'Earn and redeem channel points, follow, clip and claim drops with your Twitch account.',
    'Gagne et échange des points de chaîne, suis des chaînes, crée des clips et récupère tes drops avec ton compte Twitch.',
    'Gana y canjea puntos de canal, sigue canales, crea clips y reclama drops con tu cuenta de Twitch.',
    'Ottieni e riscatta punti canale, segui canali, crea clip e riscatta i drop con il tuo account Twitch.',
    'Баллы канала, подписки, клипы и дропы с твоим аккаунтом Twitch.',
    '用你的 Twitch 帳號賺取並兌換頻道點數、追隨、剪輯和領取掉寶。',
    'اكسب نقاط القناة واستبدلها وتابع القنوات وأنشئ المقاطع واستلم الـDrops بحسابك على Twitch.',
  ],
  connectSafe: ['Your Twitch session stays in the extension.', 'Ta session Twitch reste dans l’extension.', 'Tu sesión de Twitch se queda en la extensión.', 'La tua sessione Twitch resta nell’estensione.', 'Сессия Twitch остаётся в расширении.', '你的 Twitch 登入狀態只留在擴充功能裡。', 'تبقى جلسة Twitch داخل الإضافة.'],
  connectOff: ['It’s turned off. Turn it on in the extension’s window.', 'Elle est désactivée. Active-la dans la fenêtre de l’extension.', 'Está desactivada. Actívala en la ventana de la extensión.', 'È disattivata. Attivala nella finestra dell’estensione.', 'Отключено. Включите в окне расширения.', '目前已關閉。請在擴充功能視窗中開啟。', 'متوقفة. فعّلها من نافذة الإضافة.'],
  connectNoSession: ['Log in to twitch.tv in this browser to use it.', 'Connecte-toi à twitch.tv dans ce navigateur pour l’utiliser.', 'Inicia sesión en twitch.tv en este navegador para usarla.', 'Accedi a twitch.tv in questo browser per usarla.', 'Войдите на twitch.tv в этом браузере.', '請在此瀏覽器登入 twitch.tv 後使用。', 'سجّل الدخول إلى twitch.tv في هذا المتصفح لاستخدامها.'],
  openTwitch: ['Open Twitch', 'Ouvrir Twitch', 'Abrir Twitch', 'Apri Twitch', 'Открыть Twitch', '開啟 Twitch', 'فتح Twitch'],
  connectMismatch: ['The extension uses @{e} and the site @{s}. Use the same account on both.', 'L’extension utilise @{e} et le site @{s}. Utilise le même compte des deux côtés.', 'La extensión usa @{e} y el sitio @{s}. Usa la misma cuenta en ambos.', 'L’estensione usa @{e} e il sito @{s}. Usa lo stesso account.', 'В расширении @{e}, на сайте @{s}. Используйте один аккаунт.', '擴充功能使用 @{e}，網站使用 @{s}。請使用同一個帳號。', 'الإضافة تستخدم @{e} والموقع @{s}. استخدم الحساب نفسه.'],
  connectUpdate: ['Version {v} available', 'Version {v} disponible', 'Versión {v} disponible', 'Versione {v} disponibile', 'Доступна версия {v}', '新版本 {v} 已推出', 'الإصدار {v} متاح'],
  chatBadge: ['Chat badge', 'Badge du chat', 'Emblema del chat', 'Badge della chat', 'Значок в чате', '聊天徽章', 'شارة الدردشة'],
  everyChannel: ['Every channel', 'Toutes les chaînes', 'Todos los canales', 'Tutti i canali', 'Все каналы', '所有頻道', 'كل القنوات'],
  noDrops: ['No drops right now', 'Aucun drop pour l’instant', 'No hay drops por ahora', 'Nessun drop al momento', 'Сейчас дропов нет', '目前沒有掉寶', 'لا توجد Drops حاليًا'],
  linkGame: ['Link your game account', 'Lie ton compte de jeu', 'Vincula tu cuenta del juego', 'Collega l’account del gioco', 'Привяжите игровой аккаунт', '連結你的遊戲帳號', 'اربط حساب اللعبة'],
  // todo: chatters counter (components/LiveStats.tsx)
  // inChat: ['In chat', 'Dans le chat', 'En el chat', 'In chat', 'В чате', '在聊天室', 'في الدردشة'],
  watchTime: ['watched', 'de visionnage', 'viendo este canal', 'di visione', 'просмотра', '觀看時間', 'من المشاهدة'],
  watchTimeNote: ['Counted in this browser', 'Compté dans ce navigateur', 'Se cuenta en este navegador', 'Contato in questo browser', 'Считается в этом браузере', '僅計算此瀏覽器', 'يُحسب في هذا المتصفح'],
  timeLive: ['Time live', 'Durée du direct', 'Tiempo en vivo', 'Tempo in diretta', 'Время в эфире', '直播時間', 'مدة البث'],
  subscribe: ['Subscribe', 'S’abonner', 'Suscribirse', 'Abbonati', 'Подписаться', '訂閱', 'اشترك'],
  notifyOn: ['Turn on notifications', 'Activer les notifications', 'Activar notificaciones', 'Attiva le notifiche', 'Включить уведомления', '開啟通知', 'تفعيل الإشعارات'],
  notifyOff: ['Turn off notifications', 'Désactiver les notifications', 'Desactivar notificaciones', 'Disattiva le notifiche', 'Выключить уведомления', '關閉通知', 'إيقاف الإشعارات'],
  unfollowSub: ['On Twitch too.', 'Sur Twitch aussi.', 'También en Twitch.', 'Anche su Twitch.', 'И на Twitch тоже.', '在 Twitch 上也會取消。', 'على Twitch أيضًا.'],
  unfollowThere: ['You do this on Twitch.', 'Ça se fait sur Twitch.', 'Esto se hace en Twitch.', 'Si fa su Twitch.', 'Это делается на Twitch.', '要在 Twitch 上操作。', 'يتم ذلك على Twitch.'],
  makeClip: ['Create a clip', 'Créer un clip', 'Crear un clip', 'Crea una clip', 'Создать клип', '製作剪輯', 'إنشاء مقطع'],
  pointsNeedLogin: ['Log in to Twitch to earn points', 'Connecte-toi à Twitch pour gagner des points', 'Inicia sesión en Twitch para ganar puntos', 'Accedi a Twitch per ottenere punti', 'Войдите в Twitch, чтобы копить баллы', '登入 Twitch 以賺取點數', 'سجّل الدخول إلى Twitch لكسب النقاط'],
  higherQualitiesSub: ['With your Twitch account, from the next live', 'Avec ton compte Twitch, dès le prochain direct', 'Con tu cuenta de Twitch, desde el próximo directo', 'Con il tuo account Twitch, dalla prossima diretta', 'Через твой аккаунт Twitch, со следующего эфира', '使用你的 Twitch 帳號，下一場直播起生效', 'بحسابك على Twitch، بدءًا من البث التالي'],
  subAdFreeSub: ['On channels you subscribe to, or with Turbo', 'Sur les chaînes où tu es abonné, ou avec Turbo', 'En los canales a los que te suscribes, o con Turbo', 'Nei canali a cui sei abbonato, o con Turbo', 'На каналах с твоей подпиской или с Turbo', '適用於你已訂閱的頻道或 Turbo', 'في القنوات التي تشترك فيها، أو مع Turbo'],
  sourcesSub: ['If one fails, the next takes over', 'Si l’une échoue, la suivante prend le relais', 'Si una falla, pasa a la siguiente', 'Se una non risponde, passa alla successiva', 'Если один не отвечает, включается следующий', '若其中一個失敗，改用下一個', 'إذا تعطّل أحدها، يعمل التالي'],
  moveSub: ['{host}, our other address, has its own data. Moving data replaces what was there.', '{host}, notre autre adresse, a ses propres données. Le transfert remplace celles en place.', '{host}, nuestra otra dirección, tiene sus propios datos. Al moverlos, reemplazan a los que haya.', '{host}, il nostro altro indirizzo, ha i propri dati. Il trasferimento sostituisce quelli presenti.', 'У {host}, нашего другого адреса, свои данные. Перенос заменяет прежние.', '{host} 是我們的另一個網址，有自己的資料。轉移會取代原有的資料。', 'لدى {host}، عنواننا الآخر، بياناته الخاصة. يستبدل النقل البيانات الموجودة.'],
  moveBring: ['Bring here', 'Récupérer ici', 'Traer aquí', 'Porta qui', 'Перенести сюда', '移到這裡', 'جلب إلى هنا'],
  moveTake: ['Take there', 'Emporter là-bas', 'Llevar allá', 'Porta lì', 'Перенести туда', '移到那裡', 'نقل إلى هناك'],
  moving: ['Moving data…', 'Transfert des données…', 'Moviendo datos…', 'Trasferimento dei dati…', 'Переносим данные…', '正在轉移資料…', 'جارٍ نقل البيانات…'],
  moveDone: ['Data moved', 'Données transférées', 'Datos movidos', 'Dati trasferiti', 'Данные перенесены', '資料已轉移', 'تم نقل البيانات'],
  ownSource: ['Your luminous-ttv server', 'Ton serveur luminous-ttv', 'Tu servidor luminous-ttv', 'Il tuo server luminous-ttv', 'Твой сервер luminous-ttv', '你的 luminous-ttv 伺服器', 'خادم luminous-ttv الخاص بك'],
  add: ['Add', 'Ajouter', 'Añadir', 'Aggiungi', 'Добавить', '新增', 'إضافة'],
  badSource: ['Enter an address like https://my-server.com', 'Écris une adresse comme https://my-server.com', 'Escribe una dirección como https://my-server.com', 'Scrivi un indirizzo come https://my-server.com', 'Введи адрес вида https://my-server.com', '請輸入像 https://my-server.com 這樣的網址', 'اكتب عنوانًا مثل https://my-server.com'],
  removeSource: ['Remove source', 'Retirer la source', 'Quitar fuente', 'Rimuovi sorgente', 'Удалить источник', '移除來源', 'إزالة المصدر'],
  hqRelay: ['Try without the relay', 'Réessayer sans le relais', 'Probar sin el relé', 'Riprova senza il relay', 'Попробовать без ретранслятора', '不經中繼重試', 'المحاولة من دون الوسيط'],
  hqExt: ['Needs the Connect extension', 'Demande l’extension Connect', 'Necesita la extensión Connect', 'Richiede l’estensione Connect', 'Нужно расширение Connect', '需要 Connect 擴充功能', 'يتطلب إضافة Connect'],
  hqExtOld: ['Update the Connect extension', 'Mets à jour l’extension Connect', 'Actualiza la extensión Connect', 'Aggiorna l’estensione Connect', 'Обнови расширение Connect', '更新 Connect 擴充功能', 'حدّث إضافة Connect'],
  hqLogin: ['Log in to twitch.tv', 'Connecte-toi à twitch.tv', 'Inicia sesión en twitch.tv', 'Accedi a twitch.tv', 'Войди на twitch.tv', '登入 twitch.tv', 'سجّل الدخول إلى twitch.tv'],
  hqCodec: ['This browser can’t play {codec}', 'Ce navigateur ne lit pas le {codec}', 'Este navegador no reproduce {codec}', 'Questo browser non riproduce {codec}', 'Этот браузер не воспроизводит {codec}', '此瀏覽器無法播放 {codec}', 'لا يشغّل هذا المتصفح {codec}'],
  hqSetting: ['Turn on higher qualities', 'Active les qualités supérieures', 'Activa las calidades superiores', 'Attiva le qualità superiori', 'Включи высокое качество', '開啟更高畫質', 'فعّل الجودات الأعلى'],
  hqNotOffered: ['Twitch doesn’t offer it to your account', 'Twitch ne la propose pas à ton compte', 'Twitch no la ofrece a tu cuenta', 'Twitch non la offre al tuo account', 'Twitch не даёт его твоему аккаунту', 'Twitch 未向你的帳號提供', 'لا يوفرها Twitch لحسابك'],
  hqReload: ['Reload the live', 'Relance le direct', 'Recarga el directo', 'Ricarica la diretta', 'Перезапусти эфир', '重新載入直播', 'أعد تحميل البث'],
  sourceOnly: ['This channel only has its original quality', 'Cette chaîne n’a que sa qualité d’origine', 'Este canal solo tiene su calidad original', 'Questo canale ha solo la qualità originale', 'У этого канала только исходное качество', '此頻道僅提供原始畫質', 'لا تتوفر لهذه القناة سوى جودتها الأصلية'],
} satisfies Record<string, string[]>

type UiKey = keyof typeof UI

export function ui(key: UiKey, params: Record<string, string> = {}) {
  const i = LANG_ORDER.indexOf(lang())
  const text = UI[key][i] ?? UI[key][0]
  return Object.entries(params).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, () => v), text)
}

export const t = engineT as (key: string, params?: Record<string, string | number>) => string
export { lang }

const listeners = new Set<() => void>()
export function subscribeLang(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

// lang() stays equal when going from "device" to that same language
let changes = 0

export function useLang() {
  useSyncExternalStore(subscribeLang, () => changes)
  return lang()
}

/** '' is the device language */
export function changeLang(id: string) {
  resizeBoxes(() => {
    setLang(id || deviceLang())
    changes++
    for (const fn of listeners) fn()
  })
}
