# Water Wildlife field guide

`/games/minecraft/water-wildlife` shows the field guide of the [Water Wildlife](https://github.com/AntonIT99/Water-Wildlife-Mod) mod:
all animals with their facts and a viewer in which they can be turned, enlarged and watched in their movements. It is public and
speaks German, English and French.

The guide in the mod is the source. The page here only shows a generated copy of it, and has no content of its own.

| Part | Where | In version control |
| --- | --- | --- |
| Page, styles and viewer (plain WebGL, no libraries) | `src/main/resources/static/games/minecraft/water-wildlife/` | yes |
| Fetching, checking and serving the contents | package `waterwildlife` | yes |
| Contents of the latest release: texts, models, movements, textures, backgrounds, about 100 MB | `data/water-wildlife-guide/` beside the database | no, fetched |
| Contents to start with | `data/` in the folder of the page, packed into the JAR | no, generated |

## How it stays up to date

Every release of the mod gets the contents of its field guide as a file, `waterwildlife-<version>-browser-guide-format1.zip`. Half a
minute after its start and then every hour the server asks GitHub for the releases (`GuideSync`). If the newest file is not older than
what is shown, it is fetched, its checksum compared, unpacked and looked through, and only then shown (`GuideContents`). This needs neither
a restart nor a deployment. If anything fails, the page stays as it is, the log says why, and the
server tries again after ten minutes. GitHub answers 60 questions an hour to everybody behind the same connection; if others have used them up, the server waits until
GitHub answers again.

New animals, regions, seas, looks and movements are part of the contents, so the page takes them as they come. Only if the page itself has to
change for them does the mod raise the format in the file's name. The server passes over such files until it has the new page: raise `GuideContents.FORMAT`
with it.

| Setting | Default |
| --- | --- |
| `water-wildlife.guide.sync` | `false`, `true` in production |
| `water-wildlife.guide.interval` | `1h` |
| `water-wildlife.guide.folder` | `./data/water-wildlife-guide` |
| `water-wildlife.guide.releases` | the releases of the mod on GitHub |

To go back to the built-in contents, turn off `sync`, delete that folder and restart.

The page asks for every file with a stamp of all contents, so browsers keep them for a year and still see an update at once.

## Filters and order

`filters.js` reads from the facts of each animal what a list can be filtered by, going by the keys of their texts, such as
`guide.waterwildlife.water.coast`. So filters need nothing extra in the contents: a new water or food shows up by itself, and a filter whose
fact the contents do not tell is left out. Group, family and Red List status are told from version 1.2.1 of the mod on.

Areas, such as Lake Malawi in Africa, come with version 1.4.0. They are no texts among the facts: `subregions` in `guide.json` names those of each
region, and each animal has those that it keeps to. One that names none of a region lives all over it, so the filter finds it in each of its areas.
On the page of a region the map shows the areas that are chosen, and on that of an animal those that it keeps to.

What is chosen stands in the address, `#/region/mediterranean?water=deep_sea&active=night&sort=largest`, so it can be sent, kept as a bookmark
and is still there on the way back. Several values of one filter mean any of them, except under "Special", where all have to apply. The number
beside each is how many animals there would be with it. For the way back, the place in a list is kept in the browser's history.

## The contents to start with

They are shown until there is a release that is not older, and if GitHub cannot be reached after a new installation. `bootJar` stops if they are
missing; the tests do not need them. Take the file of a release, or of a run of the workflow **Browser guide** in the mod's repository, and
unpack it into `src/main/resources/static/games/minecraft/water-wildlife/data`, in place of what is there.

## Licences

Families come from the World Register of Marine Species and GBIF, the threat status from the IUCN Red List as GBIF publishes it, all under
CC BY 4.0. The foot of the page names them as soon as the contents have these facts.

The backgrounds were photographed with the texture pack LBPR Reload by 1LotS (CC BY-NC-SA 4.0) and the shader Photon by SixthSurge.
They are under the same licence as the texture pack: name both, as the foot of the page does, and do not use them commercially.
