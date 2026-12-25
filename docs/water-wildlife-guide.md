# Water Wildlife field guide

`/games/minecraft/water-wildlife` shows the field guide of the [Water Wildlife](https://github.com/AntonIT99/Water-Wildlife-Mod) mod:
all animals with their facts and a viewer in which they can be turned, enlarged and watched in their movements. It is public and
speaks German, English and French.

The guide in the mod is the source. The page here only shows a generated copy of it, and has no content of its own.

| Part | Where | In version control |
| --- | --- | --- |
| Page, styles and viewer (plain WebGL, no libraries) | `src/main/resources/static/games/minecraft/water-wildlife/` | yes |
| Texts, models, movements, textures, backgrounds | `data/` in that folder, about 100 MB | no, generated |
| Caching and compressed JSON files | `WaterWildlifeGuideConfiguration` | yes |

## Update the contents

In a checkout of the mod, at the version to be shown (for a release, its tag `v<version>`):

```powershell
.\gradlew.bat :neoforge-1.21.1:runClientBridge -PbridgePort=9876
# In a second terminal, once the game shows its title screen:
python tools/browser_guide.py <this repository>/src/main/resources/static/games/minecraft/water-wildlife/data
```

The tool needs the 4K photos of the regions, by default in `neoforge-1.21.1/run/scenery` of that checkout; `--scenery` names
another folder. It replaces the whole `data` folder. Then deploy as usual. `bootJar` stops if the contents are missing; the tests do
not need them.

The page asks for every file with a stamp of all contents, so browsers keep them for a year and still see an update at once.

## Licences

The backgrounds were photographed with the texture pack LBPR Reload by 1LotS (CC BY-NC-SA 4.0) and the shader Photon by SixthSurge.
They are under the same licence as the texture pack: name both, as the foot of the page does, and do not use them commercially.
