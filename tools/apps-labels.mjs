// Refait public/assets/js/apps/tour-app.js : les libellés de l'app iPhone dont
// le téléphone de la page des apps (phone.js) a besoin, dans les 7 langues du
// site, repris tels quels des textes de l'app.
//
//   node tools/apps-labels.mjs <dossier Sources de l'app iPhone>
//
// Une clé sans traduction prend l'anglais, comme dans l'app. Une clé absente
// partout arrête tout.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const src = process.argv[2]
if (!src) {
  console.error('usage : node tools/apps-labels.mjs <dossier Sources de l’app iPhone>')
  process.exit(1)
}

const KEYS = `tab_home tab_discover tab_search tab_library streams categories continue_watching home_followed top_streams
offline_channels top_world cat_tag live_on live_badge discover_live discover_following discover_clips share
ph_search btn_search lbl_channel_history btn_clear vods dl_section settings connected close
twitch_account sec_account_sub sec_general sec_general_sub sec_player sec_player_sub sec_chat sec_chat_sub
drops drops_sub points_tracker points_tracker_sub recap_title recap_sub debug_section sec_labs_sub about sec_other_sub
changelog changelog_sub language app_language top_lang top_lang_sub lang_auto home_list home_list_sub show_recent
show_recent_sub cust_title cust_sub cust_open hidden_title hidden_sub hidden_empty hidden_tags appearance accent_color
accent_twitch accent_blue accent_green accent_pink accent_orange accent_red accent_teal player_section immersive_player
immersive_player_sub low_latency low_latency_sub live_source_order live_source_order_sub notif_live notif_live_sub
quality live_source speed sleep_timer clip_create dl_download report_problem pb_mute pb_pip pb_refresh pb_chat pb_rotate
chat_send_ph follow following highlights sched_tab clips
account_api account_api_sub btn_logout switch_account switch_account_sub cfg_sync_settings cfg_sync_settings_sub
account_web account_web_sub usage_section usage_tap_refresh usage_refresh usage_share usage_share_sub
chat_behavior cfg_chat_off cfg_chat_off_sub cfg_chat_input cfg_chat_input_sub cfg_recent cfg_deleted cfg_deleted_sub
hide_bots hide_gift_subs hide_gift_subs_sub muted_words muted_words_sub customize cfg_pinned cfg_pinned_sub cfg_follow
cfg_follow_sub cfg_streak cfg_streak_sub cfg_events cfg_events_sub cfg_raids cfg_raids_sub chat_sizing cfg_timestamps
cfg_timestamps_sub cfg_font_size cfg_emote_scale drops_progress drops_progress_sub drops_autoclaim drops_autoclaim_sub
drops_notify drops_notify_sub drops_available drops_available_sub drops_in_progress drops_now drops_claim drops_claimed
drops_minutes drops_ends pt_note pt_now pt_total pt_since pt_watched pt_earned pt_chests pt_channels recap_intro
recap_hours_short recap_times recap_full about_desc vibecoded source_ios web_version discord_join kofi_support
not_affiliated feedback ob_replay show_logs cfg_update_alerts cfg_update_alerts_sub update_check update_none
changelog_installed expert expert_worker expert_worker_sub expert_worker_ph expert_check`.split(/\s+/)

const PAIR = /"([a-z_0-9]+)":\s*"((?:[^"\\]|\\.)*)"/g
const unescape = (v) => v.replace(/\\(["'\\n])/g, (_, c) => (c === 'n' ? ' ' : c))
const table = (text) => Object.fromEntries([...text.matchAll(PAIR)].map(([, k, v]) => [k, unescape(v)]))

const constants = readFileSync(join(src, 'Constants.swift'), 'utf8')
const block = (code) => {
  const start = constants.indexOf(`    .${code}: [`)
  if (start < 0) throw new Error(`langue introuvable dans Constants.swift : ${code}`)
  return constants.slice(start, constants.indexOf('\n    ]', start))
}
const T = { fr: table(block('fr')), en: table(block('en')), es: table(block('es')) }
for (const [code, file] of [['it', 'ItalianStrings'], ['ru', 'RussianStrings'], ['zh-Hant', 'TraditionalChineseStrings'], ['ar', 'ArabicStrings']]) {
  T[code] = table(readFileSync(join(src, 'Localization', `${file}.swift`), 'utf8'))
}

const out = {}
const missing = []
for (const code of ['fr', 'en', 'es', 'it', 'ru', 'zh-Hant', 'ar']) {
  out[code] = {}
  for (const k of KEYS) {
    if (!T.en[k]) throw new Error(`clé absente de l’app : ${k}`)
    if (!T[code][k]) missing.push(`${code}:${k}`)
    out[code][k] = T[code][k] || T.en[k]
  }
}
const head = "// Généré par tools/apps-labels.mjs à partir des textes de l'app iPhone :\n// les libellés exacts de l'app pour le téléphone de la page des apps (phone.js).\n// Une clé sans traduction prend l'anglais, comme dans l'app.\n"
writeFileSync(new URL('../public/assets/js/apps/tour-app.js', import.meta.url), `${head}export const APP = ${JSON.stringify(out, null, 1)}\n`)
console.log(`tour-app.js refait. En anglais faute de traduction : ${missing.join(' ') || 'aucune'}`)
