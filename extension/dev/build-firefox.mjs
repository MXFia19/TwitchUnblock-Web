// Version Firefox de l'extension : même code, manifeste adapté.
//
// Chrome, Edge et Brave refusent `background.scripts` en MV3 (« requires
// manifest version of 2 or lower ») et ne connaissent pas
// `browser_specific_settings` ; Firefox n'a pas de service worker
// d'arrière-plan et demande un identifiant. Le dossier `extension/` reste donc
// la version Chrome, chargeable telle quelle, et ce script écrit la version
// Firefox à côté, dans `extension-firefox/` (à la racine du dépôt, recréé à
// chaque fois, ignoré par git) :
//
//   node extension/dev/build-firefox.mjs
//
// puis about:debugging → « Charger un module complémentaire temporaire… » →
// extension-firefox/manifest.json. C'est le paquet publié (release, AMO) :
// sans l'aperçu Vercel de la branche de test (release.mjs). Avec `--dev`, il
// le garde, pour essayer la version Firefox sur l'aperçu.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { publishedManifest } from "./release.mjs";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(SRC, "..", "extension-firefox");

/** Manifeste Chrome → manifeste Firefox.
 *
 *  Données déclarées (consentement intégré de Firefox, exigé par AMO pour
 *  toute nouvelle extension) : pour Mozilla, est une transmission toute
 *  donnée traitée hors de l'extension ou du navigateur — y compris vers
 *  Twitch. L'extension envoie à Twitch la session du compte (authentification)
 *  et les actions faites par le site, plus la présence de visionnage
 *  (activité sur le site) ; rien d'autre, et rien vers le développeur
 *  (PRIVACY.md). Ce consentement n'existe qu'à partir de Firefox 140 : en
 *  dessous, il faudrait un écran de consentement propre à l'extension. */
export function firefoxManifest(m) {
  const { service_worker: worker, ...background } = m.background || {};
  // « proxy » (Mon proxy, 0.6.0) : facultative sous Firefox, demandée par la
  // fenêtre au premier proxy ajouté — pas d'accord à redemander à tous à la
  // mise à jour. Chrome refuse « proxy » en permission facultative : elle
  // reste dans `permissions` de son manifeste.
  const optional = ["proxy"].filter((p) => (m.permissions || []).includes(p));
  return {
    ...m,
    permissions: (m.permissions || []).filter((p) => !optional.includes(p)),
    ...(optional.length ? { optional_permissions: [...new Set([...(m.optional_permissions || []), ...optional])] } : {}),
    background: { ...background, scripts: [worker || "background.js"] },
    browser_specific_settings: {
      gecko: {
        // « connect@twitchunblock.app » est refusé par AMO (« Duplicate add-on
        // ID found ») : un identifiant déjà pris ne se réutilise jamais.
        id: "twitchunblock-connect@mxfia19.github.io",
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["authenticationInfo", "websiteActivity"] }
      }
    }
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  // Ni le banc d'essai ni les outils de dev dans le paquet.
  cpSync(SRC, OUT, {
    recursive: true,
    filter: (p) => !/^[\\/](tests|dev)([\\/]|$)/.test(p.slice(SRC.length))
  });
  const source = JSON.parse(readFileSync(join(SRC, "manifest.json"), "utf8"));
  const manifest = process.argv.includes("--dev") ? source : publishedManifest(source);
  writeFileSync(join(OUT, "manifest.json"), JSON.stringify(firefoxManifest(manifest), null, 2) + "\n");
  console.log("Version Firefox écrite dans " + OUT);
}
