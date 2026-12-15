"use strict";

// ---------------------------------------------------------------------------
// Pages de twitch.tv ouvertes sur TwitchUnblock (réglage « Ouvrir twitch.tv
// sur TwitchUnblock » de la fenêtre de l'extension, coupé d'office).
//
// Enregistré par l'arrière-plan seulement quand le réglage est allumé, au
// tout début du chargement de la page. Seules les pages que le site a (même
// chemin chez lui) : l'accueil, une chaîne et ses onglets, une VOD, un clip,
// les catégories. Connexion, réglages, abonnements, portefeuille… restent sur
// Twitch : la session de l'extension en a besoin. Une page ouverte depuis le
// site (son adresse en référent : le site officiel ou une copie de test), ou
// avec ?tu=0 dans l'adresse, reste aussi sur Twitch. Un lien « noreferrer »
// (ceux du chat) n'a pas de référent : il part sur le site comme les autres.
// ---------------------------------------------------------------------------

(() => {
  const SITE = "https://twitchunblock-web.pages.dev";
  // Le site officiel et ses copies de test (<branche>.twitchunblock-web.pages.dev),
  // et son nom de domaine (twitchunblock.tech, 0.7.1).
  const SITE_ORIGIN = /^https:\/\/(([a-z0-9-]+\.)?twitchunblock-web\.pages\.dev|(www\.)?twitchunblock\.tech)$/;
  // Pages de clips.twitch.tv qui ne sont pas un clip.
  const CLIP_RESERVED = new Set(["embed", "create", "manager", "login"]);
  const CLIP_SLUG = /^[A-Za-z0-9_-]{4,100}$/;
  // Premiers segments de Twitch qui ne sont pas des chaînes.
  const RESERVED = new Set([
    "activate", "bits", "broadcast", "checkout", "creatorcamp", "dashboard", "downloads",
    "drops", "email-verification", "embed", "event", "friends", "giftcard", "inventory",
    "jobs", "login", "logout", "manager", "messages", "moderator", "p", "partner",
    "passport", "payments", "popout", "prime", "products", "redeem", "search", "settings",
    "signup", "store", "subs", "subscriptions", "team", "turbo", "u", "user", "wallet",
  ]);
  const LOGIN = /^[a-zA-Z0-9_]{1,25}$/;
  const SECTIONS = new Set(["", "about", "clips", "schedule", "videos"]);

  /** Chemin du site pour cette page de Twitch, ou null pour la laisser. */
  function target(url) {
    if (url.hostname === "clips.twitch.tv") {
      // Un seul segment au format d'un clip : /create, /<clip>/edit et les
      // autres pages partaient sur le site.
      const parts = url.pathname.split("/").filter(Boolean);
      const slug = parts.length === 1 ? parts[0] : null;
      return slug && CLIP_SLUG.test(slug) && !CLIP_RESERVED.has(slug.toLowerCase()) ? "/clip/" + encodeURIComponent(slug) : null;
    }
    const [a = "", b = "", c = ""] = url.pathname.split("/").filter(Boolean);
    const first = a.toLowerCase();
    if (!first) return "/";
    if (first === "videos") return /^\d{6,}$/.test(b) ? url.pathname : null;
    if (first === "directory") return url.pathname;
    if (!LOGIN.test(a) || RESERVED.has(first)) return null;
    const section = b.toLowerCase();
    if (section === "clip" && c) return url.pathname;
    return SECTIONS.has(section) ? url.pathname : null;
  }

  try {
    if (window.top !== window) return;
    const url = new URL(location.href);
    if (url.searchParams.get("tu") === "0") return;
    if (document.referrer && SITE_ORIGIN.test(new URL(document.referrer).origin)) return;
    const path = target(url);
    if (path) location.replace(SITE + path + url.search + url.hash);
  } catch (e) {
    // adresse illisible : la page reste sur Twitch
  }
})();
