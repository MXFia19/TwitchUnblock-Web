// Textos de la interfaz: primero los del motor (i18n.js, 7 idiomas); aquí solo
// los que él no tiene, en los mismos idiomas.
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { deviceLang, lang, setLang, t as engineT } from '../../public/assets/js/i18n.js'

const LANG_ORDER = ['en', 'fr', 'es', 'it', 'ru', 'zh-Hant', 'ar']

/** Una entrada por idioma, en el orden de LANG_ORDER. */
const UI = {
  reconnect: ['Reconnect', 'Reconnecter', 'Reconectar', 'Riconnetti', 'Подключиться снова', '重新連線', 'إعادة الاتصال'],
  signIn: ['Log in', 'Se connecter', 'Iniciar sesión', 'Accedi', 'Войти', '登入', 'تسجيل الدخول'],
  previous: ['Previous', 'Précédent', 'Anterior', 'Precedente', 'Назад', '上一個', 'السابق'],
  retry: ['Try again', 'Réessayer', 'Reintentar', 'Riprova', 'Повторить', '重試', 'إعادة المحاولة'],
  trending: ['Trending', 'Tendances', 'Tendencias', 'Tendenze', 'В тренде', '熱門', 'الرائج'],
  explore: ['Browse', 'Explorer', 'Explorar', 'Esplora', 'Обзор', '瀏覽', 'استكشاف'],
  exploreSub: ['Live categories, most watched first.', 'Catégories en live, les plus regardées d’abord.', 'Categorías en directo, de más a menos espectadores.', 'Categorie in diretta, dalle più viste.', 'Категории в эфире, сначала самые популярные.', '直播中的分類，依觀眾人數排序。', 'الفئات المباشرة، الأكثر مشاهدة أولًا.'],
  exploreCategories: ['Browse categories', 'Explorer les catégories', 'Explorar categorías', 'Esplora le categorie', 'Смотреть категории', '瀏覽分類', 'استكشاف الفئات'],
  games: ['Games', 'Jeux', 'Juegos', 'Giochi', 'Игры', '遊戲', 'الألعاب'],
  music: ['Music', 'Musique', 'Música', 'Musica', 'Музыка', '音樂', 'الموسيقى'],
  channels: ['Channels', 'Chaînes', 'Canales', 'Canali', 'Каналы', '頻道', 'القنوات'],
  searchPlaceholder: ['Search a channel or category', 'Chercher une chaîne ou une catégorie', 'Buscar canal o categoría', 'Cerca un canale o una categoria', 'Найти канал или категорию', '搜尋頻道或分類', 'ابحث عن قناة أو فئة'],
  clearSearch: ['Clear search', 'Effacer la recherche', 'Borrar la búsqueda', 'Cancella la ricerca', 'Очистить поиск', '清除搜尋', 'مسح البحث'],
  expandList: ['Expand the list', 'Agrandir la liste', 'Expandir la lista', 'Espandi l’elenco', 'Развернуть список', '展開清單', 'توسيع القائمة'],
  collapseList: ['Collapse the list', 'Réduire la liste', 'Contraer la lista', 'Riduci l’elenco', 'Свернуть список', '收合清單', 'طي القائمة'],
  loadFailed: ['Couldn’t load this. Check your connection and reload.', 'Chargement impossible. Vérifie ta connexion et recharge la page.', 'No se pudo cargar. Revisa tu conexión y recarga.', 'Caricamento non riuscito. Controlla la connessione e ricarica.', 'Не удалось загрузить. Проверьте соединение и обновите страницу.', '無法載入。請檢查網路連線後重新整理。', 'تعذّر التحميل. تحقق من اتصالك وأعد تحميل الصفحة.'],
  offlineTitle: ['{c} is offline', '{c} est hors ligne', '{c} no está en directo', '{c} è offline', '{c} не в эфире', '{c} 目前離線', '{c} غير متصل'],
  backHome: ['Back to home', 'Retour à l’accueil', 'Volver al inicio', 'Torna alla home', 'На главную', '回首頁', 'العودة إلى الرئيسية'],
  noCategory: ['No category', 'Sans catégorie', 'Sin categoría', 'Senza categoria', 'Без категории', '無分類', 'بدون فئة'],
} satisfies Record<string, string[]>

type UiKey = keyof typeof UI

/** Texto propio de esta interfaz. */
export function ui(key: UiKey, params: Record<string, string> = {}) {
  const i = LANG_ORDER.indexOf(lang())
  const text = UI[key][i] ?? UI[key][0]
  return Object.entries(params).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, () => v), text)
}

/** Texto del motor, con la clave de i18n.js. */
export const t = engineT as (key: string, params?: Record<string, string | number>) => string
export { lang }

const listeners = new Set<() => void>()
export function subscribeLang(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

// Cuenta los cambios: de «el del dispositivo» a ese mismo idioma, `lang()` no varía.
let changes = 0

/** Idioma actual. Quien lo usa se vuelve a dibujar al cambiarlo. */
export function useLang() {
  useSyncExternalStore(subscribeLang, () => changes)
  return lang()
}

/** Cambia el idioma de todo sin recargar; '' es el del dispositivo. Los textos
 *  se funden (transitions.css); lo que queda igual no se nota. */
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
