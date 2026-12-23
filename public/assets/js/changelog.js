// ═══════════════════════════════════════════════════════════════════════════
//  Nouveautés du site, de la plus récente à la plus ancienne. La clé suit
//  SITE_VERSION (usage.js) : à chaque nouvelle version, ajouter une entrée
//  en tête. Le site montre celles qu'on n'a pas encore vues.
// ═══════════════════════════════════════════════════════════════════════════

export const CHANGELOG = [
  {
    version: '2026.12.23f',
    items: {
      it: ['Arabo: traduzione corretta in tutto il sito (termini e formulazioni).'],
      fr: ['Arabe : traduction corrigée sur tout le site (termes et tournures).'],
      en: ['Arabic: corrected translation across the website (terms and wording).'],
      es: ['Árabe: traducción corregida en todo el sitio (términos y redacción).'],
      ru: ['Арабский: исправлен перевод на всём сайте (термины и формулировки).'],
      'zh-Hant': ['阿拉伯文：修正了全站的翻譯（用語與措辭）。'],
      ar: ['العربية: تم تصحيح الترجمة في الموقع بأكمله (المصطلحات والصياغة).'],
    },
  },
  {
    version: '2026.12.23e',
    items: {
      it: ['Lettore: mentre sposti il cursore del volume, sopra appare il suo valore (da 0 a 100).'],
      fr: ['Lecteur : pendant que tu bouges le curseur du volume, sa valeur (de 0 à 100) s’affiche au-dessus.'],
      en: ['Player: while you move the volume slider, its value (0 to 100) shows above it.'],
      es: ['Reproductor: mientras mueves el control del volumen, su valor (de 0 a 100) aparece encima.'],
      ru: ['Плеер: пока вы двигаете ползунок громкости, над ним видно её значение (от 0 до 100).'],
      'zh-Hant': ['播放器：拖動音量滑桿時，上方會顯示目前的數值（0 到 100）。'],
      ar: ['المشغّل: أثناء تحريك شريط مستوى الصوت، تظهر قيمته (من 0 إلى 100) فوقه.'],
    },
  },
  {
    version: '2026.12.23d',
    items: {
      it: ['Punti canale: “Evidenzia il mio messaggio” e “Invia un messaggio in modalità solo abbonati”, le ricompense di Twitch, ora sono tra le ricompense del canale, al prezzo scelto dal canale (la seconda solo quando la chat è riservata agli abbonati e tu non lo sei). Serve TwitchUnblock Connect 0.7.4.'],
      fr: ['Points de chaîne : « Mettre mon message en évidence » et « Envoyer un message en mode abonnés », les récompenses de Twitch, sont maintenant dans les récompenses de la chaîne, au prix choisi par la chaîne (la seconde seulement quand le chat est réservé aux abonnés et que tu ne l’es pas). Il faut TwitchUnblock Connect 0.7.4.'],
      en: ['Channel Points: Twitch’s “Highlight My Message” and “Send a Message in Sub-Only Mode” are now in the channel rewards, at the channel’s price (the second one only when the chat is subscriber-only and you aren’t a subscriber). It needs TwitchUnblock Connect 0.7.4.'],
      es: ['Puntos de canal: “Destacar mi mensaje” y “Enviar un mensaje en el modo solo para suscriptores”, las recompensas de Twitch, ya están en las recompensas del canal, al precio elegido por el canal (la segunda solo cuando el chat es solo para suscriptores y tú no lo eres). Hace falta TwitchUnblock Connect 0.7.4.'],
      ru: ['Баллы канала: награды Twitch «Выделить моё сообщение» и «Отправить сообщение в режиме только для подписчиков» теперь есть среди наград канала, по цене, выбранной каналом (вторая — только когда чат только для подписчиков, а вы не подписаны). Нужно TwitchUnblock Connect 0.7.4.'],
      'zh-Hant': ['忠誠點數：Twitch 的「醒目提示我的訊息」和「在僅限訂閱者模式中傳送訊息」現在會出現在頻道的獎勵中，價格由頻道決定（第二項只在聊天室僅限訂閱者、而你不是訂閱者時出現）。需要 TwitchUnblock Connect 0.7.4。'],
      ar: ['نقاط القناة: مكافأتا Twitch «إبراز رسالتي» و«إرسال رسالة في وضع المشتركين فقط» أصبحتا ضمن مكافآت القناة، بالسعر الذي اختارته القناة (الثانية فقط عندما تكون الدردشة للمشتركين فقط ولست مشتركًا). يلزم TwitchUnblock Connect 0.7.4.'],
    },
  },
  {
    version: '2026.12.23c',
    items: {
      it: ['Canali che trasmettono in 1440p senza altre qualità: senza account Twitch dà solo l’audio, e l’immagine restava nera. L’immagine ora arriva dal VOD in registrazione, con 20-30 s di ritardo sul live.', 'Canali in 1440p senza l’estensione: il menu delle qualità propone di guardare il 1440p dal VOD in registrazione, con 20-30 s di ritardo. Su Safari, iPhone e iPad, dove l’estensione non esiste, il menu ora lo dice invece di rimandare all’estensione.', 'Cambiare qualità o sorgente durante un live non fa più rivedere l’ultimo istante appena visto.'],
      fr: ['Chaînes qui diffusent en 1440p sans autre qualité : sans compte, Twitch ne donne que le son, et l’image restait noire. L’image vient maintenant de la VOD en cours d’enregistrement, avec 20 à 30 s de retard sur le direct.', 'Chaînes en 1440p sans l’extension : le menu des qualités propose de lire le 1440p par la VOD en cours d’enregistrement, avec 20 à 30 s de retard. Sur Safari, iPhone et iPad, où l’extension n’existe pas, le menu le dit maintenant au lieu de renvoyer vers elle.', 'Changer de qualité ou de source pendant un direct ne fait plus revoir le dernier instant qu’on vient de voir.'],
      en: ['Channels streaming in 1440p with no other quality: without an account, Twitch only gives the sound, and the picture stayed black. The picture now comes from the VOD being recorded, 20 to 30 s behind the live.', 'Channels in 1440p without the extension: the quality menu offers to play the 1440p from the VOD being recorded, 20 to 30 s behind. On Safari, iPhone and iPad, where the extension doesn’t exist, the menu now says so instead of pointing to it.', 'Changing the quality or the source during a live no longer replays the moment you just saw.'],
      es: ['Canales que emiten en 1440p sin otra calidad: sin cuenta, Twitch solo da el sonido, y la imagen se quedaba en negro. La imagen viene ahora del VOD en grabación, con 20 a 30 s de retraso respecto al directo.', 'Canales en 1440p sin la extensión: el menú de calidades ofrece ver el 1440p desde el VOD en grabación, con 20 a 30 s de retraso. En Safari, iPhone y iPad, donde la extensión no existe, el menú ahora lo dice en lugar de remitir a ella.', 'Cambiar de calidad o de fuente durante un directo ya no vuelve a mostrar el último momento que acabas de ver.'],
      ru: ['Каналы, которые вещают в 1440p без других качеств: без аккаунта Twitch отдаёт только звук, и изображение оставалось чёрным. Теперь изображение берётся из записываемой VOD, с отставанием от трансляции на 20–30 с.', 'Каналы в 1440p без расширения: меню качества предлагает смотреть 1440p из записываемой VOD, с отставанием на 20–30 с. В Safari, на iPhone и iPad, где расширения нет, меню теперь говорит об этом, а не отправляет к расширению.', 'Смена качества или источника во время трансляции больше не показывает повторно только что увиденный момент.'],
      'zh-Hant': ['以 1440p 播出且沒有其他畫質的頻道：沒有帳號時，Twitch 只提供聲音，畫面一直是黑的。現在畫面改從錄製中的 VOD 取得，比直播慢 20 到 30 秒。', '沒有擴充功能時的 1440p 頻道：畫質選單會提供從錄製中的 VOD 觀看 1440p，延遲 20 到 30 秒。在沒有這個擴充功能的 Safari、iPhone 和 iPad 上，選單現在會直接說明，而不是叫你去裝擴充功能。', '直播時切換畫質或來源，不會再重播剛剛看過的片段。'],
      ar: ['القنوات التي تبث بجودة 1440p دون مستويات جودة أخرى: بدون حساب، لا يوفر Twitch إلا الصوت، وكانت الصورة تبقى سوداء. الآن تأتي الصورة من الفيديو الجاري تسجيله، متأخرة عن البث المباشر بـ 20 إلى 30 ثانية.', 'القنوات بجودة 1440p بدون الإضافة: تقترح قائمة الجودة مشاهدة 1440p من الفيديو الجاري تسجيله، بتأخير 20 إلى 30 ثانية. على Safari وiPhone وiPad، حيث لا توجد الإضافة، تقول القائمة ذلك الآن بدل الإحالة إليها.', 'تغيير الجودة أو المصدر أثناء البث المباشر لم يعد يعيد عرض اللحظة التي شاهدتها للتو.'],
    },
  },
  {
    version: '2026.12.23b',
    items: {
      it: ['Il sito invia meno richieste al mio server, che ha un limite giornaliero: resta disponibile più facilmente nelle ore di punta.', 'Sicurezza: il codice temporaneo che accompagna i video non viene più inviato a un altro server se una richiesta del sito viene reindirizzata.'],
      fr: ['Le site envoie moins de requêtes à mon serveur, qui a une limite par jour : il reste plus facilement disponible aux heures chargées.', 'Sécurité : le code temporaire qui accompagne les vidéos n’est plus envoyé à un autre serveur si une requête du site est redirigée.'],
      en: ['The site sends fewer requests to my server, which has a daily limit: it stays available more easily at busy times.', 'Security: the temporary code that goes with videos is no longer sent to another server if one of the site’s requests is redirected.'],
      es: ['El sitio envía menos solicitudes a mi servidor, que tiene un límite diario: sigue disponible con más facilidad en las horas punta.', 'Seguridad: el código temporal que acompaña a los vídeos ya no se envía a otro servidor si una solicitud del sitio se redirige.'],
      ru: ['Сайт отправляет меньше запросов на мой сервер, у которого есть дневной лимит: в часы пик он реже оказывается недоступен.', 'Безопасность: временный код, который сопровождает видео, больше не отправляется на другой сервер, если запрос сайта перенаправлен.'],
      'zh-Hant': ['網站傳送到我的伺服器的請求變少了（伺服器有每日上限），尖峰時段更容易保持可用。', '安全性：網站的請求被重新導向時，影片附帶的臨時代碼不會再傳送到其他伺服器。'],
      ar: ['يرسل الموقع طلبات أقل إلى خادمي الذي له حد يومي: يبقى متاحًا بسهولة أكبر في أوقات الذروة.', 'الأمان: لم يعد الرمز المؤقت المرافق للفيديوهات يُرسل إلى خادم آخر إذا أُعيد توجيه أحد طلبات الموقع.'],
    },
  },
  {
    version: '2026.12.23a',
    items: {
      it: ['Multi-live, «Una chat sotto ogni video»: la × di una chat ora chiude solo quella chat (le chiudeva entrambe); l’altra resta, da sola accanto al mosaico. Su un telefono tenuto in orizzontale, ogni chat mostra ora diverse righe di messaggi invece di una sola.', 'Pulsante per segnalare un problema nascosto dalla barra in alto: il pallino di una nuova risposta appare sull’ingranaggio delle Impostazioni.'],
      fr: ['Multi-live, « Un chat sous chaque vidéo » : le ✕ d’un chat ne ferme plus que ce chat (il fermait les deux) ; l’autre reste, seul à côté de la mosaïque. Sur un téléphone tenu en largeur, chaque chat montre maintenant plusieurs lignes de messages au lieu d’une seule.', 'Bouton pour signaler un bug masqué dans la barre du haut : la pastille d’une nouvelle réponse s’affiche sur la roue des Réglages.'],
      en: ['Multi-live, “A chat under each video”: the × of a chat now closes only that chat (it closed both); the other one stays, alone next to the mosaic. On a phone held sideways, each chat now shows several lines of messages instead of one.', 'Bug report button hidden from the top bar: the badge for a new reply now shows on the Settings gear.'],
      es: ['Multi-live, «Un chat debajo de cada vídeo»: la × de un chat ahora cierra solo ese chat (cerraba los dos); el otro se queda, solo, junto al mosaico. En un móvil en horizontal, cada chat muestra ahora varias líneas de mensajes en lugar de una sola.', 'Botón de informar de un error oculto en la barra superior: el aviso de una nueva respuesta aparece en la rueda de Ajustes.'],
      ru: ['Мульти-просмотр, «Чат под каждым видео»: крестик чата теперь закрывает только этот чат (раньше закрывались оба); второй остаётся — один, рядом с мозаикой. На телефоне в горизонтальном положении в каждом чате теперь видно несколько строк сообщений, а не одна.', 'Кнопка сообщения об ошибке скрыта с верхней панели: значок нового ответа теперь появляется на шестерёнке настроек.'],
      'zh-Hant': ['多直播「每部影片下方各有聊天室」：聊天室的 × 現在只會關閉該聊天室（之前會兩個一起關閉）；另一個會留下，單獨顯示在拼貼畫面旁。手機橫放時，每個聊天室現在能顯示好幾行訊息，而不是只有一行。', '頂端列隱藏了回報問題的按鈕時：新回覆的標記會改顯示在「設定」齒輪上。'],
      ar: ['البث المباشر المتعدد، «دردشة تحت كل فيديو»: زر × في الدردشة يغلق الآن تلك الدردشة فقط (كان يغلق الاثنتين)؛ وتبقى الأخرى وحدها بجانب شبكة الفيديوهات. على الهاتف في الوضع الأفقي، تعرض كل دردشة الآن عدة أسطر من الرسائل بدلًا من سطر واحد.', 'عند إخفاء زر الإبلاغ عن خطأ من الشريط العلوي: تظهر شارة الرد الجديد على ترس الإعدادات.'],
    },
  },
  {
    version: '2026.12.22f',
    items: {
      it: ['Multi-live: nuova impostazione «Una chat sotto ogni video» in Impostazioni → Chat, disattivata di default. Con due video su uno schermo più largo che alto, ognuno ha la sua chat sotto (la replica chat per un VOD), invece di una sola chat accanto al mosaico. Il pulsante a due colonne in cima al mosaico la attiva o la disattiva.'],
      fr: ['Multi-live : nouveau réglage « Un chat sous chaque vidéo » dans Réglages → Chat, coupé par défaut. Avec deux vidéos sur un écran plus large que haut, chacune a son propre chat dessous (rejoué pour une VOD), au lieu d’un seul chat à côté de la mosaïque. Le bouton à deux colonnes en haut de la mosaïque l’allume ou le coupe.'],
      en: ['Multi-live: new “A chat under each video” setting in Settings → Chat, off by default. With two videos on a screen wider than it is tall, each one has its own chat below it (replayed for a VOD), instead of a single chat next to the mosaic. The two-column button at the top of the mosaic turns it on or off.'],
      es: ['Multi-live: nuevo ajuste «Un chat debajo de cada vídeo» en Ajustes → Chat, desactivado por defecto. Con dos vídeos en una pantalla más ancha que alta, cada uno tiene su propio chat debajo (repetido para un VOD), en lugar de un solo chat junto al mosaico. El botón de dos columnas, arriba del mosaico, lo activa o lo desactiva.'],
      ru: ['Мульти-просмотр: новая настройка «Чат под каждым видео» в разделе Настройки → Чат, по умолчанию выключена. С двумя видео на экране, который шире, чем выше, у каждого видео свой чат под ним (для VOD — повтор чата) вместо одного чата рядом с мозаикой. Кнопка с двумя колонками вверху мозаики включает и выключает её.'],
      'zh-Hant': ['多直播：「設定 → 聊天室」新增「每部影片下方各有聊天室」設定，預設關閉。在寬度大於高度的螢幕上看兩部影片時，每部影片下方各自顯示聊天室（VOD 會同步重播），而不是在拼貼畫面旁只顯示一個聊天室。拼貼畫面上方的雙欄按鈕可開啟或關閉此設定。'],
      ar: ['البث المباشر المتعدد: إعداد جديد «دردشة تحت كل فيديو» في الإعدادات ← الدردشة، معطّل افتراضيًا. مع فيديوهين على شاشة عرضها أكبر من ارتفاعها، يحصل كل فيديو على دردشته تحته (الدردشة المعاد تشغيلها لمقطع VOD)، بدلاً من دردشة واحدة بجانب شبكة الفيديوهات. يفعّله زر العمودين أعلى شبكة الفيديوهات أو يعطّله.'],
    },
  },
  {
    version: '2026.12.22e',
    items: {
      it: ['Chat: due nuove impostazioni in Impostazioni → Chat, disattivate di default: «Nascondi le trasmissioni consecutive» («X ha guardato N trasmissioni consecutive») e «Messaggi evidenziati senza colore» («Evidenzia il mio messaggio», con i Punti canale). Sincronizzate con il tuo account Twitch.', 'Barra in alto: i pulsanti Discord, Ko-fi e quello per segnalare un problema si possono nascondere uno per uno in Impostazioni → Aspetto → Intestazione. Restano in Impostazioni → Informazioni.'],
      fr: ['Chat : deux nouveaux réglages dans Réglages → Chat, coupés par défaut : « Masquer les séries de visionnage » (« X a regardé N directs d’affilée ») et « Messages mis en évidence sans couleur » (« Mettre mon message en évidence », avec les points de chaîne). Synchronisés avec ton compte Twitch.', 'Barre du haut : les boutons Discord, Ko-fi et celui pour signaler un bug se masquent un par un dans Réglages → Apparence → En-tête. Ils restent dans Réglages → À propos.'],
      en: ['Chat: two new settings in Settings → Chat, off by default: “Hide watch streaks” (“X watched N streams in a row”) and “Plain highlighted messages” (“Highlight My Message”, with Channel Points). Synced with your Twitch account.', 'Top bar: the Discord, Ko-fi and bug report buttons can each be hidden in Settings → Appearance → Header. They stay in Settings → About.'],
      es: ['Chat: dos ajustes nuevos en Ajustes → Chat, desactivados por defecto: «Ocultar rachas de visualizaciones» («X ha visto N directos seguidos») y «Mensajes destacados sin color» («Destacar mi mensaje», con Puntos de canal). Se sincronizan con tu cuenta de Twitch.', 'Barra superior: los botones de Discord, Ko-fi y el de informar de un error se pueden ocultar uno a uno en Ajustes → Apariencia → Encabezado. Siguen en Ajustes → Acerca de.'],
      ru: ['Чат: две новые настройки в разделе Настройки → Чат, по умолчанию выключены: «Скрывать серии просмотров» («X посмотрел N трансляций подряд») и «Выделенные сообщения без цвета» («Выделить моё сообщение» за баллы канала). Синхронизируются с вашим аккаунтом Twitch.', 'Верхняя панель: кнопки Discord, Ko-fi и кнопку сообщения об ошибке можно скрыть по отдельности в Настройки → Оформление → Шапка. Они остаются в Настройки → О проекте.'],
      'zh-Hant': ['聊天室：「設定 → 聊天室」新增兩個設定，預設關閉：「隱藏連續觀賞」（「X 已連續觀看 N 場直播」）和「醒目訊息不加顏色」（以忠誠點數兌換的「醒目顯示我的訊息」）。會與你的 Twitch 帳號同步。', '頂端列：Discord、Ko-fi 和回報問題的按鈕可在「設定 → 外觀 → 頁首」中逐一隱藏。它們仍保留在「設定 → 關於」中。'],
      ar: ['الدردشة: إعدادان جديدان في الإعدادات ← الدردشة، معطّلان افتراضيًا: «إخفاء سلاسل المشاهدات» («شاهد X عدد N من البثوث على التوالي») و«الرسائل المميزة بلا لون» («تمييز رسالتي» بنقاط القناة). تتم مزامنتهما مع حسابك على Twitch.', 'الشريط العلوي: يمكن إخفاء أزرار Discord وKo-fi والإبلاغ عن خطأ واحدًا تلو الآخر من الإعدادات ← المظهر ← الشريط العلوي. وتبقى متاحة في الإعدادات ← حول.'],
    },
  },
  {
    version: '2026.12.22d',
    items: {
      it: ['Italiano: corretti alcuni errori di traduzione (livello dell’Hype Train, tempo di follow richiesto in chat, notifiche).'],
      fr: ['Italien : quelques erreurs de traduction corrigées (niveau du train de la Hype, durée de follow demandée dans le chat, notifications).'],
      en: ['Italian: a few translation mistakes fixed (Hype Train level, follow time required in chat, notifications).'],
      es: ['Italiano: corregidos algunos errores de traducción (nivel del Tren del Hype, tiempo de seguimiento exigido en el chat, notificaciones).'],
      ru: ['Итальянский: исправлено несколько ошибок перевода (уровень хайповоза, срок отслеживания для чата, уведомления).'],
      'zh-Hant': ['義大利文：修正了幾處翻譯錯誤（發燒列車等級、聊天室要求的追隨時間、通知）。'],
      ar: ['الإيطالية: تصحيح بعض أخطاء الترجمة (مستوى قطار الهايب، مدة المتابعة المطلوبة في الدردشة، الإشعارات).'],
    },
  },
  {
    version: '2026.12.22c',
    items: {
      it: ['Traduzioni: sul sito e nell’estensione TwitchUnblock Connect, le funzioni di Twitch hanno ora gli stessi nomi che su Twitch, in tutte le lingue («Canali che segui», «Emoticon», «In evidenza», «Raccolte»…).'],
      fr: ['Traductions : sur le site et dans l’extension TwitchUnblock Connect, les fonctionnalités de Twitch portent maintenant les mêmes noms que sur Twitch, dans toutes les langues (« Mode Studio », « Diffusions précédentes », « Émoticônes », « Prédictions »…).'],
      en: ['Translations: on the website and in the TwitchUnblock Connect extension, Twitch features now use the same names as on Twitch, in every language (“Collections”, “Predictions”, “Emote-only chat”…).'],
      es: ['Traducciones: en el sitio y en la extensión TwitchUnblock Connect, las funciones de Twitch llevan ahora los mismos nombres que en Twitch, en todos los idiomas («Emoticonos», «Emblemas», «Calendario», «Predicciones»…).'],
      ru: ['Переводы: на сайте и в расширении TwitchUnblock Connect функции Twitch теперь называются так же, как на Twitch, на всех языках («Смайлики», «Drops», «Яркие моменты», «Коллекции»…).'],
      'zh-Hant': ['翻譯：網站與 TwitchUnblock Connect 擴充功能中，各語言的 Twitch 功能名稱現在都與 Twitch 一致（「剪輯」、「影片選集」、「時間表」、「發言時間限制模式」…）。'],
      ar: ['الترجمات: على الموقع وفي إضافة TwitchUnblock Connect، أصبحت ميزات Twitch تحمل الأسماء نفسها المستخدمة على Twitch، في جميع اللغات («الإيموتات»، «التصنيفات»، «وضع المسرح»، «مواعيد البث»…).'],
    },
  },
  {
    version: '2026.12.22b',
    items: {
      it: ['«Canali live per te»: sotto i canali seguiti, nella colonna e nella scheda Seguiti, circa dieci live consigliati da Twitch. Con l’estensione TwitchUnblock Connect 0.7.3, quelli del tuo account Twitch.', '«Gli spettatori di … guardano anche»: durante una live o nella pagina di un canale, la colonna mostra 5 live simili.', 'Si possono nascondere in Impostazioni → Generale → Consigli.'],
      fr: ['« Chaînes live pour toi » : sous les chaînes suivies, dans la colonne et l’onglet Suivies, une dizaine de lives recommandés par Twitch. Avec l’extension TwitchUnblock Connect 0.7.3, ceux de ton compte Twitch.', '« Les spectateurs de … regardent aussi » : pendant un live ou sur la page d’une chaîne, la colonne montre 5 lives proches.', 'Masquables dans Réglages → Général → Recommandations.'],
      en: ['“Live channels for you”: under your followed channels, in the column and the Following tab, about ten lives recommended by Twitch. With the TwitchUnblock Connect 0.7.3 extension, the ones for your Twitch account.', '“… viewers also watch”: during a live or on a channel page, the column shows 5 similar lives.', 'You can hide them in Settings → General → Recommendations.'],
      es: ['«Canales en directo para ti»: bajo los canales que sigues, en la columna y en la pestaña Seguidos, una decena de directos recomendados por Twitch. Con la extensión TwitchUnblock Connect 0.7.3, los de tu cuenta de Twitch.', '«Los espectadores de … también ven»: durante un directo o en la página de un canal, la columna muestra 5 directos parecidos.', 'Se pueden ocultar en Ajustes → General → Recomendaciones.'],
      ru: ['«Каналы в эфире для вас»: под отслеживаемыми каналами, в колонке и на вкладке «Отслеживаемые», около десяти трансляций, которые рекомендует Twitch. С расширением TwitchUnblock Connect 0.7.3 — подобранные для вашего аккаунта Twitch.', '«Зрители … также смотрят»: во время трансляции или на странице канала колонка показывает 5 похожих трансляций.', 'Их можно скрыть: Настройки → Основные → Рекомендации.'],
      'zh-Hant': ['「為你推薦的直播頻道」：在側欄和「追隨中」分頁的追隨頻道下方，顯示約十個 Twitch 推薦的直播。搭配 TwitchUnblock Connect 0.7.3 擴充功能時，會依你的 Twitch 帳號推薦。', '「… 的觀眾也在看」：觀看直播或在頻道頁面時，側欄會顯示 5 個相似的直播。', '可在「設定 → 一般 → 推薦」中隱藏。'],
      ar: ['«قنوات مباشرة لك»: أسفل القنوات التي تتابعها، في العمود وفي علامة التبويب «قنوات تتابعها»، نحو عشرة بثوث مباشرة يوصي بها Twitch. مع إضافة TwitchUnblock Connect 0.7.3، تُعرض توصيات حسابك على Twitch.', '«مشاهدو … يشاهدون أيضًا»: أثناء البث المباشر أو في صفحة القناة، يعرض العمود 5 بثوث مشابهة.', 'يمكن إخفاؤها من الإعدادات ← عام ← التوصيات.'],
    },
  },
  {
    version: '2026.12.22',
    items: {
      it: ['Ricerca della home: trova anche le categorie, non solo gli streamer.', 'Una × nei campi di ricerca: svuota il testo e i risultati in un colpo.', 'File di esportazione: il nome contiene la versione del sito.'],
      fr: ['Recherche de l’accueil : elle trouve aussi les catégories, pas seulement les streamers.', 'Un × dans les champs de recherche : il vide le texte et les résultats d’un coup.', 'Fichier d’export : son nom contient la version du site.'],
      en: ['Home search: it finds categories too, not just streamers.', 'An × in search fields: it clears the text and the results in one go.', 'Export file: its name includes the site version.'],
      es: ['Búsqueda de inicio: también encuentra categorías, no solo streamers.', 'Una × en los campos de búsqueda: borra el texto y los resultados de una vez.', 'Archivo de exportación: su nombre incluye la versión del sitio.'],
      ru: ['Поиск на главной: теперь находит и категории, а не только стримеров.', 'Крестик в полях поиска: очищает текст и результаты одним нажатием.', 'Файл экспорта: в его имени есть версия сайта.'],
      'zh-Hant': ['首頁搜尋：除了實況主，也能找到分類。', '搜尋欄位多了 ×：一次清除文字和結果。', '匯出檔案：檔名包含網站版本。'],
      ar: ['بحث الصفحة الرئيسية: يجد الفئات أيضًا، وليس منشئي المحتوى فقط.', 'علامة × في حقول البحث: تمسح النص والنتائج دفعة واحدة.', 'ملف التصدير: يتضمن اسمه إصدار الموقع.'],
    },
  },
  {
    version: '2026.12.21',
    items: {
      it: ['VOD riservati agli abbonati: «Automatica» può ora scendere di qualità quando la connessione non basta. Prima restava sull\'originale in 1440p e il video si bloccava ogni 10 secondi.'],
      fr: ['VODs réservées aux abonnés : « Auto » peut maintenant baisser la qualité quand la connexion ne suit pas. Avant, il restait sur l’original en 1440p et la vidéo s’arrêtait toutes les 10 secondes.'],
      en: ['Subscriber-only VODs: “Auto” can now lower the quality when your connection can’t keep up. Before, it stayed on the 1440p original and the video stopped every 10 seconds.'],
      es: ['VODs solo para suscriptores: «Auto» ahora puede bajar la calidad cuando la conexión no da para más. Antes se quedaba en el original en 1440p y el vídeo se paraba cada 10 segundos.'],
      ru: ['Записи только для подписчиков: «Авто» теперь может снижать качество, если соединение не справляется. Раньше оставался оригинал в 1440p, и видео останавливалось каждые 10 секунд.'],
      'zh-Hant': ['訂閱者限定的 VOD：連線跟不上時，「自動」現在可以降低畫質。之前會停在 1440p 原始畫質，影片每 10 秒就卡住一次。'],
      ar: ['مقاطع VOD المخصصة للمشتركين: يمكن لخيار «تلقائي» الآن خفض الجودة عندما لا يكفي الاتصال. في السابق كان يبقى على الأصل بدقة 1440p ويتوقف الفيديو كل 10 ثوانٍ.'],
    },
  },
  {
    version: '2026.12.20e',
    items: {
      it: ['Modalità teatro: il pulsante in alto a sinistra apre i canali seguiti sopra il video, senza uscire dalla modalità teatro; si richiude con un clic accanto, Esc o scegliendo un canale.', 'Chat: tolto il titolo «Chat» in alto, che non serviva e prendeva spazio.', 'Italiano: il messaggio fissato si chiama ora «Fissato».'],
      fr: ['Mode théâtre : le bouton en haut à gauche ouvre les chaînes suivies par-dessus la vidéo, sans quitter le mode théâtre ; un clic à côté, Échap ou une chaîne choisie le referme.', 'Chat : plus de titre « Chat » en haut, qui ne servait à rien et prenait de la place.', 'Italien : le message épinglé s’appelle maintenant « Fissato ».'],
      en: ['Theatre mode: the button at the top left opens your followed channels over the video, without leaving theatre mode; a click beside it, Esc or picking a channel closes it.', 'Chat: the “Chat” title at the top is gone — it did nothing and took up room.', 'Italian: the pinned message now reads “Fissato”.'],
      es: ['Modo teatro: el botón de arriba a la izquierda abre los canales seguidos sobre el vídeo, sin salir del modo teatro; se cierra con un clic al lado, Esc o al elegir un canal.', 'Chat: ya no está el título «Chat» arriba, que no servía y ocupaba espacio.', 'Italiano: el mensaje fijado ahora se llama «Fissato».'],
      ru: ['Режим кинотеатра: кнопка слева вверху открывает отслеживаемые каналы поверх видео, не выходя из режима; закрывается щелчком рядом, Esc или выбором канала.', 'Чат: убран заголовок «Чат» вверху — он ничего не делал и занимал место.', 'Итальянский: закреплённое сообщение теперь называется «Fissato».'],
      'zh-Hant': ['劇院模式：左上角的按鈕會在影片上方開啟追隨中的頻道，不必離開劇院模式；點旁邊、按 Esc 或選擇頻道即可關閉。', '聊天室：上方的「聊天室」標題已移除，它沒有作用又佔空間。', '義大利文：置頂訊息現在顯示為「Fissato」。'],
      ar: ['وضع العرض المسرحي: الزر أعلى اليسار يفتح القنوات المتابَعة فوق الفيديو دون مغادرة وضع العرض المسرحي؛ ويُغلق بنقرة بجانبه أو بزر Esc أو باختيار قناة.', 'الدردشة: أُزيل عنوان «الدردشة» في الأعلى، فلم يكن له فائدة ويشغل مساحة.', 'الإيطالية: الرسالة المثبتة تُسمى الآن «Fissato».'],
    },
  },
  {
    version: '2026.12.20d',
    items: {
      it: ['Chat: un messaggio inviato come risposta ora appare come risposta («Risposta a …» con il messaggio originale), come per gli altri; prima sembrava un messaggio normale, anche se su Twitch era una risposta.'],
      fr: ['Chat : un message envoyé en réponse s’affiche maintenant comme une réponse (« Réponse à … » avec le message d’origine), comme ceux des autres ; avant, il ressemblait à un message ordinaire, même s’il partait bien en réponse sur Twitch.'],
      en: ['Chat: a message you send as a reply now shows as a reply (“Replying to …” with the original message), like everyone else’s; before, it looked like an ordinary message, even though Twitch got it as a reply.'],
      es: ['Chat: un mensaje enviado como respuesta ahora se ve como respuesta («Respondiendo a …» con el mensaje original), como los de los demás; antes parecía un mensaje normal, aunque en Twitch sí llegaba como respuesta.'],
      ru: ['Чат: сообщение, отправленное как ответ, теперь и выглядит как ответ («Ответ …» с исходным сообщением), как у остальных; раньше оно казалось обычным сообщением, хотя в Twitch уходило как ответ.'],
      'zh-Hant': ['聊天室：以回覆送出的訊息現在會顯示為回覆（「回覆 …」並附上原始訊息），和其他人的一樣；之前看起來像一般訊息，雖然在 Twitch 上確實是回覆。'],
      ar: ['الدردشة: الرسالة التي ترسلها كرد تظهر الآن كرد («رد على …» مع الرسالة الأصلية)، مثل رسائل الآخرين؛ كانت تبدو من قبل كرسالة عادية، مع أنها كانت تصل إلى Twitch كرد.'],
    },
  },
  {
    version: '2026.12.20c',
    items: {
      it: ['Chat stretta (telefono, multi-live, finestra piccola): la barra in alto della chat non spinge più fuori la croce di chiusura; quando manca spazio, spariscono prima la parola «Chat», la serie di punti e il testo del messaggio fissato.'],
      fr: ['Chat étroit (téléphone, multi-live, petite fenêtre) : la barre du haut du chat ne pousse plus la croix de fermeture hors de vue ; quand la place manque, le mot « Chat », la série de points et le texte de l’épinglé s’effacent d’abord.'],
      en: ['Narrow chat (phone, multi-live, small window): the bar at the top of the chat no longer pushes the close cross out of view; when space runs short, the word “Chat”, the points streak and the pinned label step aside first.'],
      es: ['Chat estrecho (teléfono, multidirecto, ventana pequeña): la barra superior del chat ya no saca de la vista la cruz para cerrarlo; cuando falta espacio, primero desaparecen la palabra «Chat», la racha de puntos y el texto del mensaje fijado.'],
      ru: ['Узкий чат (телефон, мульти-трансляция, маленькое окно): верхняя панель чата больше не выталкивает крестик закрытия за край; когда места мало, первыми скрываются слово «Чат», серия баллов и подпись закреплённого сообщения.'],
      'zh-Hant': ['窄聊天室（手機、多重直播、小視窗）：聊天室上方的列不再把關閉的叉號擠出畫面；空間不足時，會先隱藏「聊天室」字樣、點數連續紀錄與置頂訊息的文字。'],
      ar: ['الدردشة الضيقة (الهاتف، البث المتعدد، النافذة الصغيرة): لم يعد الشريط أعلى الدردشة يدفع علامة الإغلاق خارج العرض؛ وعند ضيق المساحة تختفي أولاً كلمة «الدردشة» وسلسلة النقاط ونص الرسالة المثبتة.'],
    },
  },
  {
    version: '2026.12.20b',
    items: {
      it: ['Telefono e tablet: un titolo troppo lungo sotto il lettore si apre per intero toccandolo, o con la freccia accanto.'],
      fr: ['Téléphone et tablette : un titre trop long sous le lecteur s’affiche en entier en le touchant, ou avec la flèche à côté.'],
      en: ['Phone and tablet: a title too long for the space under the player opens in full when you tap it, or the arrow next to it.'],
      es: ['Teléfono y tableta: un título demasiado largo bajo el reproductor se muestra entero al tocarlo, o con la flecha de al lado.'],
      ru: ['Телефон и планшет: слишком длинное название под плеером открывается целиком по нажатию на него или на стрелку рядом.'],
      'zh-Hant': ['手機與平板：播放器下方太長的標題，點一下標題或旁邊的箭頭即可完整顯示。'],
      ar: ['الهاتف والجهاز اللوحي: يظهر العنوان الطويل أسفل المشغل كاملاً عند لمسه، أو بالسهم المجاور له.'],
    },
  },
  {
    version: '2026.12.20',
    items: {
      it: ['Modalità teatro e schermo intero: il titolo della diretta è ora accanto al nome del canale, in alto sull’immagine.'],
      fr: ['Mode théâtre et plein écran : le titre du direct est maintenant à côté du nom de la chaîne, en haut de l’image.'],
      en: ['Theatre mode and fullscreen: the stream title now sits next to the channel’s name at the top of the picture.'],
      es: ['Modo teatro y pantalla completa: el título del directo está ahora junto al nombre del canal, arriba de la imagen.'],
      ru: ['Режим кинотеатра и полный экран: название трансляции теперь рядом с именем канала вверху изображения.'],
      'zh-Hant': ['劇院模式與全螢幕：直播標題現在顯示在畫面上方的頻道名稱旁邊。'],
      ar: ['وضع المسرح وملء الشاشة: يظهر عنوان البث الآن بجانب اسم القناة أعلى الصورة.'],
    },
  },
  {
    version: '2026.12.19g',
    items: {
      it: ['Nuova pagina /apps: tutto quello che fa TwitchUnblock, un telefono da toccare per fare un giro nell’app, e come installarla su iPhone, iPad, Android, Apple TV, TV LG, Mac o nel browser. In Impostazioni → Informazioni.'],
      fr: ['Nouvelle page /apps : tout ce que fait TwitchUnblock, un téléphone à toucher pour faire le tour de l’app, et comment l’installer sur iPhone, iPad, Android, Apple TV, TV LG, Mac ou dans le navigateur. Dans Réglages → À propos.'],
      en: ['New /apps page: everything TwitchUnblock does, a phone you can tap to tour the app, and how to install it on iPhone, iPad, Android, Apple TV, LG TV, Mac or in the browser. In Settings → About.'],
      es: ['Nueva página /apps: todo lo que hace TwitchUnblock, un teléfono que puedes tocar para recorrer la app y cómo instalarla en iPhone, iPad, Android, Apple TV, TV LG, Mac o en el navegador. En Ajustes → Acerca de.'],
      ru: ['Новая страница /apps: всё, что умеет TwitchUnblock, телефон, на котором можно пройтись по приложению, и как установить его на iPhone, iPad, Android, Apple TV, LG TV, Mac или в браузере. В Настройки → О проекте.'],
      'zh-Hant': ['新的 /apps 頁面：TwitchUnblock 的所有功能、一支可以點擊逛 App 的手機，以及在 iPhone、iPad、Android、Apple TV、LG 電視、Mac 或瀏覽器上的安裝方式。在「設定 → 關於」中。'],
      ar: ['صفحة جديدة ‎/apps: كل ما يفعله TwitchUnblock، وهاتف تلمسه لتتجول في التطبيق، وطريقة تثبيته على iPhone وiPad وAndroid وApple TV وتلفاز LG وMac أو في المتصفح. في الإعدادات ← حول.'],
    },
  },
  {
    version: '2026.12.19d',
    items: {
      it: ['Pagina di un canale in diretta: un’anteprima senza audio della diretta al posto della miniatura, come su Twitch. Si disattiva in Impostazioni → Lettore.'],
      fr: ['Page d’une chaîne en direct : un aperçu muet du direct à la place de sa miniature, comme sur Twitch. Se coupe dans Réglages → Lecteur.'],
      en: ['Live channel page: a muted preview of the live instead of its thumbnail, like on Twitch. Turn it off in Settings → Player.'],
      es: ['Página de un canal en directo: una vista previa sin sonido del directo en lugar de su miniatura, como en Twitch. Se desactiva en Ajustes → Reproductor.'],
      ru: ['Страница канала в эфире: превью эфира без звука вместо миниатюры, как на Twitch. Отключается в Настройки → Плеер.'],
      'zh-Hant': ['直播中的頻道頁面：以靜音的直播預覽取代縮圖，和 Twitch 一樣。可在「設定 → 播放器」關閉。'],
      ar: ['صفحة قناة تبث مباشرة: معاينة مكتومة الصوت للبث بدل الصورة المصغّرة، كما في Twitch. يمكن إيقافها من الإعدادات ← المشغّل.'],
    },
  },
  {
    version: '2026.12.19c',
    items: {
      it: ['VOD: in alcuni paesi Twitch inserisce pubblicità nei VOD. Il sito ora le toglie, anche dai download.'],
      fr: ['VODs : dans certains pays, Twitch coud des pubs dans les VODs. Le site les retire maintenant, téléchargements compris.'],
      en: ['VODs: in some countries, Twitch stitches ads into VODs. The website now removes them, downloads included.'],
      es: ['VODs: en algunos países, Twitch inserta anuncios en los VODs. El sitio ahora los quita, también de las descargas.'],
      ru: ['VOD: в некоторых странах Twitch вставляет рекламу в VOD. Сайт теперь её убирает, в том числе из загрузок.'],
      'zh-Hant': ['VOD：在部分國家，Twitch 會在 VOD 中插入廣告。網站現在會移除它們，下載的檔案也一樣。'],
      ar: ['مقاطع VOD: في بعض الدول يُدرج Twitch إعلانات داخل مقاطع VOD. يزيلها الموقع الآن، بما في ذلك التنزيلات.'],
    },
  },
  {
    version: '2026.12.19b',
    items: {
      it: ['Impostazioni → Chat → Disattiva la chat: solo video. La chat e il pulsante per riaprirla spariscono, anche il tasto C non la riapre.', 'Clip che non si avviavano più («Format error»): Twitch ha cambiato l’indirizzo dei file, il sito usa quello nuovo.', 'Lettore: il sito usa ora la propria copia del motore video. Con alcune reti o browser nessuna diretta partiva più.', 'Dirette riservate ad alcuni paesi (diritti di trasmissione): il messaggio lo dice, invece di «nessuna fonte risponde».', 'Qualità superiori: durante una pausa pubblicitaria, il menu delle qualità ha una riga «Torna a 1440p» per tornare subito al flusso del tuo account.'],
      fr: ['Réglages → Chat → Couper le chat : vidéo seule. Le chat et le bouton pour le rouvrir disparaissent, et la touche C ne le rouvre plus.', 'Clips qui ne se lançaient plus (« Format error ») : Twitch a changé l’adresse de leurs fichiers, le site prend la nouvelle.', 'Lecteur : le site utilise maintenant sa propre copie du moteur vidéo. Sur certains réseaux ou navigateurs, plus aucun direct ne se lançait.', 'Directs réservés à certains pays (droits de diffusion) : le message le dit, au lieu de « aucune source ne répond ».', 'Qualités supérieures : pendant une pause pub, le menu des qualités a une ligne « Revenir en 1440p » pour retrouver tout de suite le flux de ton compte.'],
      en: ['Settings → Chat → Turn off chat: video only. The chat and the button to reopen it disappear, and the C key no longer brings it back.', 'Clips that wouldn’t start anymore (“Format error”): Twitch changed where their files live, and the website now uses the new address.', 'Player: the website now uses its own copy of the video engine. On some networks or browsers, no live would start at all.', 'Lives kept to some countries (broadcast rights): the message now says so, instead of “no source is answering”.', 'Higher qualities: during an ad break, the quality menu has a “Back to 1440p” line to get your account’s stream back right away.'],
      es: ['Ajustes → Chat → Desactivar el chat: solo vídeo. El chat y el botón para volver a abrirlo desaparecen, y la tecla C ya no lo vuelve a abrir.', 'Clips que ya no arrancaban («Format error»): Twitch cambió la dirección de sus archivos y el sitio usa la nueva.', 'Reproductor: el sitio usa ahora su propia copia del motor de vídeo. En algunas redes o navegadores no arrancaba ningún directo.', 'Directos reservados a algunos países (derechos de emisión): el mensaje lo dice, en vez de «ninguna fuente responde».', 'Calidades superiores: durante una pausa publicitaria, el menú de calidades tiene una línea «Volver a 1440p» para recuperar enseguida el flujo de tu cuenta.'],
      ru: ['Настройки → Чат → Отключить чат: только видео. Чат и кнопка, чтобы снова его открыть, исчезают, и клавиша C его больше не открывает.', 'Клипы, которые перестали запускаться («Format error»): Twitch сменил адрес их файлов, сайт берёт новый.', 'Плеер: сайт теперь использует собственную копию видеодвижка. В некоторых сетях и браузерах не запускалась ни одна трансляция.', 'Трансляции только для некоторых стран (права на показ): сообщение говорит об этом, а не «ни один источник не отвечает».', 'Высокое качество: во время рекламной паузы в меню качества есть строка «Вернуться к 1440p», чтобы сразу вернуть поток вашего аккаунта.'],
      'zh-Hant': ['設定 → 聊天室 → 關閉聊天室：只看影片。聊天室和重新開啟它的按鈕都會消失，按 C 鍵也不會再打開。', '短片無法播放（「Format error」）：Twitch 更換了短片檔案的網址，網站改用新的網址。', '播放器：網站現在使用自己的影片引擎副本。在某些網路或瀏覽器上，原本完全無法播放直播。', '僅限部分國家的直播（轉播權）：訊息會直接說明，不再顯示「沒有來源回應」。', '更高畫質：廣告時段中，畫質選單多了一行「切回 1440p」，可立即回到你帳號的串流。'],
      ar: ['الإعدادات ← الدردشة ← إيقاف الدردشة: الفيديو فقط. تختفي الدردشة وزر إعادة فتحها، ولا يعيد زر C فتحها بعد الآن.', 'المقاطع التي لم تعد تعمل («Format error»): غيّر Twitch عنوان ملفاتها، والموقع يستخدم العنوان الجديد.', 'المشغّل: يستخدم الموقع الآن نسخته الخاصة من محرك الفيديو. على بعض الشبكات أو المتصفحات لم يكن أي بث مباشر يعمل.', 'البث المباشر المقتصر على بعض الدول (حقوق البث): تقول الرسالة ذلك الآن بدلاً من «لا يوجد مصدر يستجيب».', 'الجودة الأعلى: أثناء فاصل إعلاني، تحتوي قائمة الجودة على سطر «العودة إلى 1440p» لاستعادة بث حسابك فوراً.'],
    },
  },
  {
    version: '2026.12.19',
    items: {
      it: ['Il sito è ora disponibile in arabo: scegli «العربية» in Impostazioni → Lingua. Per ora il testo resta impaginato da sinistra a destra.'],
      fr: ['Le site existe maintenant en arabe : choisis « العربية » dans Réglages → Langue. Pour l’instant, la mise en page reste de gauche à droite.'],
      en: ['The website is now available in Arabic: pick “العربية” in Settings → Language. For now, the layout stays left to right.'],
      es: ['El sitio ya está disponible en árabe: elige «العربية» en Ajustes → Idioma. Por ahora, el diseño sigue de izquierda a derecha.'],
      ru: ['Сайт теперь доступен на арабском: выберите «العربية» в Настройки → Язык. Пока что макет остаётся слева направо.'],
      'zh-Hant': ['網站現已提供阿拉伯文：在「設定 → 語言」中選擇「العربية」。目前版面仍維持由左至右。'],
      ar: ['أصبح الموقع متاحاً الآن باللغة العربية: اختر «العربية» من الإعدادات ثم اللغة. يبقى اتجاه الصفحة من اليسار إلى اليمين في الوقت الحالي.'],
    },
  },
  {
    version: '2026.12.17',
    items: {
      it: ['Colonna dei canali seguiti: la freccia in alto la riduce alle foto profilo. Passa il mouse su una foto per vedere nome, titolo, categoria e spettatori.', 'Pubblicità: il sito continua a cercare un flusso senza pubblicità finché dura la pausa. La schermata pubblicitaria non resta più bloccata quando il conto alla rovescia arriva a zero.', 'Audio di una diretta distorto finché non si cambiava la qualità: il lettore se ne accorge e lo corregge da solo.'],
      fr: ['Colonne des chaînes suivies : la flèche en haut la réduit aux photos de profil. Passe la souris sur une photo pour voir le nom, le titre, la catégorie et les spectateurs.', 'Pubs : le site continue de chercher un flux sans pub tant que la pause dure. L’écran de pub ne reste plus bloqué quand le compte à rebours arrive à zéro.', 'Son d’un direct déformé jusqu’au changement de qualité : le lecteur s’en aperçoit et le corrige tout seul.'],
      en: ['Followed channels column: the arrow at the top shrinks it to profile pictures. Hover a picture to see the name, title, category and viewers.', 'Ads: the website keeps looking for an ad-free stream for as long as the break lasts. The ad screen no longer stays stuck once the countdown reaches zero.', 'Live sound distorted until you changed the quality: the player now notices and fixes it by itself.'],
      es: ['Columna de canales seguidos: la flecha de arriba la reduce a las fotos de perfil. Pasa el ratón por una foto para ver el nombre, el título, la categoría y los espectadores.', 'Anuncios: el sitio sigue buscando un flujo sin anuncios mientras dura la pausa. La pantalla de anuncios ya no se queda bloqueada cuando la cuenta atrás llega a cero.', 'Sonido de un directo distorsionado hasta cambiar la calidad: el reproductor lo detecta y lo corrige solo.'],
      ru: ['Колонка отслеживаемых каналов: стрелка вверху сворачивает её до фото профилей. Наведите курсор на фото, чтобы увидеть имя, название, категорию и число зрителей.', 'Реклама: сайт продолжает искать поток без рекламы, пока длится пауза. Рекламный экран больше не зависает, когда отсчёт доходит до нуля.', 'Искажённый звук трансляции, который исправлялся только сменой качества: плеер теперь замечает это и исправляет сам.'],
      'zh-Hant': ['追隨頻道側欄：點擊上方箭頭可縮小為頭像。將滑鼠移到頭像上，即可看到名稱、標題、分類與觀眾數。', '廣告：只要廣告時段還沒結束，網站就會持續尋找沒有廣告的串流。倒數歸零後，廣告畫面不會再卡住。', '直播聲音失真、要切換畫質才會恢復：播放器現在會自動偵測並修正。'],
    },
  },
  {
    version: '2026.12.16b',
    items: {
      it: ['Download di un VOD: puoi fermarlo e conservare il video già ricevuto. Se la connessione cade, lo riprendi da dove era o conservi quella parte, invece di perdere tutto.'],
      fr: ['Téléchargement d’une VOD : tu peux l’arrêter et garder la vidéo déjà reçue. Si la connexion tombe, tu le reprends là où il en était, ou tu gardes cette partie, au lieu de tout perdre.'],
      en: ['VOD downloads: you can stop one and keep the video already received. If your connection drops, resume it where it was or keep that part, instead of losing everything.'],
      es: ['Descarga de un VOD: puedes detenerla y conservar el vídeo ya recibido. Si se cae la conexión, la reanudas donde estaba o conservas esa parte, en vez de perderlo todo.'],
      ru: ['Загрузка VOD: её можно остановить и сохранить уже полученное видео. Если соединение прервётся, продолжите с того же места или сохраните эту часть, вместо того чтобы потерять всё.'],
      'zh-Hant': ['下載 VOD：可以停止並保留已收到的影片。連線中斷時，可從中斷處繼續，或保留這一段，不會全部遺失。'],
    },
  },
  {
    version: '2026.12.16',
    items: {
      it: ['Modalità teatro: la barra in alto si nasconde insieme ai comandi e il video occupa tutta l’altezza. Torna appena muovi il mouse. Per tenerla sempre visibile: Impostazioni → Lettore.', 'VOD non elencati: riprendono da dove eri rimasto, e la miniatura mostra l’avanzamento.', 'Lettore ridotto in modalità teatro: il video è di nuovo visibile, prima restava solo il titolo.'],
      fr: ['Mode théâtre : la barre du haut se cache avec les commandes, et la vidéo prend toute la hauteur. Elle revient dès que tu bouges la souris. Pour la garder affichée : Réglages → Lecteur.', 'VODs non listées : elles reprennent là où tu t’étais arrêté, et leur vignette montre l’avancement.', 'Mini-lecteur en mode théâtre : la vidéo s’affiche de nouveau, il ne restait que le titre.'],
      en: ['Theatre mode: the top bar hides with the controls, and the video takes the full height. It comes back as soon as you move the mouse. To keep it on screen: Settings → Player.', 'Unlisted VODs: they resume where you stopped, and their thumbnail shows your progress.', 'Mini player in theatre mode: the video shows again, only the title was left.'],
      es: ['Modo teatro: la barra superior se oculta con los controles y el vídeo ocupa toda la altura. Vuelve en cuanto mueves el ratón. Para dejarla siempre visible: Ajustes → Reproductor.', 'VODs no listados: continúan donde lo dejaste, y su miniatura muestra el progreso.', 'Minirreproductor en modo teatro: el vídeo vuelve a verse, antes solo quedaba el título.'],
      ru: ['Режим кинотеатра: верхняя панель скрывается вместе с элементами управления, и видео занимает всю высоту. Она возвращается, как только вы двигаете мышью. Чтобы она оставалась на экране: Настройки → Плеер.', 'VOD вне списка продолжаются с того места, где вы остановились, а на миниатюре виден прогресс.', 'Мини-плеер в режиме кинотеатра: видео снова отображается, раньше оставалось только название.'],
      'zh-Hant': ['劇院模式：頂端列會與控制項一起隱藏，影片佔滿整個高度。移動滑鼠就會再次出現。若要一直顯示：設定 → 播放器。', '未公開的 VOD：會從你上次停下的位置繼續播放，縮圖也會顯示進度。', '劇院模式下的迷你播放器：影片恢復顯示，之前只剩標題。'],
    },
  },
  {
    version: '2026.12.15',
    items: {
      it: ['Nome di dominio: il sito ora è anche su twitchunblock.tech, e l’indirizzo attuale continua a funzionare. Per passare dall’uno all’altro con i canali che segui, le impostazioni, la cronologia e l’accesso a Twitch: Impostazioni → Copia e statistiche → Altro indirizzo del sito.', 'La fonte Bulgaria diventa Moldavia: il suo relay ha cambiato server (ora a Chisinau, dove Twitch lo colloca correttamente) e passa da bg.twitchunblock.tech. Se un filtro DNS lo blocca, consenti questo nome.'],
      fr: ['Nom de domaine : le site est maintenant aussi sur twitchunblock.tech, et l’adresse actuelle continue de marcher. Pour passer de l’une à l’autre avec tes chaînes suivies, tes réglages, ton historique et ta connexion Twitch : Réglages → Sauvegarde et statistiques → Autre adresse du site.', 'La source Bulgarie devient Moldavie : son relais a changé de serveur (maintenant à Chisinau, où Twitch le situe bien) et passe par bg.twitchunblock.tech. Si un filtre DNS le bloque, autorise ce nom.'],
      en: ['Domain name: the website is now also at twitchunblock.tech, and the current address keeps working. To go from one to the other with your followed channels, settings, history and Twitch login: Settings → Backup and stats → Other website address.', 'The Bulgaria source is now Moldova: its relay moved to a new server (now in Chisinau, where Twitch places it correctly) and goes through bg.twitchunblock.tech. If a DNS filter blocks it, allow that name.'],
      es: ['Nombre de dominio: el sitio ahora también está en twitchunblock.tech, y la dirección actual sigue funcionando. Para pasar de una a otra con tus canales seguidos, ajustes, historial e inicio de sesión de Twitch: Ajustes → Copia y estadísticas → Otra dirección del sitio.', 'La fuente Bulgaria pasa a ser Moldavia: su relé cambió de servidor (ahora en Chisináu, donde Twitch lo sitúa bien) y pasa por bg.twitchunblock.tech. Si un filtro DNS lo bloquea, permite ese nombre.'],
      ru: ['Доменное имя: сайт теперь также доступен на twitchunblock.tech, а текущий адрес продолжает работать. Чтобы перейти с одного на другой вместе с отслеживаемыми каналами, настройками, историей и входом в Twitch: Настройки → Резервная копия и статистика → Другой адрес сайта.', 'Источник «Болгария» теперь называется «Молдова»: его ретранслятор переехал на новый сервер (теперь в Кишинёве, где Twitch определяет его правильно) и работает через bg.twitchunblock.tech. Если его блокирует DNS-фильтр, разрешите этот адрес.'],
      'zh-Hant': ['網域名稱：網站現在也在 twitchunblock.tech，目前的網址仍可使用。要帶著追隨的頻道、設定、紀錄與 Twitch 登入從一個網址換到另一個：設定 → 備份與統計 → 網站的另一個網址。', '保加利亞來源改名為摩爾多瓦：它的中繼伺服器搬到了新主機（現在位於基希訥烏，Twitch 能正確判斷其位置），並透過 bg.twitchunblock.tech 連線。若被 DNS 過濾器封鎖，請允許這個網址。'],
    },
  },
  {
    version: '2026.12.12c',
    items: {
      it: ['Pause pubblicitarie: il lettore prova prima l’altra sorgente (Twitch ufficiale o la Bulgaria) nella tua qualità, e passa al flusso in 360p solo se ha anche lei una pubblicità. L’impostazione ora si chiama «Durante le pubblicità: altra sorgente o 360p».', 'Il pulsante Segui non appare più sul tuo canale: Twitch non permette a un account di seguire sé stesso.'],
      fr: ['Pauses pub : le lecteur essaie d’abord l’autre source (Twitch officiel ou la Bulgarie) dans ta qualité, et ne passe au flux en 360p que si elle a aussi une pub. Le réglage s’appelle maintenant « Pendant les pubs : autre source ou 360p ».', 'Plus de bouton Suivre sur ta propre chaîne : Twitch ne laisse pas un compte se suivre lui-même.'],
      en: ['Ad breaks: the player first tries your other source (official Twitch or Bulgaria) in your quality, and only falls back to the 360p stream if that one has an ad too. The setting is now called “During ad breaks: another source or 360p”.', 'No more Follow button on your own channel: Twitch doesn’t let an account follow itself.'],
      es: ['Pausas publicitarias: el reproductor prueba primero la otra fuente (Twitch oficial o Bulgaria) en tu calidad, y solo pasa al flujo en 360p si también tiene un anuncio. El ajuste ahora se llama «Durante los anuncios: otra fuente o 360p».', 'Ya no hay botón Seguir en tu propio canal: Twitch no deja que una cuenta se siga a sí misma.'],
      ru: ['Рекламные паузы: плеер сначала пробует другой источник (официальный Twitch или Болгарию) в вашем качестве и переходит на поток 360p, только если реклама есть и там. Настройка теперь называется «Во время рекламы: другой источник или 360p».', 'На вашем собственном канале больше нет кнопки «Отслеживать»: Twitch не позволяет аккаунту отслеживать самого себя.'],
      'zh-Hant': ['廣告時段：播放器會先以你的畫質嘗試另一個來源（官方 Twitch 或保加利亞），只有在它也有廣告時才改用 360p 串流。此設定現在名為「廣告時段：改用其他來源或 360p」。', '你自己的頻道不再顯示「追隨」按鈕：Twitch 不允許帳號追隨自己。'],
    },
  },
  {
    version: '2026.12.12b',
    items: {
      it: ['Notifiche in Brave: Brave le blocca per impostazione predefinita. Se non si attivano, il sito ora indica quale impostazione di Brave attivare, invece di «Impossibile attivare le notifiche».'],
      fr: ['Notifications dans Brave : Brave les bloque par défaut. Si elles ne s’activent pas, le site dit maintenant quel réglage de Brave activer, au lieu de « Impossible d’activer les notifications ».'],
      en: ['Notifications in Brave: Brave blocks them by default. If they won’t turn on, the site now says which Brave setting to turn on, instead of “Couldn’t turn notifications on”.'],
      es: ['Notificaciones en Brave: Brave las bloquea por defecto. Si no se activan, el sitio ahora indica qué ajuste de Brave activar, en lugar de «No se pudieron activar las notificaciones».'],
      ru: ['Уведомления в Brave: Brave по умолчанию их блокирует. Если они не включаются, сайт теперь подсказывает, какую настройку Brave включить, вместо «Не удалось включить уведомления».'],
      'zh-Hant': ['Brave 中的通知：Brave 預設會封鎖通知。若無法開啟，網站現在會告訴你要開啟哪個 Brave 設定，而不是「無法開啟通知」。'],
    },
  },
  {
    version: '2026.12.12',
    items: {
      it: ['Top delle dirette: filtra per tag, come in una categoria. Il campo «Tag» accanto alla lingua mostra solo le dirette che hanno tutti i tag scelti, anche con «Carica altro».', 'Dirette limitate ad alcuni Paesi (come il football di Prime Video): il messaggio lo dice chiaramente invece di «nessuna sorgente risponde», con un pulsante «Aprire su Twitch» se il tuo Paese è tra quelli autorizzati.'],
      fr: ['Top des lives : filtre par tag, comme dans une catégorie. Le champ « Tag » à côté de la langue ne garde que les lives qui portent tous les tags choisis, aussi avec « Charger plus ».', 'Lives réservés à certains pays (comme le football de Prime Video) : le message le dit clairement au lieu de « aucune source ne répond », avec un bouton « Ouvrir sur Twitch » si ton pays en fait partie.'],
      en: ['Top streams: filter by tag, like in a category. The “Tag” field next to the language keeps only the streams that carry every tag you pick, also with “Load more”.', 'Lives kept to some countries (like Prime Video’s football): the message now says so instead of “no source is answering”, with an “Open on Twitch” button in case your country is allowed.'],
      es: ['Top de directos: filtra por etiqueta, como en una categoría. El campo «Etiqueta» junto al idioma solo deja los directos que llevan todas las etiquetas elegidas, también con «Cargar más».', 'Directos limitados a algunos países (como el fútbol americano de Prime Video): el mensaje lo dice claramente en lugar de «ninguna fuente responde», con un botón «Abrir en Twitch» por si tu país está permitido.'],
      ru: ['Топ трансляций: фильтр по тегам, как в категории. Поле «Тег» рядом с языком оставляет только трансляции со всеми выбранными тегами, в том числе после «Загрузить ещё».', 'Трансляции, доступные только в некоторых странах (например, футбол Prime Video): сообщение теперь говорит об этом прямо, а не «ни один источник не отвечает», и есть кнопка «Открыть на Twitch», если ваша страна в их числе.'],
      'zh-Hant': ['熱門直播：可依標籤篩選，就像在分類中一樣。語言旁的「標籤」欄位只保留帶有所有選定標籤的直播，「載入更多」時也一樣。', '僅限部分國家的直播（例如 Prime Video 的美式足球）：訊息會直接說明，而不是「沒有來源回應」，並提供「在 Twitch 開啟」按鈕，以防你的國家在允許之列。'],
    },
  },
  {
    version: '2026.12.11',
    items: {
      it: ['Pause pubblicitarie: la diretta continua in 360p. Quando Twitch inserisce una pausa pubblicitaria, il lettore passa al flusso di anteprima di Twitch, quasi sempre senza pubblicità, poi torna alla tua qualità alla fine (Impostazioni → Lettore, attivo di default).'],
      fr: ['Pauses pub : le direct continue en 360p. Quand Twitch met une pause pub, le lecteur passe sur le flux d’aperçu de Twitch, presque toujours sans pub, puis revient dans ta qualité à la fin (Réglages → Lecteur, activé par défaut).'],
      en: ['Ad breaks: the live keeps going in 360p. When Twitch puts an ad break into the live, the player switches to Twitch’s preview stream, which almost never has ads, then comes back to your quality when it’s over (Settings → Player, on by default).'],
      es: ['Pausas publicitarias: el directo sigue en 360p. Cuando Twitch mete una pausa publicitaria, el reproductor pasa al flujo de vista previa de Twitch, casi siempre sin anuncios, y vuelve a tu calidad al terminar (Ajustes → Reproductor, activado por defecto).'],
      ru: ['Рекламные паузы: трансляция продолжается в 360p. Когда Twitch вставляет рекламную паузу, плеер переключается на поток предпросмотра Twitch, почти всегда без рекламы, а после паузы возвращается к вашему качеству (Настройки → Плеер, включено по умолчанию).'],
      'zh-Hant': ['廣告時段：直播以 360p 繼續播放。當 Twitch 插入廣告時段時，播放器會切換到 Twitch 的預覽串流（幾乎沒有廣告），結束後再回到你的畫質（設定 → 播放器，預設開啟）。'],
    },
  },
  {
    version: '2026.12.08e',
    items: {
      it: ['Colonna dei canali seguiti: fissa un canale direttamente dalla colonna a sinistra. La puntina appare al passaggio del mouse, al posto degli spettatori, e i canali fissati hanno una piccola puntina sulla foto.'],
      fr: ['Colonne des chaînes suivies : épingle une chaîne directement depuis la colonne de gauche. L’épingle apparaît au survol, à la place des spectateurs, et les chaînes épinglées gardent un petit repère sur leur photo.'],
      en: ['Followed channels column: pin a channel right from the left column. The pin shows on hover, in place of the viewers, and pinned channels keep a small pin on their picture.'],
      es: ['Columna de canales seguidos: fija un canal directamente desde la columna de la izquierda. La chincheta aparece al pasar el ratón, en lugar de los espectadores, y los canales fijados conservan una pequeña chincheta en su foto.'],
      ru: ['Колонка отслеживаемых каналов: закрепляйте канал прямо в левой колонке. Булавка появляется при наведении вместо числа зрителей, а у закреплённых каналов на аватаре остаётся маленькая булавка.'],
      'zh-Hant': ['追隨中的頻道側欄：直接在左側欄釘選頻道。滑鼠移上去時，圖釘會出現在觀眾數的位置，已釘選的頻道頭像上會保留一個小圖釘。'],
    },
  },
  {
    version: '2026.12.08d',
    items: {
      it: ['Riepilogo Twitch: quando esce quello nuovo, a dicembre, una scheda nella home te lo dice, e «Vedi il mio riepilogo» lo apre (con l’estensione 0.7.0).'],
      fr: ['Rétrospective Twitch : quand la nouvelle sort, en décembre, une carte de l’accueil te le dit, et « Voir ma rétrospective » l’ouvre (avec l’extension 0.7.0).'],
      en: ['Twitch Recap: when your new recap comes out each December, a card on Home tells you, and “See my recap” opens it (with extension 0.7.0).'],
      es: ['Resumen de Twitch: cuando sale el nuevo, en diciembre, una tarjeta en el inicio te lo dice, y «Ver mi resumen» lo abre (con la extensión 0.7.0).'],
      ru: ['Итоги года Twitch: когда выходят новые, в декабре, карточка на главной сообщает об этом, а «Посмотреть итоги» открывает их (с расширением 0.7.0).'],
      'zh-Hant': ['Twitch 年度回顧：每年十二月新的回顧推出時，首頁會有一張卡片通知你，點「查看我的回顧」即可打開（需要擴充功能 0.7.0）。'],
    },
  },
  {
    version: '2026.12.08c',
    items: {
      it: ['Riepilogo Twitch (Impostazioni → TwitchUnblock Connect, con l’estensione 0.7.0): il tuo anno su Twitch — ore guardate, i canali che hai guardato di più con le loro ore, categorie, emote, messaggi, abbonamenti regalati — e quello da streamer se fai live. Anche gli anni precedenti, e il nuovo arriva da solo ogni dicembre.'],
      fr: ['Rétrospective Twitch (Réglages → TwitchUnblock Connect, avec l’extension 0.7.0) : ton année sur Twitch — heures regardées, tes chaînes les plus regardées avec leurs heures, catégories, emotes, messages, subs offerts — et celle de streamer si tu streames. Les années d’avant aussi, et la nouvelle arrive toute seule chaque décembre.'],
      en: ['Twitch Recap (Settings → TwitchUnblock Connect, with extension 0.7.0): your year on Twitch — hours watched, your most watched channels with their hours, categories, emotes, chat messages, gifted subs — and your streamer recap if you stream. Past years too, and the new one shows up on its own each December.'],
      es: ['Resumen de Twitch (Ajustes → TwitchUnblock Connect, con la extensión 0.7.0): tu año en Twitch — horas vistas, tus canales más vistos con sus horas, categorías, emotes, mensajes, suscripciones regaladas — y tu resumen de streamer si haces directos. También los años anteriores, y el nuevo llega solo cada diciembre.'],
      ru: ['Итоги года Twitch (Настройки → TwitchUnblock Connect, с расширением 0.7.0): ваш год на Twitch — часы просмотра, самые просматриваемые каналы с их часами, категории, смайлы, сообщения, подаренные подписки — и итоги стримера, если вы ведёте трансляции. Прошлые годы тоже, а новый появляется сам каждый декабрь.'],
      'zh-Hant': ['Twitch 年度回顧（設定 → TwitchUnblock Connect，需要擴充功能 0.7.0）：你在 Twitch 的這一年——觀看時數、最常看的頻道與各自的時數、分類、表情符號、聊天訊息、贈送的訂閱——如果你有直播，還有實況主回顧。也能看往年的回顧，每年十二月新的一年會自動出現。'],
    },
  },
  {
    version: '2026.12.08b',
    items: {
      it: ['Le mie segnalazioni: nuovo stato «In fase di test»: la correzione o la novità è già nella versione di test, non ancora in quella normale. «In corso» vuol dire sempre che ci sto lavorando.'],
      fr: ['Mes signalements : nouvel état « En test » : le correctif ou la nouveauté est déjà dans la version de test, pas encore dans la version normale. « En cours » veut toujours dire que j’y travaille.'],
      en: ['My reports: new “In test build” status: the fix or feature is already in the test version, not yet in the regular one. “In progress” still means I’m working on it.'],
      es: ['Mis reportes: nuevo estado «En pruebas»: la corrección o la novedad ya está en la versión de prueba, todavía no en la normal. «En curso» sigue queriendo decir que estoy trabajando en ello.'],
      ru: ['Мои обращения: новый статус «В тестовой версии»: исправление или новая функция уже есть в тестовой версии, но ещё не в обычной. «В работе» по-прежнему значит, что я над этим работаю.'],
      'zh-Hant': ['我的回報：新增「已在測試版」狀態：修正或新功能已在測試版中，尚未進入正式版。「處理中」仍表示我正在處理。'],
    },
  },
  {
    version: '2026.12.08',
    items: {
      it: [
        'Chat: un pulsante «In chat» nell’intestazione mostra chi c’è, come la scheda Community di Twitch (canale, moderatori, VIP, altri), con una ricerca. Twitch dà l’elenco completo solo ai moderatori: per gli altri, sono le persone che hanno scritto da quando la chat è aperta.',
        'Strumenti di moderazione per i moderatori connessi: nella scheda di una persona, eliminare il suo messaggio, darle un timeout (da 1 min a 1 giorno), bannarla o sbannarla. L’autorizzazione in più viene chiesta a Twitch solo quando li attivi.',
      ],
      fr: [
        'Chat : un bouton « Dans le chat » dans l’en-tête montre qui est là, comme l’onglet Communauté de Twitch (chaîne, modérateurs, VIP, autres), avec une recherche. Twitch ne donne la liste complète qu’aux modérateurs : pour les autres, ce sont les personnes qui ont écrit depuis l’ouverture du chat.',
        'Outils de modération pour les modérateurs connectés : dans la fiche d’une personne, retirer son message, l’exclure (de 1 min à 1 jour), la bannir ou la débannir. L’autorisation de plus n’est demandée à Twitch qu’au moment où tu les actives.',
      ],
      en: [
        'Chat: an “In chat” button in the header shows who’s there, like Twitch’s Community tab (broadcaster, moderators, VIPs, others), with a search. Twitch only gives the full list to moderators: for everyone else, it lists the people who chatted since the chat opened.',
        'Moderation tools for logged-in moderators: on someone’s card, delete their message, time them out (1 min to 1 day), ban or unban them. The extra permission is only asked from Twitch when you enable them.',
      ],
      es: [
        'Chat: un botón «En el chat» en la cabecera muestra quién está, como la pestaña Comunidad de Twitch (canal, moderadores, VIP, otros), con búsqueda. Twitch solo da la lista completa a los moderadores: para los demás, son las personas que escribieron desde que se abrió el chat.',
        'Herramientas de moderación para los moderadores conectados: en la ficha de una persona, borrar su mensaje, expulsarla un tiempo (de 1 min a 1 día), banearla o desbanearla. El permiso adicional solo se pide a Twitch cuando las activas.',
      ],
      ru: [
        'Чат: кнопка «В чате» в заголовке показывает, кто там, как вкладка «Сообщество» на Twitch (стример, модераторы, VIP, остальные), с поиском. Полный список Twitch даёт только модераторам: остальные видят тех, кто писал с момента открытия чата.',
        'Инструменты модерации для вошедших модераторов: в карточке пользователя — удалить его сообщение, дать тайм-аут (от 1 мин до 1 дня), забанить или разбанить. Дополнительное разрешение Twitch запрашивается, только когда вы их включаете.',
      ],
      'zh-Hant': [
        '聊天室：標題列的「聊天室成員」按鈕會列出在場的人，就像 Twitch 的社群分頁（實況主、管理員、VIP、其他人），並可搜尋。Twitch 只把完整名單提供給管理員：其他人看到的是聊天室開啟後發過言的人。',
        '給已登入管理員的管理工具：在某人的資訊卡上可以刪除訊息、暫時禁言（1 分鐘到 1 天）、封禁或解除封禁。只有在你啟用時才會向 Twitch 要求額外授權。',
      ],
    },
  },
  {
    version: '2026.12.07',
    items: {
      it: [
        'Ricerca durante la visione: un campo nella barra del lettore (la lente su schermi piccoli). Un canale in diretta si apre al posto del video; altrimenti si apre la sua pagina e il video continua nel mini lettore.',
        'Categorie: filtro per tag accanto alla lingua, come su Twitch. Uno o più tag separati da uno spazio; il campo suggerisce i tag delle dirette mostrate.',
        'Canali seguiti: Impostazioni → Generale → «Ordine dei canali seguiti» propone «I più guardati», prima i canali che guardi di più su questo dispositivo (il tempo recente conta di più).',
        'Impostazioni → Chat → «Nascondi la chat a schermo intero»: la chat si nasconde quando passi a schermo intero e torna quando esci, senza premere C ogni volta.',
      ],
      fr: [
        'Recherche pendant la lecture : un champ dans la barre du lecteur (la loupe sur petit écran). Une chaîne en direct s’ouvre à la place de la vidéo ; sinon sa page, la vidéo continuant dans le mini-lecteur.',
        'Catégories : filtre par tag à côté de la langue, comme sur Twitch. Un ou plusieurs tags séparés par un espace ; le champ propose les tags des lives affichés.',
        'Chaînes suivies : Réglages → Général → « Ordre des chaînes suivies » propose « Les plus regardées », celles que tu regardes le plus sur cet appareil d’abord (le temps récent compte plus).',
        'Réglages → Chat → « Masquer le chat en plein écran » : le chat se cache en entrant en plein écran et revient à la sortie, sans appuyer sur C à chaque fois.',
      ],
      en: [
        'Search while watching: a field in the player’s bar (the magnifier on a small screen). A live channel opens in place of the video; otherwise its page opens, the video carrying on in the mini player.',
        'Categories: filter by tag next to the language, like on Twitch. One tag or several separated by a space; the field suggests the tags of the lives shown.',
        'Followed channels: Settings → General → “Followed channels order” offers “Most watched”, the channels you watch most on this device first (recent time counts more).',
        'Settings → Chat → “Hide the chat in fullscreen”: the chat hides when you go fullscreen and comes back when you leave, without pressing C every time.',
      ],
      es: [
        'Búsqueda durante la reproducción: un campo en la barra del reproductor (la lupa en pantallas pequeñas). Un canal en directo se abre en lugar del vídeo; si no, se abre su página y el vídeo sigue en el minirreproductor.',
        'Categorías: filtro por etiqueta junto al idioma, como en Twitch. Una o varias etiquetas separadas por un espacio; el campo sugiere las etiquetas de los directos mostrados.',
        'Canales seguidos: Ajustes → General → «Orden de los canales seguidos» ofrece «Los más vistos», primero los canales que más ves en este dispositivo (el tiempo reciente cuenta más).',
        'Ajustes → Chat → «Ocultar el chat en pantalla completa»: el chat se oculta al entrar en pantalla completa y vuelve al salir, sin pulsar C cada vez.',
      ],
      ru: [
        'Поиск во время просмотра: поле в панели плеера (на маленьком экране — значок лупы). Канал в эфире открывается вместо текущего видео; иначе открывается его страница, а видео продолжается в мини-плеере.',
        'Категории: фильтр по тегу рядом с языком, как на Twitch. Один или несколько тегов через пробел; поле предлагает теги показанных трансляций.',
        'Отслеживаемые каналы: Настройки → Основные → «Порядок отслеживаемых каналов» предлагает «Самые просматриваемые» — сначала каналы, которые вы чаще всего смотрите на этом устройстве (недавнее время весит больше).',
        'Настройки → Чат → «Скрывать чат в полноэкранном режиме»: чат скрывается при переходе в полноэкранный режим и возвращается при выходе, без нажатия C каждый раз.',
      ],
    },
  },
  {
    version: '2026.12.05d',
    items: {
      it: [
        'Chat di un canale offline: quando il canale va in diretta, la live parte da sola (controllo ogni 30 secondi), senza chiudere la chat né perdere i messaggi. Se il lettore era ridotto, resta ridotto. Anche «Aggiorna» ora mantiene la chat.',
      ],
      fr: [
        'Chat d’une chaîne hors ligne : quand elle passe en direct, le live se lance tout seul (vérifié toutes les 30 secondes), sans couper le chat ni perdre ses messages. Si le lecteur était réduit, il le reste. « Actualiser » garde aussi le chat maintenant.',
      ],
      en: [
        'Chat of an offline channel: when the channel goes live, the live starts by itself (checked every 30 seconds), without closing the chat or losing its messages. If the player was minimized, it stays minimized. “Refresh” now keeps the chat too.',
      ],
      es: [
        'Chat de un canal desconectado: cuando empieza el directo, se inicia solo (se comprueba cada 30 segundos), sin cerrar el chat ni perder sus mensajes. Si el reproductor estaba reducido, sigue reducido. «Actualizar» ahora también mantiene el chat.',
      ],
      ru: [
        'Чат канала не в эфире: когда канал начинает трансляцию, она запускается сама (проверка каждые 30 секунд), без закрытия чата и без потери сообщений. Если плеер был свёрнут, он таким и остаётся. Кнопка «Обновить» теперь тоже сохраняет чат.',
      ],
    },
  },
  {
    version: '2026.12.05c',
    items: {
      it: [
        'Colonna dei canali seguiti: su uno schermo largo (1200 px o più), i canali che segui in diretta compaiono in una colonna a sinistra, come su Twitch — immagine, nome, categoria e spettatori —, nella Home e durante una live. Il pulsante in cima la chiude, quello in alto a sinistra la riapre (scelta tenuta su questo dispositivo).',
        'Ko-fi: se vuoi sostenermi, il mio Ko-fi è ora accanto a Discord in alto, in Impostazioni → Informazioni e in fondo alla colonna dei canali seguiti.',
      ],
      fr: [
        'Colonne des chaînes suivies : sur un grand écran (1200 px ou plus), les chaînes que tu suis en direct s’affichent dans une colonne à gauche, comme sur Twitch — image, nom, catégorie et spectateurs —, sur l’accueil et pendant un live. Le bouton en haut de la colonne la ferme, celui en haut à gauche la rouvre (choix gardé sur cet appareil).',
        'Ko-fi : si tu veux me soutenir, mon Ko-fi est maintenant à côté de Discord en haut, dans Réglages → À propos et en bas de la colonne des suivies.',
      ],
      en: [
        'Followed channels column: on a wide screen (1200 px or more), the channels you follow that are live show in a column on the left, like on Twitch — picture, name, category and viewers — on Home and while watching a live. The button at the top of the column closes it, the one at the top left brings it back (kept on this device).',
        'Ko-fi: if you want to support me, my Ko-fi is now next to Discord at the top, in Settings → About and at the bottom of the followed channels column.',
      ],
      es: [
        'Columna de canales seguidos: en una pantalla ancha (1200 px o más), los canales que sigues en directo aparecen en una columna a la izquierda, como en Twitch — imagen, nombre, categoría y espectadores —, en Inicio y durante un directo. El botón de arriba de la columna la cierra, el de arriba a la izquierda la vuelve a abrir (elección guardada en este dispositivo).',
        'Ko-fi: si quieres apoyarme, mi Ko-fi está ahora junto a Discord arriba, en Ajustes → Acerca de y al final de la columna de canales seguidos.',
      ],
      ru: [
        'Колонка отслеживаемых каналов: на широком экране (от 1200 px) каналы, которые ты отслеживаешь и которые сейчас в эфире, показываются в колонке слева, как на Twitch, — аватар, название, категория и зрители — на главной и во время просмотра трансляции. Кнопка вверху колонки закрывает её, кнопка в левом верхнем углу открывает снова (выбор сохраняется на этом устройстве).',
        'Ko-fi: если хочешь меня поддержать, мой Ko-fi теперь рядом с Discord вверху, в «Настройки → О проекте» и внизу колонки отслеживаемых каналов.',
      ],
    },
  },
  {
    version: '2026.12.05b',
    items: {
      it: [
        'Schermo nero e pagina bloccata da chiudere (soprattutto con il sito aggiunto alla schermata Home): all’apertura successiva viene annotato nel registro degli errori, con ciò che era in riproduzione. Se ti capita, una segnalazione dal sito mi dirà dove si blocca.',
      ],
      fr: [
        'Écran noir et page figée qu’il faut fermer (surtout avec le site ajouté à l’écran d’accueil) : l’ouverture suivante le note dans le journal des erreurs, avec ce qui se lisait. Si ça t’arrive, un signalement depuis le site me dira où ça coince.',
      ],
      en: [
        'Black screen and frozen page you have to close (mostly with the site added to the home screen): the next launch notes it in the error log, with what was playing. If it happens to you, a bug report from the site will tell me where it gets stuck.',
      ],
      es: [
        'Pantalla negra y página congelada que hay que cerrar (sobre todo con el sitio añadido a la pantalla de inicio): la siguiente apertura lo anota en el registro de errores, con lo que se estaba reproduciendo. Si te pasa, un reporte desde el sitio me dirá dónde se atasca.',
      ],
      ru: [
        'Чёрный экран и зависшая страница, которую приходится закрывать (чаще всего, когда сайт добавлен на экран «Домой»): при следующем запуске это записывается в журнал ошибок вместе с тем, что воспроизводилось. Если такое случится, отчёт об ошибке с сайта покажет мне, где именно всё застревает.',
      ],
    },
  },
  {
    version: '2026.12.05a',
    items: {
      it: [
        'Risparmio dati in background: nuova impostazione «Solo audio invece della qualità più bassa». Con la scheda nascosta viene caricato solo l’audio, molto migliore di quello della qualità più bassa e con ancora meno dati; l’immagine torna appena rientri.',
        'Chat di un canale offline: un pulsante «Chat» sulla sua pagina apre la sua chat, che Twitch tiene aperta tra una diretta e l’altra (come nelle app).',
        'Sfondo alternato delle righe della chat (Impostazioni → Chat, disattivato di serie): una riga su due su uno sfondo colorato, grigio o a colori, per seguire la chat più facilmente. Sincronizzato con le app.',
      ],
      fr: [
        'Économiser les données en arrière-plan : nouveau réglage « Son seul plutôt que la plus basse qualité ». Onglet caché, seul le son est chargé, bien meilleur que celui de la plus basse qualité et avec encore moins de données ; l’image revient dès que tu reviens.',
        'Chat d’une chaîne hors ligne : un bouton « Chat » sur sa page ouvre son chat, que Twitch garde ouvert entre deux lives (comme dans les applis).',
        'Fond alterné des lignes du chat (Réglages → Chat, coupé par défaut) : une ligne sur deux sur un fond teinté, gris ou en couleur, pour suivre le chat plus facilement. Synchronisé avec les applis.',
      ],
      en: [
        'Save data in the background: new “Audio only instead of the lowest quality” setting. With the tab hidden, only the sound is loaded, much better than the lowest quality’s and with even less data; the picture comes back as soon as you return.',
        'Chat of an offline channel: a “Chat” button on its page opens its chat, which Twitch keeps open between streams (like in the apps).',
        'Alternating chat line background (Settings → Chat, off by default): every other line on a tinted background, gray or in color, to follow the chat more easily. Synced with the apps.',
      ],
      es: [
        'Ahorrar datos en segundo plano: nuevo ajuste «Solo audio en lugar de la calidad más baja». Con la pestaña oculta solo se carga el sonido, mucho mejor que el de la calidad más baja y con aún menos datos; la imagen vuelve en cuanto regresas.',
        'Chat de un canal desconectado: un botón «Chat» en su página abre su chat, que Twitch mantiene abierto entre directos (como en las apps).',
        'Fondo alterno de las líneas del chat (Ajustes → Chat, desactivado de serie): una línea de cada dos sobre un fondo tintado, gris o de color, para seguir el chat más fácilmente. Sincronizado con las apps.',
      ],
      ru: [
        'Экономия данных в фоне: новая настройка «Только звук вместо самого низкого качества». Когда вкладка скрыта, загружается только звук — он гораздо лучше, чем в самом низком качестве, а данных уходит ещё меньше; изображение вернётся, как только вы вернётесь.',
        'Чат канала не в сети: кнопка «Чат» на его странице открывает чат, который Twitch держит открытым между трансляциями (как в приложениях).',
        'Чередующийся фон строк чата (Настройки → Чат, по умолчанию выключен): каждая вторая строка на цветном фоне, сером или цветном, чтобы легче следить за чатом. Синхронизируется с приложениями.',
      ],
    },
  },
  {
    version: '2026.12.04a',
    items: {
      it: [
        'Segnalazioni collegate all’account Twitch: una segnalazione firmata con il tuo account torna in «Le mie segnalazioni» quando accedi altrove (un altro browser, l’app, dopo aver svuotato il browser), con la conversazione e le risposte.',
      ],
      fr: [
        'Signalements liés au compte Twitch : un signalement signé avec ton compte revient dans « Mes signalements » quand tu te connectes ailleurs (autre navigateur, appli, après avoir vidé le navigateur), avec sa discussion et ses réponses.',
      ],
      en: [
        'Reports linked to your Twitch account: a report signed with your account comes back in “My reports” when you sign in elsewhere (another browser, the app, after clearing the browser), with its conversation and replies.',
      ],
      es: [
        'Reportes vinculados a tu cuenta de Twitch: un reporte firmado con tu cuenta vuelve a «Mis reportes» cuando te conectas en otro lugar (otro navegador, la app, tras borrar el navegador), con su conversación y sus respuestas.',
      ],
      ru: [
        'Обращения привязаны к аккаунту Twitch: обращение, подписанное твоим аккаунтом, возвращается в «Мои обращения», когда входишь в другом месте (другой браузер, приложение, после очистки браузера), вместе с перепиской и ответами.',
      ],
    },
  },
  {
    version: '2026.12.02b',
    items: {
      it: [
        'Registro dettagliato (Impostazioni → Informazioni → Registro degli errori, disattivato di serie): il sito registra molto di più (lettore, rete, chat, pagina bloccata) per capire un bug. Attivo, una segnalazione o una risposta porta con sé le sue ultime 400 righe, senza token né firme.',
      ],
      fr: [
        'Journal détaillé (Réglages → À propos → Journal des erreurs, coupé par défaut) : le site note bien plus de choses (lecteur, réseau, chat, page figée) pour comprendre un bug. Actif, un signalement ou une réponse emporte ses 400 dernières lignes, sans jeton ni signature.',
      ],
      en: [
        'Detailed log (Settings → About → Error log, off by default): the website records much more (player, network, chat, frozen page) to understand a bug. While it’s on, a bug report or a reply carries its last 400 lines, without tokens or signatures.',
      ],
      es: [
        'Registro detallado (Ajustes → Acerca de → Registro de errores, desactivado por defecto): el sitio registra mucho más (reproductor, red, chat, página congelada) para entender un fallo. Activo, un informe o una respuesta lleva sus últimas 400 líneas, sin tokens ni firmas.',
      ],
      ru: [
        'Подробный журнал (Настройки → О проекте → Журнал ошибок, по умолчанию выключен): сайт записывает гораздо больше (плеер, сеть, чат, зависшая страница), чтобы понять ошибку. Когда он включён, отчёт или ответ уносит его последние 400 строк, без токенов и подписей.',
      ],
    },
  },
  {
    version: '2026.12.02a',
    items: {
      it: [
        'Il mio proxy: con l’estensione TwitchUnblock Connect 0.6.0, la diretta può passare dai tuoi proxy HTTP (fino a cinque, impostati nella finestra dell’estensione), come nelle app. Prendono posto nell’ordine delle fonti (Impostazioni → Lettore).',
      ],
      fr: [
        'Mon proxy : avec l’extension TwitchUnblock Connect 0.6.0, le direct peut passer par tes proxys HTTP (jusqu’à cinq, réglés dans la fenêtre de l’extension), comme dans les apps. Ils prennent place dans l’ordre des sources (Réglages → Lecteur).',
      ],
      en: [
        'My proxy: with the TwitchUnblock Connect extension 0.6.0, lives can go through your own HTTP proxies (up to five, set in the extension’s window), like in the apps. They take a place in the source order (Settings → Player).',
      ],
      es: [
        'Mi proxy: con la extensión TwitchUnblock Connect 0.6.0, el directo puede pasar por tus proxies HTTP (hasta cinco, configurados en la ventana de la extensión), como en las apps. Ocupan un lugar en el orden de las fuentes (Ajustes → Reproductor).',
      ],
      ru: [
        'Мой прокси: с расширением TwitchUnblock Connect 0.6.0 трансляция может идти через ваши HTTP-прокси (до пяти, настраиваются в окне расширения), как в приложениях. Они занимают место в порядке источников (Настройки → Плеер).',
      ],
    },
  },
  {
    version: '2026.12.01b',
    items: {
      it: [
        'Lettore: fino a cinque «La mia fonte» (Impostazioni → Lettore, «Aggiungi una fonte»), ognuna al suo posto nell’ordine delle fonti.',
      ],
      fr: [
        'Lecteur : jusqu’à cinq « Ma source » (Réglages → Lecteur, « Ajouter une source »), chacune à sa place dans l’ordre des sources.',
      ],
      en: [
        'Player: up to five “My source” entries (Settings → Player, “Add a source”), each at its own place in the source order.',
      ],
      es: [
        'Reproductor: hasta cinco «Mi fuente» (Ajustes → Reproductor, «Añadir una fuente»), cada una en su lugar en el orden de las fuentes.',
      ],
      ru: [
        'Плеер: до пяти «Мой источник» (Настройки → Плеер, «Добавить источник»), каждый на своём месте в порядке источников.',
      ],
    },
  },
  {
    version: '2026.12.01a',
    items: {
      it: [
        'Annunci: ora possono mostrare i pulsanti «Segnala un problema» e «Proponi un’idea», che aprono direttamente il modulo di segnalazione.',
      ],
      fr: [
        'Annonces : elles peuvent maintenant afficher les boutons « Signaler un bug » et « Proposer une idée », qui ouvrent directement le formulaire de signalement.',
      ],
      en: [
        'Announcements: they can now show “Report a bug” and “Suggest an idea” buttons, which open the report form directly.',
      ],
      es: [
        'Anuncios: ahora pueden mostrar los botones «Informar de un error» y «Proponer una idea», que abren directamente el formulario de reporte.',
      ],
      ru: [
        'Объявления: теперь в них могут быть кнопки «Сообщить об ошибке» и «Предложить идею», которые сразу открывают форму отправки.',
      ],
    },
  },
  {
    version: '2026.11.30c',
    items: {
      it: [
        'VOD: in Auto (l’impostazione predefinita), la riproduzione parte dall’originale in 1440p quando il browser può leggerlo, e torna da sola ad Auto se la connessione non regge.',
      ],
      fr: [
        'VODs : en Auto (le réglage par défaut), la lecture part sur l’original en 1440p quand le navigateur le lit, et revient d’elle-même sur Auto si la connexion ne suit pas.',
      ],
      en: [
        'VODs: in Auto (the default setting), playback starts on the 1440p original when your browser can play it, and goes back to Auto by itself if your connection can’t keep up.',
      ],
      es: [
        'VODs: en Auto (el ajuste por defecto), la reproducción empieza en el original en 1440p cuando el navegador puede reproducirlo, y vuelve sola a Auto si la conexión no da abasto.',
      ],
      ru: [
        'VOD: в режиме «Авто» (по умолчанию) воспроизведение начинается с оригинала в 1440p, если браузер может его воспроизвести, и само возвращается к «Авто», если соединение не справляется.',
      ],
    },
  },
  {
    version: '2026.11.30b',
    items: {
      it: [
        'VOD: sui canali che trasmettono in 1440p (Enhanced Broadcasting), la qualità originale è ora proposta come «1440p (Source)», senza account. Twitch la riservava agli account connessi e si fermava a 1080p, a volte a 720p. In HEVC compare solo se il browser la decodifica in hardware.',
      ],
      fr: [
        'VODs : sur les chaînes qui diffusent en 1440p (Enhanced Broadcasting), la qualité d’origine est maintenant proposée en « 1440p (Source) », sans compte. Twitch la gardait pour les comptes connectés et s’arrêtait à 1080p, parfois à 720p. En HEVC, elle n’apparaît que si le navigateur la décode en matériel.',
      ],
      en: [
        'VODs: on channels streaming in 1440p (Enhanced Broadcasting), the original quality is now offered as “1440p (Source)”, no account needed. Twitch kept it for logged-in viewers and stopped at 1080p, sometimes 720p. In HEVC, it only shows when your browser decodes it in hardware.',
      ],
      es: [
        'VODs: en los canales que emiten en 1440p (Enhanced Broadcasting), la calidad original se ofrece ahora como «1440p (Source)», sin cuenta. Twitch la reservaba a las cuentas conectadas y se quedaba en 1080p, a veces en 720p. En HEVC, solo aparece si el navegador la decodifica por hardware.',
      ],
      ru: [
        'VOD: на каналах, которые транслируют в 1440p (Enhanced Broadcasting), теперь доступно исходное качество «1440p (Source)» без аккаунта. Twitch оставлял его для вошедших в аккаунт и ограничивался 1080p, а иногда и 720p. В HEVC оно появляется, только если браузер декодирует его аппаратно.',
      ],
    },
  },
  {
    version: '2026.11.30a',
    items: {
      it: [
        'Player: tenere premuta l’immagine di un VOD (dito o mouse) lo riproduce a 2× finché la tieni, come tenere premuto Spazio.',
        'Multi-live: la chat compare anche sul telefono (sotto il mosaico in verticale) e delle schede in cima alla chat mostrano quella di un altro video senza cambiare l’audio.',
      ],
      fr: [
        'Lecteur : un appui long sur l’image d’une VOD (doigt ou souris) la lit en 2× tant qu’il dure, comme Espace tenu.',
        'Multi-live : le chat s’affiche aussi sur téléphone (sous la mosaïque en hauteur), et des onglets en haut du chat montrent celui d’une autre vidéo sans changer le son.',
      ],
      en: [
        'Player: press and hold the picture of a VOD (finger or mouse) to play it at 2× while you hold, like holding Space.',
        'Multi-live: the chat now shows on phones too (below the mosaic when upright), and tabs at the top of the chat show another video’s chat without changing the sound.',
      ],
      es: [
        'Reproductor: mantener pulsada la imagen de un VOD (dedo o ratón) lo reproduce a 2× mientras dure, como mantener Espacio.',
        'Multi-live: el chat también aparece en el teléfono (debajo del mosaico en vertical), y unas pestañas arriba del chat muestran el de otro vídeo sin cambiar el sonido.',
      ],
      ru: [
        'Плеер: долгое нажатие на изображение VOD (пальцем или мышью) воспроизводит его в 2×, пока вы держите, как удержание пробела.',
        'Мульти-просмотр: чат теперь показывается и на телефоне (под мозаикой в вертикальном положении), а вкладки вверху чата показывают чат другого видео без смены звука.',
      ],
    },
  },
  {
    version: '2026.11.29f',
    items: {
      it: [
        'Correzioni: un numero da solo nel multi-live aggiunge il canale se non è una VOD, «1h30» nei link viene letto come 1 h 30, la pagina si apre dalla cache quando la rete è lenta, la fine della diretta è confermata da due controlli, il nome di un raid non mostra più caratteri sbagliati, emote e badge del canale vengono caricati una sola volta, un avviso lungo non viene più interrotto, la finestra di accesso si chiude in caso di errore e l’avanzamento dei download è più fluido.',
      ],
      fr: [
        'Corrections : un nombre seul dans le multi-live ajoute la chaîne s’il n’est pas une VOD, « 1h30 » dans les liens est lu comme 1 h 30, la page s’ouvre depuis le cache quand le réseau traîne, la fin du direct est confirmée par deux relevés, le nom d’un raid ne montre plus de caractères abîmés, emotes et badges de la chaîne sont chargés une seule fois, un avis long n’est plus coupé, la fenêtre de connexion se ferme sur une erreur et la progression des téléchargements est plus fluide.',
      ],
      en: [
        'Fixes: a bare number in multi-live adds the channel when it isn’t a VOD, “1h30” in links is read as 1 h 30, the page opens from the cache when the network is slow, the end of a live is confirmed by two checks, a raid’s name no longer shows garbled characters, channel emotes and badges load only once, a long notice is no longer cut short, the sign-in window closes on an error, and download progress is smoother.',
      ],
      es: [
        'Correcciones: un número solo en el multi-live añade el canal si no es un VOD, «1h30» en los enlaces se lee como 1 h 30, la página se abre desde la caché cuando la red va lenta, el fin del directo se confirma con dos comprobaciones, el nombre de un raid ya no muestra caracteres estropeados, los emotes e insignias del canal se cargan una sola vez, un aviso largo ya no se corta, la ventana de inicio de sesión se cierra ante un error y el progreso de las descargas es más fluido.',
      ],
      ru: [
        'Исправления: одно число в мульти-просмотре добавляет канал, если это не VOD, «1h30» в ссылках читается как 1 ч 30 мин, страница открывается из кэша при медленной сети, конец трансляции подтверждается двумя проверками, имя рейда больше не показывает искажённые символы, эмоуты и значки канала загружаются один раз, длинное уведомление больше не обрывается, окно входа закрывается при ошибке, а прогресс загрузок стал плавнее.',
      ],
    },
  },
  {
    version: '2026.11.29e',
    items: {
      it: [
        'Testi: durata delle fasce del programma nella tua lingua, il testo sulla condivisione dell’utilizzo dice anche che vengono contate le pause pubblicitarie viste, l’aiuto delle pause e delle sorgenti cita l’estensione TwitchUnblock Connect per guardare senza pubblicità con il tuo abbonamento, e una copia rifiutata del registro errori viene segnalata come tale.',
      ],
      fr: [
        'Textes : durée des créneaux du planning dans ta langue, texte du partage d’utilisation qui dit aussi que les pauses pub vues sont comptées, aide des pauses pub et des sources qui parle de l’extension TwitchUnblock Connect pour regarder sans pub avec ton abonnement, et copie refusée du journal des erreurs dite comme telle.',
      ],
      en: [
        'Texts: schedule slot lengths in your language, the usage sharing text now says ad breaks seen are counted too, the ad break and sources help mentions the TwitchUnblock Connect extension to watch ad-free with your subscription, and a refused copy of the error log is reported as such.',
      ],
      es: [
        'Textos: duración de las franjas del calendario en tu idioma, el texto sobre compartir el uso indica también que se cuentan las pausas publicitarias vistas, la ayuda de las pausas y de las fuentes menciona la extensión TwitchUnblock Connect para ver sin anuncios con tu suscripción, y una copia rechazada del registro de errores se indica como tal.',
      ],
      ru: [
        'Тексты: длительность слотов расписания на вашем языке, текст об отправке статистики теперь говорит, что учитываются и увиденные рекламные паузы, справка о паузах и источниках упоминает расширение TwitchUnblock Connect для просмотра без рекламы по подписке, а отказ в копировании журнала ошибок сообщается как есть.',
      ],
    },
  },
  {
    version: '2026.11.29d',
    items: {
      it: [
        'Continua a guardare: la × di una VOD dimentica anche la sua posizione sul tuo account, e gli altri dispositivi non la riportano più (come «Rimuovi dall’elenco» nelle app). Per il resto, l’account tiene sempre la posizione più avanzata di ogni VOD.',
      ],
      fr: [
        'Reprendre : le × d’une VOD oublie aussi sa position sur ton compte, et tes autres appareils ne la ramènent plus (comme « Retirer de la liste » dans les apps). Sinon, le compte garde toujours la position la plus avancée de chaque VOD.',
      ],
      en: [
        'Continue watching: the × on a VOD also forgets its position on your account, and your other devices no longer bring it back (like “Remove from the list” in the apps). Otherwise, the account still keeps the furthest position of each VOD.',
      ],
      es: [
        'Seguir viendo: la × de un VOD también olvida su posición en tu cuenta, y tus otros dispositivos ya no la recuperan (como «Quitar de la lista» en las apps). Por lo demás, la cuenta sigue guardando la posición más avanzada de cada VOD.',
      ],
      ru: [
        'Продолжить просмотр: крестик на VOD теперь стирает и её позицию в аккаунте, и другие устройства больше её не возвращают (как «Убрать из списка» в приложениях). В остальном аккаунт по-прежнему хранит самую дальнюю позицию каждой VOD.',
      ],
    },
  },
  {
    version: '2026.11.29c',
    items: {
      it: [
        'Lettore: una VOD in pausa non riparte più da sola quando cambiano la qualità o il relay, e il pulsante ⚙ apre il suo menu anche con l’elenco dei capitoli aperto.',
        'Chat: una chat aperta su un canale offline resta tale dopo l’accesso o l’uscita, il campo si disattiva durante una disconnessione, Esc chiude prima il pannello aperto sopra, un link seguito da un punto o da una parentesi non li include più, e un pronostico già aperto al tuo arrivo viene mostrato.',
        'Pagine dei canali: un canale aperto offline passa in diretta quando la live inizia, e se clip o playlist non si caricano puoi riprovare invece di leggere che non ce ne sono.',
        'Multi-live: la qualità delle VOD si adatta quando aggiungi o togli un video, e una VOD non ancora partita riprende dal punto giusto al ritorno del relay.',
        'Piccole correzioni: le impostazioni cambiate subito prima di uscire vengono salvate sull’account, i relay bloccati da un adblocker restano esclusi, i passaggi silenziati non vengono più contati due volte in un download, i tasti multimediali della modalità TV funzionano nel mosaico e la cache offline non cresce più.',
      ],
      fr: [
        'Lecteur : une VOD en pause ne repart plus toute seule quand la qualité ou le relais change, et le bouton ⚙ ouvre bien son menu même avec la liste des chapitres ouverte.',
        'Chat : un chat ouvert sur une chaîne hors ligne le reste après une connexion ou une déconnexion, le champ se grise pendant une coupure, Échap ferme d’abord la feuille ouverte par-dessus, un lien suivi d’un point ou d’une parenthèse ne les emporte plus, et un pronostic déjà ouvert à l’arrivée s’affiche.',
        'Pages des chaînes : une chaîne ouverte hors ligne passe en direct quand le live commence, et un échec de chargement des clips ou des playlists propose de réessayer au lieu de dire qu’il n’y en a pas.',
        'Multi-live : la qualité des VODs s’adapte quand on ajoute ou retire une vidéo, et une VOD pas encore partie reprend au bon endroit au retour du relais.',
        'Petites corrections : réglages changés juste avant de se déconnecter bien enregistrés sur le compte, relais bloqués par un bloqueur de pubs laissés de côté, passages coupés plus comptés deux fois dans un téléchargement, touches média du mode TV actives dans la mosaïque, et cache hors ligne qui ne grossit plus.',
      ],
      en: [
        'Player: a paused VOD no longer starts playing by itself when the quality or relay changes, and the ⚙ button opens its menu even while the chapter list is open.',
        'Chat: a chat opened on an offline channel stays that way after you sign in or out, the input is disabled while disconnected, Escape closes the panel on top first, a link followed by a period or a parenthesis no longer takes it along, and a prediction already open when you arrive is shown.',
        'Channel pages: a channel opened while offline switches to live when the stream starts, and when clips or playlists fail to load you can retry instead of being told there are none.',
        'Multi-live: VOD quality adapts when you add or remove a video, and a VOD that hadn’t started yet resumes at the right spot when the relay comes back.',
        'Small fixes: settings changed right before signing out are saved to the account, relays blocked by an ad blocker stay set aside, muted parts are no longer counted twice in a download, TV mode media keys work in the multi-live grid, and the offline cache no longer grows.',
      ],
      es: [
        'Reproductor: un VOD en pausa ya no se reanuda solo cuando cambian la calidad o el relé, y el botón ⚙ abre su menú aunque la lista de capítulos esté abierta.',
        'Chat: un chat abierto en un canal desconectado sigue así tras iniciar o cerrar sesión, el campo se desactiva durante una desconexión, Escape cierra primero el panel abierto encima, un enlace seguido de un punto o un paréntesis ya no los incluye, y se muestra una predicción ya abierta al llegar.',
        'Páginas de canales: un canal abierto desconectado pasa a directo cuando empieza el directo, y si los clips o las listas no cargan puedes reintentar en lugar de leer que no hay ninguno.',
        'Multi-live: la calidad de los VODs se adapta al añadir o quitar un vídeo, y un VOD que aún no había empezado retoma en el punto correcto cuando vuelve el relé.',
        'Pequeñas correcciones: los ajustes cambiados justo antes de cerrar sesión se guardan en la cuenta, los relés bloqueados por un bloqueador de anuncios quedan apartados, los fragmentos silenciados ya no se cuentan dos veces en una descarga, las teclas multimedia del modo TV funcionan en el mosaico y la caché sin conexión ya no crece.',
      ],
      ru: [
        'Плеер: VOD на паузе больше не запускается сам при смене качества или ретранслятора, а кнопка ⚙ открывает меню, даже когда открыт список глав.',
        'Чат: чат канала не в эфире остаётся таким после входа или выхода, поле ввода отключается при обрыве связи, Esc сначала закрывает панель поверх, ссылка с точкой или скобкой в конце больше их не захватывает, а уже открытый прогноз показывается сразу.',
        'Страницы каналов: открытая страница канала не в эфире переключается на трансляцию, когда она начинается, а если клипы или плейлисты не загрузились, можно повторить попытку вместо сообщения, что их нет.',
        'Мульти-просмотр: качество VOD подстраивается при добавлении или удалении видео, а ещё не начавшаяся VOD продолжает с нужного места, когда ретранслятор возвращается.',
        'Мелкие исправления: настройки, изменённые прямо перед выходом, сохраняются в аккаунте, ретрансляторы, заблокированные блокировщиком рекламы, остаются в стороне, заглушённые фрагменты больше не считаются дважды при скачивании, медиаклавиши режима ТВ работают в мозаике, а офлайн-кэш больше не растёт.',
      ],
    },
  },
  {
    version: '2026.11.29b',
    items: {
      it: [
        'Diretta: alla fine di una diretta, il badge «In diretta» non ricompare più 30 secondi dopo.',
        'Clip: non sono più mute con il compressore audio attivo.',
        'Segnalazioni: una risposta arrivata dopo aver chiuso la conversazione non viene più segnata come letta senza essere vista. Su iPad, notifiche e installazione mostrano ora i passaggi dell’iPhone.',
        'Piccole correzioni: tema e griglia/elenco seguono una modifica fatta in un’altra scheda, «Senza risultati» quando il filtro dei comandi dei bot non trova nulla, «1M» invece di «1000k» spettatori, e un sondaggio che finisce durante la riserva della quota non blocca più la pagina.',
      ],
      fr: [
        'Direct : à la fin d’un live, la pastille « En direct » ne revient plus 30 secondes plus tard.',
        'Clips : ils ne sont plus muets quand le compresseur audio est activé.',
        'Signalements : une réponse arrivée après avoir fermé la discussion n’est plus marquée lue sans avoir été vue. Sur iPad, notifications et installation donnent maintenant les étapes de l’iPhone.',
        'Petites corrections : thème et grille/liste suivent un changement fait dans un autre onglet, « Aucun résultat » quand le filtre des commandes de bots ne trouve rien, « 1M » au lieu de « 1000k » spectateurs, et un sondage terminé pendant la réserve du quota ne fige plus la page.',
      ],
      en: [
        'Live: when a stream ends, the “Live” badge no longer comes back 30 seconds later.',
        'Clips: no longer silent when the audio compressor is on.',
        'Reports: a reply that arrives after you close the conversation is no longer marked as read without being seen. On iPad, notifications and install now show the iPhone steps.',
        'Small fixes: theme and grid/list follow a change made in another tab, “No results” when the bot commands filter finds nothing, “1M” instead of “1000k” viewers, and a poll ending during the quota reserve no longer freezes the page.',
      ],
      es: [
        'Directo: al terminar un directo, la etiqueta «En directo» ya no vuelve 30 segundos después.',
        'Clips: ya no quedan mudos con el compresor de audio activado.',
        'Reportes: una respuesta que llega después de cerrar la conversación ya no se marca como leída sin haberla visto. En iPad, las notificaciones y la instalación muestran ahora los pasos del iPhone.',
        'Pequeñas correcciones: el tema y la cuadrícula/lista siguen un cambio hecho en otra pestaña, «Sin resultados» cuando el filtro de comandos de bots no encuentra nada, «1M» en lugar de «1000k» espectadores, y una encuesta que termina durante la reserva de cuota ya no congela la página.',
      ],
      ru: [
        'Трансляции: после окончания трансляции значок «В эфире» больше не возвращается через 30 секунд.',
        'Клипы: больше не остаются без звука при включённом аудиокомпрессоре.',
        'Обращения: ответ, пришедший после закрытия переписки, больше не отмечается прочитанным, пока вы его не увидели. На iPad уведомления и установка теперь показывают шаги для iPhone.',
        'Мелкие исправления: тема и вид «сетка/список» следуют изменению в другой вкладке, «Ничего не найдено», когда фильтр команд ботов ничего не находит, «1M» вместо «1000k» зрителей, а опрос, завершившийся во время резерва квоты, больше не замораживает страницу.',
      ],
    },
  },
  {
    version: '2026.11.29a',
    items: {
      it: [
        'Chat: toccando «Risposta a @qualcuno» ora si apre la cronologia della conversazione — il primo messaggio e tutte le risposte, con quella toccata evidenziata, come nelle app. Tocca un messaggio per aprire la scheda del suo autore.',
        'VOD: un video bloccato senza ricevere nulla per 25 secondi ora riparte da solo nello stesso punto, invece di caricare all’infinito (anche dopo un ricaricamento).',
        'Diretta: due cambi di sorgente rapidi non si confondono più — vince l’ultima scelta.',
      ],
      fr: [
        'Chat : toucher « En réponse à @untel » ouvre maintenant l’historique de la conversation — le premier message puis toutes les réponses, celle touchée en surbrillance, comme dans les apps. Toucher un message ouvre la fiche de son auteur.',
        'VODs : une vidéo bloquée sans rien recevoir pendant 25 secondes repart toute seule au même endroit, au lieu de tourner sans fin (même après un rechargement).',
        'Direct : deux changements de source rapides ne s’emmêlent plus — la dernière choisie l’emporte.',
      ],
      en: [
        'Chat: tapping “Replying to @someone” now opens the conversation history — the first message and every reply, with the one you tapped highlighted, like in the apps. Tap a message to open its author’s card.',
        'VODs: a video stuck without receiving anything for 25 seconds now restarts on its own at the same spot, instead of spinning forever (even after a refresh).',
        'Live: two quick source changes no longer get mixed up — the last one you picked wins.',
      ],
      es: [
        'Chat: tocar «Respondiendo a @alguien» ahora abre el historial de la conversación — el primer mensaje y todas las respuestas, con la que tocaste resaltada, como en las apps. Toca un mensaje para abrir la ficha de su autor.',
        'VODs: un vídeo atascado sin recibir nada durante 25 segundos ahora se reinicia solo en el mismo punto, en lugar de cargar sin fin (incluso tras recargar).',
        'Directo: dos cambios de fuente rápidos ya no se mezclan — gana el último que elegiste.',
      ],
      ru: [
        'Чат: нажатие на «В ответ @кому-то» теперь открывает историю переписки — первое сообщение и все ответы, нажатый ответ подсвечен, как в приложениях. Нажмите на сообщение, чтобы открыть карточку автора.',
        'VOD: видео, которое 25 секунд ничего не получает, теперь само перезапускается с того же места, а не грузится бесконечно (даже после обновления страницы).',
        'Трансляции: две быстрые смены источника больше не путаются — побеждает последний выбранный.',
      ],
    },
  },
  {
    version: '2026.11.28a',
    items: {
      it: [
        'VOD: tieni premuto Spazio per guardare a 2× finché lo tieni, come su YouTube — rilasciato, torna la velocità di prima; una pressione breve mette sempre in pausa.',
        'Nuova impostazione «Risparmia dati in background» (Impostazioni → Lettore, disattivata di default): con la scheda nascosta da 10 secondi il video passa alla qualità più bassa, e la tua qualità torna appena rientri.',
      ],
      fr: [
        'VODs : maintiens Espace pour passer en 2× le temps de l’appui, comme sur YouTube — relâché, la vitesse d’avant revient ; un appui court met toujours en pause.',
        'Nouveau réglage « Économiser les données en arrière-plan » (Réglages → Lecteur, coupé par défaut) : onglet caché depuis 10 s, la vidéo passe à la plus basse qualité, et ta qualité revient dès que tu reviens.',
      ],
      en: [
        'VODs: hold Space to play at 2× while it’s held, like on YouTube — let go and the previous speed comes back; a short press still pauses.',
        'New setting “Save data in the background” (Settings → Player, off by default): once the tab has been hidden for 10 s, the video drops to the lowest quality, and your quality comes back as soon as you return.',
      ],
      es: [
        'VODs: mantén pulsado Espacio para ver a 2× mientras lo sostienes, como en YouTube — al soltarlo vuelve la velocidad anterior; una pulsación corta sigue pausando.',
        'Nuevo ajuste «Ahorrar datos en segundo plano» (Ajustes → Reproductor, desactivado por defecto): con la pestaña oculta 10 s, el vídeo pasa a la calidad más baja, y tu calidad vuelve en cuanto regresas.',
      ],
      ru: [
        'VOD: удерживайте пробел, чтобы смотреть на 2×, пока он нажат, как на YouTube — отпустите, и вернётся прежняя скорость; короткое нажатие по-прежнему ставит на паузу.',
        'Новая настройка «Экономить трафик в фоне» (Настройки → Плеер, выключена по умолчанию): если вкладка скрыта 10 с, видео переходит на самое низкое качество, а ваше качество возвращается, как только вы вернётесь.',
      ],
    },
  },
  {
    version: '2026.11.25b',
    items: {
      it: [
        'Chat: toccando «Risposta a @qualcuno» vedi il messaggio originale — la chat ci scorre sopra se è ancora presente, altrimenti la riga si apre per intero.',
        'Schermo intero: nuove posizioni «Destra (o Sinistra), accanto all’immagine» in Impostazioni → Chat → Chat a schermo intero — il video fa spazio alla chat e niente lo copre (comodo sul telefono in orizzontale).',
      ],
      fr: [
        'Chat : toucher « En réponse à @untel » montre le message d’origine — le chat défile jusqu’à lui s’il y est encore, sinon la ligne s’ouvre en entier.',
        'Plein écran : nouvelles positions « À droite (ou à gauche), à côté de l’image » dans Réglages → Chat → Chat en plein écran — la vidéo laisse sa place au chat, rien n’est posé dessus (pratique sur téléphone en paysage).',
      ],
      en: [
        'Chat: clicking “Replying to @someone” shows the original message — the chat scrolls to it if it’s still there, otherwise the line opens in full.',
        'Fullscreen: new “Right (or Left), beside the picture” positions in Settings → Chat → Chat in fullscreen — the video makes room for the chat, nothing covers it (handy on a phone in landscape).',
      ],
      es: [
        'Chat: al tocar «Respondiendo a @alguien» ves el mensaje original — el chat se desplaza hasta él si sigue ahí; si no, la línea se abre entera.',
        'Pantalla completa: nuevas posiciones «Derecha (o Izquierda), junto a la imagen» en Ajustes → Chat → Chat en pantalla completa — el vídeo deja sitio al chat y nada lo tapa (práctico en el móvil en horizontal).',
      ],
      ru: [
        'Чат: нажатие на «В ответ @кому-то» показывает исходное сообщение — чат прокручивается к нему, если оно ещё есть, иначе строка раскрывается целиком.',
        'Полноэкранный режим: новые положения «Справа (или слева), рядом с изображением» в Настройки → Чат → Чат в полноэкранном режиме — видео уступает место чату, ничто его не закрывает (удобно на телефоне в горизонтальном положении).',
      ],
    },
  },
  {
    version: '2026.11.25a',
    items: {
      it: [
        'Finestra stretta o schermo diviso con la chat chiusa: il video occupa tutta l’altezza libera, con l’immagine centrata come su Twitch, invece di un grande spazio vuoto sotto il titolo.',
      ],
      fr: [
        'Fenêtre étroite ou écran partagé, chat fermé : la vidéo prend toute la hauteur libre, l’image centrée comme sur Twitch, au lieu d’un grand vide sous le titre.',
      ],
      en: [
        'Narrow window or split view with the chat closed: the video takes all the free height, the picture centered like on Twitch, instead of a big empty space under the title.',
      ],
      es: [
        'Ventana estrecha o pantalla dividida con el chat cerrado: el vídeo ocupa toda la altura libre, con la imagen centrada como en Twitch, en lugar de un gran espacio vacío bajo el título.',
      ],
      ru: [
        'Узкое окно или разделённый экран при закрытом чате: видео занимает всю свободную высоту, изображение по центру, как на Twitch, вместо большого пустого места под заголовком.',
      ],
    },
  },
  {
    version: '2026.11.24b',
    items: {
      it: [
        'Identità in chat, con l’estensione TwitchUnblock Connect 0.5.0: scegli il badge mostrato accanto al tuo nome in chat, quello globale (Prime Gaming, Turbo, un evento…) e quello del canale che stai guardando (abbonamento, bits…). Cambia anche su Twitch. In Impostazioni → Chat o Impostazioni → TwitchUnblock Connect.',
      ],
      fr: [
        'Identité dans le chat, avec l’extension TwitchUnblock Connect 0.5.0 : choisis le badge montré à côté de ton nom dans le chat, le global (Prime Gaming, Turbo, un événement…) et celui de la chaîne que tu regardes (abonnement, bits…). Ça change aussi sur Twitch. Dans Réglages → Chat ou Réglages → TwitchUnblock Connect.',
      ],
      en: [
        'Chat identity, with the TwitchUnblock Connect extension 0.5.0: pick the badge shown next to your name in chat, the global one (Prime Gaming, Turbo, an event…) and the one for the channel you’re watching (subscription, bits…). It changes on Twitch too. In Settings → Chat or Settings → TwitchUnblock Connect.',
      ],
      es: [
        'Identidad en el chat, con la extensión TwitchUnblock Connect 0.5.0: elige la insignia que aparece junto a tu nombre en el chat, la global (Prime Gaming, Turbo, un evento…) y la del canal que estás viendo (suscripción, bits…). También cambia en Twitch. En Ajustes → Chat o Ajustes → TwitchUnblock Connect.',
      ],
      ru: [
        'Личность в чате с расширением TwitchUnblock Connect 0.5.0: выберите значок рядом с вашим именем в чате — глобальный (Prime Gaming, Turbo, событие…) и значок канала, который вы смотрите (подписка, битсы…). На Twitch он тоже меняется. В Настройки → Чат или Настройки → TwitchUnblock Connect.',
      ],
    },
  },
  {
    version: '2026.11.24a',
    items: {
      it: [
        'Italiano: il sito ora è anche in italiano, grazie a Domenico-lel (traduzione assistita dall’IA). Sceglilo in Impostazioni → Generale → Lingua.',
        'Categorie seguite: se hai effettuato l’accesso, la scheda «Seguite» mostra anche le categorie seguite dal tuo account Twitch, accanto a quelle seguite sul sito (restava vuota).',
        'Titoli: sotto il lettore, i @nomi nel titolo di una diretta, di un VOD o di una clip («con @qualcuno») aprono il loro canale.',
      ],
      fr: [
        'Italiano : le site est maintenant aussi en italien, grâce à Domenico-lel (traduction assistée par l’IA). Choisis-le dans Réglages → Général → Langue.',
        'Catégories suivies : connecté, l’onglet « Suivies » montre aussi les catégories suivies sur ton compte Twitch, à côté de celles suivies sur le site (il restait vide).',
        'Titres : sous le lecteur, les @pseudo du titre d’un direct, d’une VOD ou d’un clip (« avec @untel ») ouvrent leur chaîne.',
      ],
      en: [
        'Italiano: the site is now in Italian too, thanks to Domenico-lel (AI-assisted translation). Pick it in Settings → General → Language.',
        'Followed categories: logged in, the Followed tab also shows the categories your Twitch account follows, next to the ones followed on the site (it stayed empty).',
        'Titles: under the player, the @names in a live’s, VOD’s or clip’s title (“with @someone”) open their channel.',
      ],
      es: [
        'Italiano: el sitio ya está también en italiano, gracias a Domenico-lel (traducción asistida por IA). Elígelo en Ajustes → General → Idioma.',
        'Categorías seguidas: con la sesión iniciada, la pestaña «Seguidas» muestra también las categorías que sigue tu cuenta de Twitch, junto a las seguidas en el sitio (se quedaba vacía).',
        'Títulos: bajo el reproductor, los @nombres del título de un directo, un VOD o un clip («con @alguien») abren su canal.',
      ],
      ru: [
        'Italiano: сайт теперь есть и на итальянском — спасибо Domenico-lel (перевод с помощью ИИ). Выберите его в Настройки → Общие → Язык.',
        'Отслеживаемые категории: если вы вошли, во вкладке «Отслеживаемые» видны и категории, которые отслеживает ваш аккаунт Twitch, рядом с отслеживаемыми на сайте (раньше она оставалась пустой).',
        'Заголовки: под плеером @имена в названии трансляции, VOD или клипа («с @кем-то») открывают их канал.',
      ],
    },
  },
  {
    version: '2026.11.22a',
    items: {
      it: [
        'Miniature al passaggio del mouse, grazie a CreepsoOff: sulla barra di avanzamento di un VOD, l’immagine del momento indicato appare sopra l’orario, come su Twitch (anche trascinando con il dito). Con il mouse, una scheda VOD scorre le immagini del VOD mentre ci passi sopra, e una scheda di diretta mostra l’immagine del momento.',
      ],
      fr: [
        'Vignettes au survol, merci à CreepsoOff : sur la barre de progression d’une VOD, l’image du moment visé s’affiche au-dessus de l’heure, comme sur Twitch (en glissant au doigt aussi). À la souris, une carte de VOD fait défiler les images de la VOD quand tu passes dessus, et une carte de live montre l’image du moment.',
      ],
      en: [
        'Hover thumbnails, thanks to CreepsoOff: on a VOD’s progress bar, the frame at the moment you point at shows above the time, like on Twitch (when dragging with a finger too). With a mouse, a VOD card scrubs through the VOD’s frames as you move across it, and a live card shows the current frame.',
      ],
      es: [
        'Miniaturas al pasar el ratón, gracias a CreepsoOff: en la barra de progreso de un VOD, la imagen del momento señalado aparece encima de la hora, como en Twitch (también al deslizar con el dedo). Con el ratón, una tarjeta de VOD recorre las imágenes del VOD al pasar por encima, y una tarjeta de directo muestra la imagen del momento.',
      ],
      ru: [
        'Миниатюры при наведении — спасибо CreepsoOff: на полосе прогресса VOD над временем появляется кадр того момента, на который вы указываете, как на Twitch (и при перетаскивании пальцем). Мышью: карточка VOD прокручивает кадры записи, когда вы ведёте по ней курсором, а карточка трансляции показывает текущий кадр.',
      ],
    },
  },
  {
    version: '2026.11.21b',
    items: {
      it: [
        'Il sito si trasferisce: ora è su twitchunblock-web.pages.dev. Il vecchio hosting l’ha messo in pausa dopo il superamento della sua quota gratuita mensile. Aggiungi il nuovo indirizzo ai preferiti.',
        'Le impostazioni e la cronologia salvate nel browser restano legate al vecchio indirizzo: accedi di nuovo con il tuo account Twitch per ritrovare ciò che era salvato sul tuo account, e riattiva le notifiche delle dirette se le usavi.',
        'TwitchUnblock Connect 0.4.2: l’estensione funziona sul nuovo indirizzo. Aggiornala (Firefox lo fa da solo quando Mozilla approva la versione; su Chrome, Edge o Brave, installa la nuova versione da GitHub).',
      ],
      fr: [
        'Le site déménage : il est maintenant sur twitchunblock-web.pages.dev. L’ancien hébergeur l’a mis en pause après le dépassement de son quota gratuit du mois. Ajoute la nouvelle adresse à tes favoris.',
        'Les réglages et l’historique gardés dans le navigateur restent attachés à l’ancienne adresse : reconnecte-toi avec ton compte Twitch pour retrouver ce qui était sauvegardé sur ton compte, et réactive les notifications des lives si tu t’en servais.',
        'TwitchUnblock Connect 0.4.2 : l’extension marche sur la nouvelle adresse. Mets-la à jour (Firefox le fait tout seul une fois la version validée par Mozilla ; sur Chrome, Edge ou Brave, installe la nouvelle version depuis GitHub).',
      ],
      en: [
        'The website moved: it’s now at twitchunblock-web.pages.dev. Its old host paused it after it went over its free monthly quota. Bookmark the new address.',
        'Settings and history saved in the browser stay with the old address: log in with your Twitch account again to get back what was saved to your account, and turn live notifications back on if you used them.',
        'TwitchUnblock Connect 0.4.2: the extension works on the new address. Update it (Firefox does it on its own once Mozilla approves the version; on Chrome, Edge or Brave, install the new version from GitHub).',
      ],
      es: [
        'El sitio se muda: ahora está en twitchunblock-web.pages.dev. Su antiguo alojamiento lo pausó tras superar su cuota gratuita del mes. Guarda la nueva dirección en tus favoritos.',
        'Los ajustes y el historial guardados en el navegador se quedan en la dirección antigua: vuelve a iniciar sesión con tu cuenta de Twitch para recuperar lo que estaba guardado en tu cuenta, y vuelve a activar las notificaciones de directos si las usabas.',
        'TwitchUnblock Connect 0.4.2: la extensión funciona en la nueva dirección. Actualízala (Firefox lo hace solo cuando Mozilla aprueba la versión; en Chrome, Edge o Brave, instala la nueva versión desde GitHub).',
      ],
      ru: [
        'Сайт переехал: теперь он на twitchunblock-web.pages.dev. Прежний хостинг приостановил его после превышения бесплатного месячного лимита. Добавьте новый адрес в закладки.',
        'Настройки и история, сохранённые в браузере, остались на старом адресе: войдите снова через аккаунт Twitch, чтобы вернуть то, что было сохранено в аккаунте, и заново включите уведомления о трансляциях, если пользовались ими.',
        'TwitchUnblock Connect 0.4.2: расширение работает на новом адресе. Обновите его (Firefox сделает это сам, когда Mozilla одобрит версию; в Chrome, Edge или Brave установите новую версию с GitHub).',
      ],
    },
  },
  {
    version: '2026.11.21a',
    items: {
      it: [
        'Tag nascosti: in Impostazioni → Nascosti, scrivi i tag delle dirette che non vuoi più vedere (ad esempio «vtuber»), separati da virgole. Anche l’occhio barrato di una scheda propone i suoi tag. Quelle dirette spariscono dalle dirette più seguite e dalle categorie, come un canale nascosto.',
        'Ritardo del canale: quando uno streamer ritarda la propria diretta (contro lo stream sniping), il sito lo dice una volta, poi nel menu della qualità, così non lo si scambia per un ritardo di TwitchUnblock.',
        'Menu della qualità: alcuni canali hanno solo la qualità Sorgente, perché Twitch non li transcodifica. Ora il menu lo spiega. E se il tuo blocker o il tuo filtro DNS blocca i relay del sito (liste «DNS dinamico»), il sito lo dice, con gli indirizzi da consentire.',
        'App per TV LG: più account Twitch, con «Passa a…» nelle Impostazioni per cambiare con un clic. Una sessione web di un account diverso da quello della TV viene rifiutata, come nell’app per iPhone.',
      ],
      fr: [
        'Tags masqués : dans Réglages → Masqués, écris les tags dont tu ne veux plus voir les lives (par exemple « vtuber »), séparés par des virgules. L’œil barré d’une carte propose aussi ses tags. Ces lives sortent du top et des catégories, comme une chaîne masquée.',
        'Délai de la chaîne : quand un streamer retarde lui-même sa diffusion (contre le « stream sniping »), le site le dit une fois, puis dans le menu de qualité, pour qu’on ne le prenne pas pour un retard de TwitchUnblock.',
        'Menu de qualité : certaines chaînes n’ont que la qualité Source, parce que Twitch ne les transcode pas. Le menu l’explique maintenant. Et si ton bloqueur ou ton filtre DNS bloque les relais du site (listes « DNS dynamique »), le site le dit, avec les adresses à autoriser.',
        'App TV LG : plusieurs comptes Twitch, avec « Passer à… » dans les Réglages pour changer en un clic. Une session web d’un autre compte que celui de la TV est refusée, comme dans l’app iPhone.',
      ],
      en: [
        'Hidden tags: in Settings → Hidden, type the tags whose streams you don’t want to see (“vtuber”, for example), separated by commas. A card’s crossed-out eye offers its tags too. Those streams leave Top and categories, like a hidden channel.',
        'Channel delay: when a streamer delays their own stream (against stream sniping), the site says so once, then in the quality menu, so it isn’t mistaken for lag from TwitchUnblock.',
        'Quality menu: some channels only have the Source quality, because Twitch doesn’t transcode them. The menu now explains it. And if your blocker or DNS filter blocks the site’s relays (“dynamic DNS” lists), the site says so, with the addresses to allow.',
        'LG TV app: several Twitch accounts, with “Switch to…” in Settings to change in one click. A web session from another account than the TV’s is refused, like in the iPhone app.',
      ],
      es: [
        'Etiquetas ocultas: en Ajustes → Ocultos, escribe las etiquetas cuyos directos no quieres ver (por ejemplo «vtuber»), separadas por comas. El ojo tachado de una tarjeta también ofrece sus etiquetas. Esos directos salen del top y de las categorías, como un canal oculto.',
        'Retraso del canal: cuando un streamer retrasa su propia emisión (contra el stream sniping), el sitio lo dice una vez y luego en el menú de calidad, para que no se confunda con un retraso de TwitchUnblock.',
        'Menú de calidad: algunos canales solo tienen la calidad Source, porque Twitch no los transcodifica. Ahora el menú lo explica. Y si tu bloqueador o tu filtro DNS bloquea los relés del sitio (listas de «DNS dinámico»), el sitio lo dice, con las direcciones que hay que permitir.',
        'App de TV LG: varias cuentas de Twitch, con «Cambiar a…» en los Ajustes para cambiar con un clic. Se rechaza una sesión web de otra cuenta distinta de la del televisor, como en la app de iPhone.',
      ],
      ru: [
        'Скрытые теги: в Настройки → Скрытое впишите теги, трансляции с которыми вы не хотите видеть (например «vtuber»), через запятую. Перечёркнутый глаз на карточке тоже предлагает её теги. Такие трансляции пропадают из топа и категорий, как скрытый канал.',
        'Задержка канала: когда стример сам задерживает свою трансляцию (против стрим-снайпинга), сайт говорит об этом один раз, а потом в меню качества, чтобы её не принимали за задержку TwitchUnblock.',
        'Меню качества: у некоторых каналов есть только качество «Источник», потому что Twitch их не транскодирует. Теперь меню это объясняет. А если ваш блокировщик или DNS-фильтр блокирует ретрансляторы сайта (списки «динамический DNS»), сайт об этом скажет и покажет адреса, которые нужно разрешить.',
        'Приложение для ТВ LG: несколько аккаунтов Twitch и «Переключиться на…» в настройках, чтобы сменить аккаунт одним нажатием. Веб-сессия другого аккаунта, не того, что на ТВ, отклоняется, как в приложении для iPhone.',
      ],
    },
  },
  {
    version: '2026.11.19a',
    items: {
      it: [
        'VOD: ora restano sul relay video principale, anche quando è lento. Dal 18 novembre in quel caso passavano dal relay di Sofia, ma non può reggerli tutti: ora serve solo quando il relay principale è fuori servizio.',
        'Dirette: quando il relay video principale cade, la diretta passa dal relay di Sofia prima dei server Cloudflare, che hanno un limite giornaliero, e torna sul relay principale appena è di nuovo disponibile. Lo stesso nell’app per TV LG.',
      ],
      fr: [
        'VODs : elles restent sur le relais vidéo principal, même quand il est lent. Depuis le 18 novembre, elles passaient alors par le relais de Sofia, mais il ne peut pas toutes les porter : il ne sert plus qu’en cas de panne.',
        'Directs : quand le relais vidéo principal tombe, le direct passe par le relais de Sofia avant les serveurs Cloudflare, qui ont une limite par jour, et revient sur le relais principal dès son retour. Pareil dans l’app TV LG.',
      ],
      en: [
        'VODs: they now stay on the main video relay, even when it’s slow. Since 18 November they moved to the Sofia relay in that case, but it can’t carry them all: it’s now only used when the main relay is down.',
        'Lives: when the main video relay goes down, the live switches to the Sofia relay before the Cloudflare servers, which have a daily limit, and goes back to the main relay as soon as it returns. Same in the LG TV app.',
      ],
      es: [
        'VODs: ahora se quedan en el relé de vídeo principal, aunque vaya lento. Desde el 18 de noviembre pasaban entonces por el relé de Sofía, pero no puede con todos: ya solo se usa cuando el relé principal se cae.',
        'Directos: cuando el relé de vídeo principal se cae, el directo pasa por el relé de Sofía antes que por los servidores de Cloudflare, que tienen un límite diario, y vuelve al relé principal en cuanto regresa. Igual en la app de TV LG.',
      ],
      ru: [
        'VOD: теперь они остаются на основном видеоретрансляторе, даже когда он медленный. С 18 ноября в таком случае они переходили на ретранслятор в Софии, но он не может обслуживать их все: теперь он нужен только при сбое основного.',
        'Трансляции: когда основной видеоретранслятор падает, трансляция идёт через ретранслятор в Софии, а не сразу через серверы Cloudflare с их дневным лимитом, и возвращается на основной, как только он заработает. То же в приложении для телевизоров LG.',
      ],
    },
  },
  {
    version: '2026.11.18c',
    items: {
      it: [
        'Quando i server Cloudflare del sito raggiungevano il limite giornaliero, i VOD non partivano fino a mezzanotte UTC. Ora il sito recupera i link dai relay video e la riproduzione parte comunque. La modifica vale anche per l’app per TV LG.',
      ],
      fr: [
        'VODs : quand les serveurs Cloudflare du site atteignaient leur limite du jour, plus aucune VOD ne démarrait jusqu’à minuit UTC. Le site demande maintenant les liens de la VOD à ses relais vidéo, et elle démarre quand même. Pareil dans l’app pour TV LG.',
      ],
      en: [
        'VODs: when the site’s Cloudflare servers hit their daily limit, no VOD would start until midnight UTC. The site now asks its video relays for the VOD links instead, so it still starts. Same in the LG TV app.',
      ],
      es: [
        'VODs: cuando los servidores de Cloudflare del sitio llegaban a su límite diario, ningún VOD arrancaba hasta la medianoche UTC. Ahora el sitio pide los enlaces del VOD a sus relés de vídeo y arranca igualmente. Lo mismo en la app para televisores LG.',
      ],
      ru: [
        'VOD: когда серверы Cloudflare сайта исчерпывали дневной лимит, ни один VOD не запускался до полуночи по UTC. Теперь сайт запрашивает ссылки на VOD у своих видеоретрансляторов, и он всё равно запускается. То же самое в приложении для телевизоров LG.',
      ],
    },
  },
  {
    version: '2026.11.18b',
    items: {
      it: [
        'VOD: quando il relay video del sito è saturato, il video passa solo su un altro server. Il riproduttore misura ogni segmento: se due successive prendono più tempo a caricare che a vedere, il resto passa attraverso il relay di Sofia, dallo stesso punto e senza ricaricare (avviso «Rele lento: video da un altro server» ). Le VOD che aprirai nel giro di mezz\'ora andranno direttamente da lui. Le trasmissioni non cambiano. Lo stesso vale per l\'app per le TV LG.',
      ],
      fr: [
        'VODs : quand le relais vidéo du site est saturé, la vidéo passe d’elle-même par un autre serveur. Le lecteur mesure chaque segment : deux de suite plus longs à charger qu’à regarder, et la suite passe par le relais de Sofia, au même endroit et sans recharger (avis « Relais lent : vidéo par un autre serveur »). Les VODs lancées dans la demi-heure qui suit partent directement par lui. Les directs ne sont pas concernés. Pareil dans l’app pour TV LG.',
      ],
      en: [
        'VODs: when the site’s video relay is overloaded, the video moves to another server on its own. The player times every segment: two in a row that take longer to load than to watch, and the rest goes through the relay in Sofia, from the same spot and without reloading (notice “Slow relay: video through another server”). VODs started in the next half hour go straight through it. Lives aren’t affected. Same in the LG TV app.',
      ],
      es: [
        'VODs: cuando el relé de vídeo del sitio está saturado, el vídeo pasa solo por otro servidor. El reproductor mide cada segmento: si dos seguidos tardan más en cargar que en verse, el resto pasa por el relé de Sofía, desde el mismo punto y sin recargar (aviso «Relé lento: vídeo por otro servidor»). Los VODs que abras en la media hora siguiente van directamente por él. Los directos no cambian. Lo mismo en la app para televisores LG.',
      ],
      ru: [
        'VOD: когда видеоретранслятор сайта перегружен, видео само переходит на другой сервер. Плеер замеряет каждый сегмент: если два подряд загружаются дольше, чем смотрятся, остальное идёт через ретранслятор в Софии — с того же места и без перезагрузки (уведомление «Медленный ретранслятор: видео идёт через другой сервер»). VOD, открытые в следующие полчаса, сразу идут через него. Трансляций это не касается. То же самое в приложении для телевизоров LG.',
      ],
    },
  },
  {
    version: '2026.11.18a',
    items: {
      it: [
        'Modo TV: il sito è gestito con il comando nei televisori LG (webOS): le frecce passano da un elemento all\'altro, OK scegliere, Backturn o chiudere. Testi e pulsanti sono più grandi, e il lettore segue anche le frecce (sinistra / destra: 10 s indietro o avanti, OK: pausa, sopra / giù: la barra con la qualità e il chat). Una prima app per televisori LG (modo sviluppatore o TV con root) apre il sito in questa modalità; altrove, aggiunge ?tv=1 all\'indirizzo.',
        'Fonti di diretta: i proxy pubblici (Luminous, PerfProd, nadeko) vengono ritirati, lasciavano passare centinaia di annunci al giorno. Nuova fonte di prova, «Bulgaria» : un relay di TwitchUnblock a Sofia prende il live dalla Bulgaria, dove Twitch potrebbe servire meno annunci; se non risponde, Twitch ufficiale prende il relay. Un ordine di fonti memorizzato con i proxy ritorna all\'ordine di default.',
        'Chat: nuova impostazione «Oscurare gli abbonamenti regalati» (disattivato per impostazione predefinita, Impostazioni → Chat). Toglie le linee «X regalò un abbonamento a Y», che inondano il chat quando qualcuno dona un lotto; il messaggio del lotto rimane. Segui il tuo account nell\'app iPhone.',
        'Riproduttore: in schermo completo e in modalità teatrale, il nome del canale, il suo gioco e il titolo del live vengono visualizzati sopra l\'immagine con i controlli, come su twitch.tv (dove l\'informazione sotto il riproduttore non viene più visualizzata). I cambiamenti di titolo sono seguiti durante la trasmissione diretta; anche i VOD e i clip li hanno.',
        'Chat in schermo intero: in un angolo (Aggiusta → Chat → «Chat in schermo intero» : sopra o giù), la sua altezza si regola ora come la sua larghezza, trascinando il suo bordo verso il basso o verso l\'alto; doppio clic: metà dello schermo. Si ferma sempre sopra i controlli del riproduttore.',
        'VOD di un canale: nuovo filtro per gioco accanto alla ricerca ( «Tutti i giochi» di default). Mostra i giochi giocati sui VOD, capitoli inclusi: un VOD che ha iniziato su «Just Chatting» e passato a un gioco che conta per entrambi. Si applica ai VOD caricati; «Cargar más» porta i più antichi.',
      ],
      fr: [
        'Mode TV : le site se pilote à la télécommande sur les TV LG (webOS) : les flèches passent d’un élément à l’autre, OK choisit, Retour revient ou ferme. Textes et boutons sont plus grands, et le lecteur suit aussi les flèches (gauche / droite : 10 s en arrière ou en avant, OK : pause, haut / bas : la barre avec la qualité et le chat). Une première app pour TV LG (mode développeur ou TV rootée) ouvre le site dans ce mode ; ailleurs, ajoute ?tv=1 à l’adresse.',
        'Sources du direct : les proxys publics (Luminous, PerfProd, nadeko) sont retirés, ils laissaient passer des centaines de pubs par jour. Nouvelle source en test, « Bulgarie » : un relais TwitchUnblock à Sofia prend le direct depuis la Bulgarie, où Twitch sert peut-être moins de pubs ; si elle ne répond pas, Twitch officiel prend le relais. Un ordre de sources enregistré avec les proxys revient à l’ordre par défaut.',
        'Chat : nouveau réglage « Masquer les subs offerts » (coupé par défaut, Réglages → Chat). Il retire les lignes « X a offert un sub à Y », qui inondent le chat quand quelqu’un en offre en lot ; le message du lot reste. Il suit ton compte sur l’app iPhone.',
        'Lecteur : en plein écran et en mode théâtre, le nom de la chaîne, son jeu et le titre du direct s’affichent en haut de l’image avec les commandes, comme sur twitch.tv (là où les infos sous le lecteur ne se voient plus). Ils suivent les changements de titre pendant le direct ; les VODs et les clips les ont aussi.',
        'Chat en plein écran : posé dans un coin (Réglages → Chat → « Chat en plein écran » : en haut ou en bas), sa hauteur se règle maintenant comme sa largeur, en glissant son bord du bas ou du haut ; double-clic : la moitié de l’écran. Il s’arrête toujours au-dessus des commandes du lecteur.',
        'VODs d’une chaîne : nouveau filtre par jeu à côté de la recherche (« Tous les jeux » par défaut). Il liste les jeux joués dans les VODs, chapitres compris : une VOD lancée sur « Just Chatting » puis passée sur un jeu compte pour les deux. Il porte sur les VODs chargées ; « Charger plus » va chercher les plus anciennes.',
      ],
      en: [
        'TV mode: the site works with a remote on LG TVs (webOS): the arrows move from one item to the next, OK picks, Back goes back or closes. Text and buttons are bigger, and the player follows the arrows too (left / right: 10 s back or forward, OK: pause, up / down: the bar with quality and chat). A first LG TV app (Developer Mode or rooted TV) opens the site in this mode; elsewhere, add ?tv=1 to the address.',
        'Live sources: the public proxies (Luminous, PerfProd, nadeko) are gone — they let hundreds of ads a day through. New test source, “Bulgaria”: a TwitchUnblock relay in Sofia fetches the stream from Bulgaria, where Twitch may serve fewer ads; when it doesn’t answer, official Twitch takes over. A source order saved with the proxies goes back to the default one.',
        'Chat: new “Hide gifted subs” setting (off by default, Settings → Chat). It removes the “X gifted a sub to Y” lines that flood the chat when someone gifts a batch; the batch message stays. It follows your account in the iPhone app.',
        'Player: in fullscreen and theatre mode, the channel name, its game and the stream title show at the top of the picture with the controls, like on twitch.tv (where the info under the player is out of sight). They follow title changes during the live; VODs and clips have them too.',
        'Chat in fullscreen: in a corner (Settings → Chat → “Chat in fullscreen”: top or bottom), its height can now be set like its width, by dragging its bottom or top edge; double-click: half the screen. It always stops above the player controls.',
        'Channel VODs: new filter by game next to the search (“All games” by default). It lists the games played in the VODs, chapters included: a VOD that started on “Just Chatting” and moved on to a game counts for both. It covers the loaded VODs; “Load more” fetches older ones.',
      ],
      es: [
        'Modo TV: el sitio se maneja con el mando en los televisores LG (webOS): las flechas pasan de un elemento a otro, OK elige, Atrás vuelve o cierra. Textos y botones son más grandes, y el reproductor también sigue las flechas (izquierda / derecha: 10 s atrás o adelante, OK: pausa, arriba / abajo: la barra con la calidad y el chat). Una primera app para televisores LG (modo desarrollador o TV con root) abre el sitio en este modo; en otro lugar, añade ?tv=1 a la dirección.',
        'Fuentes del directo: se retiran los proxys públicos (Luminous, PerfProd, nadeko), dejaban pasar cientos de anuncios al día. Nueva fuente en prueba, «Bulgaria»: un relé de TwitchUnblock en Sofía toma el directo desde Bulgaria, donde Twitch quizá sirva menos anuncios; si no responde, Twitch oficial toma el relevo. Un orden de fuentes guardado con los proxys vuelve al orden por defecto.',
        'Chat: nuevo ajuste «Ocultar suscripciones regaladas» (desactivado por defecto, Ajustes → Chat). Quita las líneas «X regaló una suscripción a Y», que inundan el chat cuando alguien regala un lote; el mensaje del lote se queda. Sigue a tu cuenta en la app de iPhone.',
        'Reproductor: en pantalla completa y en modo teatro, el nombre del canal, su juego y el título del directo aparecen arriba de la imagen con los controles, como en twitch.tv (donde la información bajo el reproductor ya no se ve). Siguen los cambios de título durante el directo; los VODs y los clips también los tienen.',
        'Chat en pantalla completa: en una esquina (Ajustes → Chat → «Chat en pantalla completa»: arriba o abajo), su altura ahora se ajusta como su anchura, arrastrando su borde de abajo o de arriba; doble clic: la mitad de la pantalla. Siempre se detiene por encima de los controles del reproductor.',
        'VODs de un canal: nuevo filtro por juego junto a la búsqueda («Todos los juegos» por defecto). Muestra los juegos jugados en los VODs, capítulos incluidos: un VOD que empezó en «Just Chatting» y pasó a un juego cuenta para ambos. Se aplica a los VODs cargados; «Cargar más» trae los más antiguos.',
      ],
      ru: [
        'Режим ТВ: сайтом можно управлять пультом на телевизорах LG (webOS): стрелки переходят от элемента к элементу, OK выбирает, «Назад» возвращает или закрывает. Текст и кнопки крупнее, а плеер тоже слушается стрелок (влево / вправо: на 10 с назад или вперёд, OK: пауза, вверх / вниз: панель с качеством и чатом). Первое приложение для телевизоров LG (режим разработчика или ТВ с root) открывает сайт в этом режиме; в другом месте добавьте ?tv=1 к адресу.',
        'Источники трансляций: публичные прокси (Luminous, PerfProd, nadeko) убраны — они пропускали сотни реклам в день. Новый тестовый источник «Болгария»: ретранслятор TwitchUnblock в Софии получает трансляцию из Болгарии, где Twitch, возможно, показывает меньше рекламы; если он не отвечает, его заменяет официальный Twitch. Сохранённый порядок источников с прокси возвращается к порядку по умолчанию.',
        'Чат: новая настройка «Скрывать подаренные подписки» (выключена по умолчанию, Настройки → Чат). Она убирает строки «X подарил подписку Y», которые заполняют чат, когда кто-то дарит пачку; сообщение о пачке остаётся. Настройка следует за вашим аккаунтом в приложении для iPhone.',
        'Плеер: в полноэкранном режиме и в режиме кинотеатра название канала, его игра и название трансляции показываются вверху изображения вместе с элементами управления, как на twitch.tv (там, где информация под плеером не видна). Они обновляются, если название меняется во время трансляции; у VOD и клипов они тоже есть.',
        'Чат в полноэкранном режиме: в углу (Настройки → Чат → «Чат в полноэкранном режиме»: сверху или снизу) теперь можно менять и его высоту, как ширину, потянув за нижний или верхний край; двойной щелчок — половина экрана. Он всегда заканчивается над элементами управления плеера.',
        'VOD канала: новый фильтр по игре рядом с поиском (по умолчанию «Все игры»). В нём игры из VOD с учётом глав: VOD, начатый в «Just Chatting» и продолженный в игре, относится к обоим. Фильтр работает по загруженным VOD; «Загрузить ещё» подгружает более старые.',
      ],
    },
  },
  {
    version: '2026.11.15a',
    items: {
      it: [
        'VOD senza suono: alcuni canali registrano solo un tracciato audio vuoto nei loro VOD, muti dall\'inizio alla fine, anche su twitch.tv. Il riproduttore lo rileva pochi secondi dopo aver iniziato e lo indica sopra il video ( «Questo VOD non ha suono su Twitch» ), invece di far credere che sia un fallimento.',
      ],
      fr: [
        'VOD sans son : certaines chaînes n’enregistrent qu’une piste audio vide dans leurs VODs, muettes d’un bout à l’autre, sur twitch.tv aussi. Le lecteur s’en rend compte quelques secondes après le départ et le dit en haut de la vidéo (« Cette VOD n’a pas de son chez Twitch »), au lieu de laisser croire à une panne.',
      ],
      en: [
        'VODs with no sound: some channels record only an empty audio track in their VODs, silent from start to end, on twitch.tv too. The player notices it a few seconds after starting and says so at the top of the video (“This VOD has no sound on Twitch”), instead of letting it look like a bug.',
      ],
      es: [
        'VOD sin sonido: algunos canales solo graban una pista de audio vacía en sus VOD, mudos de principio a fin, también en twitch.tv. El reproductor lo detecta unos segundos después de empezar y lo indica arriba del vídeo («Este VOD no tiene sonido en Twitch»), en lugar de dejar creer que es un fallo.',
      ],
      ru: [
        'VOD без звука: некоторые каналы записывают в свои VOD только пустую звуковую дорожку — без звука от начала до конца, и на twitch.tv тоже. Плеер замечает это через несколько секунд после запуска и пишет об этом над видео («У этого VOD нет звука на Twitch»), чтобы это не выглядело как сбой.',
      ],
    },
  },
  {
    version: '2026.11.10a',
    items: {
      it: [
        'Qualità superiori (1440p): dopo un annuncio, il ritorno a 1440p lo riprova se la lista del tuo account non risponde immediatamente (un solo fallimento ti lasciava in 1080p fino alla fine della diretta). Se non riesce davvero a tornare, un avviso lo dice: ricaricare il canale diretto, riprova.',
      ],
      fr: [
        'Qualités supérieures (1440p) : après une pub, le retour en 1440p réessaie si la liste de ton compte ne répond pas tout de suite (un seul raté te laissait en 1080p jusqu’à la fin du direct). S’il ne peut vraiment pas revenir, un avis le dit : recharger le direct réessaie.',
      ],
      en: [
        'Higher qualities (1440p): after an ad, going back to 1440p tries again if your account’s list doesn’t answer right away (a single miss kept you on 1080p until the end of the stream). If it really can’t go back, a notice says so: reloading the stream tries again.',
      ],
      es: [
        'Calidades superiores (1440p): tras un anuncio, la vuelta a 1440p lo reintenta si la lista de tu cuenta no responde enseguida (un solo fallo te dejaba en 1080p hasta el final del directo). Si de verdad no puede volver, un aviso lo dice: recargar el directo lo intenta de nuevo.',
      ],
      ru: [
        'Повышенное качество (1440p): после рекламы возврат к 1440p повторяется, если список вашего аккаунта не отвечает сразу (одна неудача оставляла 1080p до конца трансляции). Если вернуться действительно нельзя, появится уведомление: перезагрузка трансляции пробует снова.',
      ],
    },
  },
  {
    version: '2026.11.07b',
    items: {
      it: [
        'Dopo un taglio del relay video, la riproduzione torna da sola non appena risponde, multi-diretto incluso (si rimaneva sul server di backup fino al video successivo).',
      ],
      fr: [
        'Après une coupure du relais vidéo, la lecture y revient d’elle-même dès qu’il répond, multi-live compris (elle restait sur le serveur de secours jusqu’à la vidéo suivante).',
      ],
      en: [
        'After a video relay outage, playback goes back to it on its own as soon as it answers, multi-live included (it stayed on the fallback server until the next video).',
      ],
      es: [
        'Tras un corte del relé de vídeo, la reproducción vuelve a él sola en cuanto responde, multi-directo incluido (se quedaba en el servidor de respaldo hasta el siguiente vídeo).',
      ],
      ru: [
        'После сбоя видеоретранслятора воспроизведение само возвращается к нему, как только он отвечает, включая мульти-просмотр (раньше оно оставалось на резервном сервере до следующего видео).',
      ],
    },
  },
  {
    version: '2026.11.07a',
    items: {
      it: [
        'Chat in schermo intero: trascinare il suo bordo per renderlo più largo o più stretto (doppio clic: larghezza di default). La larghezza si conserva.',
      ],
      fr: [
        'Chat en plein écran : glisse son bord pour le rendre plus large ou plus étroit (double-clic : largeur par défaut). La largeur est gardée.',
      ],
      en: [
        'Chat in fullscreen: drag its edge to make it wider or narrower (double-click: default width). The width is remembered.',
      ],
      es: [
        'Chat en pantalla completa: arrastra su borde para hacerlo más ancho o más estrecho (doble clic: anchura por defecto). La anchura se guarda.',
      ],
      ru: [
        'Чат в полноэкранном режиме: потяните за его край, чтобы сделать его шире или уже (двойной щелчок — ширина по умолчанию). Ширина запоминается.',
      ],
    },
  },
  {
    version: '2026.11.06a',
    items: {
      it: [
        'Canale disconnesso: il chat si apre accanto al lettore, per leggere e scrivere come durante un live (Twitch lo mantiene aperto tra i stream).',
      ],
      fr: [
        'Chaîne hors ligne : son chat s’ouvre à côté du lecteur, pour lire et écrire comme pendant un live (Twitch le garde ouvert entre deux streams).',
      ],
      en: [
        'Offline channel: its chat opens next to the player, to read and write as during a live (Twitch keeps it open between streams).',
      ],
      es: [
        'Canal desconectado: su chat se abre junto al reproductor, para leer y escribir como durante un directo (Twitch lo mantiene abierto entre streams).',
      ],
      ru: [
        'Канал не в сети: его чат открывается рядом с плеером — можно читать и писать, как во время трансляции (Twitch держит его открытым между стримами).',
      ],
    },
  },
  {
    version: '2026.11.04a',
    items: {
      it: [
        'Emoti preferiti: «Aggregare emoti preferiti» nella scheda di un emote (cliccare, fare clic a destra o premere lungo) e una scheda Favoriti all\'inizio del selettore, sincronizzata con l\'app iPhone.',
        'Il lettore ha un compressore audio nel menu ⚙, simile a quello di FrankerFaceZ. Attenua i picchi di volume e amplifica le parti più basse. La funzione è disponibile sui dispositivi diversi da iPhone e iPad.',
        'Scaricare un VOD: scegli i capitoli per rimanere solo con un gioco o una parte del live.',
        'La scheda del browser mostra il canale che stai guardando ( «xQc - TwitchUnblock» ).',
        'Categorie: il nome della categoria non si ripete più sotto ogni diretta.',
        '→ Impostazioni generali: «Senza Twitch» nasconde tutto ciò che invita ad accedere (senza effetto con l\'avvio della sesión).',
        'Categorie successive: viene ripreso il suo pubblico (Twitch ha rifiutato la richiesta che la richiedeva).',
      ],
      fr: [
        'Emotes favorites : « Ajouter aux favoris » dans la fiche d’une emote (clic, clic droit ou appui long), et un onglet Favoris en tête du sélecteur — synchronisés avec l’app iPhone.',
        'Lecteur : un compresseur audio dans le menu ⚙ (comme celui de FrankerFaceZ) lisse les pics de son et remonte les passages calmes. Pas sur iPhone ni iPad.',
        'Télécharger une VOD : choix des chapitres, pour ne garder qu’un jeu ou une partie du live.',
        'L’onglet du navigateur affiche la chaîne regardée (« xQc - TwitchUnblock »).',
        'Catégories : le nom de la catégorie ne se répète plus sous chaque live.',
        'Réglages → Général : « Sans compte Twitch » masque tout ce qui invite à se connecter (sans effet une fois connecté).',
        'Catégories suivies : leur audience s’affiche de nouveau (Twitch refusait la requête qui la demandait).',
      ],
      en: [
        'Favorite emotes: “Add to favorites” in an emote’s card (click, right-click or long-press), and a Favorites tab at the top of the emote picker — synced with the iPhone app.',
        'Player: an audio compressor in the ⚙ menu (like FrankerFaceZ’s) evens out loud peaks and brings up quiet parts. Not on iPhone or iPad.',
        'Downloading a VOD: pick chapters, to keep just one game or part of the stream.',
        'The browser tab shows the channel you’re watching (“xQc - TwitchUnblock”).',
        'Categories: the category name no longer repeats under every live.',
        'Settings → General: “No Twitch account” hides everything that asks you to log in (no effect once logged in).',
        'Followed categories: their viewer counts show again (Twitch was refusing the request that asked for them).',
      ],
      es: [
        'Emotes favoritos: «Añadir a favoritos» en la ficha de un emote (clic, clic derecho o pulsación larga) y una pestaña Favoritos al principio del selector, sincronizados con la app de iPhone.',
        'Reproductor: un compresor de audio en el menú ⚙ (como el de FrankerFaceZ) suaviza los picos de volumen y sube las partes bajas. No en iPhone ni iPad.',
        'Descargar un VOD: elige capítulos para quedarte solo con un juego o una parte del directo.',
        'La pestaña del navegador muestra el canal que estás viendo («xQc - TwitchUnblock»).',
        'Categorías: el nombre de la categoría ya no se repite bajo cada directo.',
        'Ajustes → General: «Sin cuenta de Twitch» oculta todo lo que invita a iniciar sesión (sin efecto con la sesión iniciada).',
        'Categorías seguidas: vuelve a mostrarse su audiencia (Twitch rechazaba la petición que la pedía).',
      ],
      ru: [
        'Избранные эмоуты: «Добавить в избранное» в карточке эмоута (клик, правый клик или долгое нажатие) и вкладка «Избранное» первой в выборе эмоутов — синхронизируется с приложением для iPhone.',
        'Плеер: компрессор звука в меню ⚙ (как в FrankerFaceZ) сглаживает громкие пики и поднимает тихие места. Не на iPhone и iPad.',
        'Скачивание VOD: выбор глав, чтобы сохранить только одну игру или часть трансляции.',
        'Вкладка браузера показывает канал, который вы смотрите («xQc - TwitchUnblock»).',
        'Категории: название категории больше не повторяется под каждой трансляцией.',
        'Настройки → Общие: «Без аккаунта Twitch» скрывает всё, что предлагает войти (не действует, пока вы вошли).',
        'Отслеживаемые категории: снова показывается число зрителей (Twitch отклонял запрос, который его получал).',
      ],
    },
  },
  {
    version: '2026.11.02a',
    items: {
      it: [
        'Inizio: una barra di ricerca in alto, come nella scheda Streamer, per aprire un canale senza cambiare scheda prima.',
        'iPhone: il video passa solo a immagine-in-immagine quando esci dalla pagina, dove il browser lo consente; se Safari lo ha fermato, un consiglio (una volta) spiega come continuare a guardare fuori di Safari.',
      ],
      fr: [
        'Accueil : une barre de recherche en haut, comme dans l’onglet Streamer (suggestions pendant la frappe), pour ouvrir une chaîne sans changer d’onglet d’abord.',
        'iPhone : la vidéo passe d’elle-même en image dans l’image en quittant la page quand le navigateur le permet ; si Safari l’a arrêtée, un conseil (une fois) dit comment continuer à regarder hors de Safari.',
      ],
      en: [
        'Home: a search bar at the top, like in the Streamer tab (suggestions as you type), to open a channel without switching tabs first.',
        'iPhone: the video goes into picture-in-picture by itself when you leave the page, where the browser allows it; if Safari stopped it, a tip (once) says how to keep watching outside Safari.',
      ],
      es: [
        'Inicio: una barra de búsqueda arriba, como en la pestaña Streamer (sugerencias mientras escribes), para abrir un canal sin cambiar de pestaña antes.',
        'iPhone: el vídeo pasa solo a imagen en imagen al salir de la página, donde el navegador lo permite; si Safari lo detuvo, un consejo (una vez) explica cómo seguir viendo fuera de Safari.',
      ],
      ru: [
        'Главная: строка поиска вверху, как во вкладке «Стример» (подсказки при вводе), чтобы открыть канал, не переключая вкладку.',
        'iPhone: видео само переходит в режим «картинка в картинке», когда вы уходите со страницы, если браузер это позволяет; если Safari его остановил, подсказка (один раз) объясняет, как смотреть вне Safari.',
      ],
    },
  },
  {
    version: '2026.11.01h',
    items: {
      it: [
        'Riproduttore: quando i server video di Twitch non rispondono in questo browser e il video passa attraverso il relay, un avviso spiega cosa li blocca e come lasciarli passare: in Firefox, lo scudo della protezione migliorata; in Brave, i Shields; se no, l\'eccezione nel bloccatore di annunci. Il menu di qualità dà lo stesso consiglio.',
      ],
      fr: [
        'Lecteur : quand les serveurs vidéo de Twitch ne répondent pas dans ce navigateur et que la vidéo passe par le relais, un avis dit ce qui bloque d’habitude et comment les laisser passer — sur Firefox, le bouclier de la protection renforcée ; sur Brave, les Shields ; sinon, l’exception dans le bloqueur de pubs. Le menu de qualité donne le même conseil.',
      ],
      en: [
        'Player: when Twitch’s video servers don’t answer in this browser and the video goes through the relay, a notice says what usually blocks them and how to let them through — in Firefox, the Enhanced Tracking Protection shield; in Brave, Shields; otherwise, an exception in your ad blocker. The quality menu gives the same advice.',
      ],
      es: [
        'Reproductor: cuando los servidores de vídeo de Twitch no responden en este navegador y el vídeo pasa por el relé, un aviso explica qué suele bloquearlos y cómo dejarlos pasar: en Firefox, el escudo de la protección mejorada; en Brave, los Shields; si no, la excepción en el bloqueador de anuncios. El menú de calidad da el mismo consejo.',
      ],
      ru: [
        'Плеер: если видеосерверы Twitch не отвечают в этом браузере и видео идёт через ретранслятор, уведомление объясняет, что их обычно блокирует и как их пропустить — в Firefox щит улучшенной защиты, в Brave Shields, иначе исключение в блокировщике рекламы. В меню качества — тот же совет.',
      ],
    },
  },
  {
    version: '2026.11.01g',
    items: {
      it: [
        'Riproduttore: quando manca il 1440p perché il video passa attraverso il relay su questo dispositivo, il pulsante «Riprova senza il relay» riavvia il live dai server di Twitch; il relay ritorna solo se continuano a non rispondere.',
      ],
      fr: [
        'Lecteur : quand le 1440p manque parce que la vidéo passe par le relais sur cet appareil, le bouton « Réessayer sans le relais » relance le direct depuis les serveurs de Twitch — le relais revient de lui-même s’ils ne répondent toujours pas.',
      ],
      en: [
        'Player: when 1440p is missing because the video goes through the relay on this device, the “Try again without the relay” button restarts the live from Twitch’s servers — the relay comes back by itself if they still don’t answer.',
      ],
      es: [
        'Reproductor: cuando falta el 1440p porque el vídeo pasa por el relé en este dispositivo, el botón «Reintentar sin el relé» reinicia el directo desde los servidores de Twitch; el relé vuelve solo si siguen sin responder.',
      ],
      ru: [
        'Плеер: если 1440p нет, потому что на этом устройстве видео идёт через ретранслятор, кнопка «Попробовать без ретранслятора» перезапускает трансляцию с серверов Twitch — ретранслятор вернётся сам, если они по-прежнему не отвечают.',
      ],
    },
  },
  {
    version: '2026.11.01f',
    items: {
      it: [
        'TwitchUnblock Connect 0.4.1: con l\'apertura di twitch.tv su TwitchUnblock attivato, le casse, le scommesse, i voti, i premi e i drop sono riattivati; la scheda Twitch che l\'estensione ha bisogno per il suo token è stata inviata anche sul sito.',
        'Riproduttore: quando il canale emette al di sopra di 1080p ma il sito non lo offre, il menu di qualità mostra quel 1440p in grigio, come twitch.tv, con il motivo «Qualità superiori» disattivato, estensione assente o disaggiornata, un codice HEVC o AV1 che il browser non decodifica (accelerazione hardware), il relay, l\'estensione rispondendo tardi · e un pulsante per il corretto aggiustamento.',
      ],
      fr: [
        'TwitchUnblock Connect 0.4.1 : avec « Ouvrir twitch.tv sur TwitchUnblock » allumé, les coffres, paris, votes, récompenses et drops remarchent — l’onglet Twitch dont l’extension a besoin pour son jeton partait lui aussi sur le site.',
        'Lecteur : quand la chaîne diffuse au-dessus de 1080p mais que le site ne le propose pas, le menu de qualité montre ce 1440p grisé, comme twitch.tv, avec la raison — réglage « Qualités supérieures » coupé, extension absente ou à mettre à jour, codec HEVC ou AV1 que le navigateur ne décode pas (accélération matérielle), relais, extension trop lente — et un bouton vers le bon réglage.',
      ],
      en: [
        'TwitchUnblock Connect 0.4.1: with “Open twitch.tv on TwitchUnblock” on, chests, bets, votes, rewards and drops work again — the Twitch tab the extension needs for its token was sent to the site too.',
        'Player: when the channel streams above 1080p but the site doesn’t offer it, the quality menu shows that 1440p greyed out, like twitch.tv, with the reason — “Higher qualities” off, extension missing or outdated, an HEVC or AV1 codec the browser doesn’t decode (hardware acceleration), the relay, the extension answering too late — and a button to the right setting.',
      ],
      es: [
        'TwitchUnblock Connect 0.4.1: con «Abrir twitch.tv en TwitchUnblock» activado, los cofres, apuestas, votos, recompensas y drops vuelven a funcionar; la pestaña de Twitch que la extensión necesita para su token también se enviaba al sitio.',
        'Reproductor: cuando el canal emite por encima de 1080p pero el sitio no lo ofrece, el menú de calidad muestra ese 1440p en gris, como twitch.tv, con el motivo —«Calidades superiores» desactivado, extensión ausente o desactualizada, un códec HEVC o AV1 que el navegador no decodifica (aceleración por hardware), el relé, la extensión respondiendo tarde— y un botón al ajuste correcto.',
      ],
      ru: [
        'TwitchUnblock Connect 0.4.1: при включённом «Открывать twitch.tv в TwitchUnblock» сундуки, ставки, голосования, награды и дропсы снова работают — вкладка Twitch, нужная расширению для его токена, тоже уходила на сайт.',
        'Плеер: если канал вещает выше 1080p, а сайт этого не предлагает, меню качества показывает этот 1440p серым, как twitch.tv, с причиной — выключено «Повышенное качество», нет расширения или оно устарело, кодек HEVC или AV1, который браузер не декодирует (аппаратное ускорение), ретранслятор, расширение ответило слишком поздно — и кнопкой к нужной настройке.',
      ],
    },
  },
  {
    version: '2026.11.01e',
    items: {
      it: [
        'Buttone Discord nella barra superiore, accanto a «Erro o idea?» : non è più necessario cercare alla fine della pagina.',
      ],
      fr: [
        'Bouton Discord dans la barre du haut, à côté de « Bug ou idée ? » : plus besoin de le chercher en bas de page.',
      ],
      en: [
        'A Discord button in the top bar, next to “Bug or idea?”: no need to look for it at the bottom of the page.',
      ],
      es: [
        'Botón de Discord en la barra superior, junto a «¿Error o idea?»: ya no hace falta buscarlo al final de la página.',
      ],
      ru: [
        'Кнопка Discord в верхней панели, рядом с «Ошибка или идея?»: больше не нужно искать её внизу страницы.',
      ],
    },
  },
  {
    version: '2026.11.01d',
    items: {
      it: [
        'Impostazioni ordinate in pagine: un menu (General, Appearance, Player, Chat, Notifiche, Connect, Copy, Advanced Settings, About), e le impostazioni del chat raggruppate in Visualizzazione, Messaggi filtrati e Comportamento.',
        'Aggiustare mentre si vede un live: pulsante «sopra il lettore, e» Aggiustamenti di chat «o» Tutti gli aggiustamenti «nel menu» della barra del lettore, anche in schermo completo, senza uscire dal live.',
        'Chat in schermo intero: «upper» e «down» occupano ora la metà dell\'altezza; il chat si fermava a tutta l\'altezza e tappeva i pulsanti da sotto a destra.',
      ],
      fr: [
        'Réglages rangés par pages : un menu (Général, Apparence, Lecteur, Chat, Notifications, Connect, Sauvegarde, Réglages experts, À propos), et les réglages du chat regroupés en Affichage, Messages filtrés et Comportement.',
        'Réglages pendant un live : bouton ⚙ en haut du lecteur, et « Réglages du chat » ou « Tous les réglages » dans le menu ⚙ de la barre du lecteur — plein écran compris, sans quitter le direct.',
        'Chat en plein écran : « en haut » et « en bas » prennent bien la moitié de la hauteur ; le chat restait sur toute la hauteur et cachait les boutons en bas à droite.',
      ],
      en: [
        'Settings are now organized in pages: a menu (General, Appearance, Player, Chat, Notifications, Connect, Backup, Expert settings, About), with chat settings grouped into Display, Filtered messages and Behavior.',
        'Settings while watching: a ⚙ button at the top of the player, plus “Chat settings” and “All settings” in the player bar’s ⚙ menu — in fullscreen too, without leaving the live.',
        'Fullscreen chat: “top” and “bottom” now really take half the height; the chat stayed full height and covered the buttons at the bottom right.',
      ],
      es: [
        'Ajustes ordenados en páginas: un menú (General, Apariencia, Reproductor, Chat, Notificaciones, Connect, Copia, Ajustes avanzados, Acerca de), y los ajustes del chat agrupados en Visualización, Mensajes filtrados y Comportamiento.',
        'Ajustes mientras ves un directo: botón ⚙ arriba del reproductor, y «Ajustes del chat» o «Todos los ajustes» en el menú ⚙ de la barra del reproductor, también en pantalla completa, sin salir del directo.',
        'Chat en pantalla completa: «arriba» y «abajo» ahora ocupan la mitad de la altura; el chat se quedaba a toda altura y tapaba los botones de abajo a la derecha.',
      ],
      ru: [
        'Настройки разложены по страницам: меню (Основные, Внешний вид, Плеер, Чат, Уведомления, Connect, Резервная копия, Расширенные настройки, О проекте), а настройки чата сгруппированы: Вид, Фильтры сообщений, Поведение.',
        'Настройки во время эфира: кнопка ⚙ вверху плеера, а также «Настройки чата» и «Все настройки» в меню ⚙ панели плеера — и в полноэкранном режиме, не выходя из эфира.',
        'Чат в полноэкранном режиме: «сверху» и «снизу» теперь занимают половину высоты; раньше чат оставался на всю высоту и закрывал кнопки внизу справа.',
      ],
      'zh-Hant': [
        '設定改以頁面整理：一個選單（一般、外觀、播放器、聊天室、通知、Connect、備份、進階設定、關於），聊天室設定分成顯示、過濾訊息與行為。',
        '看直播時也能調整設定：播放器上方的 ⚙ 按鈕，以及播放器列 ⚙ 選單中的「聊天室設定」與「所有設定」，全螢幕時也能用，不必離開直播。',
        '全螢幕聊天室：「上方」與「下方」現在只佔一半高度；之前聊天室仍佔滿整個高度，擋住右下角的按鈕。',
      ],
    },
  },
  {
    version: '2026.11.01c',
    items: {
      it: [
        'Ritornare in diretta, come con Twitch Turbo: quando Twitch registra il VOD, la barra del lettore copre l\'intera emissione. Scivola a sinistra (o -10 s oltre quello che guarda il diretto) per rivedere un momento, e poi «Ritorna al diretto».',
      ],
      fr: [
        'Revenir en arrière dans un direct, comme avec Twitch Turbo : quand Twitch enregistre la VOD, la barre du lecteur couvre toute la diffusion. Glisse vers la gauche (ou −10 s au-delà de ce que garde le direct) pour revoir un moment, puis « Revenir au direct ».',
      ],
      en: [
        'Rewind a live, like with Twitch Turbo: when Twitch records the VOD, the player bar covers the whole broadcast. Drag left (or −10 s past what the live keeps) to watch a moment again, then “Back to live”.',
      ],
      es: [
        'Retroceder en un directo, como con Twitch Turbo: cuando Twitch graba el VOD, la barra del reproductor cubre toda la emisión. Desliza a la izquierda (o −10 s más allá de lo que guarda el directo) para volver a ver un momento, y luego «Volver al directo».',
      ],
      ru: [
        'Перемотка прямого эфира назад, как с Twitch Turbo: когда Twitch записывает VOD, полоса плеера охватывает всю трансляцию. Сдвиньте влево (или −10 с дальше того, что хранит эфир), чтобы пересмотреть момент, затем «Вернуться к эфиру».',
      ],
      'zh-Hant': [
        '像 Twitch Turbo 一樣倒轉直播：Twitch 錄製 VOD 時，播放器進度列會涵蓋整場直播。向左拖曳（或在超過直播保留範圍時按 −10 秒）即可重看片段，再按「回到直播」。',
      ],
    },
  },
  {
    version: '2026.11.01b',
    items: {
      it: [
        'Full screen: il chat può andare a sinistra o a destra, a tutta altezza o in un angolo (Aggiusta → Chat → Chat in full screen), come nelle app di iPhone e Apple TV. I controlli del riproduttore si allontanano dalla sua parte.',
        '«Direct in list» (miniatura a sinistra, come su Twitch) ora si applica anche alle categorie.',
        'Con «Canali recenti» disattivati, i canali aperti non vengono più salvati in questo browser. Con «Continuare a vedere» disattivato anche, non rimane nulla del file storico qui. La copia del tuo conto li conserva per i tuoi altri dispositivi.',
        'Estensione TwitchUnblock Connect 0.4.0: nuova opzione «Aperire twitch.tv su TwitchUnblock», disattivata per impostazione predefinita. Le pagine di canale, VOD, clip e categoria di twitch.tv si aprono qui.',
      ],
      fr: [
        'Plein écran : le chat se place à gauche ou à droite, sur toute la hauteur ou dans un coin (Réglages → Chat → Chat en plein écran), comme dans les apps iPhone et Apple TV. Les commandes du lecteur s’écartent de son côté.',
        '« Lives en liste » (miniature à gauche, comme sur Twitch) vaut aussi dans les catégories.',
        '« Chaînes récentes » coupé : les chaînes ouvertes ne sont plus gardées sur ce navigateur. Avec « Reprendre les VODs » coupé aussi, plus rien de l’historique n’y reste. La sauvegarde de ton compte les garde pour tes autres appareils.',
        'Extension TwitchUnblock Connect 0.4.0 : nouvelle option « Ouvrir twitch.tv sur TwitchUnblock », coupée d’office. Les pages de chaîne, de VOD, de clip et de catégorie de twitch.tv s’ouvrent alors ici.',
      ],
      en: [
        'Fullscreen: the chat can sit left or right, full height or in a corner (Settings → Chat → Chat in fullscreen), like in the iPhone and Apple TV apps. The player controls move out of its way.',
        '“Streams as a list” (thumbnail on the left, like on Twitch) now also applies to categories.',
        'With “Recent channels” off, opened channels are no longer kept in this browser. With “Continue watching” off too, nothing of the history stays here. Your account’s backup keeps them for your other devices.',
        'TwitchUnblock Connect extension 0.4.0: new option “Open twitch.tv on TwitchUnblock”, off by default. Channel, VOD, clip and category pages of twitch.tv then open here.',
      ],
      es: [
        'Pantalla completa: el chat puede ir a la izquierda o a la derecha, a toda altura o en una esquina (Ajustes → Chat → Chat en pantalla completa), como en las apps de iPhone y Apple TV. Los controles del reproductor se apartan de su lado.',
        '«Directos en lista» (miniatura a la izquierda, como en Twitch) ahora también se aplica a las categorías.',
        'Con «Canales recientes» desactivado, los canales abiertos ya no se guardan en este navegador. Con «Seguir viendo» desactivado también, no queda nada del historial aquí. La copia de tu cuenta los conserva para tus otros dispositivos.',
        'Extensión TwitchUnblock Connect 0.4.0: nueva opción «Abrir twitch.tv en TwitchUnblock», desactivada por defecto. Las páginas de canal, VOD, clip y categoría de twitch.tv se abren entonces aquí.',
      ],
      ru: [
        'Полноэкранный режим: чат можно разместить слева или справа, на всю высоту или в углу (Настройки → Чат → Чат в полноэкранном режиме), как в приложениях для iPhone и Apple TV. Кнопки плеера сдвигаются в сторону от него.',
        '«Трансляции списком» (миниатюра слева, как на Twitch) теперь действует и в категориях.',
        'Если «Недавние каналы» выключены, открытые каналы больше не сохраняются в этом браузере. Если выключено и «Продолжить просмотр», здесь не остаётся ничего из истории. Резервная копия аккаунта сохраняет их для других устройств.',
        'Расширение TwitchUnblock Connect 0.4.0: новая опция «Открывать twitch.tv в TwitchUnblock», по умолчанию выключена. Страницы каналов, VOD, клипов и категорий twitch.tv тогда открываются здесь.',
      ],
      'zh-Hant': [
        '全螢幕：聊天室可以放在左側或右側，佔滿整個高度或放在角落（設定 → 聊天室 → 全螢幕聊天室），就像 iPhone 與 Apple TV App 一樣。播放器控制項會避開它。',
        '「直播以清單顯示」（縮圖在左，像 Twitch 一樣）現在也適用於分類。',
        '關閉「最近的頻道」後，開啟過的頻道不再保留在這個瀏覽器。若「繼續觀看」也關閉，這裡不會留下任何紀錄。帳號的備份仍會為你的其他裝置保留它們。',
        'TwitchUnblock Connect 擴充功能 0.4.0：新增「在 TwitchUnblock 開啟 twitch.tv」選項，預設關閉。開啟後，twitch.tv 的頻道、VOD、剪輯與分類頁面會在這裡開啟。',
      ],
    },
  },
  {
    version: '2026.11.01a',
    items: {
      it: [
        'Rapporti e idee: con l\'avvio della sessione, vengono firmati con il tuo account Twitch (marcato per impostazione predefinita, puoi toglierlo); se non, un soprannome opzionale. Così lo sviluppatore sa che sei tu da un messaggio all\'altro, e la tua scelta viene ricordata su questo dispositivo.',
      ],
      fr: [
        'Signalements et idées : connecté, ils sont signés avec ton compte Twitch (case cochée d’office, décochable) ; sinon, un pseudo facultatif. Le développeur sait ainsi que c’est toi d’un message à l’autre, et le choix est retenu sur cet appareil.',
      ],
      en: [
        'Bug reports and ideas: when you’re logged in, they’re signed with your Twitch account (checked by default, you can untick it); otherwise, an optional nickname. The developer knows it’s you from one message to the next, and your choice is remembered on this device.',
      ],
      es: [
        'Reportes e ideas: con la sesión iniciada, se firman con tu cuenta de Twitch (marcado por defecto, puedes desmarcarlo); si no, un apodo opcional. Así el desarrollador sabe que eres tú de un mensaje a otro, y tu elección se recuerda en este dispositivo.',
      ],
      ru: [
        'Сообщения об ошибках и идеи: при входе в аккаунт они подписываются твоим аккаунтом Twitch (включено по умолчанию, можно отключить); без входа — необязательный псевдоним. Так разработчик узнаёт тебя от сообщения к сообщению, а выбор запоминается на этом устройстве.',
      ],
      'zh-Hant': [
        '錯誤回報與點子：登入時會以你的 Twitch 帳號署名（預設勾選，可取消）；未登入時可填寫選填的暱稱。開發者就能在不同訊息間認出你，而你的選擇會記在這台裝置上。',
      ],
    },
  },
  {
    version: '2026.10.30c',
    items: {
      it: [
        'Notifiche dal vivo: l\'app dell\'iPhone lascia ntfy e ti porta al sito installato come app web. Il suo link apre i passaggi per aggiungerlo allo schermo iniziale e attivare le notifiche (o direttamente il interruttore se il tuo browser può già notificare).',
        'App web su iPhone e iPad: Impostazioni → Notifiche → «Apertura nell\'app iPhone» apre le notifiche dal vivo nell\'app TwitchUnblock (o TU Test) invece del sito.',
      ],
      fr: [
        'Notifications de live : l’app iPhone laisse ntfy et renvoie vers le site installé en web app. Son lien ouvre les étapes pour l’ajouter à l’écran d’accueil et activer les notifications (ou directement l’interrupteur si ton navigateur sait déjà notifier).',
        'Web app sur iPhone et iPad : Réglages → Notifications → « Ouvrir dans l’app iPhone » ouvre les notifications de live dans l’app TwitchUnblock (ou TU Test) plutôt que sur le site.',
      ],
      en: [
        'Live notifications: the iPhone app drops ntfy and sends you to the website installed as a web app. Its link opens the steps to add it to your Home Screen and turn notifications on (or the switch right away if your browser can already notify).',
        'Web app on iPhone and iPad: Settings → Notifications → “Open in the iPhone app” opens live notifications in the TwitchUnblock app (or TU Test) instead of the website.',
      ],
      es: [
        'Notificaciones de directos: la app de iPhone deja ntfy y te lleva al sitio instalado como app web. Su enlace abre los pasos para añadirlo a la pantalla de inicio y activar las notificaciones (o directamente el interruptor si tu navegador ya puede notificar).',
        'App web en iPhone y iPad: Ajustes → Notificaciones → «Abrir en la app de iPhone» abre las notificaciones de directos en la app TwitchUnblock (o TU Test) en lugar del sitio.',
      ],
      ru: [
        'Уведомления о трансляциях: приложение для iPhone отказывается от ntfy и предлагает сайт, установленный как веб-приложение. Его ссылка открывает шаги, чтобы добавить сайт на экран «Домой» и включить уведомления (или сразу переключатель, если браузер уже умеет уведомлять).',
        'Веб-приложение на iPhone и iPad: Настройки → Уведомления → «Открывать в приложении для iPhone» открывает уведомления о трансляциях в приложении TwitchUnblock (или TU Test), а не на сайте.',
      ],
      'zh-Hant': [
        '直播通知：iPhone App 不再使用 ntfy，改為引導你使用安裝成網頁 App 的網站。它的連結會開啟加入主畫面並開啟通知的步驟（如果你的瀏覽器已能通知，則直接開啟開關）。',
        'iPhone 與 iPad 上的網頁 App：設定 → 通知 →「在 iPhone App 中開啟」會在 TwitchUnblock App（或 TU Test）中開啟直播通知，而不是網站。',
      ],
    },
  },
  {
    version: '2026.10.30b',
    items: {
      it: [
        'Le liste rimangono solo quando si scorre (Top, categorie, VOD e clip di un canale): non è più necessario premere «Carregar más».',
        'Top di live: un menù di lingua proprio accanto, come nelle categorie.',
        'La mia fonte: l\'indirizzo del tuo proprio server luminous-ttv, in Impostazioni → Riproduttore, entra nell\'ordine delle fonti.',
        'Continuare a vedere disattivato: non rimane più nulla dei VOD in questo browser (posizioni e storico cancellato). Con un conto, tutto torna indietro se lo riattacchi.',
        'VOD: una qualità che il tuo browser non può riprodurre (HEVC o AV1, in Brave o Firefox per esempio) passa alla successiva, nello stesso momento, invece di interrompere la riproduzione.',
      ],
      fr: [
        'Les listes se poursuivent toutes seules en défilant (Top, catégories, VODs et clips d’une chaîne) : plus besoin de cliquer sur « Charger plus ».',
        'Top des lives : un menu de langue juste à côté, comme dans les catégories.',
        'Ma source : l’adresse de ton propre serveur luminous-ttv, dans Réglages → Lecteur, prend place dans l’ordre des sources.',
        'Reprendre les VODs coupé : plus rien sur les VODs ne reste dans ce navigateur (positions et historique effacés). Avec un compte, tout revient si tu le réactives.',
        'VODs : une qualité que ton navigateur ne sait pas lire (HEVC ou AV1, dans Brave ou Firefox par exemple) laisse la place à la suivante, au même instant, au lieu de bloquer la lecture.',
      ],
      en: [
        'Lists keep going by themselves as you scroll (Top, categories, a channel’s VODs and clips): no need to click “Load more” anymore.',
        'Top streams: a language menu right next to them, like in categories.',
        'My source: the address of your own luminous-ttv server, in Settings → Player, joins the order of live sources.',
        'Continue watching off: nothing about VODs stays in this browser anymore (positions and history erased). With an account, it all comes back if you turn it on again.',
        'VODs: a quality your browser can’t play (HEVC or AV1, in Brave or Firefox for instance) gives way to the next one, at the same moment, instead of stopping playback.',
      ],
      es: [
        'Las listas siguen solas al desplazarte (Top, categorías, VODs y clips de un canal): ya no hace falta pulsar «Cargar más».',
        'Top de directos: un menú de idioma justo al lado, como en las categorías.',
        'Mi fuente: la dirección de tu propio servidor luminous-ttv, en Ajustes → Reproductor, entra en el orden de las fuentes.',
        'Seguir viendo desactivado: ya no queda nada de los VODs en este navegador (posiciones e historial borrados). Con una cuenta, todo vuelve si lo reactivas.',
        'VODs: una calidad que tu navegador no puede reproducir (HEVC o AV1, en Brave o Firefox por ejemplo) da paso a la siguiente, en el mismo momento, en lugar de detener la reproducción.',
      ],
      ru: [
        'Списки продолжаются сами при прокрутке (Топ, категории, записи и клипы канала): больше не нужно нажимать «Загрузить ещё».',
        'Топ трансляций: меню языка прямо рядом, как в категориях.',
        'Мой источник: адрес вашего собственного сервера luminous-ttv в Настройки → Плеер добавляется в порядок источников.',
        '«Продолжить просмотр» выключен: в этом браузере больше ничего не остаётся о записях (позиции и история стёрты). С аккаунтом всё вернётся, если включить снова.',
        'Записи: качество, которое ваш браузер не может воспроизвести (HEVC или AV1, например в Brave или Firefox), уступает место следующему с того же момента, а не останавливает воспроизведение.',
      ],
      'zh-Hant': [
        '清單會在捲動時自動繼續載入（熱門直播、分類、頻道的 VOD 與剪輯）：不用再點「載入更多」。',
        '熱門直播：旁邊直接有語言選單，和分類一樣。',
        '我的來源：在 設定 → 播放器 填入你自己的 luminous-ttv 伺服器位址，它會加入來源順序。',
        '關閉「繼續觀看」：這個瀏覽器不再保留任何 VOD 資料（位置與紀錄會被清除）。有帳號的話，重新開啟後全部會回來。',
        'VOD：瀏覽器無法播放的畫質（例如 Brave 或 Firefox 中的 HEVC 或 AV1）會在同一時間點改用下一個畫質，不再讓播放中斷。',
      ],
    },
  },
  {
    version: '2026.10.30a',
    items: {
      it: [
        'L\'estensione TwitchUnblock Connect è in Firefox Add-ons: in Firefox, installala da lì (Ajustes → TwitchUnblock Connect) e poi si aggiorna da sola.',
      ],
      fr: [
        'L’extension TwitchUnblock Connect est sur Firefox Add-ons : sur Firefox, installe-la depuis là (Réglages → TwitchUnblock Connect), elle se met ensuite à jour toute seule.',
      ],
      en: [
        'The TwitchUnblock Connect extension is on Firefox Add-ons: on Firefox, install it from there (Settings → TwitchUnblock Connect), and it then updates itself.',
      ],
      es: [
        'La extensión TwitchUnblock Connect está en Firefox Add-ons: en Firefox, instálala desde allí (Ajustes → TwitchUnblock Connect) y después se actualiza sola.',
      ],
      ru: [
        'Расширение TwitchUnblock Connect теперь в Firefox Add-ons: в Firefox устанавливайте его оттуда (Настройки → TwitchUnblock Connect), дальше оно обновляется само.',
      ],
      'zh-Hant': [
        'TwitchUnblock Connect 擴充功能已上架 Firefox 附加元件：在 Firefox 上請從那裡安裝（設定 → TwitchUnblock Connect），之後會自動更新。',
      ],
    },
  },
  {
    version: '2026.10.27a',
    items: {
      it: [
        'Estensione Connect 0.3.0: pulsante «Clip» durante una diretta (il clip viene creato con il tuo account, al momento in cui il lettore mostra), e il suo link da copiare.',
        'La pagina «I miei Drop» mostra tutte le campagne del tuo account, in corso o in arrivo, con il pulsante «Riscatta». La trovi in Impostazioni → TwitchUnblock Connect oppure dal pulsante «Tutti i miei Drop» nella scheda dei Drop.',
        'Con l\'estensione, i punti, le casse, i risultati delle scommesse e i drop arrivano in diretta invece di essere rivelati ogni minuto.',
        'L\'estensione non richiede più l\'accesso ai tuoi occhiatelli.',
        'Diretto: altre tre fonti da scegliere in Ajustamenti → Riproduttore (PerfProd Asia, Proxy d\'Albania 2, Luminous Europa 2); se non cambi nulla, ognuna viene testata subito dopo la sua vicina.',
      ],
      fr: [
        'Extension Connect 0.3.0 : bouton « Clip » pendant un direct (le clip est créé avec ton compte, au moment que montre le lecteur), et son lien à copier.',
        'Page « Mes drops » (Réglages → TwitchUnblock Connect, ou « Tous mes drops » dans la carte drops) : toutes les campagnes de ton compte, commencées ou à venir, avec « Réclamer ».',
        'Avec l’extension, points, coffres, résultats des paris et drops arrivent en direct au lieu d’être relus chaque minute.',
        'L’extension ne demande plus l’accès à tes onglets.',
        'Direct : trois sources de plus à choisir dans Réglages → Lecteur (PerfProd Asie, Proxy Albanie 2, Luminous Europe 2) ; sans rien changer, chacune est essayée juste après sa voisine.',
      ],
      en: [
        'Connect extension 0.3.0: a “Clip” button during a live (the clip is made with your account, at the moment the player shows), and its link to copy.',
        '“My drops” page (Settings → TwitchUnblock Connect, or “All my drops” in the drops card): every campaign of your account, started or upcoming, with “Claim”.',
        'With the extension, points, chests, bet results and drops arrive live instead of being re-read every minute.',
        'The extension no longer asks for access to your tabs.',
        'Live: three more sources to pick in Settings → Player (PerfProd Asia, Albania proxy 2, Luminous Europe 2); if you change nothing, each one is tried right after its neighbor.',
      ],
      es: [
        'Extensión Connect 0.3.0: botón «Clip» durante un directo (el clip se crea con tu cuenta, en el momento que muestra el reproductor), y su enlace para copiar.',
        'Página «Mis drops» (Ajustes → TwitchUnblock Connect, o «Todos mis drops» en la tarjeta de drops): todas las campañas de tu cuenta, empezadas o próximas, con «Reclamar».',
        'Con la extensión, los puntos, cofres, resultados de apuestas y drops llegan en directo en lugar de releerse cada minuto.',
        'La extensión ya no pide acceso a tus pestañas.',
        'Directo: tres fuentes más para elegir en Ajustes → Reproductor (PerfProd Asia, Proxy de Albania 2, Luminous Europa 2); si no cambias nada, cada una se prueba justo después de su vecina.',
      ],
      ru: [
        'Расширение Connect 0.3.0: кнопка «Клип» во время трансляции (клип создаётся с вашего аккаунта, в момент, который показывает плеер), и ссылка на него для копирования.',
        'Страница «Мои дропы» (Настройки → TwitchUnblock Connect или «Все мои дропы» в карточке дропов): все кампании вашего аккаунта, начатые и предстоящие, с кнопкой «Забрать».',
        'С расширением баллы, сундуки, результаты ставок и дропы приходят в реальном времени, а не обновляются раз в минуту.',
        'Расширение больше не запрашивает доступ к вкладкам.',
        'Трансляции: ещё три источника на выбор в Настройки → Плеер (PerfProd Азия, Прокси в Албании 2, Luminous Европа 2); если ничего не менять, каждый пробуется сразу после соседнего.',
      ],
      'zh-Hant': [
        'Connect 擴充功能 0.3.0：直播時新增「剪輯」按鈕（用你的帳號在播放器顯示的時刻建立剪輯），並可複製連結。',
        '「我的掉寶」頁面（設定 → TwitchUnblock Connect，或掉寶卡片中的「我的所有掉寶」）：你帳號的所有活動，進行中或即將開始，附「領取」。',
        '有擴充功能時，點數、寶箱、預測結果與掉寶即時更新，不再每分鐘重新讀取。',
        '擴充功能不再要求存取你的分頁。',
        '直播：設定 → 播放器 中多了三個來源可選（PerfProd 亞洲、阿爾巴尼亞代理 2、Luminous 歐洲 2）；不做更改時，每個都會緊接在相鄰來源之後嘗試。',
      ],
    },
  },
  {
    version: '2026.10.26c',
    items: {
      it: [
        'Riproduttore: regolare «bassa latenza» (disattivato, il diretto va ~10 secondi indietro, senza tirare), e più margine solo quando il diretto passa attraverso il relay.',
        'Timer di spegnimento nel menu del lettore, e il titolo, il canale e i controlli sullo schermo di blocco e i tasti multimediali.',
        'VOD dal vivo: l\'ora reale di ogni momento accanto al contatore, e «Vai ad un\'ora» nel menu del lettore.',
        'Clips: «VOD completo» si apre al momento del clip, e «Download» salva il clip.',
        'Scarichi: un frammento che Twitch ha già cancellato viene saltato invece di far fallire l\'intero file.',
        'Estensione Connect 0.3.0: seguire un canale, tutta la diretta senza annunci con il tuo abbonamento, il tuo account come ultima risorsa se nessuna fonte risponde, e un clic per spesa.',
        'Due schede aperte non mettono più sotto pressione le impostazioni, e cambiare account non mescola più le liste di entrambi gli account.',
      ],
      fr: [
        'Lecteur : réglage « Faible latence » (coupé, le direct reste ~10 s derrière, sans saccades), et plus de marge toute seule quand le direct passe par le relais.',
        'Minuteur de veille dans le menu du lecteur, et le titre, la chaîne et les commandes sur l’écran verrouillé et les touches multimédia.',
        'VODs de direct : l’heure réelle de chaque instant à côté du compteur, et « Aller à une heure » dans le menu du lecteur.',
        'Clips : « VOD complète » s’ouvre au moment du clip, et « Télécharger » enregistre le clip.',
        'Téléchargement : un morceau déjà effacé par Twitch est sauté au lieu de faire échouer tout le fichier.',
        'Extension Connect 0.3.0 : suivre une chaîne, tout le direct sans pub avec ton abonnement, ton compte en dernier recours quand aucune source ne répond, et un clic par dépense.',
        'Deux onglets ouverts ne s’écrasent plus leurs réglages, et changer de compte ne mélange plus les listes des deux comptes.',
      ],
      en: [
        'Player: “Low latency” setting (off, the live stays ~10 s behind, without stutters), and more margin on its own when the live goes through the relay.',
        'Sleep timer in the player’s menu, and the title, channel and controls on the lock screen and media keys.',
        'Stream VODs: the real time of each moment next to the timer, and “Go to a time of day” in the player’s menu.',
        'Clips: “Full VOD” opens at the clip’s moment, and “Download” saves the clip.',
        'Downloads: a piece Twitch already deleted is skipped instead of failing the whole file.',
        'Connect extension 0.3.0: follow a channel, the whole live ad-free with your sub, your account as a last resort when no source answers, and one click per spend.',
        'Two open tabs no longer overwrite each other’s settings, and switching accounts no longer mixes both accounts’ lists.',
      ],
      es: [
        'Reproductor: ajuste «Baja latencia» (desactivado, el directo va ~10 s por detrás, sin tirones), y más margen solo cuando el directo pasa por el relé.',
        'Temporizador de apagado en el menú del reproductor, y el título, el canal y los controles en la pantalla de bloqueo y las teclas multimedia.',
        'VODs de directos: la hora real de cada momento junto al contador, e «Ir a una hora» en el menú del reproductor.',
        'Clips: «VOD completo» se abre en el momento del clip, y «Descargar» guarda el clip.',
        'Descargas: un fragmento que Twitch ya borró se salta en lugar de hacer fallar todo el archivo.',
        'Extensión Connect 0.3.0: seguir un canal, todo el directo sin anuncios con tu suscripción, tu cuenta como último recurso si ninguna fuente responde, y un clic por gasto.',
        'Dos pestañas abiertas ya no se pisan los ajustes, y cambiar de cuenta ya no mezcla las listas de ambas cuentas.',
      ],
      ru: [
        'Плеер: настройка «Низкая задержка» (если выключить, трансляция отстаёт ~10 с, без рывков), и сам добавляет запас, когда трансляция идёт через ретранслятор.',
        'Таймер сна в меню плеера, а также название, канал и управление на экране блокировки и мультимедийных клавишах.',
        'Записи трансляций: реальное время каждого момента рядом со счётчиком и «Перейти ко времени» в меню плеера.',
        'Клипы: «Полная запись» открывается на моменте клипа, а «Скачать» сохраняет клип.',
        'Загрузки: фрагмент, уже удалённый Twitch, пропускается, а не обрушивает весь файл.',
        'Расширение Connect 0.3.0: отслеживание каналов, вся трансляция без рекламы по вашей подписке, ваш аккаунт как последний вариант, если ни один источник не отвечает, и один клик на одну трату.',
        'Две открытые вкладки больше не перезаписывают настройки друг друга, а смена аккаунта больше не смешивает списки двух аккаунтов.',
      ],
      'zh-Hant': [
        '播放器：新增「低延遲」設定（關閉時直播約落後 10 秒，不會卡頓），直播經由中繼時也會自動多留緩衝。',
        '播放器選單新增睡眠計時器，鎖定畫面與多媒體鍵也會顯示標題、頻道與控制項。',
        '直播 VOD：計時器旁顯示每一刻的實際時間，播放器選單新增「跳到某個時刻」。',
        '剪輯：「完整 VOD」會在剪輯的時間點開啟，「下載」可儲存剪輯。',
        '下載：Twitch 已刪除的片段會被略過，不再讓整個檔案失敗。',
        'Connect 擴充功能 0.3.0：追隨頻道、用你的訂閱讓整場直播免廣告、沒有來源回應時改用你的帳號，且每次花費都需要一次點擊。',
        '開著兩個分頁時不再互相覆蓋設定，切換帳號也不再混合兩個帳號的清單。',
      ],
    },
  },
  {
    version: '2026.10.26b',
    items: {
      it: [
        'Impostazioni → «Continuare a guardare» : disattivato, il sito non ricorda più dove sei rimasto in un VOD (cominciano dall\'inizio), e scompaiono la fila «Continuare a vedere» e la barra morbida delle miniature. Se lo riaccompagni, ritorna quello che hai conservato.',
        'Appena bloccato dietro lo schermo pubblicitario di Twitch: quando l\'immagine si congela proprio dove il suono cambia formato, il lettore ricomincia a 3 secondi invece di 30.',
        'Auto-hosting (Docker): la variabile SITE_DEFAULTS fissa le impostazioni predefinite dei tuoi visitatori (lingua, cover, qualità…), come un oggetto JSON con i nomi della copia di sicurezza.',
      ],
      fr: [
        'Réglages → « Reprendre les VODs » : coupé, le site ne retient plus où tu t’es arrêté dans une VOD (elles partent du début), et la rangée « Reprendre » comme la barre violette des vignettes disparaissent. Ce qui était gardé revient si tu le réactives.',
        'Direct bloqué après l’écran de pub de Twitch : quand l’image reste figée juste au moment où le son change de format, le lecteur repart au bout de 3 s au lieu de 30.',
        'Auto-hébergement (Docker) : la variable SITE_DEFAULTS fixe les réglages par défaut de tes visiteurs (langue, accueil, qualité…), un objet JSON avec les noms de la sauvegarde.',
      ],
      en: [
        'Settings → “Continue watching”: turned off, the site no longer remembers where you stopped in a VOD (they start from the beginning), and the Continue watching row and the purple bar on thumbnails go away. What was kept comes back if you turn it on again.',
        'Live stuck after Twitch’s ad screen: when the picture freezes right where the sound changes format, the player starts again after 3 s instead of 30.',
        'Self-hosting (Docker): the SITE_DEFAULTS variable sets your visitors’ default settings (language, home, quality…), as a JSON object with the backup’s names.',
      ],
      es: [
        'Ajustes → «Seguir viendo»: desactivado, el sitio ya no recuerda dónde te quedaste en un VOD (empiezan desde el principio), y desaparecen la fila «Seguir viendo» y la barra morada de las miniaturas. Lo guardado vuelve si lo reactivas.',
        'Directo atascado tras la pantalla de anuncios de Twitch: cuando la imagen se congela justo donde el sonido cambia de formato, el reproductor vuelve a empezar a los 3 s en lugar de 30.',
        'Autoalojamiento (Docker): la variable SITE_DEFAULTS fija los ajustes por defecto de tus visitantes (idioma, portada, calidad…), como un objeto JSON con los nombres de la copia de seguridad.',
      ],
      ru: [
        'Настройки → «Продолжить просмотр»: если выключить, сайт больше не запоминает, где вы остановились в записи (записи начинаются с начала), а ряд «Продолжить просмотр» и фиолетовая полоска на превью исчезают. Сохранённое вернётся, если включить снова.',
        'Трансляция зависает после рекламного экрана Twitch: если изображение застывает ровно там, где меняется формат звука, плеер перезапускается через 3 с вместо 30.',
        'Самостоятельный хостинг (Docker): переменная SITE_DEFAULTS задаёт настройки по умолчанию для ваших посетителей (язык, главная, качество…) — JSON-объект с названиями из резервной копии.',
      ],
      'zh-Hant': [
        '設定 →「繼續觀看」：關閉後，網站不再記住你在 VOD 停下的位置（VOD 會從頭開始），「繼續觀看」列與縮圖上的紫色進度條也會消失。重新開啟後，先前保留的紀錄會回來。',
        'Twitch 廣告畫面後直播卡住：若畫面剛好在聲音格式改變的地方凍結，播放器會在 3 秒後重新開始，而不是 30 秒。',
        '自行架設（Docker）：SITE_DEFAULTS 變數可設定訪客的預設設定（語言、首頁、畫質…），格式為使用備份名稱的 JSON 物件。',
      ],
    },
  },
  {
    version: '2026.10.26a',
    items: {
      it: [
        'Diritti limitati a alcuni paesi: quando Twitch limita una diretta a pochi paesi (diritti di trasmissione, come una partita della NFL) e nessuna delle nostre fonti ha accesso, il sito lo dice chiaramente invece di «nessuna fonte risponde».',
        'Suono distorto dopo una pausa pubblicitaria: in alcuni canali, la voce dello streamer tornava come se passasse attraverso un modulatore di voce dietro lo schermo «Commercial break in progress». Quando il suono cambia di formato tra lo schermo di Twitch e il live, il lettore ricomincia a riprendere il formato corretto.',
      ],
      fr: [
        'Direct réservé à certains pays : quand Twitch limite un live à quelques pays (droits de diffusion, comme un match de NFL) et qu’aucune de nos sources n’y a accès, le site le dit clairement au lieu de « aucune source ne répond ».',
        'Son déformé après une pause pub : sur certaines chaînes, la voix du streamer revenait comme passée dans un « voice changer » après l’écran « Commercial break in progress ». Quand le son change de format entre l’écran de Twitch et le direct, le lecteur repart à neuf, au bon format.',
      ],
      en: [
        'Lives kept to some countries: when Twitch limits a live to a few countries (broadcast rights, like an NFL game) and none of our sources can reach it, the site now says so clearly instead of “no source is answering”.',
        'Distorted sound after an ad break: on some channels, the streamer’s voice came back as if through a voice changer after the “Commercial break in progress” screen. When the sound changes format between Twitch’s screen and the live, the player now starts afresh in the right format.',
      ],
      es: [
        'Directos limitados a algunos países: cuando Twitch limita un directo a unos pocos países (derechos de emisión, como un partido de la NFL) y ninguna de nuestras fuentes tiene acceso, el sitio ahora lo dice claramente en lugar de «ninguna fuente responde».',
        'Sonido distorsionado tras una pausa publicitaria: en algunos canales, la voz del streamer volvía como si pasara por un modulador de voz tras la pantalla «Commercial break in progress». Cuando el sonido cambia de formato entre la pantalla de Twitch y el directo, el reproductor ahora vuelve a empezar en el formato correcto.',
      ],
      ru: [
        'Трансляции только для некоторых стран: когда Twitch ограничивает трансляцию несколькими странами (права на трансляцию, например матч НФЛ) и ни один из наших источников не имеет к ней доступа, сайт теперь прямо говорит об этом вместо «ни один источник не отвечает».',
        'Искажённый звук после рекламной паузы: на некоторых каналах голос стримера после экрана «Commercial break in progress» звучал будто через модулятор голоса. Когда звук меняет формат между экраном Twitch и трансляцией, плеер теперь перезапускается в правильном формате.',
      ],
      'zh-Hant': [
        '限定部分國家的直播：當 Twitch 只在少數國家開放某場直播（轉播權，例如 NFL 比賽），而我們的來源都無法存取時，網站現在會清楚說明，而不是顯示「沒有來源回應」。',
        '廣告時段後聲音失真：在某些頻道，「Commercial break in progress」畫面結束後，實況主的聲音聽起來像經過變聲器。當 Twitch 畫面與直播之間的聲音格式不同時，播放器現在會以正確的格式重新開始。',
      ],
    },
  },
  {
    version: '2026.10.25c',
    items: {
      it: [
        'TwitchUnblock Connect: l\'estensione non si aggiorna da sola (si installa manualmente da GitHub). Quando uscirà una versione più recente della tua, una linea discreta in alto sul sito lo indicherà «» TwitchUnblock Connect 0.2.0 è disponibile (hai la 0.1.0) «», con il link di download e, in «Come aggiornare?», i passaggi per il tuo browser: sostituire il contenuto della cartella e ricaricare l\'estensione in Chrome, Edge o Brave, riinstallare con il nuovo zip in Firefox. Una volta chiuso, non torna per quella versione.',
        'Conto di utilizzo: il segnale del sito indica anche se c\'è l\'estensione TwitchUnblock Connect, con la sua versione e il suo browser (Chrome, Firefox o altro) «nessuna delle sue impostazioni o della tua sessione Twitch. La pagina /stats mostra quante persone la usano (oggi, tra 7 e 30 giorni), per versione e per browser. Come il resto del conto, Aggiusti → Uso →» Condividere il mio uso · lo disattiva.',
      ],
      fr: [
        'TwitchUnblock Connect : l’extension ne se met pas à jour toute seule (elle s’installe à la main depuis GitHub). Quand une version plus récente que la tienne est sortie, une ligne discrète en haut du site le dit — « TwitchUnblock Connect 0.2.0 est disponible (tu as 0.1.0) » —, avec le lien de téléchargement et, sous « Comment mettre à jour ? », la marche à suivre pour ton navigateur : remplacer le contenu du dossier puis recharger l’extension sous Chrome, Edge ou Brave, la réinstaller avec le nouveau zip sous Firefox. Fermée, elle ne revient plus pour cette version.',
        'Comptage d’usage : le signal du site dit aussi si l’extension TwitchUnblock Connect est là, avec sa version et son navigateur (Chrome, Firefox ou autre) — rien de ses réglages ni de ta session Twitch. La page /stats montre combien de personnes l’utilisent (aujourd’hui, sur 7 et 30 jours), par version et par navigateur. Comme le reste du comptage, Réglages → Utilisation → « Partager mon utilisation » le coupe.',
      ],
      en: [
        'TwitchUnblock Connect: the extension doesn’t update itself (it’s installed by hand from GitHub). When a newer version than yours is out, a discreet line at the top of the site says so — “TwitchUnblock Connect 0.2.0 is available (you have 0.1.0)” —, with the download link and, under “How to update?”, the steps for your browser: replace the folder’s content then reload the extension in Chrome, Edge or Brave, install it again from the new zip in Firefox. Once closed, it doesn’t come back for that version.',
        'Usage count: the site’s signal now also says whether the TwitchUnblock Connect extension is there, with its version and its browser (Chrome, Firefox or other) — nothing of its settings or your Twitch session. The /stats page shows how many people use it (today, over 7 and 30 days), by version and by browser. Like the rest of the count, Settings → Usage → “Share my usage” turns it off.',
      ],
      es: [
        'TwitchUnblock Connect: la extensión no se actualiza sola (se instala a mano desde GitHub). Cuando sale una versión más reciente que la tuya, una línea discreta arriba del sitio lo indica — «TwitchUnblock Connect 0.2.0 está disponible (tienes la 0.1.0)» —, con el enlace de descarga y, en «¿Cómo actualizar?», los pasos para tu navegador: sustituir el contenido de la carpeta y recargar la extensión en Chrome, Edge o Brave, volver a instalarla con el nuevo zip en Firefox. Una vez cerrada, no vuelve para esa versión.',
        'Recuento de uso: la señal del sitio indica también si está la extensión TwitchUnblock Connect, con su versión y su navegador (Chrome, Firefox u otro) — nada de sus ajustes ni de tu sesión de Twitch. La página /stats muestra cuántas personas la usan (hoy, en 7 y 30 días), por versión y por navegador. Como el resto del recuento, Ajustes → Uso → «Compartir mi uso» lo desactiva.',
      ],
      ru: [
        'TwitchUnblock Connect: расширение не обновляется само (оно устанавливается вручную с GitHub). Когда выходит версия новее вашей, вверху сайта появляется неброская строка — «Доступна версия TwitchUnblock Connect 0.2.0 (у вас 0.1.0)» — со ссылкой для скачивания, а в разделе «Как обновить?» — шаги для вашего браузера: в Chrome, Edge или Brave заменить содержимое папки и перезагрузить расширение, в Firefox — установить его заново из нового zip-архива. Если её закрыть, для этой версии она больше не появится.',
        'Статистика использования: сигнал сайта теперь сообщает и о том, установлено ли расширение TwitchUnblock Connect, — его версию и браузер (Chrome, Firefox или другой), но ничего из его настроек и вашей сессии Twitch. Страница /stats показывает, сколько людей им пользуется (сегодня, за 7 и 30 дней), по версиям и браузерам. Как и остальной подсчёт, это отключается в «Настройки → Статистика → Делиться статистикой».',
      ],
      'zh-Hant': [
        'TwitchUnblock Connect：擴充功能不會自動更新（它是從 GitHub 手動安裝的）。當有比你更新的版本推出時，網站頂端會出現一行不顯眼的提示——「TwitchUnblock Connect 0.2.0 已推出（你目前是 0.1.0）」——附上下載連結，並在「如何更新？」中說明你的瀏覽器該怎麼做：在 Chrome、Edge 或 Brave 中取代資料夾內容後重新載入擴充功能；在 Firefox 中用新的 zip 重新安裝。關閉後，這個版本就不會再出現。',
        '使用量統計：網站送出的訊號現在也會說明是否裝有 TwitchUnblock Connect 擴充功能，以及它的版本與瀏覽器（Chrome、Firefox 或其他）——不含它的任何設定，也不含你的 Twitch 工作階段。/stats 頁面會顯示有多少人在使用它（今天、7 天與 30 天內），並依版本與瀏覽器分列。和其他統計一樣，可在「設定 → 使用量 → 分享我的使用資料」中關閉。',
      ],
    },
  },
  {
    version: '2026.10.25b',
    items: {
      it: [
        'Qualità superiori (1440p o superiore) con l\'estensione TwitchUnblock Connect 0.2.0: Impostazioni → Riproduttore → «Qualità superiori». Nei canali che emettono al di sopra del 1080p (Enhanced Broadcasting), il live passa attraverso il tuo account Twitch e il menu qualità offre «1440p60 (Source)»…; HEVC e AV1 solo se il tuo browser li decodifica per hardware. Senza abbonamento o Turbo, durante le pause pubblicitarie di Twitch, la riproduzione passa alla fonte abituale (1080p al massimo) senza annunci e poi torna. La tua sessione di Twitch rimane nell\'estensione: il sito riceve solo le playlist del live, riscritte. Non in multi-live.',
        'Aggiornamento dell\'estensione (Aggiusta → TwitchUnblock Connect → Pagina dell\'estensione): la versione 0.2.0 fa anche avanzare i drop, poiché Twitch ha cambiato l\'indirizzo delle sue playlist.',
      ],
      fr: [
        'Qualités supérieures (1440p et plus) avec l’extension TwitchUnblock Connect 0.2.0 : Réglages → Lecteur → « Qualités supérieures ». Sur les chaînes qui diffusent au-dessus de 1080p (Enhanced Broadcasting), le direct passe par ton compte Twitch et le menu des qualités propose « 1440p60 (Source) »… ; HEVC et AV1 seulement si ton navigateur les décode en matériel. Sans abonnement ni Turbo, pendant les pauses pub de Twitch, la lecture passe sur la source habituelle (1080p au plus) sans pub, puis revient. Ta session Twitch reste dans l’extension : le site ne reçoit que les playlists du direct, réécrites. Pas dans le multi-live.',
        'Mets l’extension à jour (Réglages → TwitchUnblock Connect → Page de l’extension) : la 0.2.0 fait aussi de nouveau avancer les drops, Twitch ayant changé l’adresse de ses playlists.',
      ],
      en: [
        'Higher qualities (1440p and above) with the TwitchUnblock Connect extension 0.2.0: Settings → Player → “Higher qualities”. On channels streaming above 1080p (Enhanced Broadcasting), the live goes through your Twitch account and the quality menu offers “1440p60 (Source)”…; HEVC and AV1 only when your browser decodes them in hardware. Without a sub or Turbo, during Twitch ad breaks, playback switches to the usual source (1080p at most) without ads, then comes back. Your Twitch session stays in the extension: the site only gets the live’s playlists, rewritten. Not in multi-live.',
        'Update the extension (Settings → TwitchUnblock Connect → Extension page): 0.2.0 also gets drops moving again, as Twitch moved its playlists to a new address.',
      ],
      es: [
        'Calidades superiores (1440p o más) con la extensión TwitchUnblock Connect 0.2.0: Ajustes → Reproductor → «Calidades superiores». En los canales que emiten por encima de 1080p (Enhanced Broadcasting), el directo pasa por tu cuenta de Twitch y el menú de calidades ofrece «1440p60 (Source)»…; HEVC y AV1 solo si tu navegador los decodifica por hardware. Sin suscripción ni Turbo, durante las pausas publicitarias de Twitch, la reproducción pasa a la fuente habitual (1080p como máximo) sin anuncios y luego vuelve. Tu sesión de Twitch se queda en la extensión: el sitio solo recibe las playlists del directo, reescritas. No en el multi-live.',
        'Actualiza la extensión (Ajustes → TwitchUnblock Connect → Página de la extensión): la 0.2.0 también vuelve a hacer avanzar los drops, ya que Twitch cambió la dirección de sus playlists.',
      ],
      ru: [
        'Повышенное качество (1440p и выше) с расширением TwitchUnblock Connect 0.2.0: Настройки → Плеер → «Повышенное качество». На каналах, вещающих выше 1080p (Enhanced Broadcasting), трансляция идёт через ваш аккаунт Twitch, а в меню качества появляются «1440p60 (Source)» и другие; HEVC и AV1 — только если браузер декодирует их аппаратно. Без подписки и Turbo во время рекламных пауз Twitch воспроизведение переходит на обычный источник (не выше 1080p) без рекламы, а затем возвращается. Ваша сессия Twitch остаётся в расширении: сайт получает только переписанные плейлисты трансляции. Не в мульти-просмотре.',
        'Обновите расширение (Настройки → TwitchUnblock Connect → Страница расширения): версия 0.2.0 также снова продвигает дропы — Twitch сменил адрес своих плейлистов.',
      ],
      'zh-Hant': [
        '更高畫質（1440p 以上），需搭配 TwitchUnblock Connect 擴充功能 0.2.0：設定 → 播放器 →「更高畫質」。在 1080p 以上播出的頻道（Enhanced Broadcasting），直播會走你的 Twitch 帳號，畫質選單會出現「1440p60 (Source)」等選項；HEVC 與 AV1 只在瀏覽器能以硬體解碼時提供。沒有訂閱或 Turbo 時，Twitch 廣告時間會切到平常的來源（最高 1080p）無廣告播放，結束後再切回。你的 Twitch 工作階段留在擴充功能裡：網站只會收到改寫過的直播播放清單。多直播不適用。',
        '請更新擴充功能（設定 → TwitchUnblock Connect → 擴充功能頁面）：0.2.0 也讓掉寶進度重新推進——Twitch 更改了播放清單的位址。',
      ],
    },
  },
  {
    version: '2026.10.25a',
    items: {
      it: [
        'Selezionatore di emozioni: nuova scheda «Miei emozioni», la prima, quando sei entrato in chat. Riunisce tutti gli emo Twitch che il tuo account può utilizzare su qualsiasi canale «quelli dei canali a cui sei abbonato, Prime, Turbo e Global», raggruppati per canale con il tuo avatar: quello che stai guardando prima, gli altri in ordine alfabetico e poi Twitch. Un clic aggiunge uno al tuo messaggio, e la ricerca del selettore li trova anche. Le schede «Questo canale» e «Globales» sostituiscono le due parti della lista; quella del canale continua ad aprirsi prima.',
      ],
      fr: [
        'Sélecteur d’emotes : nouvel onglet « Mes emotes », en tête, quand tu es connecté au chat. Il réunit toutes les emotes Twitch que ton compte peut utiliser sur n’importe quelle chaîne — celles des chaînes où tu es abonné, Prime, Turbo et les globales —, rangées par chaîne avec son avatar : celle que tu regardes d’abord, les autres par ordre alphabétique, puis Twitch. Un clic en ajoute une à ton message, et la recherche du sélecteur les trouve aussi. Les onglets « Cette chaîne » et « Globales » remplacent les deux parties de la liste ; celui de la chaîne s’ouvre toujours en premier.',
      ],
      en: [
        'Emote picker: a new “Mine” tab, first, when you’re logged in to the chat. It gathers every Twitch emote your account can use on any channel — those of the channels you’re subscribed to, Prime, Turbo and the global ones —, grouped by channel with its avatar: the one you’re watching first, the others alphabetically, then Twitch. A click adds one to your message, and the picker’s search finds them too. “This channel” and “Global” tabs replace the list’s two parts; the channel’s tab still opens first.',
      ],
      es: [
        'Selector de emotes: nueva pestaña «Mis emotes», la primera, cuando has iniciado sesión en el chat. Reúne todos los emotes de Twitch que tu cuenta puede usar en cualquier canal — los de los canales a los que estás suscrito, Prime, Turbo y los globales —, agrupados por canal con su avatar: el que estás viendo primero, los demás por orden alfabético y luego Twitch. Un clic añade uno a tu mensaje, y la búsqueda del selector también los encuentra. Las pestañas «Este canal» y «Globales» sustituyen las dos partes de la lista; la del canal sigue abriéndose primero.',
      ],
      ru: [
        'Окно выбора эмоутов: новая вкладка «Мои эмоуты» — первая, когда вы вошли в чат. В ней собраны все эмоуты Twitch, которые ваш аккаунт может использовать на любом канале, — эмоуты каналов, на которые вы подписаны, Prime, Turbo и глобальные, — по каналам, с аватаром: сначала канал, который вы смотрите, затем остальные по алфавиту, потом Twitch. Нажатие добавляет эмоут в сообщение, и поиск в окне выбора их тоже находит. Вкладки «Этот канал» и «Глобальные» заменяют две части списка; вкладка канала по-прежнему открывается первой.',
      ],
      'zh-Hant': [
        '表情符號選擇器：登入聊天室後，最前面新增「我的表情符號」分頁。它收集你的帳號在任何頻道都能使用的所有 Twitch 表情符號——你訂閱的頻道的表情符號、Prime、Turbo 與全域表情符號——依頻道分組並附上頭像：先是你正在觀看的頻道，其他頻道依字母順序排列，最後是 Twitch。點一下即可加入訊息，選擇器的搜尋也找得到它們。「本頻道」與「全域」分頁取代原本清單的兩個部分；頻道分頁仍會最先開啟。',
      ],
    },
  },
  {
    version: '2026.10.23a',
    items: {
      it: [
        'Comandi bot di un canale disconnesso: la sua pagina ha ora un pulsante «Comandi bot», sotto «Discontato», che apre lo stesso elenco che nel chat «Nightbot, StreamElements, Fossabot e Moobot, con la ricerca», e un clic copia il comando. Il chat del lettore aperto su un canale disconnesso dà anche accesso. Fino ad ora, la lista era disponibile solo per una diretta.',
      ],
      fr: [
        'Commandes des bots d’une chaîne hors ligne : sa page a maintenant un bouton « Commandes des bots », sous « Hors ligne », qui ouvre la même liste que dans le chat — Nightbot, StreamElements, Fossabot et Moobot, avec la recherche —, et un clic copie la commande. Le chat du lecteur ouvert sur une chaîne hors ligne y donne accès aussi. Jusqu’ici, la liste n’était là que pendant un direct.',
      ],
      en: [
        'Bot commands of an offline channel: its page now has a “Bot commands” button, under “Offline”, that opens the same list as in the chat — Nightbot, StreamElements, Fossabot and Moobot, with search —, and a click copies the command. The player’s chat, when opened on an offline channel, gives access to it too. Until now, the list was only there during a live.',
      ],
      es: [
        'Comandos de bots de un canal desconectado: su página tiene ahora un botón «Comandos de bots», bajo «Desconectado», que abre la misma lista que en el chat — Nightbot, StreamElements, Fossabot y Moobot, con la búsqueda —, y un clic copia el comando. El chat del reproductor abierto en un canal desconectado también da acceso a ella. Hasta ahora, la lista solo estaba disponible durante un directo.',
      ],
      ru: [
        'Команды ботов канала не в сети: на его странице теперь есть кнопка «Команды ботов» (под «Не в сети»), которая открывает тот же список, что и в чате, — Nightbot, StreamElements, Fossabot и Moobot, с поиском, — а нажатие копирует команду. Чат плеера, открытого на канале не в сети, тоже даёт к нему доступ. Раньше список был доступен только во время эфира.',
      ],
      'zh-Hant': [
        '離線頻道的機器人指令：頻道頁的「離線」下方新增「機器人指令」按鈕，會開啟和聊天室中相同的清單（Nightbot、StreamElements、Fossabot 與 Moobot，可搜尋），點一下即可複製指令。在離線頻道上開啟的播放器聊天室也能使用。以前只有直播時才看得到這份清單。',
      ],
    },
  },
  {
    version: '2026.10.22a',
    items: {
      it: [
        'Direct su iPad (e Safari su Mac): il lettore gestisce ora da solo la memoria video anche in direct, come nei VOD, con una versione più recente del suo motore (hls.js 1.5.20). Su iPad, una lunga diretta continuava a far chiudere Safari dopo pochi minuti, fino al punto di doverlo uscire per far funzionare di nuovo.',
        'Lungi indirizzi, quindi: su iPad e iPhone il chat conserva 150 messaggi invece di 300, come Twitch «ogni emo animato che segue la pagina pesa nella memoria di Safari», solo gli ultimi GIF rimangono immagini (le più vecchie tornano al suo testo) e il selezionatore di emo viene vuoto quando si chiude.',
        'VOD su Safari su Mac (e iPad): la riproduzione non inizia più a tirare dopo un po\'. Il riproduttore gestisce da solo la memoria video invece di lasciare che Safari la interrompa ogni 20 secondi circa, e un VOD non rimane più congelato dopo un salto in Safari 27.',
        'Il registro degli errori (Rettifica → Acerca, allegato ai tuoi rapporti) annota ora lo stato della riproduzione quando inizia a dare tira «tagli, fotogrammi persi, buffer, riparazioni» e quando segnala un problema: ciò che è necessario per comprendere dei tiri che non lasciano errori. Non include niente di personale.',
        'Nascondere un emote: clicca su di esso nel chat (o mantengilo premuto) e poi su «Nascondere questo emote» nella tua scheda «da lì viene visualizzato come la tua parola, qualunque sia la sua origine, in diretta e nel chat dei VOD. → Configurazioni Chat →» Emozioni nascoste · li riunisce per rivelare. L\'elenco segue il tuo account (aggiustamenti sincronizzati), app iPhone inclusa.',
        'Il sito è già in cinese tradizionale (繁體中文), grazie a trend0522: un browser configurato in cinese lo apre direttamente in quella lingua, e Ajustamenti → Lingua consente di cambiarlo.',
      ],
      fr: [
        'Directs sur iPad (et Safari sur Mac) : le lecteur tient maintenant lui-même la mémoire vidéo des directs aussi, comme pour les VODs, avec une version plus récente de son moteur (hls.js 1.5.20). Sur iPad, un long direct faisait encore planter Safari au bout de quelques minutes, au point de devoir le quitter pour qu’il reparte.',
        'Longs directs, suite : sur iPad et iPhone, le chat garde 150 messages au lieu de 300, comme Twitch — chaque emote animée encore dans la page pèse sur la mémoire de Safari —, seuls les derniers GIF restent des images (les plus anciens redeviennent leur texte), et le sélecteur d’emotes se vide une fois fermé.',
        'VODs dans Safari sur Mac (et iPad) : la lecture ne se met plus à saccader au bout d’un moment. Le lecteur tient lui-même sa mémoire vidéo au lieu de laisser Safari l’interrompre toutes les 20 secondes environ, et une VOD ne reste plus figée après un saut sous Safari 27.',
        'Le journal des erreurs (Réglages → À propos, joint à tes signalements) note maintenant l’état de la lecture quand elle se met à saccader — décrochages, images perdues, mémoire tampon, réparations — et au moment où tu signales un problème : de quoi comprendre un saccadement qui ne laisse aucune erreur. Rien de personnel n’y figure.',
        'Masquer une emote : clique dessus dans le chat (ou appuie longuement), puis « Masquer cette emote » dans sa fiche — elle s’affiche ensuite comme son mot, quelle que soit sa source, en direct comme dans le chat des VODs. Réglages → Chat → « Emotes masquées » pour les retrouver et les réafficher. La liste suit ton compte (réglages synchronisés), app iPhone comprise.',
        'Le site existe maintenant en chinois traditionnel (繁體中文), grâce à trend0522 : un navigateur réglé en chinois l’ouvre directement dans cette langue, et Réglages → Langue permet d’en changer.',
      ],
      en: [
        'Lives on iPad (and Safari on Mac): the player now keeps the video buffer of lives itself too, like VODs, with a newer version of its engine (hls.js 1.5.20). On iPad, a long live still crashed Safari after a few minutes, to the point of having to quit it to get it going again.',
        'Long lives, continued: on iPad and iPhone the chat keeps 150 messages instead of 300, like Twitch — every animated emote still in the page weighs on Safari’s memory —, only the latest GIFs stay images (older ones turn back into their text), and the emote picker empties once closed.',
        'VODs in Safari on Mac (and iPad): playback no longer starts stuttering after a while. The player now keeps its video buffer itself instead of letting Safari interrupt it every 20 seconds or so, and a VOD no longer freezes after a jump in Safari 27.',
        'The error log (Settings → About, attached to your reports) now notes the playback’s state when it starts stuttering — stalls, dropped frames, buffer, repairs — and when you report a problem: enough to understand stutter that leaves no error behind. Nothing personal goes in it.',
        'Hide an emote: click it in the chat (or long-press it), then “Hide this emote” in its card — from then on it shows as its word, whatever its source, in lives and in the VOD chat. Settings → Chat → “Hidden emotes” lists them so you can show them again. The list follows your account (synced settings), iPhone app included.',
        'The site now speaks Traditional Chinese (繁體中文), thanks to trend0522: a browser set to Chinese opens it in that language, and Settings → Language lets you switch.',
      ],
      es: [
        'Directos en iPad (y Safari en Mac): el reproductor ahora gestiona él mismo la memoria de vídeo también en los directos, como en los VOD, con una versión más reciente de su motor (hls.js 1.5.20). En iPad, un directo largo seguía haciendo que Safari se cerrara a los pocos minutos, hasta el punto de tener que salir de él para que volviera a funcionar.',
        'Directos largos, continuación: en iPad y iPhone el chat guarda 150 mensajes en lugar de 300, como Twitch — cada emote animado que sigue en la página pesa en la memoria de Safari —, solo los últimos GIF siguen siendo imágenes (los más antiguos vuelven a ser su texto) y el selector de emotes se vacía al cerrarse.',
        'VOD en Safari en Mac (y iPad): la reproducción ya no empieza a dar tirones al cabo de un rato. El reproductor gestiona él mismo su memoria de vídeo en lugar de dejar que Safari la interrumpa cada 20 segundos más o menos, y un VOD ya no se queda congelado tras un salto en Safari 27.',
        'El registro de errores (Ajustes → Acerca de, adjunto a tus reportes) anota ahora el estado de la reproducción cuando empieza a dar tirones — cortes, fotogramas perdidos, búfer, reparaciones — y cuando reportas un problema: lo necesario para entender unos tirones que no dejan ningún error. No incluye nada personal.',
        'Ocultar un emote: haz clic en él en el chat (o mantenlo pulsado) y luego en «Ocultar este emote» en su ficha — a partir de ahí se muestra como su palabra, sea cual sea su origen, en directo y en el chat de los VOD. Ajustes → Chat → «Emotes ocultos» los reúne para volver a mostrarlos. La lista sigue a tu cuenta (ajustes sincronizados), app de iPhone incluida.',
        'El sitio ya está en chino tradicional (繁體中文), gracias a trend0522: un navegador configurado en chino lo abre directamente en ese idioma, y Ajustes → Idioma permite cambiarlo.',
      ],
      ru: [
        'Эфиры на iPad (и в Safari на Mac): плеер теперь сам управляет видеобуфером и в эфирах, как в VOD, с более новой версией своего движка (hls.js 1.5.20). На iPad долгий эфир всё ещё через несколько минут приводил к падению Safari — настолько, что его приходилось закрывать, чтобы всё снова заработало.',
        'Долгие эфиры, продолжение: на iPad и iPhone чат хранит 150 сообщений вместо 300, как Twitch, — каждый анимированный эмоут, оставшийся на странице, занимает память Safari, — картинками остаются только последние GIF (более старые снова становятся текстом), а окно выбора эмоутов очищается после закрытия.',
        'VOD в Safari на Mac (и iPad): воспроизведение больше не начинает дёргаться через некоторое время. Плеер теперь сам управляет своим видеобуфером, а не позволяет Safari прерывать его примерно каждые 20 секунд, и VOD больше не замирает после перемотки в Safari 27.',
        'Журнал ошибок (Настройки → О проекте, прикрепляется к вашим сообщениям) теперь записывает состояние воспроизведения, когда оно начинает дёргаться, — подвисания, пропущенные кадры, буфер, восстановления — и в момент, когда вы сообщаете о проблеме: этого хватает, чтобы разобраться в рывках, которые не оставляют ошибок. Ничего личного туда не попадает.',
        'Скрыть эмоут: нажмите на него в чате (или удерживайте), затем «Скрыть этот эмоут» в его карточке — дальше он показывается словом, откуда бы он ни был, и в эфире, и в чате VOD. Настройки → Чат → «Скрытые эмоуты» — их список, чтобы вернуть их. Список следует за вашим аккаунтом (синхронизация настроек), включая приложение для iPhone.',
        'Сайт теперь доступен на традиционном китайском (繁體中文) — спасибо trend0522: браузер с китайским языком сразу открывает его на нём, а сменить язык можно в Настройки → Язык.',
      ],
      'zh-Hant': [
        'iPad（以及 Mac 上的 Safari）的直播：播放器現在也像 VOD 一樣，自己管理直播的影片緩衝，並換上較新版本的播放引擎（hls.js 1.5.20）。在 iPad 上，長時間的直播仍會在幾分鐘後讓 Safari 當掉，甚至得完全關閉 Safari 才能恢復。',
        '長時間直播（續）：在 iPad 與 iPhone 上，聊天室只保留 150 則訊息而不是 300 則，和 Twitch 一樣——頁面上每個還在的動態表情符號都會佔用 Safari 的記憶體——只有最新的幾張 GIF 會保留為圖片（較舊的會變回文字），表情符號選單關閉後也會清空。',
        'Mac（與 iPad）上 Safari 的 VOD：播放不會再過一陣子就開始卡頓。播放器改為自己管理影片緩衝，不再讓 Safari 大約每 20 秒打斷一次；在 Safari 27 中跳轉後，VOD 也不會再卡住不動。',
        '錯誤日誌（設定 → 關於，會附在你的回報中）現在會在播放開始卡頓時記錄播放狀態——停頓、掉格、緩衝、修復——以及你回報問題的當下：足以了解那些沒留下任何錯誤的卡頓。其中不含任何個人資料。',
        '隱藏表情符號：在聊天室點一下它（或長按），再在它的資訊卡中點「隱藏這個表情符號」——之後不論來源，它都會顯示為文字，直播與 VOD 聊天室都一樣。在「設定 → 聊天室 → 已隱藏的表情符號」可以找到並重新顯示。這份清單會跟著你的帳號（同步設定），iPhone app 也一樣。',
        '網站現在提供繁體中文版，感謝 trend0522：瀏覽器設為中文時會直接以中文開啟，也可以在「設定 → 語言」切換。',
      ],
    },
  },
  {
    version: '2026.10.20d',
    items: {
      it: [
        'TwitchUnblock Connect, un\'estensione per il browser del tuo computer (Ajustes → TwitchUnblock Connect, con il link di installazione): durante una diretta, il sito finalmente guadagna i tuoi punti del canale mentre guardi (saldo e traccia di visualizzazione sopra la chat), rivendica le casse «o ti lascia fare con un clic», si unisce ai raid per ottenere il suo bonus e ti lascia scommettere sulle previsioni (quantità e poi conferma) e votare sui sondaggi di Twitch, dalla chat del lettore. La tua sessione di Twitch rimane nell\'estensione: nulla passa sui server di TwitchUnblock. Senza l\'estensione, non cambia nulla.',
        'TwitchUnblock Connect, poi: tocca il tuo saldo per vedere i premi del canale (in grigio se ti mancano punti, o se sono in pausa, esauriti o in ricarica, con il tempo rimanente), che vengono rimborsati dopo una conferma «con il tuo messaggio quando il premio lo richiede. E le gocce: la scheda della campagna mostra il tuo progresso in ogni goccia (barra e minuti), ciò che è già richiesto e un pulsante» Clamar · ; mentre guardi, l\'estensione fa avanzare le gocce (e le richiede da sola se lo scegli), con un piccolo avviso per ogni goccia richiesto.',
        'Direzioni lunghe: il lettore conserva molto meno video in memoria «dietro l\'immagine, 10 secondi invece di 90 su iPad e iPhone (30 secondi sul computer), e ciò che carica in anticipo ha anche un limite», e il chat non accumula più migliaia di messaggi finché la pagina è nascosta. Su iPad, una diretta a 1080p faceva chiudere Safari circa ogni 20 minuti.',
        'Riproduzione bloccata: dopo un errore che il riproduttore non sa risolvere, o una diretta congelata di 30 secondi senza alcun errore, ricomincia solo (tre volte in 5 minuti al massimo) invece di rimanere congelata fino a quando non ricarichi la pagina. Se è il canale che smette di inviare l\'immagine (corta o ricongiungimento dello stramer), basta aspettare che il live riprenda, e il chat sincronizzato continua a procedere invece di accumulare i suoi messaggi fino ad allora.',
      ],
      fr: [
        'TwitchUnblock Connect, une extension pour ton navigateur d’ordinateur (Réglages → TwitchUnblock Connect, avec le lien d’installation) : pendant un direct, le site gagne enfin tes points de chaîne en regardant (solde et série de visionnage en haut du chat), réclame les coffres — ou te laisse le faire d’un clic —, rejoint les raids pour leur bonus, et te laisse miser sur les prédictions (montant, puis confirmation) et voter aux sondages Twitch, depuis le chat du lecteur. Ta session Twitch reste dans l’extension : rien ne passe par les serveurs de TwitchUnblock. Sans l’extension, rien ne change.',
        'TwitchUnblock Connect, suite : en touchant ton solde, les récompenses de la chaîne (grisées si tes points manquent, ou si elles sont en pause, épuisées ou en recharge, avec le temps restant), à échanger après une confirmation — avec ton message quand la récompense en demande un. Et les drops : la carte de la campagne montre ta progression par drop (barre et minutes), ce qui est réclamé et un bouton « Réclamer » ; pendant que tu regardes, l’extension fait avancer les drops (et les réclame d’elle-même si tu l’as choisi), avec un petit avis à chaque drop réclamé.',
        'Longs directs : le lecteur garde bien moins de vidéo en mémoire — derrière l’image, 10 s au lieu de 90 sur iPad et iPhone (30 s sur ordinateur), et l’avance est bornée elle aussi —, et le chat n’empile plus des milliers de messages quand la page est masquée. Sur iPad, un direct en 1080p faisait planter Safari toutes les 20 minutes environ.',
        'Lecture bloquée : après une erreur que le lecteur ne sait pas réparer, ou un direct figé 30 s sans aucune erreur, il repart de lui-même (trois fois en 5 minutes au plus) au lieu de rester figé jusqu’au rechargement de la page. Si c’est la chaîne qui n’envoie plus d’images (coupure ou reconnexion du streamer), il attend simplement que le direct reprenne, et le chat synchronisé continue de défiler au lieu d’empiler ses messages jusqu’à la reprise.',
      ],
      en: [
        'TwitchUnblock Connect, an extension for your desktop browser (Settings → TwitchUnblock Connect, with the install link): during a live, the site now earns your channel points while you watch (balance and watch streak at the top of the chat), claims the bonus chests — or lets you do it in one click —, joins raids for their bonus, and lets you bet on predictions (amount, then confirmation) and vote in Twitch polls, right from the player’s chat. Your Twitch session stays in the extension: nothing goes through TwitchUnblock’s servers. Without the extension, nothing changes.',
        'TwitchUnblock Connect, continued: tap your balance for the channel’s rewards (greyed out when you’re short on points, or when they’re paused, out of stock or on cooldown, with the time left), redeemed after a confirmation — with your message when the reward asks for one. And drops: the campaign card shows your progress for each drop (bar and minutes), what’s claimed and a “Claim” button; while you watch, the extension moves the drops forward (and claims them itself if you chose so), with a small notice for each drop claimed.',
        'Long lives: the player keeps much less video in memory — behind the picture, 10 s instead of 90 on iPad and iPhone (30 s on a computer), and what it loads ahead is capped too — and the chat no longer piles up thousands of messages while the page is hidden. On iPad, a 1080p live used to crash Safari every 20 minutes or so.',
        'Stuck playback: after an error the player can’t repair, or a live frozen for 30 s without any error, it restarts on its own (up to three times in 5 minutes) instead of staying frozen until you reload the page. When it’s the channel that stops sending video (the streamer’s connection dropped or is reconnecting), it simply waits for the live to resume, and the synced chat keeps flowing instead of piling up its messages until then.',
      ],
      es: [
        'TwitchUnblock Connect, una extensión para el navegador de tu ordenador (Ajustes → TwitchUnblock Connect, con el enlace de instalación): durante un directo, el sitio por fin gana tus puntos del canal mientras miras (saldo y racha de visualización arriba del chat), reclama los cofres — o te deja hacerlo con un clic —, se une a los raids para conseguir su bonificación y te deja apostar en las predicciones (cantidad y luego confirmación) y votar en las encuestas de Twitch, desde el chat del reproductor. Tu sesión de Twitch se queda en la extensión: nada pasa por los servidores de TwitchUnblock. Sin la extensión, no cambia nada.',
        'TwitchUnblock Connect, continuación: toca tu saldo para ver las recompensas del canal (en gris si te faltan puntos, o si están en pausa, agotadas o en recarga, con el tiempo restante), que se canjean tras una confirmación — con tu mensaje cuando la recompensa lo pide. Y los drops: la tarjeta de la campaña muestra tu progreso en cada drop (barra y minutos), lo que ya está reclamado y un botón «Reclamar»; mientras miras, la extensión hace avanzar los drops (y los reclama sola si así lo elegiste), con un pequeño aviso por cada drop reclamado.',
        'Directos largos: el reproductor guarda mucho menos vídeo en memoria — detrás de la imagen, 10 s en lugar de 90 en iPad y iPhone (30 s en el ordenador), y lo que carga por adelantado también tiene un límite —, y el chat ya no acumula miles de mensajes mientras la página está oculta. En iPad, un directo en 1080p hacía que Safari se cerrara cada 20 minutos más o menos.',
        'Reproducción bloqueada: tras un error que el reproductor no sabe reparar, o un directo congelado 30 s sin ningún error, vuelve a arrancar solo (tres veces en 5 minutos como máximo) en lugar de quedarse congelado hasta que recargues la página. Si es el canal el que deja de enviar imagen (corte o reconexión del streamer), simplemente espera a que el directo se reanude, y el chat sincronizado sigue avanzando en lugar de acumular sus mensajes hasta entonces.',
      ],
      ru: [
        'TwitchUnblock Connect — расширение для браузера на компьютере (Настройки → TwitchUnblock Connect, там же ссылка для установки): во время эфира сайт теперь начисляет вам баллы канала за просмотр (баланс и серия просмотров вверху чата), забирает сундуки — или даёт сделать это одним нажатием, — присоединяется к рейдам ради их бонуса и позволяет делать ставки в прогнозах (сумма, затем подтверждение) и голосовать в опросах Twitch прямо из чата плеера. Ваша сессия Twitch остаётся в расширении: ничего не проходит через серверы TwitchUnblock. Без расширения ничего не меняется.',
        'TwitchUnblock Connect, продолжение: нажмите на баланс, чтобы увидеть награды канала (серые, если не хватает баллов или если награда на паузе, закончилась или перезаряжается, с оставшимся временем); обмен — после подтверждения и с вашим сообщением, если награда его требует. И дропы: карточка кампании показывает ваш прогресс по каждому дропу (полоса и минуты), что уже получено, и кнопку «Забрать»; пока вы смотрите, расширение продвигает дропы (и само забирает их, если вы так настроили), с коротким уведомлением о каждом полученном дропе.',
        'Долгие эфиры: плеер держит в памяти гораздо меньше видео — позади картинки 10 с вместо 90 на iPad и iPhone (30 с на компьютере), и запас вперёд тоже ограничен, — а чат больше не копит тысячи сообщений, пока страница скрыта. На iPad эфир в 1080p примерно каждые 20 минут приводил к падению Safari.',
        'Зависшее воспроизведение: после ошибки, которую плеер не может исправить, или если эфир застыл на 30 с без единой ошибки, он сам перезапускается (не больше трёх раз за 5 минут), а не остаётся замершим до перезагрузки страницы. Если же видео перестал присылать сам канал (у стримера оборвалась связь или он переподключается), плеер просто ждёт, пока эфир возобновится, а синхронизированный чат идёт дальше, а не копит сообщения до возобновления.',
      ],
    },
  },
  {
    version: '2026.10.20c',
    items: {
      it: [
        'Chat sincronizzato con il video, come nell\'app iPhone: durante un live, ogni messaggio aspetta il ritardo dell\'immagine rispetto al live (meno di 2 secondi, 60 secondi al massimo). Il ritardo segue immediatamente un\'arrestazione, e quando torni verso il live, i messaggi in attesa vengono in ordine in pochi secondi. I tuoi messaggi, gli annunci di chat e i banner (il messaggio fisso incluso) vengono visualizzati immediatamente. Sopra il chat, «−6 s» mostra il ritardo: un clic disabilita o riabilita la sincronizzazione (anche in Settings → Chat, attivato per impostazione predefinita).',
        'Canali fissi: le loro trasmissioni sono seguite in seguito e ora sono ordinate tra loro per spettatori. Per mantenere l\'ordine in cui le hai fissate, disabilitare «Figures ordinate da spettatori» nelle impostazioni (proprio di questo dispositivo).',
        'Un clic sulla scheda che è già aperta (o sul logo, da Scopri) torna lentamente all\'inizio della pagina.',
      ],
      fr: [
        'Chat synchronisé avec la vidéo, comme dans l’app iPhone : pendant un direct, chaque message attend le retard de l’image sur le direct (moins 2 s, 60 s au plus). Ce retard suit aussitôt un calage, et quand tu reviens vers le direct, les messages en attente sortent dans l’ordre en quelques secondes. Tes messages, les avis du chat et les bandeaux (message épinglé compris) s’affichent tout de suite. En haut du chat, « ⏱ −6 s » montre le retard : un clic coupe ou rallume la synchro (aussi dans Réglages → Chat, activée par défaut).',
        'Chaînes épinglées : leurs directs restent en tête des suivies, et sont maintenant triés entre eux par spectateurs. Pour garder l’ordre d’épinglage, coupe « Épinglées triées par spectateurs » dans les réglages (propre à cet appareil).',
        'Un clic sur l’onglet déjà ouvert (ou sur le logo, depuis Découvrir) ramène la page en haut, en douceur.',
      ],
      en: [
        'Chat synced with the video, like in the iPhone app: during a live, each message waits for the video’s delay behind the live edge (minus 2 s, 60 s at most). The delay follows a stall right away, and when you move back toward live, waiting messages come out in order within a few seconds. Your own messages, chat notices and banners (the pinned message included) show up immediately. At the top of the chat, “⏱ −6 s” shows the delay: click it to turn syncing off or back on (also in Settings → Chat, on by default).',
        'Pinned channels: their lives stay at the top of Following, and are now sorted among themselves by viewers. To keep the order you pinned them in, turn off “Pinned sorted by viewers” in the settings (per device).',
        'Clicking the tab you’re already on (or the logo, from Discover) smoothly scrolls the page back to the top.',
      ],
      es: [
        'Chat sincronizado con el vídeo, como en la app de iPhone: durante un directo, cada mensaje espera el retraso de la imagen respecto al directo (menos 2 s, 60 s como máximo). El retraso sigue enseguida un parón, y cuando vuelves hacia el directo, los mensajes en espera salen en orden en pocos segundos. Tus mensajes, los avisos del chat y los banners (el mensaje fijado incluido) aparecen de inmediato. Arriba del chat, «⏱ −6 s» muestra el retraso: un clic desactiva o reactiva la sincronización (también en Ajustes → Chat, activada por defecto).',
        'Canales fijados: sus directos siguen arriba en Seguidos y ahora se ordenan entre sí por espectadores. Para mantener el orden en que los fijaste, desactiva «Fijados ordenados por espectadores» en los ajustes (propio de este dispositivo).',
        'Un clic en la pestaña que ya está abierta (o en el logo, desde Descubrir) vuelve suavemente al principio de la página.',
      ],
      ru: [
        'Чат синхронизирован с видео, как в приложении для iPhone: во время эфира каждое сообщение ждёт, пока изображение догонит его (задержка видео относительно эфира минус 2 с, не больше 60 с). Задержка сразу учитывает подвисание, а когда вы возвращаетесь ближе к эфиру, ожидающие сообщения выходят по порядку за несколько секунд. Ваши сообщения, уведомления чата и баннеры (включая закреплённое сообщение) появляются сразу. Вверху чата «⏱ −6 с» показывает задержку: нажатие выключает или снова включает синхронизацию (также в Настройки → Чат, включено по умолчанию).',
        'Закреплённые каналы: их эфиры остаются вверху отслеживаемых и теперь сортируются между собой по числу зрителей. Чтобы сохранить порядок закрепления, выключите «Закреплённые по числу зрителей» в настройках (только для этого устройства).',
        'Нажатие на уже открытую вкладку (или на логотип со страницы «Обзор») плавно возвращает страницу наверх.',
      ],
    },
  },
  {
    version: '2026.10.20b',
    items: {
      it: [
        'Condividi: sotto il lettore, «Share» copia il link di Twitch di ciò che vedi (un VOD al momento in cui vai, un live, un clip), o quello del sito, che riavvia il VOD nello stesso momento. Un messaggio conferma la copia; sul cellulare si apre il menu di condivisione del sistema.',
        'Orario dei canali: una scheda «Orario» nella pagina di un canale che ne ha uno (prossimamente diretta al giorno e all\'ora del tuo dispositivo, durata, titolo, categoria, fasce settimanali o cancellate, vacanze) e, in un canale disconnesso, la linea «Prossima diretta: Martedì · 20:00». Un canale senza orario non mostra altro.',
      ],
      fr: [
        'Partager : sous le lecteur, « Partager » copie le lien Twitch de ce que tu regardes (une VOD à l’instant où tu en es, un direct, un clip), ou celui du site, qui rouvre la VOD au même instant. Un message confirme la copie ; sur téléphone, c’est la feuille de partage du système qui s’ouvre.',
        'Planning des chaînes : un onglet « Planning » sur la page d’une chaîne qui en a un (prochains lives au jour et à l’heure de ton appareil, durée, titre, catégorie, créneaux répétés chaque semaine ou annulés, vacances), et sur une chaîne hors ligne, la ligne « Prochain live : mardi · 20:00 ». Une chaîne sans planning n’affiche rien de plus.',
      ],
      en: [
        'Share: under the player, “Share” copies the Twitch link of what you’re watching (a VOD at the moment you’re at, a live, a clip), or the site’s own link, which reopens the VOD at the same moment. A message confirms the copy; on phones, the system share sheet opens instead.',
        'Channel schedules: a “Schedule” tab on the page of a channel that has one (upcoming streams in your device’s day and time, length, title, category, weekly or canceled slots, vacations), and on an offline channel, a “Next stream: Tuesday · 8:00 PM” line. A channel without a schedule shows nothing more.',
      ],
      es: [
        'Compartir: bajo el reproductor, «Compartir» copia el enlace de Twitch de lo que ves (un VOD en el momento en que vas, un directo, un clip), o el del sitio, que vuelve a abrir el VOD en el mismo momento. Un mensaje confirma la copia; en el móvil se abre el menú para compartir del sistema.',
        'Horario de los canales: una pestaña «Horario» en la página de un canal que tiene uno (próximos directos en el día y la hora de tu dispositivo, duración, título, categoría, franjas semanales o canceladas, vacaciones) y, en un canal desconectado, la línea «Próximo directo: martes · 20:00». Un canal sin horario no muestra nada más.',
      ],
      ru: [
        'Поделиться: под плеером кнопка «Поделиться» копирует ссылку Twitch на то, что вы смотрите (VOD с текущего момента, эфир, клип), или ссылку на сайт, которая откроет VOD с того же момента. Сообщение подтверждает копирование; на телефоне открывается системное меню «Поделиться».',
        'Расписание каналов: вкладка «Расписание» на странице канала, у которого оно есть (ближайшие эфиры по дню и времени вашего устройства, длительность, название, категория, еженедельные и отменённые эфиры, отпуск), а у канала не в сети — строка «Следующий эфир: вторник · 20:00». Канал без расписания ничего дополнительно не показывает.',
      ],
    },
  },
  {
    version: '2026.10.20a',
    items: {
      it: [
        'Impostazioni sincronizzate: con il tuo account Twitch, le impostazioni della chat (ora, messaggi cancellati, bot, comandi, parole e persone nascoste, parole sottolineate), la lingua del top, la velocità dei VOD, i tuoi canali fissi e i tuoi canali e le categorie nascoste sono le stesse sui tuoi dispositivi, sito e app iPhone. La lingua del sito, la qualità, le notifiche e l\'aspetto restano caratteristiche di ogni dispositivo.',
        'L\'ultimo cambio guadagna, parte per parte (aggiustamenti, fissi, nascosti), e le liste di fissi e nascosti cambiati su entrambi i lati si fondono. Un dispositivo che non ha ancora cambiato nulla prende prima quello che c\'è nel tuo account, più le proprie liste. Aggiustamenti → Conto → «Sincronizzare i miei aggiustamenti» lo disattiva su un dispositivo.',
      ],
      fr: [
        'Réglages synchronisés : connecté à ton compte Twitch, les réglages du chat (heure, messages supprimés, bots, commandes, mots et personnes masqués, mots surlignés), la langue du top, la vitesse des VODs, tes chaînes épinglées et tes chaînes et catégories masquées sont les mêmes sur tes appareils, site et app iPhone. La langue du site, la qualité, les notifications et l’apparence restent propres à chaque appareil.',
        'Le dernier changement l’emporte, partie par partie (réglages, épinglées, masquées), et les listes d’épinglées et de masquées changées des deux côtés sont fusionnées. Un appareil qui n’a encore rien changé reprend d’abord ce qui est sur ton compte, ses listes en plus. Réglages → Compte → « Synchroniser mes réglages » pour le couper sur un appareil.',
      ],
      en: [
        'Synced settings: signed in with your Twitch account, the chat settings (time, deleted messages, bots, commands, hidden words and people, highlighted words), the top streams language, the VOD speed, your pinned channels and your hidden channels and categories are the same on your devices, website and iPhone app. The site language, quality, notifications and appearance stay specific to each device.',
        'The latest change wins, part by part (settings, pinned, hidden), and pinned or hidden lists changed on both sides are merged. A device that hasn’t changed anything yet first takes what’s on your account, adding its own lists. Settings → Account → “Sync my settings” turns it off on a device.',
      ],
      es: [
        'Ajustes sincronizados: con tu cuenta de Twitch, los ajustes del chat (hora, mensajes borrados, bots, comandos, palabras y personas ocultas, palabras resaltadas), el idioma del top, la velocidad de los VODs, tus canales fijados y tus canales y categorías ocultos son los mismos en tus dispositivos, sitio y app de iPhone. El idioma del sitio, la calidad, las notificaciones y la apariencia siguen siendo propios de cada dispositivo.',
        'El último cambio gana, parte por parte (ajustes, fijados, ocultos), y las listas de fijados y ocultos cambiadas en ambos lados se fusionan. Un dispositivo que aún no ha cambiado nada toma primero lo que hay en tu cuenta, más sus propias listas. Ajustes → Cuenta → «Sincronizar mis ajustes» lo desactiva en un dispositivo.',
      ],
      ru: [
        'Синхронизация настроек: после входа в аккаунт Twitch настройки чата (время, удалённые сообщения, боты, команды, скрытые слова и люди, выделенные слова), язык топа, скорость VOD, закреплённые каналы, а также скрытые каналы и категории одинаковы на ваших устройствах — на сайте и в приложении для iPhone. Язык сайта, качество, уведомления и внешний вид у каждого устройства свои.',
        'Побеждает последнее изменение, по частям (настройки, закреплённые, скрытые), а списки закреплённых и скрытых, изменённые с обеих сторон, объединяются. Устройство, на котором ещё ничего не меняли, сначала берёт то, что есть в аккаунте, добавляя свои списки. Настройки → Аккаунт → «Синхронизировать мои настройки» отключает это на устройстве.',
      ],
    },
  },
  {
    version: '2026.10.19a',
    items: {
      it: [
        'Conto: quando si chiude la sesión viene inviata l\'ultima copia di sicurezza (storica, progresso) prima di revocare il token, e su un dispositivo condiviso la cronologia di un account non passa più all\'altro quando la copia di sicurezza non risponde.',
        'Twitch inaccessibile: i tuoi canali seguiti non vengono più caricati e poi l\'errore ogni volta che torni alla scheda, e «Canali notificati» non invia più un elenco senza i follower dell\'account quando non sono riusciti a leggere.',
        'Link a un canale live: chiudere l\'annuncio o aprire le impostazioni durante il caricamento non impedisce più l\'apertura del canale live. Un sondaggio che termina con la pagina aperta mostra i risultati invece di terminare in 1 min.',
        'Multi-live: un pannello del server non mostra più «Disconnesso o non trovato» nella casella di un canale live. Chat: su iPhone e iPad, un lungo pulsare su un emote del selettore apre il suo chip, e la scheda del Treno dell\'Hype si piega anche con la tastiera.',
      ],
      fr: [
        'Compte : la déconnexion envoie bien la dernière sauvegarde (historique, progression) avant de révoquer le jeton, et sur un appareil partagé, l’historique d’un compte ne passe plus dans celui d’un autre quand la sauvegarde ne répond pas.',
        'Twitch injoignable : tes chaînes suivies ne repassent plus par le chargement puis l’erreur à chaque retour sur l’onglet, et « Chaînes notifiées » n’envoie plus une liste sans les suivis du compte quand ils n’ont pas pu être lus.',
        'Lien vers une chaîne en live : fermer l’annonce ou ouvrir les réglages pendant le chargement n’empêche plus le direct de s’ouvrir. Un sondage qui se termine pendant que la page est ouverte affiche ses résultats au lieu de « fin dans 1 min ».',
        'Multi-live : une panne du serveur n’affiche plus « Hors ligne ou introuvable » sur la tuile d’une chaîne en live. Chat : sur iPhone et iPad, un appui long sur une emote du sélecteur ouvre sa fiche, et la carte du Train de la Hype se replie aussi au clavier.',
      ],
      en: [
        'Account: logging out now sends the last backup (history, progress) before revoking the token, and on a shared device one account’s history no longer ends up in another’s when the backup doesn’t answer.',
        'Twitch unreachable: your followed channels no longer go through loading and then an error every time you come back to the tab, and “Notified channels” no longer sends a list without your account’s follows when they couldn’t be read.',
        'Link to a live channel: closing the announcement or opening settings while it loads no longer stops the stream from opening. A poll that ends while the page is open shows its results instead of “ends in 1 min”.',
        'Multi-live: a server outage no longer shows “Offline or not found” on the tile of a channel that is live. Chat: on iPhone and iPad, a long press on an emote in the picker opens its card, and the Hype Train card can also be folded with the keyboard.',
      ],
      es: [
        'Cuenta: al cerrar sesión se envía la última copia de seguridad (historial, progreso) antes de revocar el token, y en un dispositivo compartido el historial de una cuenta ya no pasa al de otra cuando la copia de seguridad no responde.',
        'Twitch inaccesible: tus canales seguidos ya no pasan por la carga y luego el error cada vez que vuelves a la pestaña, y «Canales notificados» ya no envía una lista sin los seguidos de la cuenta cuando no se pudieron leer.',
        'Enlace a un canal en directo: cerrar el anuncio o abrir los ajustes durante la carga ya no impide que se abra el directo. Una encuesta que termina con la página abierta muestra sus resultados en lugar de «termina en 1 min».',
        'Multi-live: una caída del servidor ya no muestra «Desconectado o no encontrado» en el recuadro de un canal en directo. Chat: en iPhone y iPad, una pulsación larga sobre un emote del selector abre su ficha, y la tarjeta del Tren del Hype también se pliega con el teclado.',
      ],
      ru: [
        'Аккаунт: при выходе последняя резервная копия (история, прогресс) теперь отправляется до отзыва токена, а на общем устройстве история одного аккаунта больше не попадает в историю другого, когда резервная копия не отвечает.',
        'Twitch недоступен: отслеживаемые каналы больше не проходят через загрузку и ошибку при каждом возвращении на вкладку, а «Каналы с уведомлениями» больше не отправляют список без отслеживаемых каналов аккаунта, если их не удалось прочитать.',
        'Ссылка на канал в эфире: если закрыть объявление или открыть настройки во время загрузки, трансляция всё равно откроется. Опрос, завершившийся при открытой странице, показывает результаты вместо «до конца: 1 мин».',
        'Мульти-просмотр: сбой сервера больше не показывает «Не в сети или не найдено» на плитке канала, который в эфире. Чат: на iPhone и iPad долгое нажатие на эмоут в списке открывает его карточку, а карточку Хайповоза теперь можно свернуть и с клавиатуры.',
      ],
    },
  },
  {
    version: '2026.10.18d',
    items: {
      it: [
        'I miei rapporti: una conversazione chiusa dallo sviluppatore, o che ha raggiunto 100 messaggi, lo indica invece di mostrare il campo di risposta e poi fallire. Due risposte inviate contemporaneamente non si cancella più tra loro.',
        'Notifiche di diretta: quando il browser rinnova l\'iscrizione, viene sostituito al momento, i canali inclusi (in precedenza nulla arrivava fino alla visita successiva).',
      ],
      fr: [
        'Mes signalements : une discussion fermée par le développeur, ou arrivée à 100 messages, le dit au lieu d’afficher le champ de réponse puis un échec. Deux réponses envoyées au même moment ne s’effacent plus l’une l’autre.',
        'Notifications de live : quand le navigateur renouvelle l’abonnement, il est remplacé tout de suite, chaînes comprises (avant, plus rien n’arrivait jusqu’à la visite suivante).',
      ],
      en: [
        'My reports: a conversation closed by the developer, or one that reached 100 messages, says so instead of showing the reply box and then failing. Two replies sent at the same time no longer erase each other.',
        'Live notifications: when the browser renews its subscription, it is replaced right away, channels included (before, nothing arrived until your next visit).',
      ],
      es: [
        'Mis reportes: una conversación cerrada por el desarrollador, o que llegó a 100 mensajes, lo indica en lugar de mostrar el campo de respuesta y luego fallar. Dos respuestas enviadas al mismo tiempo ya no se borran entre sí.',
        'Notificaciones de directos: cuando el navegador renueva la suscripción, se sustituye al momento, canales incluidos (antes no llegaba nada hasta la siguiente visita).',
      ],
      ru: [
        'Мои обращения: обсуждение, закрытое разработчиком или дошедшее до 100 сообщений, теперь сообщает об этом, а не показывает поле ответа с последующей ошибкой. Два ответа, отправленные одновременно, больше не стирают друг друга.',
        'Уведомления о трансляциях: когда браузер обновляет подписку, она сразу заменяется вместе с каналами (раньше ничего не приходило до следующего посещения).',
      ],
    },
  },
  {
    version: '2026.10.18c',
    items: {
      it: [
        'Registro degli errori: gli errori del sito (codice, riproduttore, Worker, Twitch) vengono salvati nel tuo browser, possono essere letti e copiati in Settings → About, e vengono allegati ai tuoi report per trovare i problemi più velocemente.',
      ],
      fr: [
        'Journal des erreurs : les erreurs du site (code, lecteur, Worker, Twitch) sont gardées dans ton navigateur, lisibles et copiables dans Réglages → À propos, et jointes à tes signalements pour que le problème soit trouvé plus vite.',
      ],
      en: [
        'Error log: the site’s errors (code, player, Worker, Twitch) are kept in your browser, readable and copyable in Settings → About, and attached to your reports so problems get found faster.',
      ],
      es: [
        'Registro de errores: los errores del sitio (código, reproductor, Worker, Twitch) se guardan en tu navegador, se pueden leer y copiar en Ajustes → Acerca de, y se adjuntan a tus reportes para encontrar los problemas más rápido.',
      ],
      ru: [
        'Журнал ошибок: ошибки сайта (код, плеер, Worker, Twitch) сохраняются в вашем браузере, их можно прочитать и скопировать в «Настройки → О сайте», и они прикрепляются к вашим сообщениям об ошибках, чтобы проблемы находились быстрее.',
      ],
    },
  },
  {
    version: '2026.10.18b',
    items: {
      it: [
        'Colori di accento: testo scuro sui pulsanti verdi, arancioni e turchesi (il bianco si legge male), una versione più scura dell\'accento per i testi del tema chiaro, e i tocchi viola rimasti (selezione, effetti in passaggio, messaggi, sondaggi…) seguono il tuo colore.',
        'Chat: il pulsante «reboot» e la scheda di un emote non coprono più la casella del messaggio quando cresce.',
        'Telefono: i messaggi della parte inferiore passano sopra il lettore ridotto e la barra multi-live, e l\'iPhone non zooma più quando tocca un campo.',
        'Questi messaggi e l\'avviso audio silenzioso non sono più limitati alla metà di larghezza, lo schermo intero si vede bene su iPad più antichi, la copia di sicurezza riprova una spedizione fallita, e due reazioni veloci ad un annuncio non si contraddicono più.',
      ],
      fr: [
        'Couleurs d’accent : texte foncé sur les boutons verts, orange et sarcelle (le blanc s’y lisait mal), version foncée de l’accent pour les textes du thème clair, et les touches violettes qui restaient (sélection, survols, messages, sondages…) suivent la couleur choisie.',
        'Chat : le bouton « reprendre » et la fiche d’une emote ne recouvrent plus la zone de saisie quand elle s’agrandit.',
        'Téléphone : les messages en bas d’écran passent au-dessus du lecteur réduit et de la barre du multi-live, et l’iPhone ne zoome plus en touchant un champ.',
        'Ces messages et l’avis de son coupé ne sont plus limités à la moitié de la largeur, le plein écran s’affiche bien sur les iPad plus anciens, la sauvegarde refait un envoi raté, et deux réactions rapides à une annonce ne se contredisent plus.',
      ],
      en: [
        'Accent colors: dark text on green, orange and teal buttons (white was hard to read), a darker accent for text in the light theme, and the purple touches that were left (selection, hovers, messages, polls…) follow your color.',
        'Chat: the “resume” button and the emote card no longer cover the message box when it grows.',
        'Phone: messages at the bottom of the screen go above the mini player and the multi-live bar, and iPhone no longer zooms in when you tap a field.',
        'Those messages and the muted-audio notice are no longer limited to half the width, full screen looks right on older iPads, the backup retries a failed upload, and two quick reactions to an announcement no longer contradict each other.',
      ],
      es: [
        'Colores de acento: texto oscuro en los botones verdes, naranjas y turquesa (el blanco se leía mal), una versión más oscura del acento para los textos del tema claro, y los toques morados que quedaban (selección, efectos al pasar, mensajes, encuestas…) siguen tu color.',
        'Chat: el botón «reanudar» y la ficha de un emote ya no tapan el cuadro de mensaje cuando crece.',
        'Teléfono: los mensajes de la parte inferior pasan por encima del reproductor reducido y de la barra del multi-live, y el iPhone ya no hace zoom al tocar un campo.',
        'Esos mensajes y el aviso de audio silenciado ya no se limitan a la mitad del ancho, la pantalla completa se ve bien en iPad más antiguos, la copia de seguridad reintenta un envío fallido, y dos reacciones rápidas a un anuncio ya no se contradicen.',
      ],
      ru: [
        'Цвета акцента: тёмный текст на зелёных, оранжевых и бирюзовых кнопках (белый читался плохо), более тёмный акцент для текста в светлой теме, а оставшиеся фиолетовые элементы (выделение, наведение, сообщения, опросы…) теперь следуют выбранному цвету.',
        'Чат: кнопка «вернуться» и карточка эмоута больше не закрывают поле ввода, когда оно увеличивается.',
        'Телефон: сообщения внизу экрана показываются над мини-плеером и панелью мультистрима, а iPhone больше не увеличивает страницу при нажатии на поле.',
        'Эти сообщения и уведомление о заглушённом звуке больше не ограничены половиной ширины, полноэкранный режим правильно выглядит на старых iPad, резервная копия повторяет неудачную отправку, а две быстрые реакции на объявление больше не противоречат друг другу.',
        'Русский перевод: «отслеживать» и «эмоуты» теперь везде переведены одинаково.',
      ],
    },
  },
  {
    version: '2026.10.18a',
    items: {
      it: [
        'Copia di sicurezza: ogni account Twitch conserva il proprio storico (dispositivo condiviso), ciò che hai visto su un altro dispositivo non viene più perso durante la sincronizzazione, e una sincronizzazione fallita non sovrascrive più la copia.',
        'Tema chiaro: lo schermo di errore del lettore, il titolo sul video in orizzontale e i nomi del chat si riescono a leggere bene.',
        'Telefono: la barra del lettore non taglia più lo schermo completo né l\'immagine in immagine, la tabella di chat non rimane più sotto la barra di partenza e il menu dei capitoli si inserisce in un piccolo lettore.',
        'La lista dei VOD viene visualizzata anche se i cookie sono bloccati, e «Non condividere» viene rispettata anche se un account è già in attesa.',
      ],
      fr: [
        'Sauvegarde : l’historique de chaque compte Twitch reste le sien (appareil partagé), ce qui a été regardé sur un autre appareil n’est plus perdu à la synchro, et une synchro ratée n’écrase plus la sauvegarde.',
        'Thème clair : l’écran d’erreur du lecteur, l’en-tête posé sur la vidéo en paysage et les pseudos du chat redeviennent lisibles.',
        'Téléphone : la barre du lecteur ne coupe plus le plein écran ni l’image dans l’image, la saisie du chat n’est plus sous la barre d’accueil, et le menu des chapitres tient dans un petit lecteur.',
        'La liste des VODs s’affiche même avec les cookies bloqués, et « Ne pas partager » est respecté par un comptage déjà en attente.',
      ],
      en: [
        'Backup: each Twitch account keeps its own history (shared device), what you watched on another device is no longer lost when syncing, and a failed sync no longer overwrites the backup.',
        'Light theme: the player\'s error screen, the header over the video in landscape and chat usernames are readable again.',
        'Phone: the player bar no longer cuts off full screen and picture in picture, the chat box is no longer under the home bar, and the chapters menu fits in a small player.',
        'The VOD list shows even with cookies blocked, and “Don’t share” is respected by a usage count already waiting to go.',
      ],
      es: [
        'Copia de seguridad: cada cuenta de Twitch conserva su propio historial (dispositivo compartido), lo que viste en otro dispositivo ya no se pierde al sincronizar, y una sincronización fallida ya no sobrescribe la copia.',
        'Tema claro: la pantalla de error del reproductor, el encabezado sobre el vídeo en horizontal y los nombres del chat vuelven a leerse bien.',
        'Teléfono: la barra del reproductor ya no corta la pantalla completa ni la imagen en imagen, el cuadro del chat ya no queda bajo la barra de inicio y el menú de capítulos cabe en un reproductor pequeño.',
        'La lista de VODs se muestra aunque las cookies estén bloqueadas, y «No compartir» se respeta aunque un recuento ya estuviera en espera.',
      ],
      ru: [
        'Резервная копия: у каждого аккаунта Twitch своя история (общее устройство), просмотренное на другом устройстве больше не теряется при синхронизации, а неудачная синхронизация больше не перезаписывает копию.',
        'Светлая тема: экран ошибки плеера, заголовок поверх видео в горизонтальном положении и ники в чате снова читаются.',
        'Телефон: панель плеера больше не обрезает кнопки полноэкранного режима и «картинки в картинке», поле чата больше не уходит под полосу «Домой», а меню глав помещается в маленьком плеере.',
        'Список VOD показывается даже при заблокированных cookie, а «Не делиться» соблюдается и для уже ожидающего подсчёта.',
      ],
    },
  },
  {
    version: '2026.10.17b',
    items: {
      it: [
        'Notifiche dirette: scegli quali canali seguono l\'avviso (Aggiusti → Notifiche → Canali notificati).',
      ],
      fr: [
        'Notifications de live : choisis quelles chaînes suivies te préviennent (Réglages → Notifications → Chaînes notifiées).',
      ],
      en: [
        'Live notifications: pick which followed channels notify you (Settings → Notifications → Notified channels).',
      ],
      es: [
        'Notificaciones de directos: elige qué canales seguidos te avisan (Ajustes → Notificaciones → Canales notificados).',
      ],
      ru: [
        'Уведомления о трансляциях: выберите, какие отслеживаемые каналы будут вас уведомлять (Настройки → Уведомления → Каналы с уведомлениями).',
      ],
    },
  },
  {
    version: '2026.10.17a',
    items: {
      it: [
        'Multi-live: anticipare un video un posto con la freccia del suo quadro (con tre, il primo si vede in grande).',
        'Diretto: un clic sulla latenza ti riporta al diretto, senza ricaricare la trasmissione.',
      ],
      fr: [
        'Multi-live : avance une vidéo d’une place avec la flèche de sa tuile (à trois, la première passe en grand).',
        'Direct : un clic sur la latence ramène au direct, sans recharger le flux.',
      ],
      en: [
        'Multi-live: move a video one place earlier with the arrow on its tile (with three, the first one is the big one).',
        'Live: clicking the latency brings you back to live, without reloading the stream.',
      ],
      es: [
        'Multi-live: adelanta un vídeo un puesto con la flecha de su recuadro (con tres, el primero se ve en grande).',
        'Directo: un clic en la latencia te devuelve al directo, sin recargar la transmisión.',
      ],
      ru: [
        'Мульти-просмотр: стрелка на плитке перемещает видео на одно место раньше (при трёх видео первое показывается крупно).',
        'Трансляция: клик по задержке возвращает к прямому эфиру без перезагрузки потока.',
      ],
    },
  },
  {
    version: '2026.10.16a',
    items: {
      it: [
        'Chat: l\'ora dei messaggi viene visualizzata in formato di 12 ore (a.m./p.m.) o 24 ore a seconda del tuo dispositivo, o come preferisci (Aggiusti → Chat → Formatto orario).',
      ],
      fr: [
        'Chat : l’heure des messages s’affiche en 12 h (AM/PM) ou en 24 h selon ton appareil, ou comme tu préfères (Réglages → Chat → Format de l’heure).',
      ],
      en: [
        'Chat: message times show in 12-hour (AM/PM) or 24-hour format depending on your device, or the way you prefer (Settings → Chat → Time format).',
      ],
      es: [
        'Chat: la hora de los mensajes se muestra en formato de 12 h (a. m./p. m.) o de 24 h según tu dispositivo, o como prefieras (Ajustes → Chat → Formato de hora).',
      ],
      ru: [
        'Чат: время сообщений показывается в 12-часовом (AM/PM) или 24-часовом формате, как на устройстве, или как вам удобнее (Настройки → Чат → Формат времени).',
      ],
    },
  },
  {
    version: '2026.10.15b',
    items: {
      it: [
        'Chat: i GIF inviati con la tastiera GIF di Twitch vengono ora visualizzati nel chat, come su Twitch.',
      ],
      fr: [
        'Chat : les GIF envoyés avec le clavier GIF de Twitch s’affichent dans le chat, comme sur Twitch.',
      ],
      en: [
        'Chat: GIFs sent with Twitch’s GIF keyboard now show up in the chat, like on Twitch.',
      ],
      es: [
        'Chat: los GIF enviados con el teclado de GIF de Twitch ahora aparecen en el chat, como en Twitch.',
      ],
      ru: [
        'Чат: GIF, отправленные через GIF-клавиатуру Twitch, теперь показываются в чате, как на Twitch.',
      ],
    },
  },
  {
    version: '2026.10.15a',
    items: {
      it: [
        'Multi-live: fino a quattro video fianco a fianco, live e VOD mescolati. Aggiungi un VOD con il «+» della tua scheda o incolla il link sul mosaico; riprende dove l\'hai lasciato, e quello che suona ha i suoi controlli (riproduci, ±10 s, barra posizione) e il suo chat ripetuto.',
        'Qualità preferita (Aggiusti → Riproduttore): Auto, Source, 1080p… o solo audio, per ogni diretta e ogni VOD (la più vicina sotto se il canale non ne ha). «Auto» inizia più in alto, non rimane più bloccato in 360p e mostra la qualità che si riproduce ( «Auto · 720p» ).',
        'Diretti: il video non cambia più di velocità per raggiungere il diretto, fa un piccolo salto se necessario: il suono rimane sincronizzato con l\'immagine, anche in multi-live. Se fai 10 secondi indietro, il riproduttore non ti riporta più solo al live.',
        'Pause pubblicitarie del canale: quando Twitch sostituisce il live con il suo schermo «Commercial break in progress», un avviso lo spiega con un conto alla rovescia, e il suono si spegne fino a quando il live ritorna (potete riavviarlo).',
        'Installa il sito come app (Aggiusta → Installa l\'app): un\'icona sullo schermo iniziale e la propria finestra. Le notifiche dal vivo arrivano con il sito chiuso, anche su iPhone e iPad una volta installato il sito (iOS 16.4 o successivo), e le impostazioni indicano se sono attive.',
        'Chat: il Treno dell\'Hype è già visualizzato, anche senza conto: la scheda «Entrant» con il suo conto indietro, poi la partenza, il livello in corso con la sua barra e il tempo rimanente, e la fine.',
        'Nasconde un canale o una categoria con l\'occhio tagliato dalla scheda (si rivela dal Settings); ciò che segue o fissa non viene mai nascosto. Senza contare, «Cargar más» ora va oltre i primi 100 (categorie, video, clip e VOD di un canale), e il Top dei video lo ha anche.',
        'VOD: velocità da 0,25× a 2× (tasti < e >), conservata da un VOD all\'altro; i live seguono a 1×. Le parti dei VOD recenti che conservano il suono non sono più contrassegnate come "suono muto".',
        'Chat: se sei bandito da un canale, il loro chat continua a leggere solo (avviso e pulsante «Riprovare con il mio account» ). E il chat si connette in pochi secondi anche se una fonte di emozioni è lenta (VPN, rete filtrata).',
        'Scheda delle emotes più complete: tipo (abbonato livello 1 a 3, punti del canale…) e il suo canale a un clic, autore e collegamento per BTTV, FFZ e 7TV; si apre anche con un clic destro nel selettore. Le emozioni animate di FFZ finalmente si muovono.',
        'Riproduzione più solida: se qualcosa fallisce, il riproduttore e il multi-live riprovano e poi cambiano il relay o il Worker invece di rimanere in ciclo; un VOD salta una parte scomparsa, e un VOD la cui ultima mancanza termina normalmente. I vecchi video upload e i momenti salienti molto antichi vengono riprodotti.',
        'Chat: Intro invia sempre il tuo messaggio, Tab (o un clic) sceglie l\'emote o il nome suggerito; i tuoi messaggi sembrano come quelli degli altri, e gli emoti appena dopo un emoji si mostrano bene. Chat dei VOD: dopo un salto vengono visualizzati i messaggi di poco prima, e un errore di Twitch non lo ferma più.',
        'Se Twitch non risponde all\'apertura del sito, si inizia la sesión; il logo non ricarica più la pagina; sul cellulare, un download troppo grande si ferma con un messaggio invece di bloccare la scheda.',
        'Copia di sicurezza: un file importato recupera anche il tema, l\'accento e l\'ordine delle fonti, ma non può più cambiare il Worker usato, e l\'esportazione non include più l\'indirizzo del Worker personale.',
        'Sondaggi: lo sviluppatore può fare una domanda sotto l\'annuncio di inizio; voti senza conto (una o più opzioni a seconda del sondaggio), puoi cambiare idea fino alla fine e vedere i risultati appena voti.',
      ],
      fr: [
        'Multi-live : jusqu’à quatre vidéos côte à côte, directs et VODs mêlés. Ajoute une VOD avec le « + » de sa carte ou en collant son lien dans la mosaïque ; elle reprend où tu en étais, et celle qui a le son a ses commandes (lecture, ±10 s, barre de position) et son chat rejoué.',
        'Qualité préférée (Réglages → Lecteur) : Auto, Source, 1080p… ou audio seul, pour chaque direct et chaque VOD (la plus proche en dessous si la chaîne ne l’a pas). « Auto » démarre plus haut, ne reste plus coincée en 360p et montre la qualité jouée (« Auto · 720p »).',
        'Direct : la vidéo ne change plus de vitesse pour rattraper le direct, elle fait au besoin un petit saut : le son reste calé sur l’image, aussi dans le multi-live. Si tu recules de 10 s, le lecteur ne te ramène plus tout seul au direct.',
        'Pauses pub de la chaîne : quand Twitch remplace le direct par son écran « Commercial break in progress », un bandeau l’explique avec un compte à rebours, et le son est coupé jusqu’au retour du direct (tu peux le remettre).',
        'Installe le site comme une app (Réglages → Installer l’app) : une icône sur l’écran d’accueil et sa propre fenêtre. Les notifications de live arrivent site fermé, sur iPhone et iPad aussi une fois le site installé (iOS 16.4 ou plus), et les Réglages disent si elles sont actives.',
        'Chat : le Train de la Hype s’affiche, même sans compte : la carte « En approche » avec son compte à rebours, puis le départ, le niveau en cours avec sa barre et le temps restant, et la fin.',
        'Masque une chaîne ou une catégorie avec l’œil barré de sa carte (on la réaffiche depuis les Réglages) ; ce que tu suis ou épingles n’est jamais masqué. Sans compte, « Charger plus » dépasse maintenant les 100 premiers (catégories, lives, clips et VODs d’une chaîne), et le Top des lives en a un aussi.',
        'VODs : vitesse de 0,25× à 2× (touches < et >), gardée d’une VOD à l’autre ; les directs restent à 1×. Les passages des VODs récentes qui ont gardé leur son ne sont plus annoncés « son coupé ».',
        'Chat : si tu es banni d’une chaîne, son chat continue en lecture seule (bandeau et bouton « Réessayer avec mon compte »). Et le chat se connecte en quelques secondes même quand une source d’emotes est lente (VPN, réseau filtré).',
        'Fiche des emotes plus riche : type (abonné niveau 1 à 3, points de chaîne…) et chaîne d’origine en un clic, auteur et lien pour BTTV, FFZ et 7TV ; elle s’ouvre aussi d’un clic droit dans le sélecteur. Les emotes FFZ animées bougent enfin.',
        'Lecture plus solide : en cas de panne, le lecteur et le multi-live réessaient puis changent de relais ou de Worker au lieu de tourner en boucle ; une VOD saute un passage disparu, et une VOD dont la fin manque se termine normalement. Les anciens uploads et les très vieux temps forts se lisent de nouveau.',
        'Chat : Entrée envoie toujours ton message, Tab (ou un clic) prend l’emote ou le pseudo proposé ; tes messages s’affichent comme les autres les voient, et les emotes juste après un emoji s’affichent bien. Chat des VODs : après un saut, les messages d’avant apparaissent, et une erreur de Twitch ne l’arrête plus.',
        'Si Twitch ne répond pas à l’ouverture, tu restes connecté ; le logo ne recharge plus la page ; sur téléphone, un téléchargement trop gros s’arrête avec un message au lieu de faire planter l’onglet.',
        'Sauvegarde : un fichier importé reprend aussi le thème, l’accent et l’ordre des sources, mais ne peut plus changer le Worker utilisé, et l’export ne contient plus l’adresse de ton Worker personnel.',
        'Sondages : le développeur peut poser une question sous l’annonce de l’accueil ; tu votes sans compte (un ou plusieurs choix selon le sondage), tu peux changer d’avis jusqu’à la fin, et tu vois les résultats dès que tu as voté.',
      ],
      en: [
        'Multi-live: up to four videos side by side, lives and VODs mixed. Add a VOD with the “+” on its card or by pasting its link into the mosaic; it resumes where you left off, and the one you hear has its controls (play, ±10 s, seek bar) and its replayed chat.',
        'Preferred quality (Settings → Player): Auto, Source, 1080p… or audio only, for every live and VOD (the closest one below if the channel doesn’t have it). “Auto” starts higher, no longer gets stuck at 360p and shows the quality actually playing (“Auto · 720p”).',
        'Lives: the video no longer changes speed to catch up with the live edge, it makes a small jump when needed, so the sound stays in sync with the picture, in multi-live too. If you go back 10 s, the player no longer pulls you back to live on its own.',
        'Channel ad breaks: when Twitch replaces the live with its “Commercial break in progress” screen, a banner explains it with a countdown, and the sound is muted until the stream is back (you can turn it back on).',
        'Install the site as an app (Settings → Install the app): an icon on your home screen and its own window. Live notifications arrive with the site closed, on iPhone and iPad too once the site is installed (iOS 16.4 or later), and Settings show whether they’re on.',
        'Chat: the Hype Train now shows, even without an account: the “Incoming” card with its countdown, then the departure, the current level with its bar and time left, and the end.',
        'Hide a channel or a category with the crossed-out eye on its card (show it again from Settings); what you follow or pin is never hidden. Without an account, “Load more” now goes past the first 100 (categories, lives, a channel’s clips and VODs), and Top streams has one too.',
        'VODs: speed from 0.25× to 2× (< and > keys), kept from one VOD to the next; lives stay at 1×. Parts of recent VODs that kept their sound are no longer flagged “sound muted”.',
        'Chat: if you’re banned from a channel, its chat keeps going read-only (banner and a “Retry with my account” button). And the chat connects within a few seconds even when an emote source is slow (VPN, filtered network).',
        'Richer emote card: type (tier 1–3 sub, channel points…) and its channel one click away, author and link for BTTV, FFZ and 7TV; it also opens with a right-click in the picker. Animated FFZ emotes finally move.',
        'Sturdier playback: when something fails, the player and multi-live retry, then switch to another relay or Worker instead of looping; a VOD skips a missing part, and a VOD whose ending is gone now ends normally. Older uploads and very old highlights play again.',
        'Chat: Enter always sends your message, Tab (or a click) picks the suggested emote or name; your messages show the way others see them, and emotes right after an emoji display correctly. VOD chat: after a jump, the messages just before show up, and a Twitch error no longer stops it.',
        'If Twitch doesn’t answer when the site opens, you stay logged in; the logo no longer reloads the page; on phones, a download that grows too big stops with a message instead of crashing the tab.',
        'Backup: an imported file also restores the theme, accent and source order, but can no longer change the Worker in use, and exports no longer include your personal Worker’s address.',
        'Polls: the developer can ask a question under the home announcement; you vote without an account (one or several choices depending on the poll), can change your mind until it ends, and see the results as soon as you’ve voted.',
      ],
      es: [
        'Multi-live: hasta cuatro vídeos lado a lado, directos y VODs mezclados. Añade un VOD con el «+» de su tarjeta o pegando su enlace en el mosaico; se reanuda donde lo dejaste, y el que suena tiene sus controles (reproducir, ±10 s, barra de posición) y su chat repetido.',
        'Calidad preferida (Ajustes → Reproductor): Auto, Source, 1080p… o solo audio, para cada directo y cada VOD (la más cercana por debajo si el canal no la tiene). «Auto» empieza más alto, ya no se queda atascada en 360p y muestra la calidad que se reproduce («Auto · 720p»).',
        'Directos: el vídeo ya no cambia de velocidad para alcanzar el directo, da un pequeño salto si hace falta: el sonido sigue sincronizado con la imagen, también en el multi-live. Si retrocedes 10 s, el reproductor ya no te devuelve solo al directo.',
        'Pausas publicitarias del canal: cuando Twitch sustituye el directo por su pantalla «Commercial break in progress», un aviso lo explica con una cuenta atrás, y el sonido se silencia hasta que vuelve el directo (puedes volver a activarlo).',
        'Instala el sitio como una app (Ajustes → Instalar la app): un icono en la pantalla de inicio y su propia ventana. Las notificaciones de directos llegan con el sitio cerrado, también en iPhone y iPad una vez instalado el sitio (iOS 16.4 o posterior), y los Ajustes indican si están activas.',
        'Chat: el Tren del Hype ya se muestra, incluso sin cuenta: la tarjeta «Entrante» con su cuenta atrás, luego la salida, el nivel en curso con su barra y el tiempo restante, y el final.',
        'Oculta un canal o una categoría con el ojo tachado de su tarjeta (se vuelve a mostrar desde los Ajustes); lo que sigues o fijas nunca se oculta. Sin cuenta, «Cargar más» ahora va más allá de los 100 primeros (categorías, directos, clips y VODs de un canal), y el Top de directos también lo tiene.',
        'VODs: velocidad de 0,25× a 2× (teclas < y >), conservada de un VOD a otro; los directos siguen a 1×. Las partes de los VODs recientes que conservan su sonido ya no se marcan «sonido silenciado».',
        'Chat: si te banean de un canal, su chat sigue en solo lectura (aviso y botón «Reintentar con mi cuenta»). Y el chat se conecta en pocos segundos aunque una fuente de emotes vaya lenta (VPN, red filtrada).',
        'Ficha de los emotes más completa: tipo (suscriptor nivel 1 a 3, puntos del canal…) y su canal a un clic, autor y enlace para BTTV, FFZ y 7TV; también se abre con clic derecho en el selector. Los emotes animados de FFZ por fin se mueven.',
        'Reproducción más sólida: si algo falla, el reproductor y el multi-live reintentan y luego cambian de relé o de Worker en lugar de quedarse en bucle; un VOD salta una parte desaparecida, y un VOD cuyo final falta termina con normalidad. Los vídeos subidos antiguos y los momentos destacados muy antiguos vuelven a reproducirse.',
        'Chat: Intro siempre envía tu mensaje, Tab (o un clic) elige el emote o el nombre sugerido; tus mensajes se ven como los ven los demás, y los emotes justo después de un emoji se muestran bien. Chat de los VODs: tras un salto aparecen los mensajes de justo antes, y un error de Twitch ya no lo detiene.',
        'Si Twitch no responde al abrir el sitio, sigues con la sesión iniciada; el logo ya no recarga la página; en el móvil, una descarga demasiado grande se detiene con un mensaje en lugar de bloquear la pestaña.',
        'Copia de seguridad: un archivo importado también recupera el tema, el color de acento y el orden de las fuentes, pero ya no puede cambiar el Worker usado, y la exportación ya no incluye la dirección de tu Worker personal.',
        'Encuestas: el desarrollador puede hacer una pregunta bajo el anuncio de inicio; votas sin cuenta (una o varias opciones según la encuesta), puedes cambiar de opinión hasta el final y ves los resultados en cuanto votas.',
      ],
      ru: [
        'Мульти-просмотр: до четырёх видео рядом, трансляции и VOD вперемешку. Добавьте VOD кнопкой «+» на его карточке или вставив ссылку в мозаику; он продолжается с того места, где вы остановились, а у того, что вы слышите, есть управление (воспроизведение, ±10 сек, полоса перемотки) и повтор чата.',
        'Предпочтительное качество (Настройки → Плеер): Авто, Источник, 1080p… или только звук — для каждой трансляции и записи (ближайшее ниже, если на канале его нет). «Авто» стартует выше, больше не застревает на 360p и показывает реально воспроизводимое качество («Авто · 720p»).',
        'Трансляции: видео больше не меняет скорость, чтобы догнать прямой эфир, а при необходимости делает небольшой скачок — звук остаётся синхронным с картинкой, в том числе в мульти-просмотре. Если перемотать назад на 10 сек, плеер больше не возвращает вас к эфиру сам.',
        'Рекламные паузы канала: когда Twitch заменяет трансляцию своим экраном «Commercial break in progress», баннер объясняет это с обратным отсчётом, а звук отключается до возвращения трансляции (его можно включить).',
        'Установите сайт как приложение (Настройки → Установить приложение): значок на главном экране и отдельное окно. Уведомления о трансляциях приходят, даже когда сайт закрыт, — и на iPhone и iPad, если сайт установлен (iOS 16.4 и новее), а настройки показывают, включены ли они.',
        'Чат: теперь показывается Хайповоз, даже без аккаунта: карточка «Прибывает» с обратным отсчётом, затем отправление, текущий уровень с полосой и оставшимся временем, и финал.',
        'Скройте канал или категорию перечёркнутым глазом на карточке (вернуть можно в настройках); то, что вы отслеживаете или закрепляете, никогда не скрывается. Без аккаунта «Загрузить ещё» теперь работает дальше первых 100 (категории, трансляции, клипы и записи канала), и под «Топом трансляций» она тоже есть.',
        'Записи: скорость от 0,25× до 2× (клавиши < и >) сохраняется между записями; трансляции идут со скоростью 1×. Фрагменты свежих записей, в которых звук сохранился, больше не помечаются «звук отключён».',
        'Чат: если вас забанили на канале, его чат продолжает работать только для чтения (баннер и кнопка «Повторить с моим аккаунтом»). А подключается чат за несколько секунд, даже если источник эмоутов медленный (VPN, фильтруемая сеть).',
        'Карточка эмоута подробнее: тип (для подписчиков уровня 1–3, за баллы канала…) и его канал в один клик, автор и ссылка для BTTV, FFZ и 7TV; открывается и правым кликом в панели эмоутов. Анимированные эмоуты FFZ наконец двигаются.',
        'Воспроизведение надёжнее: при сбое плеер и мульти-просмотр повторяют попытку, затем переключаются на другой ретранслятор или Worker вместо зацикливания; запись пропускает пропавший фрагмент, а запись без концовки теперь завершается нормально. Старые загруженные видео и очень старые хайлайты снова воспроизводятся.',
        'Чат: Enter всегда отправляет сообщение, Tab (или щелчок) выбирает предложенный эмоут или ник; ваши сообщения выглядят так, как их видят другие, а эмоуты сразу после эмодзи отображаются правильно. Чат записей: после перемотки появляются сообщения перед этим моментом, а ошибка Twitch больше его не останавливает.',
        'Если Twitch не отвечает при открытии сайта, вы остаётесь в аккаунте; логотип больше не перезагружает страницу; на телефоне слишком большая загрузка останавливается с сообщением, а не роняет вкладку.',
        'Резервная копия: импортированный файл также восстанавливает тему, акцентный цвет и порядок источников, но больше не может сменить используемый Worker, а экспорт больше не содержит адрес вашего личного Worker.',
        'Опросы: разработчик может задать вопрос под объявлением на главной; голосуйте без аккаунта (один или несколько вариантов, в зависимости от опроса), меняйте решение до конца опроса и смотрите результаты сразу после голосования.',
      ],
    },
  },
  {
    version: '2026.10.12a',
    items: {
      it: [
        'Tematiche: fondo chiaro, scuro, nero OLED o scheda (o quella del tuo dispositivo), e sette colori di accento, come nell\'app (Aggiusti → Appearance).',
        'Controlla i tuoi streamers preferiti: il chinchetta della tua carta (o alla fine della tua riga disconnessa) li mette in cima al Segui.',
        'Chat: una carta annuncia i drop del canale (ricompensa, tempo di visualizzazione, fine, dettagli); una volta chiusa, non torna.',
        'Chat: clicca su un emote o su un badge per vedere il suo nome esatto e da dove viene (Twitch, BetterTTV, FrankerFaceZ, 7TV), copialo o aggiungilo al tuo messaggio.',
        'Emotes di BetterTTV: le emotes personali degli abbonati BTTV Pro vengono visualizzate appena BTTV le annuncia, e quelle aggiunte al canale durante il live vengono visualizzate al momento.',
        'Diretto: mai meno di 4 secondi dal diretto (più vicino, la riproduzione poteva essere congelata), anche all\'avanguardia o con «Direct».',
        'Diretto: una breve interruzione della rete non trasmette più il video sul nostro server per una settimana; restituisce solo ai server di Twitch non appena rispondono.',
        'I miei rapporti: un avviso ti informa quando lo sviluppatore risponde.',
        'Impostazioni: la scelta della lingua non è più un problema mobile.',
      ],
      fr: [
        'Thèmes : fond clair, sombre, noir OLED ou ardoise (ou celui de ton appareil), et sept couleurs d’accent, comme dans l’app (Réglages → Apparence).',
        'Épingle tes streamers préférés : la punaise sur leur carte (ou au bout de leur ligne hors ligne) les met en tête des suivies.',
        'Chat : une carte annonce les drops de la chaîne (récompense, temps de visionnage, échéance, détails) ; une fois fermée, elle ne revient pas.',
        'Chat : clique sur une emote ou un badge pour voir son nom exact et d’où il vient (Twitch, BetterTTV, FrankerFaceZ, 7TV), le copier ou l’ajouter à ton message.',
        'Emotes BetterTTV : les emotes personnelles des abonnés BTTV Pro s’affichent dès que BTTV les annonce, et celles ajoutées à la chaîne pendant le live apparaissent tout de suite.',
        'Direct : jamais à moins de 4 secondes du direct (plus près, la lecture pouvait se figer), même en avançant ou avec « Direct ».',
        'Direct : une coupure réseau passagère ne fait plus passer la vidéo par notre serveur pendant une semaine ; elle revient d’elle-même aux serveurs de Twitch dès qu’ils répondent.',
        'Mes signalements : un bandeau te prévient quand le développeur répond.',
        'Réglages : le choix de la langue ne déborde plus sur téléphone.',
      ],
      en: [
        'Themes: light, dark, OLED black or slate background (or your device’s), and seven accent colors, like in the app (Settings → Appearance).',
        'Pin your favourite streamers: the pin on their card (or at the end of their offline row) puts them at the top of Following.',
        'Chat: a card announces the channel’s drops (reward, watch time, end date, details); once dismissed, it doesn’t come back.',
        'Chat: click an emote or a badge to see its exact name and where it comes from (Twitch, BetterTTV, FrankerFaceZ, 7TV), copy it or add it to your message.',
        'BetterTTV emotes: personal emotes of BTTV Pro users show up once BTTV announces them, and emotes added to the channel during the stream appear right away.',
        'Live: never closer than 4 seconds to the edge (closer, playback could freeze), even when skipping ahead or pressing Live.',
        'Live: a brief network drop no longer sends the video through our server for a week; it goes back to Twitch’s own servers as soon as they answer.',
        'My reports: a banner lets you know when the developer replies.',
        'Settings: the language picker no longer overflows on phones.',
      ],
      es: [
        'Temas: fondo claro, oscuro, negro OLED o pizarra (o el de tu dispositivo), y siete colores de acento, como en la app (Ajustes → Apariencia).',
        'Fija a tus streamers favoritos: la chincheta de su tarjeta (o al final de su fila desconectada) los pone arriba en Seguidos.',
        'Chat: una tarjeta anuncia los drops del canal (recompensa, tiempo de visionado, fin, detalles); una vez cerrada, no vuelve.',
        'Chat: haz clic en un emote o una insignia para ver su nombre exacto y de dónde viene (Twitch, BetterTTV, FrankerFaceZ, 7TV), copiarlo o añadirlo a tu mensaje.',
        'Emotes de BetterTTV: los emotes personales de los suscriptores BTTV Pro aparecen en cuanto BTTV los anuncia, y los añadidos al canal durante el directo aparecen al momento.',
        'Directo: nunca a menos de 4 segundos del directo (más cerca, la reproducción podía congelarse), incluso al avanzar o con «Directo».',
        'Directo: un corte breve de la red ya no hace pasar el vídeo por nuestro servidor durante una semana; vuelve solo a los servidores de Twitch en cuanto responden.',
        'Mis reportes: un aviso te informa cuando el desarrollador responde.',
        'Ajustes: la elección del idioma ya no se desborda en el móvil.',
      ],
      ru: [
        'Темы: светлый, тёмный, чёрный OLED или сланцевый фон (или как на устройстве) и семь цветов акцента, как в приложении (Настройки → Оформление).',
        'Закрепляйте любимых стримеров: булавка на их карточке (или в конце строки офлайн) поднимает их наверх подписок.',
        'Чат: карточка сообщает о дропсах канала (награда, время просмотра, окончание, подробности); закрытая, она больше не появляется.',
        'Чат: щёлкните по эмоуту или значку, чтобы увидеть точное название и источник (Twitch, BetterTTV, FrankerFaceZ, 7TV), скопировать его или добавить в сообщение.',
        'Эмоуты BetterTTV: личные эмоуты подписчиков BTTV Pro появляются, как только BTTV их объявляет, а эмоуты, добавленные на канал во время трансляции, — сразу.',
        'Трансляции: никогда ближе 4 секунд к прямому эфиру (ближе воспроизведение могло зависать), даже при перемотке вперёд или кнопке «В эфир».',
        'Трансляции: кратковременный обрыв сети больше не направляет видео через наш сервер на неделю; оно само возвращается на серверы Twitch, как только они отвечают.',
        'Мои обращения: баннер сообщает, когда разработчик отвечает.',
        'Настройки: выбор языка больше не выходит за край экрана на телефоне.',
      ],
    },
  },
  {
    version: '2026.10.11b',
    items: {
      it: [
        'Chat: le modalità della sala (solo seguaci e da quando, abbonati, modalità lenta…) appaiono sul campo, le regole del canale vengono accettate prima del primo messaggio, e un messaggio rifiutato da Twitch viene ritirato con il motivo.',
        'Impostazioni avanzate: se il Worker di TwitchUnblock cade, il sito può utilizzare il tuo (disponibile dal repositorio del sito), prima per la riproduzione, o per tutto.',
        'Categorie: filtra i direct per lingua (tutti o solo uno), una scelta che viene salvata per tutte le categorie.',
        'Da Impostazioni → Lettore puoi scegliere l’ordine delle sorgenti delle dirette. Se una sorgente non risponde, viene provata la successiva. Selezionando una sorgente nel menu ⋯ del lettore, la sposti in cima all’elenco.',
        'Luminous Europa: «Source» ha dato uno schermo nero ai canali che emettono con diverse codificazioni (gotaga…); ora ogni qualità conserva il suo nome (1080p60…).',
        'I miei rapporti: nuovo stato «Visto», quando il tuo messaggio è stato letto.',
        'Notifiche di diretta: una notifica quando un canale che segui inizia una diretta, anche con il sito chiuso (Aggiusti → Notifiche). Su iPhone e iPad, prima aggiungi il sito allo schermo iniziale.',
        'I VOD con il nuovo formato di Twitch recuperano anche il suono originale delle parti silenziose.',
        'Scarica un VOD, o solo un pezzo (da un momento all\'altro, da dove sei, per i successivi 10 minuti), nella qualità che scegli: pulsante «Scaricare» sotto il video. Le parti silenziate da musica protetta conservano il loro suono originale finché Twitch lo ha. Chrome ed Edge lo scrivono direttamente sul disco.',
        'Multi-live: guarda fino a quattro live uno accanto all\'altro. Il pulsante «+» di una scheda live (o «Multi-live» nella pagina di un canale e sotto il lettore) li aggiunge; clicca su un live per sentirlo, doppio clic per lo schermo completo. Su schermi più grandi, il suo chat viene visualizzato sulla destra. Il link del mosaico può essere condiviso.',
      ],
      fr: ['Chat : les modes du salon (followers uniquement et depuis combien de temps, abonnés, mode lent…) s’affichent au-dessus du champ, les règles de la chaîne s’acceptent avant le premier message, et un message refusé par Twitch est retiré avec la raison.', 'Réglages experts : si le Worker de TwitchUnblock tombe, le site peut passer par le tien (déployé depuis le dépôt du site), en premier pour la lecture, ou pour tout.', 'Catégories : filtre les lives par langue (toutes, ou une seule), un choix gardé pour toutes les catégories.', 'Direct : choisis l’ordre des sources (Réglages → Lecteur). Si une source ne répond pas, la suivante prend le relais ; en choisir une dans le menu ⚙ du lecteur la met en tête.', 'Luminous Europe : « Source » donnait un écran noir sur les chaînes qui diffusent en multi-encodage (gotaga…) ; chaque qualité y garde maintenant son nom (1080p60…).', 'Mes signalements : nouvel état « Vu », quand ton message a été lu.', 'Notifications de live : une notification quand une chaîne que tu suis passe en live, même site fermé (Réglages → Notifications). Sur iPhone et iPad, ajoute d’abord le site à l’écran d’accueil.', 'Les VODs au nouveau format de Twitch retrouvent elles aussi le son d’origine des passages coupés.', 'Télécharge une VOD, ou juste un passage (de tel instant à tel autre, depuis là où tu en es, les 10 minutes suivantes), dans la qualité de ton choix : bouton « Télécharger » sous la vidéo. Les passages coupés pour musique protégée gardent leur son d’origine tant que Twitch l’a encore. Chrome et Edge l’écrivent directement sur le disque.', 'Multi-live : regarde jusqu’à quatre directs côte à côte. Le bouton « + » d’une carte de live (ou « Multi-live » sur la page d’une chaîne et sous le lecteur) les ajoute ; un clic sur un direct lui donne le son, double-clic pour le plein écran. Sur grand écran, son chat s’affiche à droite. Le lien de la mosaïque se partage.'],
      en: ['Chat: the room’s modes (followers only and for how long, subscribers only, slow mode…) show above the message box, the channel’s rules are accepted before your first message, and a message Twitch refuses is removed with the reason.', 'Expert settings: if TwitchUnblock’s Worker goes down, the site can use yours (deployed from the site’s repository), first for playback, or for everything.', 'Categories: filter the lives by language (all, or a single one), kept for every category.', 'Live: pick the order of the sources (Settings → Player). If a source doesn’t answer, the next one takes over; picking one from the player’s ⚙ menu moves it to the top.', 'Luminous Europe: “Source” gave a black screen on channels that stream with multiple encodes (gotaga…); each quality now keeps its own name (1080p60…).', 'My reports: a new “Seen” status, once your message has been read.', 'Live notifications: a notification when a channel you follow goes live, even with the site closed (Settings → Notifications). On iPhone and iPad, add the site to your Home Screen first.', 'VODs in Twitch’s new format get their muted parts’ original sound back too.', 'Download a VOD, or just a part of it (from one time to another, from where you are, the next 10 minutes), in the quality you pick: “Download” button under the video. Parts muted for copyrighted music keep their original sound while Twitch still has it. Chrome and Edge write it straight to disk.', 'Multi-live: watch up to four streams side by side. The “+” button on a live card (or “Multi-live” on a channel page and under the player) adds them; click a stream to hear it, double-click for fullscreen. On large screens, its chat shows on the right. The mosaic’s link can be shared.'],
      es: ['Chat: los modos de la sala (solo seguidores y desde cuándo, suscriptores, modo lento…) aparecen sobre el campo, las reglas del canal se aceptan antes del primer mensaje, y un mensaje rechazado por Twitch se retira con el motivo.', 'Ajustes avanzados: si el Worker de TwitchUnblock cae, el sitio puede usar el tuyo (desplegado desde el repositorio del sitio), primero para la reproducción, o para todo.', 'Categorías: filtra los directos por idioma (todos, o uno solo), una elección que se guarda para todas las categorías.', 'Directo: elige el orden de las fuentes (Ajustes → Reproductor). Si una fuente no responde, la siguiente toma el relevo; elegir una en el menú ⚙ del reproductor la pone primera.', 'Luminous Europa: «Source» daba pantalla negra en los canales que emiten con varias codificaciones (gotaga…); ahora cada calidad conserva su nombre (1080p60…).', 'Mis reportes: nuevo estado «Visto», cuando tu mensaje ha sido leído.', 'Notificaciones de directos: una notificación cuando un canal que sigues empieza un directo, incluso con el sitio cerrado (Ajustes → Notificaciones). En iPhone y iPad, añade primero el sitio a la pantalla de inicio.', 'Los VODs con el nuevo formato de Twitch también recuperan el sonido original de las partes silenciadas.', 'Descarga un VOD, o solo un fragmento (de un momento a otro, desde donde estás, los 10 minutos siguientes), en la calidad que elijas: botón «Descargar» bajo el vídeo. Las partes silenciadas por música protegida conservan su sonido original mientras Twitch lo tenga. Chrome y Edge lo escriben directamente en el disco.', 'Multi-live: mira hasta cuatro directos uno al lado del otro. El botón «+» de una tarjeta de directo (o «Multi-live» en la página de un canal y bajo el reproductor) los añade; haz clic en un directo para oírlo, doble clic para pantalla completa. En pantallas grandes, su chat aparece a la derecha. El enlace del mosaico se puede compartir.'],
      ru: ['Чат: режимы чата (только фолловеры и с какого срока, подписчики, медленный режим…) видны над полем ввода, правила канала принимаются перед первым сообщением, а отклонённое Twitch сообщение убирается с указанием причины.', 'Расширенные настройки: если Worker TwitchUnblock упадёт, сайт может работать через ваш (из репозитория сайта) — сначала для воспроизведения или для всего.', 'Категории: фильтр трансляций по языку (все или один), выбор сохраняется для всех категорий.', 'Трансляции: выберите порядок источников (Настройки → Плеер). Если источник не отвечает, его заменяет следующий; выбор источника в меню ⚙ плеера ставит его первым.', 'Luminous Европа: «Source» давал чёрный экран на каналах с несколькими кодировками (gotaga…); теперь у каждого качества своё название (1080p60…).', 'Мои обращения: новый статус «Просмотрено», когда ваше сообщение прочитано.', 'Уведомления о трансляциях: уведомление, когда отслеживаемый канал начинает трансляцию, даже если сайт закрыт (Настройки → Уведомления). На iPhone и iPad сначала добавьте сайт на экран «Домой».', 'VOD в новом формате Twitch тоже получают обратно оригинальный звук заглушённых фрагментов.', 'Скачивайте VOD целиком или только фрагмент (с одного момента до другого, с текущего места, следующие 10 минут) в выбранном качестве: кнопка «Скачать» под видео. Фрагменты, заглушённые из-за защищённой музыки, сохраняют оригинальный звук, пока он есть у Twitch. Chrome и Edge пишут файл прямо на диск.', 'Мульти-просмотр: смотрите до четырёх трансляций рядом. Кнопка «+» на карточке трансляции (или «Мульти-просмотр» на странице канала и под плеером) добавляет их; щелчок по трансляции включает её звук, двойной щелчок — полный экран. На большом экране справа показывается её чат. Ссылкой на мозаику можно поделиться.'],
    },
  },
  {
    version: '2026.10.11a',
    items: {
      it: [
        'Scegli la sorgente della diretta dalle impostazioni o dal menu ⋯ del lettore, che mostra anche la sorgente in uso. Le opzioni sono Luminous Asia, Luminous Europa, il proxy in Albania e Twitch ufficiale. Se la sorgente scelta non risponde, vengono provate le altre.',
        'Le etichette dei live (lingua, DropsEnabled…) vengono visualizzate sotto le schede e sotto il titolo del live, come su Twitch.',
        'Categorie: cartelli più nitidi.',
      ],
      fr: [
        'Direct : choisis la source (Luminous Asie, Luminous Europe, proxy albanais ou Twitch officiel) dans les réglages ou directement dans le menu ⚙ du lecteur, qui montre aussi celle en cours. Si elle ne répond pas, les autres prennent le relais.',
        'Les tags des lives (langue, DropsEnabled…) s’affichent sous les cartes et sous le titre du direct, comme sur Twitch.',
        'Catégories : jaquettes plus nettes.',
      ],
      en: [
        'Live: pick the source (Luminous Asia, Luminous Europe, Albania proxy or official Twitch) in the settings or right from the player’s ⚙ menu, which also shows the one in use. If it doesn’t answer, the others take over.',
        'Stream tags (language, DropsEnabled…) show under the cards and under the stream title, like on Twitch.',
        'Categories: sharper box art.',
      ],
      es: [
        'Directo: elige la fuente (Luminous Asia, Luminous Europa, proxy de Albania o Twitch oficial) en los ajustes o directamente en el menú ⚙ del reproductor, que también muestra la que está en uso. Si no responde, las demás toman el relevo.',
        'Las etiquetas de los directos (idioma, DropsEnabled…) aparecen bajo las tarjetas y bajo el título del directo, como en Twitch.',
        'Categorías: carátulas más nítidas.',
      ],
      ru: [
        'Трансляции: выбирайте источник (Luminous Азия, Luminous Европа, албанский прокси или официальный Twitch) в настройках или прямо в меню ⚙ плеера — там же видно, какой используется сейчас. Если он не отвечает, его заменяют остальные.',
        'Теги трансляций (язык, DropsEnabled…) показываются под карточками и под названием трансляции, как на Twitch.',
        'Категории: более чёткие обложки.',
      ],
    },
  },
  {
    version: '2026.10.10c',
    items: {
      it: [
        'Diretto: circa 4 secondi di ritardo invece di circa 10. Il riproduttore utilizza ora i segmenti che Twitch annuncia in anticipo, come il proprio riproduttore, recuperando solo il ritardo dopo un taglio.',
      ],
      fr: ['Direct : environ 4 s de retard au lieu d’une dizaine. Le lecteur se sert maintenant des segments que Twitch annonce d’avance, comme son propre lecteur, et rattrape tout seul le retard pris après une coupure.'],
      en: ['Live: about 4 s of delay instead of ten or so. The player now uses the segments Twitch announces ahead of time, like its own player, and catches up by itself after a hiccup.'],
      es: ['Directo: unos 4 s de retraso en lugar de unos diez. El reproductor usa ahora los segmentos que Twitch anuncia por adelantado, como su propio reproductor, y recupera solo el retraso tras un corte.'],
      ru: ['Трансляции: задержка около 4 с вместо примерно десяти. Плеер теперь использует сегменты, которые Twitch объявляет заранее, как и его собственный плеер, и сам догоняет эфир после сбоя.'],
    },
  },
  {
    version: '2026.10.10b',
    items: {
      it: [
        '«I miei rapporti» si aggiornano solo: la risposta e il nuovo stato vengono visualizzati senza caricare la pagina.',
      ],
      fr: ['« Mes signalements » se met à jour tout seul : la réponse et le nouvel état apparaissent sans recharger la page.'],
      en: ['“My reports” updates on its own: the reply and the new status show up without reloading the page.'],
      es: ['«Mis reportes» se actualiza solo: la respuesta y el nuevo estado aparecen sin recargar la página.'],
      ru: ['«Мои обращения» обновляются сами: ответ и новый статус появляются без перезагрузки страницы.'],
    },
  },
  {
    version: '2026.10.10a',
    items: {
      it: [
        'Commenti: aggiunto fino a 3 catture (o pegli con Ctrl+V). In «I miei rapporti», guarda a che punto è il tuo rapporto (ricevuta, accettata, in corso, fatta, respinta), leggi la risposta e rispondi; un indicatore che indica le nuove risposte.',
        'VOD: le parti che Twitch ha silenziato (musica protetta) vengono visualizzate in arancione nella barra, con un pulsante «Salt». Un giorno o due dopo la trasmissione, Twitch conserva ancora il suono originale: il sito lo ripristina da solo.',
        'Clicca con la ruota (o Ctrl/Cmd + click) su un live, VOD, clip, categoria o canale: si apre in una nuova scheda.',
        'Conto: «Cambiamento di conto» nelle impostazioni. Dopo la chiusura della sessione, Twitch chiede quale account utilizzare invece di riconnettere il precedente.',
        'Nuova lingua: russo, tradotto con l\'IA; le correzioni sono benvenute ( «Riferire un errore di traduzione» nelle impostazioni).',
        'Il sito ha un nuovo indirizzo: twitchunblock.vercel.app.',
      ],
      fr: [
        'Retours : joins jusqu’à 3 captures (ou colle-les avec Ctrl+V). Dans « Mes signalements », suis où en est ton retour (reçu, accepté, en cours, fait, refusé), lis la réponse et réponds à ton tour ; une pastille signale les nouvelles réponses.',
        'VODs : les passages dont Twitch a coupé le son (musique protégée) apparaissent en orange sur la barre, avec un bouton « Passer ». Un jour ou deux après le live, Twitch garde encore le son d’origine : le site le remet alors tout seul.',
        'Clic molette (ou Ctrl/Cmd + clic) sur un live, une VOD, un clip, une catégorie ou une chaîne : ouverture dans un nouvel onglet.',
        'Compte : « Changer de compte » dans les réglages. Après une déconnexion, Twitch demande quel compte utiliser au lieu de reconnecter l’ancien.',
        'Nouvelle langue : russe, traduit avec l’IA — les corrections sont les bienvenues (« Signaler une erreur de traduction » dans les réglages).',
        'Le site a une nouvelle adresse : twitchunblock.vercel.app (l’ancienne y renvoie).',
      ],
      en: [
        'Feedback: attach up to 3 screenshots (or paste them with Ctrl+V). In “My reports”, see where your report stands (received, accepted, in progress, done, declined), read the reply and answer back; a badge flags new replies.',
        'VODs: parts Twitch muted (copyrighted music) show in orange on the seek bar, with a “Skip” button. For a day or two after the stream, Twitch still keeps the original sound: the site then puts it back on its own.',
        'Middle-click (or Ctrl/Cmd + click) on a stream, VOD, clip, category or channel opens it in a new tab.',
        'Account: “Switch account” in the settings. After logging out, Twitch asks which account to use instead of signing the old one back in.',
        'New language: Russian, translated with AI — corrections are welcome (“Report a translation mistake” in the settings).',
        'The site has a new address: twitchunblock.vercel.app (the old one redirects there).',
      ],
      es: [
        'Comentarios: adjunta hasta 3 capturas (o pégalas con Ctrl+V). En «Mis reportes», mira en qué punto está tu reporte (recibido, aceptado, en curso, hecho, rechazado), lee la respuesta y contesta; un indicador avisa de las respuestas nuevas.',
        'VODs: las partes que Twitch silenció (música protegida) aparecen en naranja en la barra, con un botón «Saltar». Uno o dos días después del directo, Twitch aún guarda el sonido original: el sitio lo restaura solo.',
        'Clic con la rueda (o Ctrl/Cmd + clic) en un directo, VOD, clip, categoría o canal: se abre en una pestaña nueva.',
        'Cuenta: «Cambiar de cuenta» en los ajustes. Tras cerrar sesión, Twitch pregunta qué cuenta usar en lugar de reconectar la anterior.',
        'Nuevo idioma: ruso, traducido con IA; las correcciones son bienvenidas («Reportar un error de traducción» en los ajustes).',
        'El sitio tiene una nueva dirección: twitchunblock.vercel.app (la anterior redirige allí).',
      ],
      ru: [
        'Обратная связь: прикрепляйте до 3 скриншотов (или вставляйте их через Ctrl+V). В разделе «Мои обращения» видно, на каком этапе ваше обращение (получено, принято, в работе, готово, отклонено), можно прочитать ответ и ответить; значок сообщает о новых ответах.',
        'VOD: фрагменты, где Twitch отключил звук (защищённая музыка), отмечены оранжевым на шкале, есть кнопка «Пропустить». В течение дня-двух после трансляции Twitch ещё хранит исходный звук — сайт сам его возвращает.',
        'Средняя кнопка мыши (или Ctrl/Cmd + клик) по трансляции, VOD, клипу, категории или каналу открывает их в новой вкладке.',
        'Аккаунт: «Сменить аккаунт» в настройках. После выхода Twitch спрашивает, какой аккаунт использовать, а не входит снова в прежний.',
        'Новый язык: русский, переведён с помощью ИИ — исправления приветствуются («Сообщить об ошибке перевода» в настройках).',
        'У сайта новый адрес: twitchunblock.vercel.app (старый перенаправляет на него).',
      ],
    },
  },
  {
    version: '2026.10.07c',
    items: {
      it: [
        'Diretto: circa 6 secondi di ritardo invece di 20. Il riproduttore era troppo lontano dal live (Twitch annuncia segmenti di 6 secondi che durano 2).',
        'Diretto: ←/→ e i pulsanti ±10 s funzionano anche durante un diretto, per avvicinarsi al diretto o tornare un po\' indietro, come nella modalità immagine in immagine.',
        'Nuovo: «Informare di un errore o proporre un\'idea» : pulsante nella barra superiore, all\'inizio delle impostazioni, nel menu del riproduttore e nel suo schermo di errore.',
        'Chat: gli annunci (messaggi framed di moderatori e bot) si mostrano bene, il nome non viene più tagliato a pezzi.',
        'Senza contare, il web spiega perché una lista si ferma a 100: è il limite di Twitch per i visitatori senza sesión.',
      ],
      fr: [
        'Direct : environ 6 s de retard au lieu de 20. Le lecteur se plaçait trop loin du direct (Twitch annonce des segments de 6 s qui en durent 2).',
        'Direct : ←/→ et les boutons ±10 s marchent aussi pendant un live, pour se rapprocher du direct ou revenir un peu en arrière — comme dans le lecteur incrusté.',
        'Nouveau : « Signaler un bug ou proposer une idée » — bouton dans la barre du haut, en tête des réglages, dans le menu du lecteur et sur son écran d’erreur.',
        'Chat : les annonces (messages encadrés des modérateurs et des bots) s’affichent correctement, le pseudo n’est plus coupé en morceaux.',
        'Sans compte, le site explique pourquoi une liste s’arrête à 100 : c’est la limite de Twitch pour les visiteurs non connectés.',
      ],
      en: [
        'Live: about 6 s of delay instead of 20. The player sat too far from the live edge (Twitch announces 6-second segments that last 2).',
        'Live: ←/→ and the ±10 s buttons now work during a live stream too, to get closer to live or go back a little — like in picture-in-picture.',
        'New: “Report a bug or suggest an idea” — a button in the top bar, at the top of the settings, in the player menu and on its error screen.',
        'Chat: announcements (boxed messages from moderators and bots) display properly, the username is no longer split into pieces.',
        'Without an account, the site explains why a list stops at 100: it’s Twitch’s limit for logged-out visitors.',
      ],
      es: [
        'Directo: unos 6 s de retraso en lugar de 20. El reproductor se quedaba demasiado lejos del directo (Twitch anuncia segmentos de 6 s que duran 2).',
        'Directo: ←/→ y los botones ±10 s también funcionan durante un directo, para acercarse al directo o retroceder un poco, como en el modo imagen en imagen.',
        'Nuevo: «Informar de un error o proponer una idea»: botón en la barra superior, al principio de los ajustes, en el menú del reproductor y en su pantalla de error.',
        'Chat: los anuncios (mensajes enmarcados de moderadores y bots) se muestran bien, el nombre ya no se corta en trozos.',
        'Sin cuenta, la web explica por qué una lista se detiene en 100: es el límite de Twitch para visitantes sin sesión.',
      ],
    },
  },
  {
    version: '2026.10.07b',
    items: {
      it: [
        'Link come su Twitch: cambia «twitch.tv» per l\'indirizzo del sito (/xqc, /videos/…?t=1h2m3s, /xqc/clips, /directory/category/just-chatting…). I pulsanti avanti e indietro del browser passano da una pagina all\'altra; dal riproduttore, «tras» lo riduce al minirriproduttore senza interrompere la riproduzione.',
        'Pagina di un canale: nuova scheda «Acerca di» (descrizione, follower, network e pannelli dello streamer).',
        'Clips: «Caricare di più» (100 clips senza account, senza limite di accesso). Passati 100 senza contare, il sito lo indica invece di fermarsi senza altro.',
        'Carte live: il nome apre il canale e la categoria i suoi live, come nel riproduttore.',
        'Comandi bot: i link possono essere pulsati.',
        'Ajustamenti: opzione per nascondere i canali recenti.',
        'Un link Twitch incollato nella ricerca apre ciò che indica (canale, VOD, clip, categoria); la scheda Link/ID accetta anche link da clip.',
      ],
      fr: [
        'Adresses comme sur Twitch : remplace « twitch.tv » par l’adresse du site (/xqc, /videos/…?t=1h2m3s, /xqc/clips, /directory/category/just-chatting…). Les boutons précédent et suivant du navigateur passent d’une page à l’autre ; depuis le lecteur, « précédent » le réduit en mini-lecteur sans couper la lecture.',
        'Page d’une chaîne : nouvel onglet « À propos » (description, followers, réseaux et panneaux du streamer).',
        'Clips : « Charger plus » (100 clips sans compte, sans limite une fois connecté). Au-delà de 100 sans compte, le site le dit au lieu de s’arrêter sans rien afficher.',
        'Cartes de live : le pseudo ouvre la chaîne et la catégorie ses lives, comme dans le lecteur.',
        'Commandes des bots : les liens sont cliquables.',
        'Réglages : option pour masquer les chaînes récentes.',
        'Un lien Twitch collé dans la recherche ouvre ce qu’il désigne (chaîne, VOD, clip, catégorie) ; l’onglet Lien / ID accepte aussi les liens de clips.',
      ],
      en: [
        'Twitch-style links: replace “twitch.tv” with the site’s address (/xqc, /videos/…?t=1h2m3s, /xqc/clips, /directory/category/just-chatting…). The browser’s back and forward buttons move between pages; from the player, “back” shrinks it to the mini player without stopping playback.',
        'Channel page: new “About” tab (description, followers, social links and the streamer’s panels).',
        'Clips: “Load more” (100 clips without an account, unlimited once logged in). Past 100 without an account, the site says so instead of silently stopping.',
        'Stream cards: the username opens the channel and the category opens its streams, like in the player.',
        'Bot commands: links are clickable.',
        'Settings: option to hide recent channels.',
        'A Twitch link pasted in the search opens what it points to (channel, VOD, clip, category); the Link / ID tab also takes clip links.',
      ],
      es: [
        'Enlaces como en Twitch: cambia «twitch.tv» por la dirección del sitio (/xqc, /videos/…?t=1h2m3s, /xqc/clips, /directory/category/just-chatting…). Los botones atrás y adelante del navegador pasan de una página a otra; desde el reproductor, «atrás» lo reduce al minirreproductor sin cortar la reproducción.',
        'Página de un canal: nueva pestaña «Acerca de» (descripción, seguidores, redes y paneles del streamer).',
        'Clips: «Cargar más» (100 clips sin cuenta, sin límite al iniciar sesión). Pasados 100 sin cuenta, el sitio lo indica en lugar de pararse sin más.',
        'Tarjetas de directo: el nombre abre el canal y la categoría sus directos, como en el reproductor.',
        'Comandos de bots: los enlaces se pueden pulsar.',
        'Ajustes: opción para ocultar los canales recientes.',
        'Un enlace de Twitch pegado en la búsqueda abre lo que indica (canal, VOD, clip, categoría); la pestaña Enlace / ID también acepta enlaces de clips.',
      ],
    },
  },
  {
    version: '2026.10.07',
    items: {
      it: [
        'Pagina di un canale: non c\'è più tab «Eliminate» : i VOD cancellati o nascosti vengono visualizzati direttamente tra i VOD, nella loro data, contrassegnati «VOD non elencati».',
        'Categorie: «Caricare di più» è riavviato (fino a 100 categorie e 100 live per categoria senza account, senza limite di accesso).',
        'Chat sincronizzato: i messaggi vengono ritardati solo in base al tuo ritardo rispetto al live. Nei canali che trasmettono in ritardo, arrivano 10 secondi tardi o più.',
      ],
      fr: [
        'Page d’une chaîne : plus d’onglet « Supprimées » — les VODs supprimées ou masquées apparaissent directement parmi les VODs, à leur date, marquées « VOD non listée ».',
        'Catégories : « Charger plus » fonctionne à nouveau (jusqu’à 100 catégories et 100 lives par catégorie sans compte, sans limite une fois connecté).',
        'Chat synchronisé : les messages ne sont plus retenus que de ton retard sur le direct. Sur les chaînes qui diffusent avec un délai, ils arrivaient jusqu’à 10 s trop tard, ou plus.',
      ],
      en: [
        'Channel page: no more “Deleted” tab — deleted or hidden VODs now appear right among the VODs, at their date, marked “Unlisted VOD”.',
        'Categories: “Load more” works again (up to 100 categories and 100 streams per category without an account, unlimited once logged in).',
        'Chat sync: messages are now held back only by how far behind live you are. On channels that stream with a delay, they showed up 10 s late or more.',
      ],
      es: [
        'Página de un canal: ya no hay pestaña «Eliminados»: los VODs borrados u ocultos aparecen directamente entre los VODs, en su fecha, marcados «VOD no listado».',
        'Categorías: «Cargar más» vuelve a funcionar (hasta 100 categorías y 100 directos por categoría sin cuenta, sin límite al iniciar sesión).',
        'Chat sincronizado: los mensajes solo se retrasan según tu retraso respecto al directo. En los canales que emiten con retraso, llegaban 10 s tarde o más.',
      ],
    },
  },
  {
    version: '2026.10.06b',
    items: {
      it: [
        'Inizio: nuova scheda «Disconected» per i tuoi canali seguiti senza diretta; «Followed» mostra solo i canali diretti.',
        'Pagina di un canale: la scheda «Eliminati» va subito dopo i VOD.',
        'Nuova visita guidata interattiva, che indica i pulsanti reali del sito (Aggiusta > Visualizza il tutorial di nuovo).',
        'Ajustamenti: il «Registro dei cambiamenti» mostra tutte le novità dall\'inizio.',
      ],
      fr: [
        'Accueil : nouvel onglet « Hors ligne » pour tes chaînes suivies hors ligne ; « Suivies » ne montre plus que les lives.',
        'Page d’une chaîne : l’onglet « Supprimées » passe juste après les VODs.',
        'Nouvelle visite guidée interactive, qui montre les vrais boutons du site (Réglages > Revoir le tutoriel).',
        'Réglages : le « Journal des modifications » affiche toutes les nouveautés depuis le début.',
      ],
      en: [
        'Home: new “Offline” tab for your offline followed channels; “Following” now only shows who is live.',
        'Channel page: the “Deleted” tab now comes right after VODs.',
        'New interactive guided tour that points at the real buttons of the site (Settings > Replay the tutorial).',
        'Settings: the “Changelog” lists every update since the beginning.',
      ],
      es: [
        'Inicio: nueva pestaña «Desconectados» para tus canales seguidos sin directo; «Seguidos» ya solo muestra los directos.',
        'Página de un canal: la pestaña «Eliminados» va justo después de los VODs.',
        'Nueva visita guiada interactiva, que señala los botones reales del sitio (Ajustes > Ver el tutorial otra vez).',
        'Ajustes: el «Registro de cambios» muestra todas las novedades desde el principio.',
      ],
    },
  },
  {
    version: '2026.10.06',
    items: {
      it: [
        'Nuova scheda «Deleted» nella pagina di un canale: recupera i VOD cancellati di recente, mentre Twitch continua a servire i suoi segmenti.',
      ],
      fr: [
        'Nouvel onglet « Supprimées » sur la page d’une chaîne : récupère les VODs récemment supprimées, tant que Twitch sert encore leurs segments.',
      ],
      en: [
        'New “Deleted” tab on a channel page: recover recently deleted VODs, while Twitch still serves their segments.',
      ],
      es: [
        'Nueva pestaña «Eliminados» en la página de un canal: recupera VODs borrados recientemente, mientras Twitch siga sirviendo sus segmentos.',
      ],
    },
  },
  {
    version: '2026.10.05c',
    items: {
      it: [
        'Barra di riproduzione dei VOD: quando si scivola, il contatore mostra l\'istante scelto e, sugli schermi tattili, l\'etichetta rimane sopra il pollice.',
        'Ajustamenti: file spaziati regolarmente in «Circa».',
      ],
      fr: [
        'Barre de lecture des VODs : en la faisant glisser, le compteur affiche l’instant visé, et au doigt l’infobulle passe au-dessus du pouce.',
        'Réglages : lignes régulièrement espacées dans « À propos ».',
      ],
      en: [
        'VOD seek bar: while dragging, the time display shows where you are seeking to, and on touch screens the tooltip sits above your thumb.',
        'Settings: evenly spaced rows in “About”.',
      ],
      es: [
        'Barra de reproducción de los VODs: al deslizarla, el contador muestra el instante elegido y, en pantallas táctiles, la etiqueta queda por encima del pulgar.',
        'Ajustes: filas espaciadas de forma regular en «Acerca de».',
      ],
    },
  },
  {
    version: '2026.10.05',
    items: {
      it: [
        'Pagina del streamer in schede: VOD, Highlights, Listings e Clips.',
        'Copia di sicurezza: esporta e importa i tuoi canali seguiti, categorie e impostazioni (Aggiusti > Copia di sicurezza), compatibile con l\'app iOS.',
        'Nuova opzione: disattivare la pausa cliccando sul video (Aggiusta > Riproducibile).',
        'L’indicazione «Offline da» appare nella tua lingua, con la data dell’ultima diretta. Vale anche per ciascun canale offline nella Home.',
      ],
      fr: [
        'Page streamer en onglets : VODs, Highlights, Playlists et Clips.',
        'Sauvegarde : exporte et importe tes chaînes suivies, catégories et réglages (Réglages > Sauvegarde), compatible avec l’app iOS.',
        'Nouvelle option : désactiver la pause au clic sur la vidéo (Réglages > Lecteur).',
        '« Hors ligne depuis » dans ta langue, avec la date du dernier live — aussi pour chaque chaîne hors ligne de l’accueil.',
      ],
      en: [
        'Streamer page in tabs: VODs, Highlights, Playlists and Clips.',
        'Backup: export and import your followed channels, categories and settings (Settings > Backup), compatible with the iOS app.',
        'New option: turn off click-to-pause on the video (Settings > Player).',
        '“Offline for” now uses your language and shows the date of the last stream — also for each offline channel on Home.',
      ],
      es: [
        'Página del streamer en pestañas: VODs, Destacados, Listas y Clips.',
        'Copia de seguridad: exporta e importa tus canales seguidos, categorías y ajustes (Ajustes > Copia de seguridad), compatible con la app iOS.',
        'Nueva opción: desactivar la pausa al hacer clic en el vídeo (Ajustes > Reproductor).',
        '«Desconectado hace» en tu idioma, con la fecha del último directo — también para cada canal desconectado en Inicio.',
      ],
    },
  },
  {
    version: '2026.10.04c',
    items: {
      it: [
        'Lista dei canali: nuova sezione nella pagina dello streamer, con «Riproduci tutto» per stringere i video.',
        'I highlights (video delle liste) vengono riprodotti anche se Twitch rifiuta il token di riproduzione.',
        'Un VOD non disponibile lo indica invece di mostrare un falso errore di rete.',
      ],
      fr: [
        'Playlists des chaînes : nouvelle section sur la page streamer, avec « Tout lire » qui enchaîne les vidéos.',
        'Les highlights (vidéos des playlists) se lancent même quand Twitch refuse le jeton de lecture.',
        'Une VOD indisponible affiche « VOD introuvable » au lieu d’une fausse erreur réseau.',
      ],
      en: [
        'Channel playlists: new section on the streamer page, with “Play all” to chain the videos.',
        'Highlights (playlist videos) now play even when Twitch refuses the playback token.',
        'An unavailable VOD now says so instead of showing a misleading network error.',
      ],
      es: [
        'Listas de los canales: nueva sección en la página del streamer, con «Reproducir todo» para encadenar los vídeos.',
        'Los highlights (vídeos de las listas) se reproducen aunque Twitch rechace el token de reproducción.',
        'Un VOD no disponible lo indica en lugar de mostrar un falso error de red.',
      ],
    },
  },
  {
    version: '2026.10.04b',
    items: {
      it: [
        'Nuova scheda Categorie: tutte le categorie, la ricerca e le tue categorie seguite (botone «Seguire» ).',
        'Inizio in due schede: «Canali seguiti» e «Top di live».',
        'I seguenti canali disconnessi vengono visualizzati in un elenco: un clic apre la pagina (VOD, clip).',
        'Nel riproduttore, cliccando sul nome dello streamer si apre il canale.',
      ],
      fr: [
        'Nouvel onglet Catégories : toutes les catégories, recherche, et tes catégories suivies (bouton « Suivre »).',
        'Accueil en deux onglets : « Chaînes suivies » et « Top des lives ».',
        'Les chaînes suivies hors ligne sont listées : un clic ouvre leur page (VODs, clips).',
        'Dans le lecteur, cliquer sur le pseudo ouvre la page de la chaîne.',
      ],
      en: [
        'New Categories tab: all categories, search, and your followed categories (“Follow” button).',
        'Home split into two tabs: “Followed channels” and “Top streams”.',
        'Offline followed channels are listed: one click opens their page (VODs, clips).',
        'In the player, clicking the streamer name opens their channel page.',
      ],
      es: [
        'Nueva pestaña Categorías: todas las categorías, búsqueda y tus categorías seguidas (botón «Seguir»).',
        'Inicio en dos pestañas: «Canales seguidos» y «Top de directos».',
        'Los canales seguidos desconectados aparecen en una lista: un clic abre su página (VODs, clips).',
        'En el reproductor, hacer clic en el nombre del streamer abre su canal.',
      ],
    },
  },
  {
    version: '2026.10.04',
    items: {
      it: [
        'Segui i canali senza account Twitch: il pulsante «Follow» nella tua pagina, vengono visualizzati in «Canali seguiti».',
        'Inizia in lista in stile Twitch o in rete (botone accanto a «Canali seguiti» ).',
        'Comandi di bot (Nightbot, StreamElements, Fossabot, Moobot) dal capo chat.',
        'Il messaggio fisso distribuito si apre sul chat invece di spingerlo.',
        'Risposte agli annunci, e questa finestra di notizie.',
      ],
      fr: [
        'Suis des chaînes sans compte Twitch : bouton « Suivre » sur leur page, elles arrivent dans « Chaînes suivies ».',
        'Accueil en liste façon Twitch ou en grille (bouton à côté de « Chaînes suivies »).',
        'Commandes des bots (Nightbot, StreamElements, Fossabot, Moobot) depuis l’en-tête du chat.',
        'Le message épinglé déplié s’affiche par-dessus le chat au lieu de le pousser.',
        'Réactions aux annonces, et cette fenêtre des nouveautés.',
      ],
      en: [
        'Follow channels without a Twitch account: “Follow” button on their page, they show up in “Followed channels”.',
        'Home as a Twitch-style list or a grid (button next to “Followed channels”).',
        'Bot commands (Nightbot, StreamElements, Fossabot, Moobot) from the chat header.',
        'An expanded pinned message now opens over the chat instead of pushing it down.',
        'React to announcements, and this “What’s new” window.',
      ],
      es: [
        'Sigue canales sin cuenta de Twitch: botón «Seguir» en su página, aparecen en «Canales seguidos».',
        'Inicio en lista al estilo Twitch o en cuadrícula (botón junto a «Canales seguidos»).',
        'Comandos de bots (Nightbot, StreamElements, Fossabot, Moobot) desde la cabecera del chat.',
        'El mensaje fijado desplegado se abre sobre el chat en lugar de empujarlo.',
        'Reacciones a los anuncios, y esta ventana de novedades.',
      ],
    },
  },
  {
    version: '2026.10.03',
    items: {
      it: [
        'Gli annunci dello sviluppatore sopra l\'inizio.',
        'Top di live nella lingua del tuo dispositivo, regolabile nelle impostazioni.',
        'Pagina pubblica /stats (in spagnolo, inglese, francese).',
        'Un collegamento alla Discord nel calcolo e le impostazioni.',
      ],
      fr: [
        'Annonces du développeur en haut de l’accueil.',
        'Top des lives dans la langue de ton appareil, réglable dans les réglages.',
        'Page /stats publique (français, anglais, espagnol).',
        'Lien vers le Discord dans le pied de page et les réglages.',
      ],
      en: [
        'Developer announcements at the top of the home page.',
        'Top streams in your device language, adjustable in settings.',
        'Public /stats page (English, French, Spanish).',
        'Discord link in the footer and settings.',
      ],
      es: [
        'Anuncios del desarrollador arriba del inicio.',
        'Top de directos en el idioma de tu dispositivo, ajustable en los ajustes.',
        'Página pública /stats (español, inglés, francés).',
        'Enlace al Discord en el pie de página y los ajustes.',
      ],
    },
  },
]
