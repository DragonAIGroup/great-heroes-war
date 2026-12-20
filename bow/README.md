# Great Heroes War v159 · Bow action

Black Rain fires one swarm of 49 arrows with Golden Fan’s lighting. The visual effect does not change damage or cooldowns.

The Pages workflow applies this update only to the verified v158 release. When preparing a newer upstream release, include the renderer, battle and cache changes from the v159 web ZIP in its source. Newer releases sync directly.

To build locally, extract the original v158 web archive into a fresh `site` directory in the repository root. From the root, run `python bow/build.py site --zip` and `node bow/check.mjs site`. The script edits the staging copy and writes `site/Great_Heroes_War_Web_v159.zip`.
