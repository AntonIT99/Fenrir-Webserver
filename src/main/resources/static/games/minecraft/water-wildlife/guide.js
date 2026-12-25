/*
 * The pages of the field guide in a browser. All they tell comes from data/, which tools/browser_guide.py of the mod makes: what
 * the guide in the game says is said here too, and nothing else. Only the words for using the page itself are below.
 */
import {Viewer} from './viewer.js';

const LANGUAGES = ['de', 'en', 'fr'];
const OWN_TEXTS = {
    en: {
        language: 'Language', search: 'Search', find: 'Name of an animal', fullscreen: 'Full screen', all: 'All animals', found: 'Found', nothing: 'No animal has this name.', contents: 'All regions',
        previous: 'Previous', next: 'Next', reset: 'Reset', loading: 'Loading …', failed: 'This could not be loaded. Please try again later.', noWebGl: 'This browser cannot show the animals, because WebGL is not available.',
        animals: count => `${count} animals`, native: 'Native to',
        touch: 'Drag to turn, two fingers to zoom and move', made: 'This is the field guide of the mod Water Wildlife %s.',
        credits: 'Backgrounds photographed in Minecraft with the texture pack %1$s by 1LotS and the shader %2$s by SixthSurge, under %3$s.', official: 'Not an official Minecraft product.'
    },
    de: {
        language: 'Sprache', search: 'Suche', find: 'Name eines Tieres', fullscreen: 'Vollbild', all: 'Alle Tiere', found: 'Gefunden', nothing: 'Kein Tier heißt so.', contents: 'Alle Regionen',
        previous: 'Voriges', next: 'Nächstes', reset: 'Zurücksetzen', loading: 'Lädt …', failed: 'Das konnte nicht geladen werden. Bitte später noch einmal versuchen.', noWebGl: 'Dieser Browser kann die Tiere nicht zeigen, weil WebGL fehlt.',
        animals: count => `${count} Tiere`, native: 'Heimisch in',
        touch: 'Ziehen zum Drehen, zwei Finger zum Vergrößern und Verschieben', made: 'Das ist der Naturführer der Mod Water Wildlife %s.',
        credits: 'Hintergründe in Minecraft fotografiert mit dem Texturenpaket %1$s von 1LotS und dem Shader %2$s von SixthSurge, unter %3$s.', official: 'Kein offizielles Minecraft-Produkt.'
    },
    fr: {
        language: 'Langue', search: 'Recherche', find: 'Nom d’un animal', fullscreen: 'Plein écran', all: 'Tous les animaux', found: 'Trouvés', nothing: 'Aucun animal ne porte ce nom.', contents: 'Toutes les régions',
        previous: 'Précédent', next: 'Suivant', reset: 'Réinitialiser', loading: 'Chargement …', failed: 'Le chargement a échoué. Veuillez réessayer plus tard.', noWebGl: 'Ce navigateur ne peut pas montrer les animaux, car WebGL n’est pas disponible.',
        animals: count => `${count} animaux`, native: 'Originaire de',
        touch: 'Glisser pour tourner, deux doigts pour zoomer et déplacer', made: 'Voici le guide naturaliste du mod Water Wildlife %s.',
        credits: 'Arrière-plans photographiés dans Minecraft avec le pack de textures %1$s de 1LotS et le shader %2$s de SixthSurge, sous %3$s.', official: 'Ce n’est pas un produit officiel Minecraft.'
    }
};
const LINKS = [
    ['LBPR Reload', 'https://modrinth.com/resourcepack/lb-photo-realism-reload'],
    ['Photon', 'https://modrinth.com/shader/photon-shader'],
    ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/']
];
const MOD = 'https://github.com/AntonIT99/Water-Wildlife-Mod';
const GUIDE = 'guide.waterwildlife.';
const VIEWER = GUIDE + 'viewer.';
/** The world map: a picture of the land, followed by one for each region, two in a row. */
const MAP = {width: 122, height: 42, columns: 2};
const NO_SCENERY = 'none';
const MEDIUM_WIDTH = 1920;

const element = id => document.getElementById(id);
const page = {lists: element('lists'), animal: element('animal'), search: element('search'), notice: element('notice'), facts: element('facts')};

let guide;
let texts;
let language;
let viewer;
let worldMap;
/** The species in the order of the list that the reader came from. */
let list;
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
const nameOf = species => said(`entity.waterwildlife.${species.id}`);
const nameOfRealm = realm => capital(said(`${GUIDE}realm.${realm}`));
const nameOfScenery = name => guide.map.includes(name) ? nameOfRealm(name) : capital(said(`${GUIDE}water.${name}`));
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
    element('book').textContent = said('item.waterwildlife.field_guide');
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

function map(realms, label) {
    const canvas = make('canvas', {className: 'map', width: MAP.width, height: MAP.height});
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
    const pen = canvas.getContext('2d');
    for (const number of [0, ...realms.map(realm => 1 + guide.map.indexOf(realm))])
        pen.drawImage(worldMap, number % MAP.columns * MAP.width, Math.floor(number / MAP.columns) * MAP.height, MAP.width, MAP.height, 0, 0, MAP.width, MAP.height);
    return canvas;
}

function cards(species) {
    return make('ul', {className: 'cards'}, ...species.map(one => make('li', {}, make('a', {href: `#/animal/${one.id}`}, icon(one),
        make('span', {className: 'names'}, make('strong', {textContent: nameOf(one)}), make('em', {textContent: one.latin, lang: 'la'}))))));
}

/* ---- the lists */

const nativesOf = realm => guide.species.filter(species => species.realms.includes(realm));

function showContents() {
    list = guide.species;
    const chapter = (title, realms) => make('section', {}, make('h2', {textContent: said(GUIDE + title)}), make('ul', {className: 'regions'}, ...realms.map(region)));
    page.lists.replaceChildren(
        make('div', {className: 'heading'}, make('h1', {textContent: said('item.waterwildlife.field_guide')}), make('a', {className: 'button', href: '#/all', textContent: `${own('all')} (${guide.species.length})`})),
        chapter('fresh_water', guide.realms.filter(realm => !guide.seas.includes(realm))),
        chapter('salt_water', guide.seas));
    open(page.lists, 'Water Wildlife');
}

function region(realm) {
    const image = make('img', {src: address(`sceneries/${realm}-small.webp`), alt: '', loading: 'lazy', width: 480, height: 270});
    return make('li', {}, make('a', {href: `#/region/${realm}`}, image, make('strong', {textContent: nameOfRealm(realm)}), make('span', {textContent: own('animals')(nativesOf(realm).length)})));
}

function showList(title, species, realm) {
    list = species;
    page.lists.replaceChildren(
        make('a', {className: 'up', href: '#/', textContent: own('contents')}),
        make('div', {className: 'heading'}, make('div', {}, make('h1', {textContent: title}), make('p', {textContent: own('animals')(species.length)})), realm ? map([realm], title) : null),
        cards(species));
    open(page.lists, title);
}

function showFound(wanted) {
    const parts = simple(wanted).split(/\s+/).filter(Boolean);
    list = guide.species.filter(species => {
        const names = simple(`${nameOf(species)} ${species.latin}`);
        return parts.every(part => names.includes(part));
    });
    page.lists.replaceChildren(make('div', {className: 'heading'}, make('h1', {textContent: own('found')}), make('p', {textContent: own('animals')(list.length)})),
        list.length > 0 ? cards(list) : make('p', {className: 'message', textContent: own('nothing')}));
    open(page.lists, own('found'));
}

function open(part, title) {
    page.lists.hidden = part !== page.lists;
    page.animal.hidden = part !== page.animal;
    document.title = title === 'Water Wildlife' ? title : `${title} – Water Wildlife`;
}

/* ---- an animal */

let shown;

async function showAnimal(species, number) {
    if (!list?.includes(species))
        list = guide.species;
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
    if (!viewer || same && viewer.model)
        return;
    viewer.empty();
    page.notice.textContent = own('loading');
    try {
        const names = [...new Set(species.looks.map(look => look.texture))];
        const [model, ...images] = await Promise.all([read(address(`models/${species.id}.json`)), ...names.map(name => picture(`textures/${name}.webp`))]);
        if (number !== asked)
            return;
        viewer.show(species, model, Object.fromEntries(names.map((name, i) => [name, images[i]])));
        // The reader may have chosen something while it was loading.
        viewer.setLook(species.looks[element('look').value]);
        viewer.setMovement(element('movement').value);
        viewer.setMouthOpen(element('mouth').checked);
        page.notice.textContent = '';
    } catch (error) {
        console.error(error);
        if (number === asked) {
            shown = null;
            page.notice.textContent = own('failed');
        }
    }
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
        make('nav', {}, neighbour(-1, `← ${own('previous')}`), neighbour(1, `${own('next')} →`)),
        make('h1', {textContent: nameOf(species)}),
        make('p', {className: 'latin', lang: 'la', textContent: species.latin}),
        make('p', {className: 'about', textContent: said(GUIDE + species.id)}),
        ...species.sections.map(section => make('section', {}, make('h2', {textContent: told(section.heading)}), make('ul', {}, ...section.facts.map(fact => make('li', {textContent: told(fact)}))))),
        make('section', {}, make('h2', {textContent: own('native')}), map(species.realms, species.realms.map(nameOfRealm).join(', ')),
            make('p', {className: 'realms'}, ...species.realms.map(realm => make('a', {href: `#/region/${realm}`, textContent: nameOfRealm(realm)})))));
}

function showFooter() {
    const [before, ...rest] = own('credits').split(/%\d\$s/);
    const credits = LINKS.flatMap(([textContent, href], i) => [make('a', {href, textContent, rel: 'noopener'}), rest[i]]);
    element('footer').replaceChildren(
        make('p', {}, make('a', {href: MOD, rel: 'noopener', textContent: filled(own('made'), [guide.version])}), ` ${own('official')}`),
        make('p', {}, before, ...credits));
}

/* ---- finding the way */

function go(event) {
    const number = ++asked;
    const [, kind, name] = location.hash.split('/');
    const species = kind === 'animal' && guide.species.find(one => one.id === name);
    if (species)
        showAnimal(species, number);
    else if (kind === 'region' && guide.realms.includes(name))
        showList(nameOfRealm(name), nativesOf(name), name);
    else if (kind === 'all')
        showList(own('all'), guide.species);
    else if (kind === 'search' && page.search.value.trim())
        showFound(page.search.value);
    else
        showContents();
    if (!species) {
        shown = null;
        viewer?.empty();
    }
    if (kind !== 'search')
        page.search.value = '';
    // Not when only the language changes.
    if (event)
        scrollTo(0, 0);
}

function listen() {
    addEventListener('hashchange', go);
    page.search.addEventListener('input', () => {
        if (location.hash !== '#/search')
            location.hash = '#/search';
        else
            go();
    });
    page.search.addEventListener('keydown', event => {
        if (event.key === 'Enter' && location.hash === '#/search' && list.length > 0)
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

async function begin() {
    try {
        guide = await read('data/guide.json', {cache: 'no-cache'});
        [worldMap] = await Promise.all([picture('world_map.png'), speak(usualLanguage())]);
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
