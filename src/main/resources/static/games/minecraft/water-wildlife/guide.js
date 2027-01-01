/*
 * The pages of the field guide in a browser. All they tell comes from data/, which tools/browser_guide.py of the mod makes: what
 * the guide in the game says is said here too, and nothing else. Only the words for using the page itself are below.
 */
import {areasIn, countsOf, fromAddress, GROUPS, matching, ordered, ORDERS, setAreas, setPeriods, toAddress, valuesOf} from './filters.js';
import {Viewer} from './viewer.js';

const LANGUAGES = ['de', 'en', 'fr'];
const OWN_TEXTS = {
    en: {
        models: 'Models', kinds: {detailed: 'Detailed', blocky: 'Minecraft style'},
        filter: 'Filter', show: animals => `Show ${animals}`, clear: 'Clear filters', remove: 'Remove filter', sort: 'Order', any: 'Any', noMatch: 'No animal has all of this.', of: (count, all) => `${count} of ${all} animals`,
        groups: {kin: 'Group', family: 'Family', subregion: 'Area', period: 'Period', water: 'Water', size: 'Usual size', red_list: 'Red List', climate: 'Climate', active: 'Active', level: 'Where in the water', company: 'Company', food: 'Food', special: 'Special'},
        values: {size: {tiny: 'up to 10 cm', small: '10 to 30 cm', medium: '30 cm to 1 m', large: '1 to 3 m', giant: 'over 3 m'}, special: {only_here: 'native to one region only', only_then: 'from one period only', sexes: 'male and female differ', young: 'young look different', stings: 'stings like a jellyfish', ashore: 'leaves the water', migrates: 'migrates to spawn'}},
        orders: {guide: 'As in the guide', name: 'By name', smallest: 'Smallest first', largest: 'Largest first', deepest: 'Deepest first'},
        sources: 'Families from the %1$s and %2$s, threat status from the %3$s, under %4$s.',
        pastSources: 'Families of the extinct animals mostly from the %1$s, those of the living guests from the %2$s and %3$s, their threat status from the %4$s, all under %5$s.',
        language: 'Language', search: 'Search', find: 'Name of an animal', fullscreen: 'Full screen', all: 'All animals', past: 'Prehistoric waters', today: 'Waters of today', found: 'Found', nothing: 'No animal has this name.', contents: 'All regions', periods: 'All periods', lived: 'When it lived',
        previous: 'Previous', next: 'Next', reset: 'Reset', loading: 'Loading …', failed: 'This could not be loaded. Please try again later.', noWebGl: 'This browser cannot show the animals, because WebGL is not available.',
        animals: count => count === 1 ? '1 animal' : `${count} animals`, native: 'Native to',
        touch: 'Drag to turn, two fingers to zoom and move', made: 'This is the field guide of the mod %1$s %2$s.',
        credits: 'Backgrounds photographed in Minecraft with the texture pack %1$s by 1LotS and the shader %2$s by SixthSurge, under %3$s.', official: 'Not an official Minecraft product.'
    },
    de: {
        models: 'Modelle', kinds: {detailed: 'Detailliert', blocky: 'Minecraft-Stil'},
        filter: 'Filter', show: animals => `${animals} zeigen`, clear: 'Filter löschen', remove: 'Filter entfernen', sort: 'Reihenfolge', any: 'Alle', noMatch: 'Auf kein Tier trifft das alles zu.', of: (count, all) => `${count} von ${all} Tieren`,
        groups: {kin: 'Gruppe', family: 'Familie', subregion: 'Gebiet', period: 'Zeitalter', water: 'Gewässer', size: 'Übliche Größe', red_list: 'Rote Liste', climate: 'Klima', active: 'Aktiv', level: 'Wo im Wasser', company: 'Gesellschaft', food: 'Nahrung', special: 'Besonderes'},
        values: {size: {tiny: 'bis 10 cm', small: '10 bis 30 cm', medium: '30 cm bis 1 m', large: '1 bis 3 m', giant: 'über 3 m'}, special: {only_here: 'nur in einer Region heimisch', only_then: 'nur aus einem Zeitalter', sexes: 'Männchen und Weibchen verschieden', young: 'Jungtiere sehen anders aus', stings: 'nesselt', ashore: 'verlässt das Wasser', migrates: 'wandert zum Laichen'},
            // The guide's words follow on "Lebt in".
            water: {river: 'Flüsse', still: 'Seen', swamp: 'Sümpfe', cave: 'Höhlen', estuary: 'Mündungen', coast: 'Küste', sea: 'Hohe See', deep_sea: 'Tiefsee'}},
        orders: {guide: 'Wie im Naturführer', name: 'Nach Namen', smallest: 'Kleinste zuerst', largest: 'Größte zuerst', deepest: 'Tiefste zuerst'},
        sources: 'Familien aus dem %1$s und von %2$s, Gefährdung aus der %3$s, unter %4$s.',
        pastSources: 'Familien der ausgestorbenen Tiere meist aus der %1$s, die der lebenden Gäste aus dem %2$s und von %3$s, ihre Gefährdung aus der %4$s, alle unter %5$s.',
        language: 'Sprache', search: 'Suche', find: 'Name eines Tieres', fullscreen: 'Vollbild', all: 'Alle Tiere', past: 'Urzeitliche Gewässer', today: 'Heutige Gewässer', found: 'Gefunden', nothing: 'Kein Tier heißt so.', contents: 'Alle Regionen', periods: 'Alle Zeitalter', lived: 'Wann es lebte',
        previous: 'Voriges', next: 'Nächstes', reset: 'Zurücksetzen', loading: 'Lädt …', failed: 'Das konnte nicht geladen werden. Bitte später noch einmal versuchen.', noWebGl: 'Dieser Browser kann die Tiere nicht zeigen, weil WebGL fehlt.',
        animals: count => count === 1 ? '1 Tier' : `${count} Tiere`, native: 'Heimisch in',
        touch: 'Ziehen zum Drehen, zwei Finger zum Vergrößern und Verschieben', made: 'Das ist der Naturführer der Mod %1$s %2$s.',
        credits: 'Hintergründe in Minecraft fotografiert mit dem Texturenpaket %1$s von 1LotS und dem Shader %2$s von SixthSurge, unter %3$s.', official: 'Kein offizielles Minecraft-Produkt.'
    },
    fr: {
        models: 'Modèles', kinds: {detailed: 'Détaillés', blocky: 'Style Minecraft'},
        filter: 'Filtrer', show: animals => `Afficher ${animals}`, clear: 'Effacer les filtres', remove: 'Retirer le filtre', sort: 'Ordre', any: 'Toutes', noMatch: 'Aucun animal ne réunit tout cela.', of: (count, all) => `${count} animaux sur ${all}`,
        groups: {kin: 'Groupe', family: 'Famille', subregion: 'Zone', period: 'Période', water: 'Milieu', size: 'Taille courante', red_list: 'Liste rouge', climate: 'Climat', active: 'Actif', level: 'Où dans l’eau', company: 'Vie sociale', food: 'Nourriture', special: 'Particularités'},
        values: {size: {tiny: 'jusqu’à 10 cm', small: 'de 10 à 30 cm', medium: 'de 30 cm à 1 m', large: 'de 1 à 3 m', giant: 'plus de 3 m'}, special: {only_here: 'originaire d’une seule région', only_then: 'd’une seule période', sexes: 'mâle et femelle différents', young: 'jeunes d’aspect différent', stings: 'urticant', ashore: 'sort de l’eau', migrates: 'migre pour pondre'}},
        orders: {guide: 'Comme dans le guide', name: 'Par nom', smallest: 'Les plus petits d’abord', largest: 'Les plus grands d’abord', deepest: 'Les plus profonds d’abord'},
        sources: 'Familles d’après le %1$s et %2$s, statut de menace d’après la %3$s, sous %4$s.',
        pastSources: 'Familles des animaux éteints surtout d’après la %1$s, celles des invités actuels d’après le %2$s et %3$s, leur statut de menace d’après la %4$s, le tout sous %5$s.',
        language: 'Langue', search: 'Recherche', find: 'Nom d’un animal', fullscreen: 'Plein écran', all: 'Tous les animaux', past: 'Eaux préhistoriques', today: 'Eaux d’aujourd’hui', found: 'Trouvés', nothing: 'Aucun animal ne porte ce nom.', contents: 'Toutes les régions', periods: 'Toutes les périodes', lived: 'Quand il a vécu',
        previous: 'Précédent', next: 'Suivant', reset: 'Réinitialiser', loading: 'Chargement …', failed: 'Le chargement a échoué. Veuillez réessayer plus tard.', noWebGl: 'Ce navigateur ne peut pas montrer les animaux, car WebGL n’est pas disponible.',
        animals: count => count < 2 ? `${count} animal` : `${count} animaux`, native: 'Originaire de',
        touch: 'Glisser pour tourner, deux doigts pour zoomer et déplacer', made: 'Voici le guide naturaliste du mod %1$s %2$s.',
        credits: 'Arrière-plans photographiés dans Minecraft avec le pack de textures %1$s de 1LotS et le shader %2$s de SixthSurge, sous %3$s.', official: 'Ce n’est pas un produit officiel Minecraft.'
    }
};
const LINKS = [
    ['LBPR Reload', 'https://modrinth.com/resourcepack/lb-photo-realism-reload'],
    ['Photon', 'https://modrinth.com/shader/photon-shader'],
    ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/']
];
const SOURCES = [
    ['World Register of Marine Species', 'https://www.marinespecies.org'],
    ['GBIF', 'https://www.gbif.org'],
    ['IUCN Red List', 'https://doi.org/10.48580/d4775'],
    ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']
];
const PALEOBIOLOGY = ['Paleobiology Database', 'https://paleobiodb.org'];
const MOD = 'https://github.com/AntonIT99/Water-Wildlife-Mod';
const NAMES = {waterwildlife: 'Water Wildlife', waterwildlife_prehistoric: 'Prehistoric Water Wildlife'};
const GUIDE = 'guide.waterwildlife.';
/** The volume about the past, with periods in place of regions. Both volumes have this page, each at its own address. */
const PAST = 'waterwildlife_prehistoric';
const PAST_GUIDE = `guide.${PAST}.`;
const HOME = new URL('.', import.meta.url);
const PAST_HOME = new URL('prehistoric/', HOME);
const VIEWER = GUIDE + 'viewer.';
const NO_SCENERY = 'none';
const MEDIUM_WIDTH = 1920;
/** The kinds of models and where they lie. The first is shown until the reader chooses another. */
const MODELS = {detailed: '', blocky: 'blocky/'};
/** A filter with more values is a list to choose from. */
const MOST_BOXES = 24;

const element = id => document.getElementById(id);
const page = {lists: element('lists'), animal: element('animal'), search: element('search'), notice: element('notice'), facts: element('facts')};

let guide;
let texts;
let language;
let viewer;
let worldMap;
/** The species in the order of the list that the reader came from. */
let list;
/** The address of that list, and its title. */
let origin;
let isFilterOpen = false;
/** Which of MODELS the reader wants to see, for all animals. */
let models = Object.keys(MODELS)[0];
/** Which of them the viewer shows now. */
let modelsShown;
/** The address of the volume that this one is not, or null. */
let otherVolume;
/** What the address asked for last, for what was asked for earlier may still arrive after it. */
let asked = 0;

/* ---- texts */

const own = name => OWN_TEXTS[language][name];

/** Fills in a text of the game: %s one after the other, %1$s by number. */
function filled(text, values) {
    let next = 0;
    return text.replace(/%(?:(\d+)\$)?s|%%/g, (sign, number) => sign === '%%' ? '%' : values[number ? number - 1 : next++] ?? '');
}

const said = (key, ...values) => filled(texts[key] ?? key, values);

/** A text from guide.json: a key and what it is filled in with, or several texts behind an empty key. */
function told(text) {
    if (!Array.isArray(text))
        return text;
    const [key, ...rest] = text;
    const values = rest.map(told);
    return key === '' ? values.join('') : said(key, ...values);
}

const capital = text => text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
const isPast = () => guide.mod === PAST;
/** Contents from before there were several volumes do not say whose they are. */
const nameOfMod = () => NAMES[guide.mod ?? 'waterwildlife'];
const nameOf = species => said(`entity.${species.mod ?? 'waterwildlife'}.${species.id}`);
/** Most extinct animals have none besides the Latin one, which need not stand there twice. */
const hasOwnName = species => nameOf(species) !== species.latin;
/** Of a region, or of a period, which takes its place in the past. */
const nameOfRealm = realm => capital(said(isPast() ? `dimension.${PAST}.${realm}` : `${GUIDE}realm.${realm}`));
/** The title of a period has it behind a comma. */
const ageOf = period => capital(said(`period.${PAST}.${period}`).replace(/^[^,]*,\s*/, ''));
const nameOfArea = area => capital(said(`${GUIDE}subregion.${area}`));
const nameOfScenery = name => isPast() || guide.map.includes(name) ? nameOfRealm(name) : capital(said(`${GUIDE}water.${name}`));
const simple = text => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/ß/g, 'ss').toLocaleLowerCase(language);

/* ---- loading */

const address = file => `data/${file}?v=${guide.stamp}`;

async function read(file, options) {
    const answer = await fetch(file, options);
    if (!answer.ok)
        throw new Error(`${file}: ${answer.status}`);
    return answer.json();
}

async function picture(file) {
    const image = new Image();
    image.src = address(file);
    await image.decode();
    return image;
}

async function speak(wanted) {
    texts = await read(address(`lang/${wanted}.json`));
    language = wanted;
    document.documentElement.lang = wanted;
    element('language').value = wanted;
    element('mod').textContent = nameOfMod();
    element('book').textContent = isPast() ? `${said('item.waterwildlife.field_guide')}: ${said(PAST_GUIDE + 'volume')}` : said('item.waterwildlife.field_guide');
    page.search.placeholder = own('find');
    for (const one of document.querySelectorAll('[data-text]'))
        one.textContent = own(one.dataset.text) ?? said(VIEWER + one.dataset.text);
    element('hint').textContent = matchMedia('(pointer: coarse)').matches ? own('touch') : said(VIEWER + 'hint');
    showFooter();
}

function usualLanguage() {
    const kept = stored('language');
    const known = [kept, ...navigator.languages.map(one => one.slice(0, 2))].find(one => LANGUAGES.includes(one));
    return known ?? 'en';
}

/** Some browsers forbid to keep anything. */
function stored(name) {
    try {
        return localStorage.getItem(`water-wildlife.${name}`);
    } catch {
        return null;
    }
}

function store(name, value) {
    try {
        localStorage.setItem(`water-wildlife.${name}`, value);
    } catch {
        // Then it is asked again next time.
    }
}

/* ---- building blocks */

function make(tag, properties = {}, ...children) {
    const one = Object.assign(document.createElement(tag), properties);
    one.append(...children.filter(child => child != null));
    return one;
}

function icon(species) {
    const [size, inRow] = guide.icons;
    const number = guide.species.indexOf(species);
    const one = make('span', {className: 'icon'});
    one.style.backgroundImage = `url("${address('icons.webp')}")`;
    one.style.setProperty('--column', number % inRow);
    one.style.setProperty('--row', Math.floor(number / inRow));
    one.style.setProperty('--columns', inRow);
    one.style.setProperty('--size', size);
    return one;
}

/** @param places regions or areas of them */
function map(places, label) {
    // A picture of the land, followed by one for each region and area, some in a row.
    const [width, height, columns] = guide.mapCell;
    const canvas = make('canvas', {className: 'map', width, height});
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
    const pen = canvas.getContext('2d');
    for (const number of [0, ...places.map(place => 1 + guide.map.indexOf(place))])
        pen.drawImage(worldMap, number % columns * width, Math.floor(number / columns) * height, width, height, 0, 0, width, height);
    return canvas;
}

/** All periods from the oldest on, each leading to its chapter. Those given stand out. */
function timeline(periods) {
    return make('ol', {className: 'timeline'}, ...guide.realms.map(period => {
        const isLived = periods.includes(period);
        const link = make('a', {href: `#/region/${period}`, title: `${nameOfRealm(period)}, ${ageOf(period)}`, className: isLived ? 'lived' : ''}, make('span', {className: 'hidden', textContent: nameOfRealm(period)}));
        if (isLived)
            link.style.backgroundImage = `url("${address(`sceneries/${period}-small.webp`)}")`;
        return make('li', {}, link);
    }));
}

function cards(species) {
    return make('ul', {className: 'cards'}, ...species.map(one => make('li', {}, make('a', {href: `#/animal/${one.id}`}, icon(one),
        make('span', {className: 'names'}, make('strong', {textContent: nameOf(one)}), hasOwnName(one) ? make('em', {textContent: one.latin, lang: 'la'}) : null)))));
}

/* ---- the lists */

const nativesOf = realm => guide.species.filter(species => species.realms.includes(realm));

function showContents() {
    list = guide.species;
    origin = null;
    const chapter = (title, realms) => make('section', {}, make('h2', {textContent: said(title)}), make('ul', {className: isPast() ? 'regions periods' : 'regions'}, ...realms.map(region)));
    const half = guide.realms.length / 2;
    const volumes = make('div', {className: 'volumes'}, make('a', {className: 'button', href: '#/all', textContent: `${own('all')} (${guide.species.length})`}));
    page.lists.replaceChildren(
        make('div', {className: 'heading'}, make('h1', {textContent: said(isPast() ? PAST_GUIDE + 'volume' : 'item.waterwildlife.field_guide')}), volumes),
        ...(isPast() ? [
            make('p', {className: 'about', textContent: said(PAST_GUIDE + 'guesses')}),
            chapter(PAST_GUIDE + 'early_periods', guide.realms.slice(0, half)),
            chapter(PAST_GUIDE + 'later_periods', guide.realms.slice(half))
        ] : [
            chapter(GUIDE + 'fresh_water', guide.realms.filter(realm => !guide.seas.includes(realm))),
            chapter(GUIDE + 'salt_water', guide.seas)
        ]));
    open(page.lists, nameOfMod());
    otherVolume.then(there => there && volumes.append(make('a', {className: 'button', href: there, textContent: own(isPast() ? 'today' : 'past')})));
}

function region(realm) {
    const image = make('img', {src: address(`sceneries/${realm}-small.webp`), alt: '', loading: 'lazy', width: 480, height: 270});
    return make('li', {}, make('a', {href: `#/region/${realm}`}, image, make('strong', {textContent: nameOfRealm(realm)}),
        isPast() ? make('span', {textContent: ageOf(realm)}) : null, make('span', {textContent: own('animals')(nativesOf(realm).length)})));
}

/**
 * A list with its filters. They stand in the address, so that it can be kept or sent, and are still there on the way back.
 *
 * @param path the address without them
 */
function showList(title, species, path, asked, realm) {
    const count = make('p', {role: 'status'});
    const chips = make('div', {className: 'chips'});
    const animals = make('div');
    const place = make('div', {className: 'place'});
    const {chosen} = asked;
    // Animals of this region that live in others too bring the areas of those.
    const isHere = (group, value) => !realm || (group.id === 'period' ? value !== realm : group.id !== 'subregion' || guide.subregions?.[realm]?.includes(value));
    const groups = GROUPS.map(group => ({group, values: valuesOf(group, species).filter(value => isHere(group, value))})).filter(({group, values}) => values.length > 1 || chosen[group.id].size > 0);
    const updates = [];
    const choose = (group, value, isChosen) => {
        chosen[group.id][isChosen ? 'add' : 'delete'](value);
        update();
    };

    const update = () => {
        const found = ordered(matching(species, chosen), asked.order, nameOf, language);
        list = found;
        origin = {address: `#/${path}${toAddress(asked)}`, title};
        if (location.hash !== origin.address)
            history.replaceState(history.state, '', origin.address);
        const active = GROUPS.flatMap(group => [...chosen[group.id]].map(value => [group, value]));
        count.textContent = active.length > 0 ? own('of')(found.length, species.length) : own('animals')(species.length);
        show.textContent = own('show')(own('animals')(found.length));
        show.disabled = found.length === 0;
        updates.forEach(one => one());
        chips.replaceChildren(...active.map(([group, value]) => make('button', {type: 'button', className: 'chip', title: own('remove'), textContent: `${nameOfValue(group, value)} ×`, onclick: () => {
            choose(group, value, false);
            // The button is gone, and with it the place of who uses the keyboard.
            summary.focus();
        }})));
        if (active.length > 0)
            chips.append(make('button', {type: 'button', className: 'chip clear', textContent: own('clear'), onclick: () => {
                GROUPS.forEach(({id}) => chosen[id].clear());
                update();
                summary.focus();
            }}));
        if (realm && isPast())
            place.replaceChildren(timeline([realm]));
        else if (realm) {
            const shown = [...chosen.subregion].filter(area => guide.subregions?.[realm]?.includes(area));
            place.replaceChildren(map(shown.length > 0 ? shown : [realm], [title, ...shown.map(nameOfArea)].join(', ')));
        }
        animals.replaceChildren(found.length > 0 ? cards(found) : make('p', {className: 'message', textContent: own(species.length > 0 ? 'noMatch' : 'nothing')}));
    };

    const show = make('button', {type: 'button', onclick: () => {
        panel.open = false;
        summary.focus({preventScroll: true});
        page.lists.querySelector('.tools').scrollIntoView();
    }});
    const summary = make('summary', {textContent: own('filter')});
    const panel = make('details', {className: 'filters', open: isFilterOpen, ontoggle: () => isFilterOpen = panel.open}, summary,
        make('div', {className: 'groups'}, ...groups.map(({group, values}) => (group.isLong || values.length > MOST_BOXES ? choice : boxes)(group, values, species, chosen, choose, updates))),
        make('div', {className: 'show'}, show));
    const sort = make('select', {onchange: () => {
        asked.order = sort.value;
        update();
    }}, ...ORDERS.map(order => make('option', {value: order, textContent: own('orders')[order]})));
    sort.value = asked.order;

    page.lists.replaceChildren(
        make('a', {className: 'up', href: '#/', textContent: own(isPast() ? 'periods' : 'contents')}),
        make('div', {className: 'heading'}, make('div', {}, make('h1', {textContent: title}), ...(realm && isPast() ? [make('p', {textContent: ageOf(realm)}), make('p', {className: 'about', textContent: said(`${PAST_GUIDE}period.${realm}`)})] : []), count), realm ? place : null),
        ...(species.length > 1 ? [make('div', {className: 'tools'}, panel, make('label', {className: 'sort'}, make('span', {textContent: own('sort')}), sort)), chips] : []),
        animals);
    update();
    open(page.lists, title);
}

function nameOfValue({id}, value) {
    if (id === 'family')
        return value;
    if (id === 'period')
        return nameOfRealm(value);
    const key = `${id}.${value}`;
    return capital(own('values')[id]?.[isPast() && value === 'only_here' ? 'only_then' : value] ?? said(GUIDE + key in texts ? GUIDE + key : PAST_GUIDE + key));
}

/** A group of filters, with a box to tick for each value. */
function boxes(group, values, species, chosen, choose, updates) {
    const all = values.map(value => {
        const box = make('input', {type: 'checkbox', onchange: () => choose(group, value, box.checked)});
        const number = make('span', {className: 'number'});
        return {value, box, number, label: make('label', {}, box, make('span', {textContent: nameOfValue(group, value)}), number)};
    });
    updates.push(() => {
        const counts = countsOf(group, species, chosen);
        for (const {value, box, number, label} of all) {
            const count = counts.get(value) ?? 0;
            box.checked = chosen[group.id].has(value);
            box.disabled = count === 0 && !box.checked;
            label.classList.toggle('none', box.disabled);
            number.textContent = count;
        }
    });
    return make('fieldset', {}, make('legend', {textContent: own('groups')[group.id]}), ...all.map(({label}) => label));
}

/** One with too many values for that. */
function choice(group, values, species, chosen, choose, updates) {
    const select = make('select', {onchange: () => {
        chosen[group.id].clear();
        choose(group, select.value, select.value !== '');
    }});
    updates.push(() => {
        const counts = countsOf(group, species, chosen);
        select.replaceChildren(make('option', {value: '', textContent: own('any')}),
            ...values.filter(value => counts.has(value) || chosen[group.id].has(value)).map(value => make('option', {value, textContent: `${nameOfValue(group, value)} (${counts.get(value) ?? 0})`})));
        select.value = [...chosen[group.id]][0] ?? '';
    });
    const name = own('groups')[group.id];
    select.setAttribute('aria-label', name);
    return make('fieldset', {}, make('legend', {textContent: name}), select);
}

function named(wanted) {
    const parts = simple(wanted).split(/\s+/).filter(Boolean);
    return guide.species.filter(species => {
        const names = simple(`${nameOf(species)} ${species.latin}`);
        return parts.every(part => names.includes(part));
    });
}

function open(part, title) {
    page.lists.hidden = part !== page.lists;
    page.animal.hidden = part !== page.animal;
    document.title = title === nameOfMod() ? title : `${title} – ${nameOfMod()}`;
}

/* ---- an animal */

let shown;

async function showAnimal(species, number) {
    if (!list?.includes(species)) {
        list = guide.species;
        origin = null;
    }
    const same = shown === species;
    shown = species;
    showFacts(species);
    open(page.animal, nameOf(species));
    if (!viewer) {
        try {
            viewer = new Viewer(element('canvas'));
        } catch (error) {
            console.error(error);
            page.notice.textContent = own('noWebGl');
        }
    }
    offer(species, same);
    if (!viewer || same && viewer.model && modelsShown === models)
        return;
    if (!same)
        viewer.empty();
    await bring(species, number);
}

/** Loads the models of the chosen kind. If the animal is there already in the other kind, it stays until they have come. */
async function bring(species, number) {
    const wanted = models;
    const isLate = () => number !== asked || wanted !== models;
    page.notice.textContent = own('loading');
    try {
        const names = [...new Set(species.looks.map(look => look.texture))];
        const [model, ...images] = await Promise.all([read(address(`${MODELS[wanted]}models/${species.id}.json`)), ...names.map(name => picture(`${MODELS[wanted]}textures/${name}.webp`))]);
        if (isLate())
            return;
        const pictures = Object.fromEntries(names.map((name, i) => [name, images[i]]));
        if (viewer.model)
            viewer.exchange(model, pictures);
        else
            viewer.show(species, model, pictures);
        modelsShown = wanted;
        // The reader may have chosen something while it was loading.
        viewer.setLook(species.looks[element('look').value]);
        viewer.setMovement(element('movement').value);
        viewer.setMouthOpen(element('mouth').checked);
        page.notice.textContent = '';
    } catch (error) {
        console.error(error);
        if (!isLate()) {
            if (viewer.model)
                chooseModels(modelsShown);
            else
                shown = null;
            page.notice.textContent = own('failed');
        }
    }
}

function chooseModels(wanted) {
    models = wanted;
    element('models').value = wanted;
    store('models', wanted);
}

/** Fills the controls with what there is to choose for this animal. In another language the choice stays. */
function offer(species, keep) {
    const fill = (id, choices, usual) => {
        const select = element(id);
        const chosen = keep ? select.value : usual;
        select.replaceChildren(...choices.map(([value, text]) => make('option', {value, textContent: text})));
        select.value = chosen;
        select.disabled = choices.length < 2;
    };
    fill('movement', species.movements.map(name => [name, said(`${VIEWER}movement.${name}`)]), species.movement);
    fill('look', species.looks.map((look, i) => [String(i), said(VIEWER + look.name)]), '0');
    fill('models', Object.keys(MODELS).map(name => [name, own('kinds')[name]]), models);
    element('models-label').hidden = !guide.blocky;
    fill('scenery', [...species.sceneries.map(name => [name, nameOfScenery(name)]), [NO_SCENERY, said(`${VIEWER}scenery.none`)]], species.sceneries[0]);
    if (!keep)
        element('mouth').checked = false;
    element('mouth-label').hidden = !species.mouth;
    element('canvas').setAttribute('aria-label', nameOf(species));
    showScenery();
}

function showScenery() {
    const stage = element('stage');
    const name = element('scenery').value;
    if (name === NO_SCENERY) {
        stage.style.backgroundImage = '';
        return;
    }
    const pixels = Math.max(stage.clientWidth, stage.clientHeight * 16 / 9) * (window.devicePixelRatio || 1);
    const size = pixels > MEDIUM_WIDTH * 1.1 ? '' : '-medium';
    // The small one is there at once, below the one that takes longer.
    stage.style.backgroundImage = `url("${address(`sceneries/${name}${size}.webp`)}"), url("${address(`sceneries/${name}-small.webp`)}")`;
}

function showFacts(species) {
    const at = list.indexOf(species);
    const neighbour = (step, text) => {
        const other = list[(at + step + list.length) % list.length];
        return make('a', {className: 'button', href: `#/animal/${other.id}`, title: nameOf(other), textContent: text});
    };
    page.facts.replaceChildren(
        ...(origin ? [make('a', {className: 'up', href: origin.address, textContent: origin.title})] : []),
        make('nav', {}, neighbour(-1, `← ${own('previous')}`), neighbour(1, `${own('next')} →`)),
        make('h1', {textContent: nameOf(species)}),
        hasOwnName(species) ? make('p', {className: 'latin', lang: 'la', textContent: species.latin}) : '',
        make('p', {className: 'about', textContent: [`guide.${species.mod ?? 'waterwildlife'}.${species.id}`, ...(species.more ?? [])].map(key => said(key)).join(' ')}),
        ...species.sections.map(section => make('section', {}, make('h2', {textContent: told(section.heading)}), make('ul', {}, ...section.facts.map(line)))),
        species.note ? make('p', {className: 'note', textContent: told(species.note)}) : '',
        isPast() ? make('section', {}, make('h2', {textContent: own('lived')}), timeline(species.realms), make('ul', {className: 'realms'}, ...species.realms.map(period => home(species, period))))
            : make('section', {}, make('h2', {textContent: own('native')}), map(species.realms.flatMap(realm => areasIn(species, realm).length > 0 ? areasIn(species, realm) : realm), species.realms.map(realm => [nameOfRealm(realm), ...areasIn(species, realm).map(nameOfArea)].join(', ')).join(', ')),
            make('ul', {className: 'realms'}, ...species.realms.map(realm => home(species, realm)))));
}

/** A region that an animal lives in, with the areas that it keeps to there, or a period with its age. */
function home(species, realm) {
    const link = (query, textContent) => make('a', {href: `#/region/${realm}${query}`, textContent});
    const kept = areasIn(species, realm).map(area => link(toAddress({chosen: {subregion: new Set([area])}, order: ORDERS[0]}), nameOfArea(area)));
    return make('li', {}, link('', nameOfRealm(realm)), isPast() ? `, ${ageOf(realm).toLocaleLowerCase(language)}` : null, ...(kept.length > 0 ? [': ', ...kept.flatMap((one, i) => i > 0 ? [', ', one] : [one])] : []));
}

/** A fact. That of the family leads to its other members. */
function line(fact) {
    const text = told(fact);
    return make('li', {}, fact[0] === `${GUIDE}family` ? make('a', {href: `#/all${toAddress({chosen: {family: new Set([fact[1]])}, order: ORDERS[0]})}`, textContent: text}) : text);
}

/** A text with links in the places of %1$s and so on. */
function linked(text, links) {
    const [before, ...rest] = text.split(/%\d\$s/);
    return make('p', {}, before, ...links.flatMap(([textContent, href], i) => [make('a', {href, textContent, rel: 'noopener'}), rest[i]]));
}

function showFooter() {
    // Contents from before the guide told of families do not need their sources.
    const isKinKnown = `${GUIDE}red_list` in texts;
    element('footer').replaceChildren(
        make('p', {}, make('a', {href: MOD, rel: 'noopener', textContent: filled(own('made'), [nameOfMod(), guide.version])}), ` ${own('official')}`),
        linked(own('credits'), LINKS), ...(isPast() ? [linked(own('pastSources'), [PALEOBIOLOGY, ...SOURCES])] : isKinKnown ? [linked(own('sources'), SOURCES)] : []));
}

/* ---- finding the way */

function go(event) {
    const number = ++asked;
    const [path, query] = location.hash.split('?');
    const [, kind, name] = path.split('/');
    const species = kind === 'animal' && guide.species.find(one => one.id === name);
    const wanted = fromAddress(query, guide.species);
    const before = shown;
    if (species)
        showAnimal(species, number);
    else if (kind === 'region' && guide.realms.includes(name))
        showList(nameOfRealm(name), nativesOf(name), `region/${name}`, {...wanted, name: ''}, name);
    else if (kind === 'all')
        showList(own('all'), guide.species, 'all', {...wanted, name: ''});
    else if (kind === 'search' && wanted.name.trim())
        showList(own('found'), named(wanted.name), 'search', wanted);
    else
        showContents();
    if (!species) {
        shown = null;
        viewer?.empty();
    }
    // Not while somebody writes there.
    if (document.activeElement !== page.search || kind !== 'search')
        page.search.value = kind === 'search' ? wanted.name : '';
    // Not when only the language changes.
    if (event)
        scrollBack(before);
}

/** A page that was open before is shown where it was left, and a new one from the top. */
function scrollBack(before) {
    const {top, card, at} = history.state ?? {};
    scrollTo(0, top ?? 0);
    const cardOf = id => page.lists.hidden ? null : page.lists.querySelector(`a[href="#/animal/${id}"]`);
    if (card) {
        // Cards out of sight have only an estimated height until they are shown.
        for (let i = 0; i < 2; i++)
            scrollBy(0, (cardOf(card)?.getBoundingClientRect().top ?? at) - at);
    } else if (top === undefined && before && origin?.address === location.hash)
        cardOf(before.id)?.scrollIntoView({block: 'center'});
}

function keepPlace(card) {
    const link = card?.closest?.('.cards a');
    history.replaceState({top: scrollY, ...(link ? {card: link.hash.split('/')[2], at: link.getBoundingClientRect().top} : {})}, '');
}

function listen() {
    // The browser would do it before the list is there.
    history.scrollRestoration = 'manual';
    addEventListener('hashchange', go);
    // Before the link is followed, for afterwards it is the next page's.
    document.addEventListener('click', event => event.target.closest('a[href^="#"]') && keepPlace(event.target), true);
    let resting;
    addEventListener('scroll', () => {
        clearTimeout(resting);
        const address = location.hash;
        resting = setTimeout(() => location.hash === address && keepPlace(), 150);
    }, {passive: true});
    page.search.addEventListener('input', () => {
        const address = `#/search${toAddress({chosen: {}, order: ORDERS[0], name: page.search.value})}`;
        // One step back for the whole search, not for every letter.
        if (location.hash.startsWith('#/search')) {
            history.replaceState(null, '', address);
            go();
        } else {
            keepPlace();
            location.hash = address;
        }
    });
    page.search.addEventListener('keydown', event => {
        if (event.key === 'Enter' && location.hash.startsWith('#/search?') && list.length > 0)
            location.hash = `#/animal/${list[0].id}`;
    });
    element('language').addEventListener('change', async event => {
        const wanted = event.target.value;
        try {
            await speak(wanted);
            store('language', wanted);
            go();
        } catch (error) {
            console.error(error);
            event.target.value = language;
        }
    });
    const choose = (id, action) => element(id).addEventListener('change', event => action(event.target));
    const whenShown = action => target => viewer?.model && action(target);
    choose('movement', whenShown(target => viewer.setMovement(target.value)));
    choose('look', whenShown(target => viewer.setLook(shown.looks[target.value])));
    choose('models', target => {
        chooseModels(target.value);
        if (viewer && shown)
            bring(shown, asked);
    });
    choose('scenery', showScenery);
    choose('animated', target => viewer?.setAnimated(target.checked));
    choose('turning', target => viewer?.setTurning(target.checked));
    choose('mouth', whenShown(target => viewer.setMouthOpen(target.checked)));
    element('reset').addEventListener('click', () => viewer?.model && viewer.reset());
    const stage = element('stage');
    element('fullscreen').hidden = !stage.requestFullscreen;
    element('fullscreen').addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen());
    stage.addEventListener('fullscreenchange', showScenery);
}

/** The one about the past is only there once the submod has been released. Until then the server leads to its login, as for anything that is missing. */
async function findOther() {
    if (isPast())
        return HOME.href;
    try {
        return (await fetch(new URL('data/guide.json', PAST_HOME), {method: 'HEAD', cache: 'no-cache', redirect: 'error'})).ok ? PAST_HOME.href : null;
    } catch {
        return null;
    }
}

async function begin() {
    try {
        guide = await read('data/guide.json', {cache: 'no-cache'});
        // Contents from before there were two kinds have only the detailed one.
        if (guide.blocky && stored('models') in MODELS)
            models = stored('models');
        setAreas(guide.subregions);
        if (isPast())
            setPeriods(guide.realms);
        otherVolume = findOther();
        [worldMap] = await Promise.all([isPast() ? null : picture('world_map.png'), speak(usualLanguage())]);
    } catch (error) {
        console.error(error);
        page.lists.replaceChildren(make('p', {className: 'message', textContent: Object.values(OWN_TEXTS).map(one => one.failed).join(' ')}));
        page.lists.hidden = false;
        return;
    }
    listen();
    go();
}

begin();
