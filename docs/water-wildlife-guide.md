# Water Wildlife field guide

`/games/minecraft/water-wildlife` shows the field guide of the [Water Wildlife](https://github.com/AntonIT99/Water-Wildlife-Mod) mod:
all animals with their facts and a viewer in which they can be turned, enlarged and watched in their movements. It is public and
speaks German, English and French.

The guide in the mod is the source. The page here only shows a generated copy of it, and has no content of its own.

| Part | Where | In version control |
| --- | --- | --- |
| Page, styles and viewer (plain WebGL, no libraries) | `src/main/resources/static/games/minecraft/water-wildlife/` | yes |
| Fetching, checking and serving the contents | package `waterwildlife` | yes |
| Contents of the latest release: texts, models, movements, textures, backgrounds, about 150 MB for the mod and 80 MB for the submod | `data/water-wildlife-guide/` beside the database | no, fetched |
| Contents to start with | `data/` in the folder of the page, packed into the JAR | no, generated |

## Two volumes

The submod Prehistoric Water Wildlife has a volume of its own, `/games/minecraft/water-wildlife/prehistoric/`: its extinct animals by the periods
in which they lived. It is the same page with other contents beside it (`GuideVolume`). `mod` in `guide.json` tells the page which volume it shows, and
the past has a timeline in place of the map of the world.

There is no such page until a release of the submod has brought its contents, and the page of today leads there only from then on. The server
is not built with them.

To try it without a release, make them with `python tools/browser_guide.py <folder> --prehistoric` in the mod's repository. Then let
`water-wildlife.guide.releases` lead to a local server that answers like GitHub and offers that file, turn on `sync`, and use another
`folder`, so that the real one stays as it is.

## How it stays up to date

Every release of the mod gets the contents of its field guide as a file, `waterwildlife-<version>-browser-guide-format1.zip`. Half a
minute after its start and then every hour the server asks GitHub for the releases (`GuideSync`). If the newest file is not older than
what is shown, it is fetched, its checksum compared, unpacked and looked through, and only then shown (`GuideContents`). This needs neither
a restart nor a deployment. If anything fails, the page stays as it is, the log says why, and the
server tries again after ten minutes. Both volumes are looked for in the same answer, by the names of their files, `waterwildlife_prehistoric-…` for
that of the submod, and one that fails does not hold up the other. GitHub answers 60 questions an hour to everybody behind the same connection; if others have used them up, the server waits until
GitHub answers again.

New animals, regions, seas, looks and movements are part of the contents, so the page takes them as they come. Only if the page itself has to
change for them does the mod raise the format in the file's name. The server passes over such files until it has the new page: raise `GuideContents.FORMAT`
with it.

| Setting | Default |
| --- | --- |
| `water-wildlife.guide.sync` | `false`, `true` in production |
| `water-wildlife.guide.interval` | `1h` |
| `water-wildlife.guide.folder` | `./data/water-wildlife-guide`, with the volume of the submod in `prehistoric` inside it |
| `water-wildlife.guide.releases` | the releases of the mod on GitHub |

To go back to the built-in contents, turn off `sync`, delete that folder and restart.

The page asks for every file with a stamp of all contents, so browsers keep them for a year and still see an update at once.

## Two kinds of models

From version 1.7.0 on, and 1.2.0 of the submod, the mod has its animals in a blocky look too, and shows that one first. The page shows the detailed models until
the reader chooses "Minecraft style" under "Models". The choice holds for all animals and both volumes and is kept in the browser. The blocky
ones lie in `blocky/` beside the others, with the same names, and `blocky` in `guide.json` says that they are there. Without it there is no such choice.

## Filters and order

`filters.js` reads from the facts of each animal what a list can be filtered by, going by the keys of their texts, such as
`guide.waterwildlife.water.coast`. So filters need nothing extra in the contents: a new water or food shows up by itself, and a filter whose
fact the contents do not tell is left out. Group, family and Red List status are told from version 1.2.1 of the mod on.

Areas, such as Lake Malawi in Africa, come with version 1.4.0. They are no texts among the facts: `subregions` in `guide.json` names those of each
region, and each animal has those that it keeps to. One that names none of a region lives all over it, so the filter finds it in each of its areas.
The volume about the past has a filter by period instead, and none by climate and Red List status, which only its few living guests have.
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
CC BY 4.0. The foot of the page names them as soon as the contents have these facts. Families of the extinct animals come mostly from the
Paleobiology Database, also under CC BY 4.0.

The backgrounds were photographed with the texture pack LBPR Reload by 1LotS (CC BY-NC-SA 4.0) and the shader Photon by SixthSurge.
They are under the same licence as the texture pack: name both, as the foot of the page does, and do not use them commercially.
