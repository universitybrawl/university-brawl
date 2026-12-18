# University Brawl — roster and arenas (the design brief)

Browser fighting game for Mac/PC (keyboard + gamepad). Same engine and 16-bit look as Runes of Paul.
Internal move ids are kept from the old game (e.g. `frost`, `hawk`) so the fight rules stay untouched;
only names, labels, drawings and effects change. Class ids:

| id | Name on screen | Old engine template | Look | Weapon (drawn at the "blade") |
|---|---|---|---|---|
| paul | PROF. PAUL | (unchanged) | brown tweed coat, elbow patches, round glasses | hardcover book |
| janitor | JANITOR | janitor (was dragonknight) | grey-blue coveralls, ball cap, key ring, work boots, moustache | long mop |
| science | SCIENCE STUDENT | science (was mage) | white lab coat, safety goggles, purple gloves | tall glass stirring rod / burette with a flask on top (staff) |
| grad | GRAD STUDENT | grad (was nightblade) | rumpled hoodie, messy hair, dark eye bags, lanyard | a red pen in each hand (daggers) |
| dean | THE DEAN | dean (was templar) | navy academic robe with gold trim, mortarboard with tassel, gold chain of office | ceremonial university mace (long, gold head) |
| arts | ARTS STUDENT | arts (was warden) | beret, striped shirt, paint-splattered overalls, scarf | giant paintbrush (axe) |
| librarian | LIBRARIAN | librarian (was necromancer) | grey cardigan, long skirt, hair bun, glasses on a chain | long wooden yardstick/pointer with a hook (scythe) |
| engineer | ENGINEERING STUDENT | engineer (was arcanist) | orange hi-vis vest, yellow hard hat, tool belt, iron ring | big wrench (blade); floating tablet |

## Moves (label → old move id → what it looks like now)

- **janitor**: MOP HOOK (`chain`: mop handle shoots out and drags them in), SUDS (`breath`: spray bottle mist/bubbles, multi-hit), WET FLOOR (`scales`: shield — a yellow "CAUTION WET FLOOR" sign aura), ult CLEAN SWEEP (`skyfall`: leaps across and slams the mop bucket down). Finisher: **MOPPED UP**.
- **science**: ACID (`frost`: thrown green flask, slows), QUANTUM (`blink`: teleport), BUNSEN (`rune`: floor trap that flares a Bunsen-burner flame), ult CHAIN REACTION (`starfall`: a big chemical explosion falls/erupts on them). Finisher: **EUREKA**.
- **grad**: DEADLINE (`ambush`: vanishes, appears behind), ALL-NIGHTER (`cloak`: caffeinated invisibility), PEER REVIEW (`siphon`: red-ink drain that heals), ult THESIS DEFENSE (`reaper`: red-pen flurry + flying pages). Finisher: **REJECTED**.
- **dean**: MEMO (`javelin`: flying paper airplane), BUDGET CUTS (`jabs`: rapid mace jabs), TENURE (`mend`: heal), ult CONVOCATION (`dawn`: column of golden light / confetti). Finisher: **EXPELLED** (giant "EXPELLED" stamp).
- **arts**: PAINT BOMB (`hawk`: arcing paint balloon), CLAY (`roots`: clay hands rise from floor and hold them), INSPIRE (`bloom`: heal over time; strum guitar, music notes), ult MOOSE-TERPIECE (`bear`: a giant papier-mâché moose charges across). Finisher: **ABSTRACT** (turned into a painting).
- **librarian**: SHHH! (`skull`: drifting "SHHH" sound bubble), BOOK STACK (`bones`: a walking stack of books rises from the floor), OVERDUE (`scythe`: big yardstick sweep), ult SILENCE (`colossus`: giant bookcase golem slams three times). Finisher: **LATE FEES**.
- **engineer**: RIVETS (`glyphs`: three rivets fired), LASER (`beam`: laser cutter beam), HARD HAT (`ward`: deflects projectiles), ult PISTONS (`abyss`: four hydraulic pistons/robot arms burst up from the floor). Finisher: **DEMOLITION**.
- **paul**: CHALK, SLEEP, BOOK, COW — unchanged. Finisher HOLY COW.

## Arenas — one per province, named "<PROVINCE> UNIVERSITY"

Province colours (from each provincial flag), and a landmark in the background, with a campus foreground
(quad, brick buildings, lamp posts, benches, banners in the province's colours).

| id | Name | Colours | Landmark / mood |
|---|---|---|---|
| bc | BRITISH COLUMBIA UNIVERSITY | blue, gold, white, red | Lions Gate Bridge over the inlet, North Shore mountains, rain/sunset |
| ab | ALBERTA UNIVERSITY | royal blue, gold | Rocky Mountain peaks with a turquoise glacial lake, Calgary-style tower on the skyline, wild rose |
| sk | SASKATCHEWAN UNIVERSITY | green, gold | endless wheat field, red grain elevator, huge prairie sky |
| mb | MANITOBA UNIVERSITY | red, blue, gold | Legislative dome with the golden statue, a cable-stayed pedestrian bridge, a bison |
| on | ONTARIO UNIVERSITY | red, white, green | the tall CN-style tower skyline across the lake at night |
| qc | QUEBEC UNIVERSITY | blue, white | a castle-like hotel on the cliff over the river, snow, fleur-de-lis banners |
| nb | NEW BRUNSWICK UNIVERSITY | gold, red | Hopewell flowerpot rocks at low tide, a red covered bridge |
| ns | NOVA SCOTIA UNIVERSITY | blue, white | a lighthouse on granite rocks, a schooner under sail, waves |
| pe | PRINCE EDWARD ISLAND UNIVERSITY | red, green, gold | red sandstone cliffs, a green-gabled farmhouse, a long bridge to the horizon |
| nl | NEWFOUNDLAND UNIVERSITY | blue, red, gold, white | colourful "jellybean" row houses, a hilltop stone signal tower, icebergs |

Keep everything original pixel art; use flag colours, never a real university's crest, logo or name.
