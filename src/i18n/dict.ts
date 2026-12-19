// Every piece of interface text, in French and English. The device language
// decides by default; the choice made with the header button is kept in a cookie.
export type Lang = "fr" | "en";
export const LANGS: Lang[] = ["fr", "en"];
export const LANG_COOKIE = "winerr-lang";

/** The kept choice, else the first of French/English the browser asks for, else English. */
export function pickLang(cookie: string | undefined, acceptLanguage: string | null | undefined): Lang {
  if (cookie === "fr" || cookie === "en") return cookie;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (code === "fr" || code === "en") return code;
  }
  return "en";
}

const fr = {
  locale: "fr-FR",
  nav: { list: "Bouteilles", racks: "Casiers", add: "Ajouter", settings: "Réglages", main: "Navigation principale" },
  colors: { rouge: "Rouge", blanc: "Blanc", rose: "Rosé", effervescent: "Effervescent" } as Record<string, string>,
  size: (ml: number) => (ml === 750 ? "75 cl" : ml === 1500 ? "Magnum" : ml === 375 ? "Demie" : ml === 3000 ? "Jéroboam" : ml >= 1000 ? `${(ml / 1000).toLocaleString("fr-FR")} L` : `${ml / 10} cl`),
  sizes: { 375: "Demie (37,5 cl)", 750: "Bouteille (75 cl)", 1500: "Magnum (1,5 L)", 3000: "Jéroboam (3 L)" } as Record<number, string>,
  bottles: (n: number) => `${n} bouteille${n > 1 ? "s" : ""}`,
  references: (n: number) => `${n} référence${n > 1 ? "s" : ""}`,
  drink: {
    young: (from: number) => `Trop jeune, dès ${from}`,
    ready: (from: number, to: number) => `À boire, ${from}–${to}`,
    soon: (to: number) => `À boire avant ${to}`,
    past: (to: number) => `Apogée passée (${to})`,
    filter: { young: "Trop jeune", ready: "À l’apogée", soon: "À boire vite", past: "Apogée passée" } as Record<string, string>,
  },
  list: {
    title: "Ma cave",
    statBottles: "bouteilles", statRefs: "références", statValue: "valeur estimée", statPaid: "payé",
    search: "Chercher un vin, une région, un cépage…",
    inCellar: "En cave", drunk: "Bues",
    allRegions: "Toutes les régions", allWindows: "Toutes les fenêtres",
    sort: { recent: "Récents", name: "Nom", vintage: "Millésime", drink: "À boire avant", price: "Prix", rating: "Note" } as Record<string, string>,
    sortLabel: "Tri", sortBy: (x: string) => `Tri : ${x}`, regionLabel: "Région", windowLabel: "Fenêtre de dégustation", colorLabel: "Couleur", statusLabel: "Statut",
    empty: "Aucune bouteille", emptyHint: "Ajoute ta première bouteille.", noMatch: "Rien ne correspond à ces filtres.", clear: "Tout afficher",
    drinkOne: "Bue −1", drinkOneLabel: (w: string) => `Marquer une bouteille de ${w} comme bue`,
    scoreLabel: (r: number) => `Note : ${r} sur 5`,
  },
  wine: {
    back: "Ma cave", locate: "Voir dans les casiers", window: "Fenêtre de dégustation", confidence: (p: number) => `confiance ${p} %`,
    quote: "Cote", per75: "pour 75 cl", estimatedOn: (d: string) => `estimée le ${d}`, pending: "Cote en attente", trend: "Évolution de la cote",
    review: "Mon avis", notePlaceholder: "Notes de dégustation…", tastedAt: "Dégusté le", save: "Enregistrer", rate: "Noter ce vin", outOf: "/ 5",
    myBottles: "Mes bouteilles", none: "Tu n’as pas de bouteille de ce vin.", boughtOn: (d: string) => `achetée le ${d}`, drunk: "bue",
    edit: "Modifier", remove: "Supprimer", confirmRemove: (w: string) => `Supprimer ${w} de ta cave ?`,
    photoAdd: "Ajouter une photo", photoReplace: "Changer", photoRemove: "Retirer", photoSearch: "Chercher sur le web",
    photoConfirmRemove: "Retirer cette photo ?", photoBusy: "Un instant…", photoZoom: "Agrandir la photo", photoClose: "Fermer",
    expert: "Note d’expert", expertSearch: "Chercher sur le web", expertSearchAgain: "Chercher à nouveau", expertEnter: "Saisir une note",
    expertConfirmRemove: "Retirer cette note ?", expertBusy: "Recherche…", expertScore: "Note", expertScale: "Barème", expertCritic: "Critique ou guide",
    expertUrl: "Lien de la source (facultatif)", expertSource: (h: string) => `source : ${h}`,
    expertFoundOn: (d: string) => `relevée sur le web le ${d}`, expertTypedOn: (d: string) => `saisie le ${d}`, cancel: "Annuler",
    unknown: "—",
  },
  form: {
    addTitle: "Ajouter une bouteille", editTitle: "Modifier la bouteille",
    producer: "Domaine", cuvee: "Cuvée", vintage: "Millésime", region: "Région ou appellation", country: "Pays", color: "Couleur", grapes: "Cépages",
    quantity: "Quantité", size: "Format", price: "Prix d’achat (€)", date: "Date d’achat", dateAuto: "Date d’achat : aujourd’hui.",
    add: "Ajouter à ma cave", saveEdit: "Enregistrer", cancel: "Annuler",
    photo: "Photo de l’étiquette", identifying: "Identification…", identified: (p: number) => `Identifié (confiance ${p} %). Vérifie et corrige si besoin.`,
    enrich: "Compléter depuis le web", enriching: "Recherche sur le web…", enriched: "Infos complétées depuis le web.",
    needKeys: "Ajoute tes clés d’IA dans les réglages", needKeysTail: "pour l’ajout par photo et les infos du web.",
  },
  racks: {
    title: "Casiers", setup: "Configurer", setupTitle: "Configurer les casiers", view: "Voir les casiers",
    empty: "Aucun casier", emptyHint: "Dessine tes casiers pour ranger tes bouteilles.",
    located: (n: number) => (n > 0 ? `${n} compartiment${n > 1 ? "s" : ""}` : "aucune bouteille rangée"),
    compartment: (unit: string, key: string, n: number) => `${unit} · ${key}${n > 0 ? `, ${n} bouteille${n > 1 ? "s" : ""}` : ", vide"}`,
    toStore: (n: number) => `À ranger · ${n} bouteille${n > 1 ? "s" : ""}`, allStored: "Tout est rangé.",
    hint: "Touche un compartiment pour voir son contenu ou y déposer une bouteille.",
    close: "Fermer", emptyCompartment: "Compartiment vide.", takeOut: "Retirer", putHere: "Déposer ici", store: "Ranger",
    storage: "Rangement", unstored: (n: number) => `${n} bouteille${n > 1 ? "s" : ""} non rangée${n > 1 ? "s" : ""}.`, setupFirst: "Configure d’abord tes casiers", setupFirstTail: "pour ranger cette bouteille.",
    moveBanner: "Touche une case « + » pour y déplacer le casier.",
    builderHint: "Touche une case « + » pour poser un casier. Pour le déplacer ou l’empiler : glisse-le, ou sélectionne-le puis « Déplacer ». Les rangées et colonnes vides autour des casiers ne comptent pas : le casier le plus bas est posé par terre.",
    newUnit: "Nouveau casier", move: "Déplacer ce casier", deleteUnit: "Supprimer le casier", deleteHint: "Ses bouteilles reviennent « à ranger ».",
    pick: "Sélectionne un casier pour le modifier, ou touche une case « + » pour en ajouter un.",
    name: "Nom du casier", grid: "Grille", diamond: "Losange", cols: "colonnes", rows: "rangées", gridDims: "colonnes × rangées", diamondDims: "losanges (largeur × hauteur)",
    addUnit: "Ajouter le casier", unitLabel: (name: string, kind: string, c: number | null, r: number | null) => `${name}, ${kind === "diamond" ? "losange" : "grille"} ${c}×${r}`,
    moveTo: (x: number, y: number) => `Déplacer le casier en colonne ${x}, niveau ${y}`, addAt: (x: number, y: number) => `Ajouter un casier en colonne ${x}, niveau ${y}`,
  },
  settings: {
    title: "Réglages", ai: "Intelligence artificielle", aiHint: "L’ajout par photo, les infos du web, les fenêtres de dégustation et les cotes tournent avec tes propres clés. Elles restent sur le serveur, chiffrées.",
    provider: "Fournisseur", mistral: "Mistral, gratuit (console.mistral.ai, sans carte)", gemini: "Gemini, payant en Europe",
    claude: "Claude, payant, le plus précis (cherche lui-même sur le web)", anthropicKey: "Clé Claude (Anthropic)", anthropicHint: "Suffit pour l’ajout par photo, les infos du web et les cotes. Pour les photos des bouteilles, garde aussi une clé Tavily : Claude choisit alors la bonne image.",
    mistralKey: "Clé Mistral", geminiKey: "Clé Gemini", tavilyKey: "Clé Tavily", tavilyHint: "Gratuite (app.tavily.com). Sert aux photos des bouteilles et, avec Mistral, aux infos du web et aux cotes.",
    kept: "Clé enregistrée. Laisser vide pour la garder", clear: "Effacer cette clé", save: "Enregistrer", saved: "Réglages enregistrés.",
    mcp: "Assistant (MCP)", mcpHint: "Un assistant comme Claude peut lire et tenir ta cave à jour. Le jeton n’ouvre que ta cave, et seulement par cette adresse.",
    mcpUrl: "Adresse", mcpNone: "Aucun jeton pour l’instant.", mcpCreated: (d: string) => `Jeton créé le ${d}.`, mcpUsed: (d: string) => `Dernière utilisation le ${d}.`, mcpNeverUsed: "Jamais utilisé.",
    mcpCreate: "Créer un jeton", mcpRenew: "Remplacer le jeton", mcpRevoke: "Supprimer le jeton", mcpConfirmRenew: "L’ancien jeton cessera de marcher. Continuer ?", mcpConfirmRevoke: "Supprimer le jeton ? L’assistant n’aura plus accès.",
    mcpOnce: "Copie-le maintenant : il ne sera plus affiché.", copy: "Copier", copied: "Copié",
    signOut: "Se déconnecter", account: "Mon compte",
  },
  auth: {
    downTitle: "Connexion indisponible", downBody: "Impossible de vérifier qui tu es pour l’instant : le service de connexion ne répond pas. Réessaie dans un moment.", retry: "Réessayer",
    closedTitle: "Cave fermée", closedBody: "Ton compte est bien connecté, mais Winerr ne t’est pas ouvert. Demande l’accès à l’admin.", switchAccount: "Changer de compte",
  },
  errors: {
    invalidBottle: "Champs invalides : le domaine et la couleur sont nécessaires.", bottleNotFound: "Bouteille introuvable.", invalidSettings: "Réglages invalides.",
    invalidUnit: "Champs du casier invalides.", cellTaken: "Cette case est déjà occupée.", unitNotFound: "Casier introuvable.",
    unauth: "Session expirée, recharge la page.", needProducer: "Renseigne au moins le domaine.", needKeys: "Ajoute tes clés d’IA dans les réglages.",
    notYours: "Ce vin n’est pas dans ta cave.", noPhotoFound: "Aucune photo de ce vin trouvée sur le web.",
    noExpertFound: "Aucune note de critique trouvée sur le web pour ce vin. Tu peux la saisir à la main.", invalidExpert: "Note invalide : entre 50 et 100, ou entre 5 et 20, avec le nom du critique et un lien en http(s).",
    nothingFound: "Rien trouvé sur le web pour ce vin.", badImage: "Image invalide.", quota: "Quota d’IA atteint. Réessaie dans un moment, ou saisis à la main.", identifyFailed: "Identification échouée. Saisis à la main.",
  } as Record<string, string>,
};

export type Dict = typeof fr;

const en: Dict = {
  locale: "en-GB",
  nav: { list: "Bottles", racks: "Racks", add: "Add", settings: "Settings", main: "Main navigation" },
  colors: { rouge: "Red", blanc: "White", rose: "Rosé", effervescent: "Sparkling" },
  size: (ml) => (ml === 750 ? "75 cl" : ml === 1500 ? "Magnum" : ml === 375 ? "Half" : ml === 3000 ? "Jeroboam" : ml >= 1000 ? `${(ml / 1000).toLocaleString("en-GB")} L` : `${ml / 10} cl`),
  sizes: { 375: "Half (37.5 cl)", 750: "Bottle (75 cl)", 1500: "Magnum (1.5 L)", 3000: "Jeroboam (3 L)" },
  bottles: (n) => `${n} bottle${n === 1 ? "" : "s"}`,
  references: (n) => `${n} wine${n === 1 ? "" : "s"}`,
  drink: {
    young: (from) => `Too young, from ${from}`,
    ready: (from, to) => `Drink now, ${from}–${to}`,
    soon: (to) => `Drink before ${to}`,
    past: (to) => `Past its peak (${to})`,
    filter: { young: "Too young", ready: "At its peak", soon: "Drink soon", past: "Past its peak" },
  },
  list: {
    title: "My cellar",
    statBottles: "bottles", statRefs: "wines", statValue: "estimated value", statPaid: "paid",
    search: "Search a wine, a region, a grape…",
    inCellar: "In the cellar", drunk: "Drunk",
    allRegions: "All regions", allWindows: "All drink windows",
    sort: { recent: "Recent", name: "Name", vintage: "Vintage", drink: "Drink before", price: "Price", rating: "Score" },
    sortLabel: "Sort", sortBy: (x) => `Sort: ${x}`, regionLabel: "Region", windowLabel: "Drink window", colorLabel: "Colour", statusLabel: "Status",
    empty: "No bottles yet", emptyHint: "Add your first bottle.", noMatch: "Nothing matches these filters.", clear: "Show everything",
    drinkOne: "Drunk −1", drinkOneLabel: (w) => `Mark one bottle of ${w} as drunk`,
    scoreLabel: (r) => `Score: ${r} out of 5`,
  },
  wine: {
    back: "My cellar", locate: "Find in the racks", window: "Drink window", confidence: (p) => `confidence ${p}%`,
    quote: "Market price", per75: "per 75 cl", estimatedOn: (d) => `estimated on ${d}`, pending: "Price pending", trend: "Price over time",
    review: "My review", notePlaceholder: "Tasting notes…", tastedAt: "Tasted on", save: "Save", rate: "Score this wine", outOf: "/ 5",
    myBottles: "My bottles", none: "You have no bottle of this wine.", boughtOn: (d) => `bought on ${d}`, drunk: "drunk",
    edit: "Edit", remove: "Delete", confirmRemove: (w) => `Delete ${w} from your cellar?`,
    photoAdd: "Add a photo", photoReplace: "Change", photoRemove: "Remove", photoSearch: "Search the web",
    photoConfirmRemove: "Remove this photo?", photoBusy: "One moment…", photoZoom: "Enlarge the photo", photoClose: "Close",
    expert: "Expert rating", expertSearch: "Search the web", expertSearchAgain: "Search again", expertEnter: "Enter a rating",
    expertConfirmRemove: "Remove this rating?", expertBusy: "Searching…", expertScore: "Score", expertScale: "Scale", expertCritic: "Critic or guide",
    expertUrl: "Link to the source (optional)", expertSource: (h) => `source: ${h}`,
    expertFoundOn: (d) => `found on the web on ${d}`, expertTypedOn: (d) => `entered on ${d}`, cancel: "Cancel",
    unknown: "—",
  },
  form: {
    addTitle: "Add a bottle", editTitle: "Edit the bottle",
    producer: "Producer", cuvee: "Cuvée", vintage: "Vintage", region: "Region or appellation", country: "Country", color: "Colour", grapes: "Grapes",
    quantity: "Quantity", size: "Size", price: "Price paid (€)", date: "Purchase date", dateAuto: "Purchase date: today.",
    add: "Add to my cellar", saveEdit: "Save", cancel: "Cancel",
    photo: "Photo of the label", identifying: "Reading the label…", identified: (p) => `Identified (confidence ${p}%). Check and fix if needed.`,
    enrich: "Fill in from the web", enriching: "Searching the web…", enriched: "Details filled in from the web.",
    needKeys: "Add your AI keys in the settings", needKeysTail: "to add by photo and fetch details from the web.",
  },
  racks: {
    title: "Racks", setup: "Set up", setupTitle: "Set up the racks", view: "See the racks",
    empty: "No racks yet", emptyHint: "Draw your racks to give each bottle a place.",
    located: (n) => (n > 0 ? `${n} compartment${n === 1 ? "" : "s"}` : "no bottle stored"),
    compartment: (unit, key, n) => `${unit} · ${key}${n > 0 ? `, ${n} bottle${n === 1 ? "" : "s"}` : ", empty"}`,
    toStore: (n) => `To store · ${n} bottle${n === 1 ? "" : "s"}`, allStored: "Everything has a place.",
    hint: "Tap a compartment to see what is in it or to put a bottle there.",
    close: "Close", emptyCompartment: "Empty compartment.", takeOut: "Take out", putHere: "Put here", store: "Store",
    storage: "Storage", unstored: (n) => `${n} bottle${n === 1 ? "" : "s"} not stored.`, setupFirst: "Set up your racks first", setupFirstTail: "to store this bottle.",
    moveBanner: "Tap a “+” cell to move the rack there.",
    builderHint: "Tap a “+” cell to place a rack. To move or stack one: drag it, or select it then “Move”. Empty rows and columns around the racks don’t count: the lowest rack sits on the floor.",
    newUnit: "New rack", move: "Move this rack", deleteUnit: "Delete the rack", deleteHint: "Its bottles go back to “to store”.",
    pick: "Select a rack to edit it, or tap a “+” cell to add one.",
    name: "Rack name", grid: "Grid", diamond: "Diamond", cols: "columns", rows: "rows", gridDims: "columns × rows", diamondDims: "diamonds (width × height)",
    addUnit: "Add the rack", unitLabel: (name, kind, c, r) => `${name}, ${kind === "diamond" ? "diamond" : "grid"} ${c}×${r}`,
    moveTo: (x, y) => `Move the rack to column ${x}, level ${y}`, addAt: (x, y) => `Add a rack at column ${x}, level ${y}`,
  },
  settings: {
    title: "Settings", ai: "Artificial intelligence", aiHint: "Adding by photo, web details, drink windows and market prices run on your own keys. They stay on the server, encrypted.",
    provider: "Provider", mistral: "Mistral, free (console.mistral.ai, no card)", gemini: "Gemini, paid in Europe",
    claude: "Claude, paid, the most accurate (searches the web by itself)", anthropicKey: "Claude key (Anthropic)", anthropicHint: "Enough for adding by photo, web details and market prices. For bottle photos, keep a Tavily key too: Claude then picks the right picture.",
    mistralKey: "Mistral key", geminiKey: "Gemini key", tavilyKey: "Tavily key", tavilyHint: "Free (app.tavily.com). Used for bottle photos and, with Mistral, for web details and market prices.",
    kept: "Key saved. Leave empty to keep it", clear: "Clear this key", save: "Save", saved: "Settings saved.",
    mcp: "Assistant (MCP)", mcpHint: "An assistant such as Claude can read your cellar and keep it up to date. The token opens your cellar only, and only through this address.",
    mcpUrl: "Address", mcpNone: "No token yet.", mcpCreated: (d) => `Token created on ${d}.`, mcpUsed: (d) => `Last used on ${d}.`, mcpNeverUsed: "Never used.",
    mcpCreate: "Create a token", mcpRenew: "Replace the token", mcpRevoke: "Delete the token", mcpConfirmRenew: "The old token will stop working. Continue?", mcpConfirmRevoke: "Delete the token? The assistant will lose access.",
    mcpOnce: "Copy it now: it will not be shown again.", copy: "Copy", copied: "Copied",
    signOut: "Sign out", account: "My account",
  },
  auth: {
    downTitle: "Sign-in unavailable", downBody: "We cannot check who you are right now: the sign-in service is not answering. Try again in a moment.", retry: "Try again",
    closedTitle: "Cellar closed", closedBody: "You are signed in, but Winerr is not open to you. Ask the admin for access.", switchAccount: "Switch account",
  },
  errors: {
    invalidBottle: "Invalid fields: the producer and the colour are needed.", bottleNotFound: "Bottle not found.", invalidSettings: "Invalid settings.",
    invalidUnit: "Invalid rack fields.", cellTaken: "This cell is already taken.", unitNotFound: "Rack not found.",
    unauth: "Session expired, reload the page.", needProducer: "Fill in at least the producer.", needKeys: "Add your AI keys in the settings.",
    notYours: "This wine is not in your cellar.", noPhotoFound: "No photo of this wine found on the web.",
    noExpertFound: "No critic rating found on the web for this wine. You can enter it by hand.", invalidExpert: "Invalid rating: between 50 and 100, or between 5 and 20, with the critic’s name and an http(s) link.",
    nothingFound: "Nothing found on the web for this wine.", badImage: "Invalid image.", quota: "AI quota reached. Try again in a moment, or type it in.", identifyFailed: "Could not read the label. Type it in.",
  },
};

export const DICTS: Record<Lang, Dict> = { fr, en };
