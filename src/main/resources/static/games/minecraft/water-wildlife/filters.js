/*
 * Which animals a list shows, and in which order. It reads what the guide says about each of them, by the keys of its texts, so
 * the contents need nothing of their own for it. A fact that they do not tell yet has no filter. Only the areas are no text: the contents
 * name those of each region, and of each animal.
 */
/** Texts of the guide, some of which are of the submod with the extinct animals. */
const GUIDE = /^guide\.(?:waterwildlife|waterwildlife_prehistoric)\./;
const SIZE = 'tooltip.waterwildlife.size_in_';
const SALT = ['coast', 'sea', 'deep_sea'];
/** Only these waters belong to an area. Caves have the animals of the whole region. */
const INLAND = ['river', 'still', 'swamp'];
const CLIMATES = ['frozen', 'cold', 'temperate', 'lukewarm', 'warm', 'hot'];
/** Up to which usual length, in cm. */
const SIZES = [['tiny', 10], ['small', 30], ['medium', 100], ['large', 300], ['giant', Infinity]];

/**
 * In the order of the page. Values are in the order given, others that the contents bring behind them; without one, those with most
 * animals come first. An animal has to have one of the values chosen in each group, or all of them where "all" is set.
 */
export const GROUPS = [
    {id: 'kin'},
    {id: 'family', isLong: true},
    {id: 'subregion'},
    {id: 'period'},
    {id: 'water', order: ['river', 'still', 'swamp', 'cave', 'estuary', 'coast', 'sea', 'deep_sea']},
    {id: 'size', order: SIZES.map(([name]) => name)},
    {id: 'red_list', order: ['least_concern', 'near_threatened', 'vulnerable', 'endangered', 'critically_endangered', 'extinct_in_the_wild', 'data_deficient', 'not_evaluated']},
    {id: 'climate', order: CLIMATES},
    {id: 'active', order: ['day', 'twilight', 'night', 'day_and_night']},
    {id: 'level'},
    {id: 'company'},
    {id: 'food'},
    {id: 'special', order: ['only_here', 'sexes', 'young', 'stings', 'ashore', 'migrates'], all: true}
];
export const ORDERS = ['guide', 'name', 'smallest', 'largest', 'deepest'];

const read = new Map();
/** The areas of each region that has some, by its name. */
let areas = {};

/** Has to be told before anything else is asked for. Contents from before there were areas have none. */
export function setAreas(subregions = {}) {
    areas = subregions;
    groupOf('subregion').order = Object.values(areas).flat();
    read.clear();
}

/** The same if the chapters are periods. Then a few guests of today are among the animals, for which alone a filter would make no sense. */
export function setPeriods(periods) {
    groupOf('period').order = periods;
    for (const id of ['red_list', 'climate'])
        groupOf(id).isOff = true;
    ORDERS.splice(ORDERS.indexOf('deepest'), 1);
    read.clear();
}

const groupOf = id => GROUPS.find(group => group.id === id);

/** The areas of a region that an animal keeps to. None means that it lives all over the region. */
export const areasIn = (species, realm) => (areas[realm] ?? []).filter(area => species.subregions?.includes(area));

/** What is known of an animal: the values of each group, its usual length in cm and the greatest depth in m, if published. */
export function factsOf(species) {
    if (!read.has(species))
        read.set(species, readFacts(species));
    return read.get(species);
}

function readFacts(species) {
    const facts = Object.fromEntries(GROUPS.map(({id}) => [id, new Set()]));
    const walk = text => {
        if (!Array.isArray(text))
            return;
        const [key, ...rest] = text;
        note(key, rest);
        rest.forEach(walk);
    };
    const note = (key, values) => {
        if (!GUIDE.test(key))
            return;
        const [group, value] = key.replace(GUIDE, '').split('.');
        if (group === 'size' && value === 'common')
            facts.length = centimetres(values[0]);
        else if (group === 'depth')
            facts.depth = Number(values.at(-1));
        else if (group === 'family')
            facts.family.add(values[0]);
        else if (group === 'sting' && value !== 'harmless')
            facts.special.add('stings');
        else if (group === 'ashore')
            facts.special.add('ashore');
        else if (group === 'run' || value === 'eel_night')
            facts.special.add('migrates');
        else if (value && value !== 'range' && group in facts && group !== 'size')
            facts[group].add(value);
    };
    for (const {heading, facts: told} of species.sections) {
        walk(heading);
        told.forEach(walk);
    }
    // The guide only names both ends. It knows no lukewarm climate on land.
    const ends = [...facts.climate].map(one => CLIMATES.indexOf(one)).filter(at => at >= 0);
    const isSalt = SALT.some(water => facts.water.has(water));
    CLIMATES.slice(Math.min(...ends), Math.max(...ends) + 1).filter(one => isSalt || one !== 'lukewarm').forEach(one => facts.climate.add(one));
    // An animal that lives all over a region is found in each of its areas.
    if (INLAND.some(water => facts.water.has(water)))
        for (const realm of species.realms) {
            const kept = areasIn(species, realm);
            (kept.length > 0 ? kept : areas[realm] ?? []).forEach(area => facts.subregion.add(area));
        }
    if (groupOf('period').order)
        species.realms.forEach(period => facts.period.add(period));
    if (facts.length)
        facts.size.add(SIZES.find(([, most]) => facts.length <= most)[0]);
    if (species.realms.length === 1)
        facts.special.add('only_here');
    const looks = species.looks.map(look => look.name);
    if (looks.includes('male') && looks.includes('female'))
        facts.special.add('sexes');
    if (looks.includes('young'))
        facts.special.add('young');
    return facts;
}

/** Of a text such as "58 cm, 1.3 kg" or "2.5 m, 1.2 t". */
function centimetres([key, first, second]) {
    if (!key.startsWith(SIZE))
        return undefined;
    return key.endsWith('tonnes') ? Number(`${first}.${second}`) * 100 : Number(first);
}

/** The values which these animals have in a group, in the order of the page. */
export function valuesOf(group, species) {
    if (group.isOff)
        return [];
    const counts = new Map();
    for (const one of species)
        for (const value of factsOf(one)[group.id])
            counts.set(value, (counts.get(value) ?? 0) + 1);
    const place = value => {
        const at = group.order?.indexOf(value) ?? -1;
        return at < 0 ? Infinity : at;
    };
    return [...counts.keys()].sort((a, b) => group.isLong ? a.localeCompare(b) : place(a) === place(b) ? counts.get(b) - counts.get(a) : place(a) - place(b));
}

/** @param chosen the values chosen in each group, by its id */
export function matching(species, chosen, except) {
    const asked = GROUPS.filter(({id}) => id !== except && chosen[id]?.size > 0);
    return species.filter(one => asked.every(({id, all}) => {
        const has = value => factsOf(one)[id].has(value);
        return all ? [...chosen[id]].every(has) : [...chosen[id]].some(has);
    }));
}

/** How many animals there would be with each value of a group, as the other groups are chosen. */
export function countsOf(group, species, chosen) {
    const counts = new Map();
    // Where all have to apply, one more narrows down what is there.
    for (const one of matching(species, chosen, group.all ? undefined : group.id))
        for (const value of factsOf(one)[group.id])
            counts.set(value, (counts.get(value) ?? 0) + 1);
    return counts;
}

export function ordered(species, order, nameOf, language) {
    const by = (value, sign) => [...species].sort((a, b) => {
        const [first, second] = [value(factsOf(a)), value(factsOf(b))];
        // Those of which it is not known come last either way.
        return (first === undefined) - (second === undefined) || sign * (first - second) || 0;
    });
    switch (order) {
        case 'name': {
            const {compare} = new Intl.Collator(language);
            return [...species].sort((a, b) => compare(nameOf(a), nameOf(b)));
        }
        case 'smallest': return by(facts => facts.length, 1);
        case 'largest': return by(facts => facts.length, -1);
        case 'deepest': return by(facts => facts.depth, -1);
        default: return species;
    }
}

/** What an address asks for. What no animal of the guide has is left out, or an old address could show an empty list for ever. */
export function fromAddress(query, species) {
    const asked = new URLSearchParams(query);
    const chosen = {};
    for (const group of GROUPS) {
        const known = asked.has(group.id) ? valuesOf(group, species) : [];
        chosen[group.id] = new Set((asked.get(group.id) ?? '').split('.').filter(value => known.includes(value)));
    }
    const order = asked.get('sort');
    return {chosen, order: ORDERS.includes(order) ? order : ORDERS[0], name: asked.get('name') ?? ''};
}

export function toAddress({chosen, order, name}) {
    const asked = new URLSearchParams();
    if (name)
        asked.set('name', name);
    for (const {id} of GROUPS)
        if (chosen[id]?.size > 0)
            asked.set(id, [...chosen[id]].join('.'));
    if (order !== ORDERS[0])
        asked.set('sort', order);
    const query = asked.toString();
    return query ? `?${query}` : '';
}
