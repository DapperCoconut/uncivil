# Uncivil

A web-based 15v15 multiplayer shooter set in an alternate 1863: the Union fights with light magic and the Confederacy with dark magic.

## Run it

```bash
npm install
npm start          # http://localhost:3000  (PORT env var to change)
npm run dev        # same, restarts the server when its files change
```

Open the page in several browser tabs or on several machines to play together. Players on other machines connect to `http://<your-ip>:3000`.

## Testing

```
npm test          # the checks below (check, cannon, sim), about 5 seconds
npm run check     # syntax of every JS file + every named import really exists (about 1s)
npm run cannon    # serves a field gun end to end on a fake clock: swab, load, ram, fire through a barricade, float, push
npm run sim       # 3 full matches on a fake clock with the real server, bots and junk-sending fake clients,
                  # then 6 game-minutes of a Corrupted-mode stand (--siege-minutes to change it)
npm run sim -- --seed 123 --matches 5 --humans 6 --progress    # reproduce / dig into a failure
npm run stuck     # how often bots get stuck, and where: 4 seeds of 15v15 battle in parallel (about 4s)
npm run stuck -- --seeds 8 --minutes 5 --saloon --max 3     # longer, include the saloon, fail over 3%
```

The simulator runs the server's `Room` headless: a 5-minute match takes about a second. It fails on any
server exception, NaN in a broadcast, a match that never ends or has no kills, or a frozen tick (its
watchdog kills a hung run after 5s and prints the seed to rerun). Use a real browser only to check
visuals: software WebGL in headless Chromium manages about one frame a second.

## How a game flows

1. **Main menu → PLAY NOW** joins right away. Matchmaking puts you in the room with the most real players that still has space. Teams are 15v15 and bots fill the empty slots. When a person joins, a bot on that team leaves to make room.
2. **Intermission (30s) — The Crossroads Saloon.** Sit on chairs and stools, play the piano (keys 1–0, -, =; everyone hears it), pick up mugs and bottles and throw them (bottles shatter, and a direct hit gives a *bonk*), or dance with G. **Vote for the next battlefield** on the panel at the left: **[** for Gettysburg, **]** for Fredericksburg, **\\** for Hampton Roads, **'** for Fort Sumter, **;** for the March, **,** for the Convoy (or Esc to free the mouse and click). You can change your vote until the battle starts. The most votes wins; a tie is a coin toss, and with no votes at all the battle is fought at Gettysburg. Bots don't vote.
3. **Match (5 minutes).** Everyone spawns at the train station, on their own team's platform. A train leaves every 30 seconds. Board it, ride through the tunnel, and it drops you at your depot on the far edge of the battlefield the vote chose (Union at the south end, Confederacy at the north). Most kills wins. Fallen soldiers respawn at their station after 6 seconds.
4. The results screen shows in the saloon, and the cycle repeats. Spend the nickels you earned at the gunsmith while you wait.

### Fredericksburg: the town map

The second battlefield, won by the saloon's vote: **Fredericksburg, Virginia, December 1862**, a town at war under a low grey sky, smoke rising from its shelled houses. There are no open fields. Houses stand wall to wall, and the only ways through are the **tight alleys** between them. The trains run just as they do at Gettysburg, to the same depots at either end of the town (Union south, Confederacy north), with the stables beside each platform.

- **The long alleys** run north and south, toward the enemy: five in the southern half of the town and five in the northern half. The two sets don't line up. They meet, staggered, at **Caroline Street** across the middle of the town, so no alley runs straight from one end to the other.
- **The guns.** Each side has a field gun at the mouth of each of its five long alleys, in a battery of sandbags and gabions in the depot yard, laid up the alley toward the enemy. Round shot goes through everything, so a gun can sweep its whole alley and the houses along it. Canister (85 m) turns an alley into a killing ground. To take a battery, come at it through the houses, the lanes and the cross alleys, not straight up its alley.
- **Cross alleys and lanes.** Short cross alleys join the long ones, staggered from block to block so none runs across the whole town. Narrow lanes (about 2.5 m) cut through some of the wider blocks.
- **The houses.** Most of them can be entered: doors open onto the alleys, and many have a door through into the next house, so you can move through a block indoors. **Brick** houses don't catch from real fire (red-hot shot, burning canister), though Ghost Fire burns them. **Clapboard and plaster** houses burn, and fire spreads from house to house. Cannon shot breaks any of them apart a wall panel and a roof bay at a time, as it does the farmhouse at Gettysburg. Some houses are already **shelled ruins**: broken walls, rubble you can climb, charred beams, smoke.
- **Fortifications.** The town has been fought over for days. Barricades stand half across the long alleys, from alternate walls, so there is always a way past: **reinforced** sandbag walls with earth banked behind them (three balls to break, they don't burn), furniture heaps, plank walls and gabions. **Stakes** (palisades and chevaux-de-frise) and more barricades line both kerbs of Caroline Street, the front line, and stand half across the cross alleys. They are all part of the field's cover: they can be shot down and burned, and come back for the next battle. Engineers can build their own works anywhere in the streets as usual.
- **Landmarks.** St. George's church, with its steeple and churchyard, stands on Caroline Street in the southern half; the Market House, with its cupola, faces it in the northern half. Barrels, crates and woodpiles stand against the alley walls. Each depot yard holds a camp of tents, freight sheds and stacked stores.

### Hampton Roads: the Naval map

The third battlefield: **Hampton Roads, Virginia, March 1862**, a raw grey morning on open water. The **USS Monitor** and the **CSS Virginia** lie moored broadside to broadside in the middle of the roads, so close that **planks** have been thrown across between them. The wreck of the Cumberland shows her masts above the water, and the Congress burns far off.

- **No trains.** For this battle everyone spawns at the **port** (the Union Navy Yard or the Gosport Navy Yard), laid out like the station, and a **steamship** leaves every 30 seconds, just as the train does. It sails out of its boathouse and brings you to your side's **quay** (Union south, Confederacy north). A long **pier** runs from each quay out to its own ironclad.
- **The ironclads.** Each is 60 m long with **two decks**. The **gun deck** (top) has **three guns** at their ports facing the enemy ship, and two **boarding doors** between them with a plank across to the enemy's. The **lower deck** has the engine, the magazine, bunks and mess tables, and three **open doors** on the far side onto little docks where the dinghies lie (the pier joins the middle one). Two ladders at the ends of each ship join the decks.
- **Iron and wood.** The ships' **iron** (hull, sides, ports, roof, the lower deck's floor) can't be harmed: cannon shot stops dead on it and rings off into the sea, fire can't catch it, and no spell touches it. Everything **wooden** inside (bulkheads, splinter screens, the magazine, bunks, tables, crates) and the **planks** between the ships burns and breaks like any cover. Shoot the planks away and the only way across is the water.
- **Dinghies.** Rowing boats lie at the quays and at the ships' docks. **E** beside one (from a dock, deck or quay) sits you down in her; the first in takes the **oars**: **W** pulls, **S** backs water, **A/D** turn her. The others ride along and can still shoot. **E** gets you out onto whatever dock or deck is beside you, or over the side into the water. Any side's soldiers can take any dinghy, so a sneaky crew can row round to the enemy's docks and come aboard through the lower deck's doors.
- **The water.** Getting even a little wet makes you **soggy** for 25 seconds after you are out: your powder won't take, so you can't reload, cast Ignis, pack a fusil, or load a charge or grapeshot into a gun. In deep water you **swim** (slowly, and you can't climb out by yourself). After **5 seconds** swimming you begin to **drown** (18 blood a second). A comrade in a dinghy or on a dock, deck or quay can **haul you out** (E on you within 3 m); from a dinghy he hauls you into her if there is a seat free. Bots haul out drowning comrades beside them.
- **Works afloat.** Engineers build on whatever they stand on: either deck of either ship, the piers, the docks, the quays, even the planks between the ships (a barricade laid along one). A work can't hang out over the water, straddle a ladder hatch or block the steamer's berth. A barricade across a pier, a ladder's foot or a boarding door shuts that way until it is hacked or shot down. Bot engineers only strew caltrops here, so they don't wall their own side in.

**The ship's guns.** They are served like the field guns (swab, load, ram, fire), but from a **rack** of four beside each gun instead of a pile of balls and a crate:

| Round | What it does |
| --- | --- |
| **Empty charge** | A canvas bag of powder and no ball. Chain and bar shot have no powder of their own, so the charge goes down the bore first. Rammed home alone it fires a **blank**: no ball, but the muzzle blast still maims anyone within 5 m in front (up to 30). |
| **Chain shot** | Two balls chained together, whirling end over end. Load a charge, then the chain shot, then ram. It cuts a **wide swath** (1.7 m either side of its line): 95 to every enemy in it, and every piece of timber it passes through takes two round shots' worth. It flies a little wild and drops quickly. |
| **Bar shot** | Two half-balls on an iron bar: a narrower swath (1 m) but heavier, 115 to every enemy in it, and **three** round shots' worth to timber (planks, bulkheads). Needs a charge under it. |
| **Grapeshot** | Nine heavy balls in a canvas stand, with **its own charge**. It bursts at the muzzle like canister but in a tighter cone that reaches much further (150 m): 38 a ball. It can't go down on a charge already in the bore. |

**Q** with an empty charge or grapeshot in your arms tears it open and pours its powder into your flask (30 from a charge, 14 from grapeshot). Chain and bar shot have **no powder** to extract. The guns are lashed to the deck, so Float + Ignis can't lift them. Round shot skips across the water before it sinks; chain and bar shot plunge straight in.

### Fort Sumter: the Fort map

The fourth battlefield: **Fort Sumter, Charleston harbour, April 1861**, at first light. The Union holds the fort; the Confederacy must take it.

- **Getting there.** The two sides come differently. The **Union** boards at the train station as usual, but what comes in to the platform is a **train of flying golems**: two coaches drawn by four great winged stone golems, each with a cuirassier in the saddle at the reins. They fly out of a bank of cloud, along the top of the fort's **gorge wall** (the long rear wall), and set the coaches down on its rampart; step out onto the rampart, or drop straight off its inner edge into the parade. The **Confederacy** goes from the port, as for Hampton Roads: a **steamer** brings them to the **landing stage** off the beach, behind their gunboat.
- **The fort.** A six-sided brick fort on a low island. Every wall has **two tiers of vaulted casemates** opening onto the parade by arcades (gun casemates with their 32-pounders at the embrasures, stores and hammocks; in the gorge, the officers' quarters and the men's barracks), and on top the **terreplein**, where the Union's **ten barbette guns** stand behind the parapet. **Six stone stair towers** climb from the parade to the second tier and on up to the terreplein. In the parade: the flagstaff and its great flag, a mortar battery, the hot-shot furnace, the magazine, shot in pyramids, the garrison's tents, stacked arms, a cookfire, the post hospital, a cistern, sandbagged traverses behind the gates, and the Union's stables.
- **Nothing in the fort breaks but its gates.** The masonry stops cannon shot dead (as the ironclads' iron does), fire can't catch it and no spell harms it, and nothing inside is cover that breaks. The **three wooden gates** in the sea face, the one the Confederates attack from, can: each takes **three round shots** (bar shot smashes timber three times as hard), or burns, from Ghost Fire, red-hot shot or burning canister. A gate that is down stays down until the next battle.
- **The beach.** Before the sea face, a broad beach running down into the shallows (wading soaks your powder, as on the Naval map, and in deep water you swim and drown the same way). On it: the Confederates' gabions, sandbags and log works, a two-gun field battery dug in, their stables, wrecked boats, and the Union's chevaux-de-frise and palisades before the gates. Two piers join the beach to the landing stage.
- **The gunboat.** The **C.S.S. Palmetto**, a wooden steam gunboat, lies moored off the beach with **five guns** run out at the gates, served from racks like the ironclads' (charge, chain, bar, grape). Gangways climb to her deck from the landing stage. Her hull holds, but her bulwarks, masts, deckhouse, boat and stores all burn and break.
- **The guns.** The barbette guns are served like field guns (swab, ball or canister, ram, fire) but stand fixed on the rampart: they can't be floated, and their carriages **depress far further** (about 26° down), so they can sweep the beach and the gunboat. The ground right under the walls is beyond them.
- **Bots.** Union bots hold the rampart, the guns and the parade behind the gates. Confederate bots hold the beach, the landing and the gunboat, and pour into the fort through any gate that is down.

### The March: the river map

The fifth battlefield: **Sherman's March to the Sea, Georgia, November 1864**, an autumn afternoon brown with the smoke of the burning country. A shallow river winds east and west across the middle of the field, with a fortification on either bank. Both fortifications are **tinder**.

- **Getting there.** The **Confederacy** comes by train, as usual, to a railhead just behind its camp. The **Union** boards at the station too, but what comes in is the **golem train**. On this map the golems don't fly: they walk the coaches in along the road behind the Union camp, out of the smoke of the burning country, with their wings folded.
- **The Confederate barricade.** A great sloped heap, the whole width of the field, of every kind of wood the Confederates could lay hands on: doors, shutters, table tops, bed frames, chairs, barrels, crates, wagon wheels, fence rails, cotton bales. Sharpened stakes are driven into its face and point at the river, with a row of short stakes in the ground before it. Its back stands about 1.55 m high, with a **fire step** of planks behind it to shoot over from. Its face slopes down toward the river in two steps, so a man can scramble up it if he jumps. **Two guns** stand in embrasures in it, each behind a low sill of gabions.
- **The Union laager.** The supply train's carts and wagons are drawn up broadside along the south bank, wheel to wheel. The gaps under and between them are stuffed with crates, sacks, barrels and cotton, and crates are piled higher at the end of each wagon. It is 1.35 m high: stand behind it to shoot over, crouch to hide. The Union has **one gun** still on its carriage, laid through an embrasure over a sill of sacks; the rest of the battery lies knocked off its carriage in the dirt behind.
- **Fire.** Every piece of both works catches from *any* flame: an Ignis packet, a tar bottle, a fire grenade or infernal, red-hot shot, burning canister, Ghost Fire. Fire runs along a work quickly, from piece to piece, with no limit on how far it goes. Each piece burns for about half a minute, then it is gone till the next battle.
- **Buckets.** Each camp keeps **fire buckets** by its water barrels (ten a side), and they start the battle full. **E** picks one up (your hands are full: no fighting while you carry it) and **E** puts it down. **Click** throws its water where you look, up to 6 m. It puts out everything burning within 2.4 m of where it lands: a piece of the works, an engineer's work, a gun's carriage, a soldier on fire. An empty bucket fills when you **wade into the river** with it. A bucket carried off the field goes back to its camp.
- **The river.** You can wade it anywhere: it comes up to about your knees and nobody drowns in it. Getting into it makes you **soggy** for 25 seconds after you are out (no reloading, no Ignis, no charges), as on the Naval map. Wading in also **puts out the flames** on a burning soldier.
- **Bridges.** There are three **bridge sites**, each with an earth abutment on both banks, piles in the bed between and lumber laid ready. A bridge goes across in **five spans**. An engineer with the hammer out, standing within reach of an unbuilt span (on the bank, on the last span built, or in the water), holds the click to hammer it into place: six blows a span (the fife and Stand Firm speed it up, as for any work). Either side's engineers can build them, and anyone can cross. A span is cover like any other: one round shot smashes it, and it burns. Every battle starts with no span built. Each bridge's road runs through a gap in both works.
- **Bots.** They hold their own works (the fire step, behind the wagons, the guns), go down to their own bank to fight across the river, and now and then wade over to carry the fight to the enemy's bank. Bot engineers throw the bridges across when the enemy isn't close. Bots don't carry buckets.

### The Convoy: the train map

The sixth battlefield: **two great armoured trains racing side by side** across open country, the Union's and the Confederacy's, a few metres apart. Each engine has a **magic engineer** standing on its front, staff raised, conjuring the track out of the air ahead of it: a stream of light runs from his staff to a turning ring of runes, where the sleepers drop glowing into place and the rails grow out to meet them. Now and then the line curves and the whole country swings slowly round the trains.

- **Getting there.** Board at the station as usual. Your train comes up from behind the convoy, faster than it runs, and keeps pace alongside your own train's **caboose**. Step across through the caboose's two side doors. Then it slows and falls away behind.
- **The trains.** From the back: the caboose (bunks, the conductor's desk, a stove, a lookout cupola on the roof), **six cars drawn at random for every battle**, the tender with its wood stacked on top, and the engine (walk the running boards beside the boiler, or along the top of it from the cab roof).
- **The cars.** **Passenger cars** come up most often: benches either side of the aisle, lamps, luggage racks and open windows to shoot from. A **cannon car** is a flatcar with a field gun lashed on a wooden platform, laid across at the enemy's train and served like any field gun (swab, round shot or canister, ram, fire). It can't be floated off. A **golem car** is a stock car with golems penned in it, wandering about the straw; they shove you out of their way, and balls fly between its slats. A **supply car** has bandages laid out on its tables, and a **powder car** has powder horns. Walk over one to take it: bandages close every wound and give back 35 blood, and a horn gives 45 powder. A new one is laid out 30 seconds later. Each train has at least one cannon car and at least two passenger cars. Nothing on the trains burns or breaks.
- **The gaps.** The cars are coupled link-and-pin, with a gap of about 2 m between one car's end platform and the next. Walk into it and you fall; **jump it**. A jump from one platform to the next, or from roof to roof, clears it easily.
- **The roofs.** Every enclosed car has a steep **ladder** on each end platform, up through a hatch in the roof. Walk into it and you go straight up. The roofs overhang the platforms, so you can run the length of a train along the top, jumping from roof to roof. You can also jump the gap across to the enemy's train.
- **Under the wheels.** Off the cars is the track, and the track is death. Fall between the cars, off a roof, out of a window or off the end of the train and you are **under the wheels**. If an enemy hurt you last, he gets the kill. Nothing is left of you to Revive.
- **Bots** keep to their own train. They walk down the middle of the cars (round a cannon car's gun), jump the gaps, serve the cannon cars' guns, and shoot across through the windows.

### Corrupted mode (the Fallen update)

On the main menu, **☠ THE FALLEN · HOLD THE COURTHOUSE** takes you to Appomattox Court House at dusk. You and your fellow Union soldiers (up to 8 real ones; bots make the garrison up to 4) hold the courthouse against waves of **the corrupted**: soldiers taken over by dark magic, who can only shuffle at you with their arms out and claw. They rise out of a violet fissure torn in the field in front of the courthouse, out of the cemetery's graves from wave 3, out of the woods on the flanks from wave 5, and from behind the courthouse from wave 8.

- **Waves.** The first comes 20 seconds after you arrive; each one sends more of them (wave 1: 10, wave 10: 73), with more blood, a quicker shuffle and harder claws. No more than 26 are on the field at once. Between waves you get **18 seconds to breathe**.
- **Falling.** There is no respawning in the middle of a wave: the fallen rise again when it is beaten (a Warlock's Revive still works). If every defender is down at once, **the courthouse falls**, and after the results a new stand begins from wave 1.
- **Drops.** Now and then one of them drops **bandages** (they close every wound and give back 35 blood) or a **powder horn** (+45 powder). Walk over it to take it. They glow green and amber, and lie for 40 seconds.
- **Changing class.** The recruiting officer sits in the **clerk's office** (ground floor, east side of the hall). Talk to him (E) between waves; during a wave he won't. The loadout page works between waves too.
- **Nickels.** 1¢ for each of the corrupted you put down (+1 for a headshot), 3¢ for every wave beaten (paid when it is beaten), and 25¢ for beating all ten.
- **Beat 10 waves** in one stand and the **Juggernaut** is yours (saved in your purse, like your wins).

The courthouse: a two-storey brick courthouse with a columned portico and a balcony over it, a cupola and bell on the roof. Downstairs, the hall (chequered floor, the stairs, the garrison's stores) and the courtroom: the judge's bench on its dais under the flags, the clerk's desk, the witness stand, the jury box, the counsel tables, the bar and the gallery's pews, a hearth and two chandeliers. Upstairs, the judge's chambers, the jury room, wounded on cots in the hall, and the door out onto the balcony. The windows are thrown open to shoot from; the corrupted come in by the front and back doors. Around it: the white-fenced yard with its oaks, flagpole, well and two old guns, the village (Clover Hill Tavern, the jail, the store, houses), the Union camp behind, the stage road, and across it the dead field, its broken worm fence, burned wagons, craters, scarecrow, the torn-open cemetery and the fissure ringed with black spires.

### The Juggernaut

| Piece | Slot | Damage | Notes |
| --- | --- | --- | --- |
| **Poleaxe** | 1 | 62 (×1.5 to the head) | A very long reach (4.4 m) and a terrible blow, but a very slow swing (2.2 s). |
| **Knight's Sword** | 2 | 26 (×1.6 to the head) | A good reach (3 m), hard cuts, a steady pace (0.8 s). |
| **Mace** (35¢) | 2 | 20 (×1.6 to the head) | Bought from the gunsmith, in place of the sword. Shorter (2.4 m) and lighter, at much the same pace (0.78 s), but **armour does little against it**: plate and siege armour let **85%** of the blow through, and **four blows shatter** a man's armour (sparks, iron plates flying, a clang): it turns nothing more until he falls. |
| **Magicpiercer** (70¢) | 1 | 6 a round (×1.5 to the head) | A magical Gatling gun, bought from the gunsmith in place of the poleaxe. **Q** sets it up (**5 s**: the tripod unfolds, the barrel cluster drops onto its seat, the hopper hooks on; Q again stops and packs it away from where it got to). Set up, **hold the click**: the barrels wind up for **2.7 s**, whining higher and higher, its runes glowing brighter, then it fires **18 rounds a second** for as long as you hold. **300 rounds a life**, and no reload. You **can't move** while it is set up; packing it up takes **3.5 s**. |
| **Crossbow** (40¢) | 1 | 6 a bolt (×1.5 to the head), and it bleeds | Bought from the gunsmith, in place of the poleaxe. **Three bolts**, then a 5-second reload. Each bolt **flies** (95 m/s, dropping a little), not in an instant. A bolt that strikes **stays in the wound** (you see it sticking out of him) until a **Warlock heals him** (Quick Mend, Mend's bandages, or standing in his Garden): every bolt in a man takes **15%** off his mana and **25%** off how fast it comes back (up to 6 bolts). The shield turns it like a ball. |
| **Kite Shield** | 4 (Other) | 8, and a stagger | Held up (4), it turns **every ball from the front** (buckshot and canister too). Click to bash whoever is before you: a little harm, and he staggers for 0.7 s. |

His **plate** turns everything but fire: balls, blades, blasts and claws do only **35%**. But **fire gets under it**: burning does 60% more, a little fire becomes a blaze (down and burning until a comrade stamps it out), and tar, red-hot shot and burning canister hit him full. He carries **no spellbook** and works no magic, and **the enemy's spells can't touch him** either: Ignis packets, lightning, blood daggers, fire grenades, flame traps and Time Stop all break harmlessly on him. His plate slows him a little (90% pace). Bots never take this class.

### Duels

In the saloon during the intermission, walk up to another player and press **E** to challenge them to a duel. They get a banner: **Y** accepts, **N** declines (or they can walk up to you and press E). Challenge more people to grow the party, up to **6** in all. Anyone in the party can challenge more players. The first player to challenge becomes the head of the party, and the party panel on the right shows who is in it. When there are at least two of you, the head clicks **START DUEL** (Esc frees the mouse to click it).

A duel is the normal game in a private room with **no bots**: a short countdown in the saloon, then one 5-minute battle. Sides alternate in the order people joined, with the head of the party on the Union side. The duel ends early if one side has nobody left. The results show for 15 seconds, then everyone goes back to the public war. Getting into a duel and back out reloads the page and rejoins on its own; click once to take the mouse back. Your nickels, kit and wins carry over, and a duel win counts toward the Cuirassier.

## Combat

Everyone has **100 blood** (the blood drop at the bottom right). Weapons only work on the battlefield during a match, and there is no friendly fire.

| Weapon | Damage | Bleed | Notes |
| --- | --- | --- | --- |
| **1 · Musket** | 25 | 5 over 5 s | Hitscan, long range. One shot, then an 8-second reload (lower the piece, bite the cartridge, pour, seat the ball, draw and flip the rammer, ram twice, return it, half-cock, cap, full-cock). Right-click aims down the sights, which is far more accurate than firing from the hip. Moving while reloading is slow. |
| **2 · Sabre** | 12 (24 to the head) | 3 over 3 s | Drag the mouse just before clicking to choose the cut: left or right for horizontal cuts, down for an overhead, up for a rising cut. With no drag, cuts alternate left and right. Overheads come down through the head first. |

### Magic: the spellbook

Every class carries a **spellbook** in slot 3. A blue crystal is set into its open left page. It glows neon blue at full mana and turns greyer as you spend it. Mana (100) refills slowly, 2.5 a second, and fills up again when you respawn. Some kit changes that: a repeating rifle or repeating blunderbuss carried halves it (50), the Warlock's surgical knife raises it (140, and quicker), and a French horn nearby quickens it.

**Casting:** hold **right-click** and flick the mouse to inscribe a spell on the right-hand page. The view holds still while you draw. You can inscribe up to three spells, then **left-click** to cast them all at once. **R** erases the page.

**Bots cast too**, the way a soldier would: they open the book, inscribe glyph by glyph, cast, and put it away. A Tempo (or hotshot, or hollow points) when the gun is empty in a fight; a Floating Reload when the enemy is too close to stand and load, then the blade; **Anger** on closing to cut; a **Float leap** to cross open ground far from the fighting; a fireball or lightning when there's no ball to send; a fire grenade into a knot of the enemy; Hide to slip away badly hurt; Ghost Fire on the enemy's works. Each bot has its own knack for magic, waits a good few seconds between spells and doesn't repeat one soon, so nobody spams.

| Flick | Spell | Glyph |
| --- | --- | --- |
| Up | **Ignis** | The alchemist's fire triangle with a flame curling up inside |
| Down | **Float** | An orb on two swept-up wings |
| Right | **Tempo** | An hourglass inside a ring |
| Left | **Stick** | A spiral pinned through by a nail |

**Known casts**

| Incantation | Mana | Effect |
| --- | --- | --- |
| Ignis | 20 (+6 powder) | The soldier takes a packet of gunpowder from their cartridge box and sparks from the crystal set it alight. Click again to throw it. It flies in an arc that lands where your crosshair points, for 9 damage (×1.5 to the head) with **no bleed**, because the flame cauterizes the wound. A direct hit also sets **a little fire** on the target. The packet burns out if you hold it for more than 12 seconds, and it goes out if you put the book away. |
| Tempo | 25 | Your next reload, of any gun, takes just **2 seconds**. The hands whirl through the drill in a blur, leaving golden trails and after-images. |
| Tempo + Ignis | 30 | Your next reload loads **hotshot**: those rounds hit 35% harder and cause **no bleeding**, but set **a little fire** on whoever they hit. They glow at the muzzle and fire an orange streak. |
| Ignis + Stick | 35 | Kneel and press your palms to the earth to lay a **flame trap** just ahead of you (stand on the ground to cast it). The ground glows a faint orange for 40 seconds. Enemies who brush it catch a little fire; anyone who stands in it for about a second **goes up in flames**. Two traps per soldier at once. |
| Stick | 20 | Your hands are coated in green residue for **12 seconds**. Walk into a wall to grab it, then push forward to climb, back to climb down, sideways to shimmy; climb past the top to haul yourself over. Grab the side of a train to ride on the outside, one hand on the car and the other at your side, facing forward. You can still shoot, slash and cast while hanging on. Space pushes off. |
| Float | 30 | The ground under you glows bright blue and a blue arc shows where you would land (up to 30 m away, on the circle at its end). Aim it with the crosshair and click to **leap** there. Fades after 12 seconds. |
| Tempo + Float | 15 | **Floating Reload.** Your next reload leaves your hands: the gun floats over your left shoulder in a blue glow while a ghostly rammer loads it at its normal pace. You keep fighting with the sabre or the book, at full speed, and nothing interrupts it. If the gun is empty when you cast, it starts at once; otherwise it waits for your next reload (reloading with the gun in hand draws the sabre). Combines with Tempo, Hotshot, Ricochet and Stall Shot. |
| Tempo + Stick | 25 | **Ricochet.** Your next reload loads ricochet rounds. They skip off the ground (and floors and rooftops, not walls) up to **3 times**, keeping 85% of their damage at each bounce. They fly as a pale green streak with sparks and a whine at every bounce. |
| Tempo + Stick + Float | 35 | **Stall Shot.** Your next reload loads stall rounds. A stall round stops dead in the air just past the muzzle and hangs there, glowing, for up to 30 seconds. Press **E** to send every stall round you have in the air at whatever is under your crosshair now. Stamping out a burning comrade still takes priority on E. |
| Ignis + Float | 35 | **Levitate Cannon.** Cast it near a field gun (within 9 m; the one under your crosshair if you look at it) and the gun rises just off the ground on a **red cloud** for **30 seconds**, the cloud thinning as the time runs out. While it floats it can still be swabbed, loaded, rammed and fired, its carriage turns freely with the gunner's aim, and anyone who walks into it **pushes it along** (it glides a little after, and stops against walls). You can also **drag it with the mouse**: with the crosshair on it (within 6 m; the crosshair turns into a red ring), click and hold, and a red thread pulls the gun along to a point in front of you, as far off as it was when you grabbed it, wherever you look. Let go and it glides on. One soldier holds it at a time. Firing kicks a floating gun back. |
| Ignis + Stick + Float | 40 (+10 powder) | **Fire Grenade.** An iron shell bound in a glowing band, in your right hand. **Click** to cook it: the fuse burns for **3.5 seconds**. **Click again** to throw it in a lob; it bounces and rolls, then bursts for up to 55 damage (fading to nothing at 5.5 m, and a wall shields you) with **no bleed**, and sets **a little fire** on anyone it catches. Hold it too long and it goes off in your hand for **60 damage to you**. Putting the book away or catching fire while it's cooking drops it at your feet. An uncooked grenade fades after 20 seconds. |
| Float + Stick | 30 | **Lightning.** Your hand glows blue, electricity crackling off it. **Click** to loose the bolt at whatever is under your crosshair (70 m): 10 damage (×1.5 to the head), no bleed, and it **steals up to 20 powder** from the enemy's flask into yours. The charge fizzles after 15 seconds. |
| Ignis + Tempo + Stick | 40 | **Anger.** Your blade is set alight, your eyes burn red and red creeps in at the edges of your screen. For **18 seconds** your sabre (or axe) hits **1.5× as hard** and its wounds **bleed twice as much**, you swing **1.5× as fast**, and you take **30% less damage**. |

**Mend (the Warlock's master grimoire only).** The Warlock inscribes a fifth glyph, Mend, by pressing **Q** with the book out:

| Incantation | Mana | Effect |
| --- | --- | --- |
| Mend | 25 | **Bandages** wrapped in green light. Walk up to a comrade (within 3 m), look at him and click to offer them; he presses **E** to accept. Then you both stand still while you bandage him: his bleeding stops and he heals **10 blood a second**, until he is full or either of you jumps. The bandages fade after 30 s if unused. |
| Mend + Ignis | 25 | The same, with **red gunpowder**: it fills his powder flask at **20 a second** instead of healing, until it is full or either of you jumps. |
| Mend + Tempo | 30 | **Quick Mend.** A frenzied blur of hands (with after-images) and the comrade under your crosshair, up to 8 m away, gets **33 blood** at once. He doesn't have to stop. |
| Mend + Float | 65 | **Wings** for **12 seconds**: fly with WASD, **Space** to climb, **C** to dive. When they fade you fall. |
| Mend + Stick | 30 | A **tonic**. Offer it to a comrade like the bandages; once he accepts, it's his to drink whenever he likes with **F**: **+20 blood** and **30% less damage for 30 seconds**, shown by a draining ring around the tonic at the bottom left. |
| Mend + Ignis + Stick | 35 | A bottle of **whiskey**, offered like the tonic and drunk with **F** (the tonic goes first if he has both). For **12 seconds** he is **Numb**: he takes no harm at all (blows, bleeding and fire are stored up) and runs **30% faster**. When Numb wears off, **80%** of everything stored lands at once, and it can kill. |
| Mend + Ignis + Tempo | 40 | A pack of blue **premium powder**, offered like the bandages: **+40** powder, heaped in blue on top of the black in his flask (it holds up to 100 of it). Premium is poured first, and a reload paid at least half in it is **premium**: it loads in **60%** of the time, hits **25% harder**, and loses **no accuracy with range**. |
| Mend + Float + Stick | 45 | **Gift of Flight.** Offer it to a comrade; when he accepts, he has **wings for 12 seconds** (as Mend + Float). |
| Mend + Stick + Tempo | 45 | **Garden.** Palms to the earth (stand on the ground): the ground glows green and sprouts flowers and vines **6.5 m** around. Comrades standing in it heal **3 blood a second**, for **12 seconds**. |
| Mend + Ignis + Float | 35 | **Blood Dagger.** A red dagger of magic flies straight where you look (55 m/s, 60 m). It strikes for **15** (no bleed) and **drains** the victim: you gain the blood it took and up to **25 of his mana**. |
| Mend + Float + Tempo | 60 | **Revive.** Raise a fallen comrade's **body** within 6 m (the one you look at, or the nearest): he is back on his feet where he fell with **50 blood**. It works while he is still dead, and also after he has respawned, as long as he isn't back on the field yet (at the station or on the train). |

(The Warlock pays 80% of every cast's listed mana.) Bot Warlocks are the regiment's doctors: they go looking for hurt comrades and Quick Mend them (a Garden when several are hurt together, bandages when mana is short and things are quiet), run to Revive bodies, and with nobody to mend they carry gifts round (red powder for an empty flask, premium powder, a tonic, whiskey for a blade, wings for a player). Bots accept what they're offered, a bot drinks its tonic once it's hurt and its whiskey when it's badly hurt. Anger and a tonic stack.

**Bodies.** A soldier killed on the battlefield leaves his body where he fell for **20 seconds** (it sinks into the earth at the end). Respawning still takes 6 seconds; the body stays behind, and a Warlock's Revive can raise it.

**Hide (the pocket knife only).** Carrying the pocket knife (any class that can carry it, the Warlock included), your book learns a sixth glyph, **Hide**: press **Q** with the book out (or **H**). A Warlock or officer with a knife has two extra glyphs: **Q** for Mend (or Charge) and **E** for Hide. (The four mouse flicks are only ever Ignis, Float, Tempo and Stick.) Hide is heavy: it fills **two** of the page's three places, so it goes with one other glyph at most.

| Incantation | Mana | Effect |
| --- | --- | --- |
| Hide | 30 | You **vanish** for up to **12 seconds**: the enemy (and his bots) can't see you, though a lucky shot can still find you. Firing a gun or cutting with a blade shows you at once. A violet edge on your screen shows it's working; comrades see a faint violet shimmer. |
| Hide + Mend | 20 | **Blood Magic** (Warlock). For **a minute**, a spell you lack the mana for takes the rest from your **blood**, one blood a mana (never your last 5). |
| Hide + Ignis | 40 | **Ghost Fire.** A cone of white ghostly flame (16 m). It harms nobody, but: enemy **cannons** in it burn for **30 seconds** and can't be served or fired; enemy **works** (barricades, stakes, caltrops) burn down, losing 13% of their strength a second for 10 seconds (sandbags don't burn); and **everything on the field** in it (houses, the barn, fences, palisades, chevaux-de-frise, stone walls, trees, boulders, earthworks, wagons, tents, crates, haystacks) burns for 5 seconds and is **gone till the next battle**, so you can walk and shoot through where it stood. The fire leaps to anything within 6 m, up to three times over. Only the earth itself, the depots, their tracks and the tunnels are spared. |
| Hide + Float | 35 | **Dark Cloud.** A churning cloud of black smoke (5 m across) gathers round you and creeps off the way you looked, slowly, for **30 seconds**. Anyone inside it can't be seen, and can barely see out. |
| Hide + Stick | 35 | **Duplicate.** For **30 seconds** your weapons are doubled, even through switching: a mirror copy rides in your left hand. A gun **fires two balls** per shot (one reload loads both), and a blade cuts **1.7× as hard**. |
| Hide + Tempo | 25 | **Hollow Points.** Your next reload loads hollow points: each round **bends onto an enemy** near your aim (within about 8°, 60 m, in sight), but hits **15% lighter**. Stacks with the other reload spells. |

The order you inscribe spells in doesn't matter (Tempo then Ignis and Ignis then Tempo are both Hotshot). Any other combination fizzles and costs no mana. The spells readied for a reload (Tempo, Hotshot, Floating Reload, Ricochet, Stall Shot) stack, so you can ready several before one reload: Tempo + Stick, then Tempo + Float, loads ricochet rounds with a floating reload.

### Black powder

The **powder flask** above your weapon slots holds 100 powder, shown as a real pile of black grains. Every reload pours some out, per round loaded: a revolver chamber takes 1, a musket 10, a carbine 8, the rifle 12, a navy pistol 9, a brass pistol 7, each double-pistol barrel 5, each horse-pistol barrel 8, a mousqueton 12, a fusil 6 (plus whatever you pack into it), and a blunderbuss a great fistful of 18. With too little left, a gun loads only the rounds you can pay for; with none, it can't load at all (draw the sabre). The flask is refilled when you respawn and whenever you're at your own station. (A seaman carrying prepackaged powder has cartridges instead of a flask: see *The Other slot*.) Ignis takes a 6-powder packet too. Bots run out as well, and charge with the sabre when they do.

### Fire

- **A little fire** (a hotshot round, an Ignis hit, a brush with a flame trap) has to be wiped off by hand: your hands slap out the flames for about 1.6 seconds, you take a couple of points of damage, and you **can't attack** until it's out.
- **Engulfed** (standing in a flame trap for about a second): you fall flat on your back and burn, losing 3.5 blood a second, and can't move, attack or reload. Only a comrade can save you: they walk up and press **E** to stamp out the flames, which takes about 2 seconds. Bots run over to stamp out burning teammates. If nobody does, you burn to death, and the kill goes to whoever set the fire.

### Classes

Talk to the **recruiting officer** behind the desk on your team's station platform (press E) to change class, then press the class's number to choose. You can't change class on the battlefield. Every class carries the sabre in slot 2 and the spellbook in slot 3; slot 1 depends on the class.

| Class | Gun | Damage | Notes |
| --- | --- | --- | --- |
| **Infantry** (default) | Musket | 25 | As described above. |
| **Seaman** | Blunderbuss | 9 pellets × 8 (×1.5 to the head) | Each pellet bleeds 1. Full damage within 6 m, fading to 15% by 32 m, 45 m range. One shot, then an 11-second reload. |
| **Officer** | Revolver | 8 (12 to the head) | Six shots, one every 0.3 s, then a 4-second reload. Bleeds 1. His book knows **Charge** (see below). |
| **Juggernaut** (unlocked by beating 10 waves of Corrupted mode) | none: a poleaxe (or the Magicpiercer) | 62 | See *The Juggernaut* above. |
| **Cuirassier** (unlocked by winning 5 battles) | none, or a carbine, fusil, pike or bridle you own | | A **heavy sabre** in slot 2 and a **saddle** in the Other slot (see *Golems* below). His steel **cuirass** halves blade damage and takes 15% off balls, but it leaves room for only **75 powder** (25 less). Wins are counted in your purse and shown on the recruiting officer's card. Bots never take this class. |
| **Artilleryman** | none: an ornate swab | | Sabre, spellbook, and his own brass-bound swab in slot 1, which cleans and rams a field gun **2.2× as fast** as the common swab. See *Field guns* below. Every side has a bot artilleryman or two: they serve the nearest free gun (swab, fetch round shot or canister, load, ram, lay it on the enemy and fire), leave the firing to a player at the trail, and fight with the sabre when the enemy is on top of them. |

### Golems (the cuirassier's mounts)

Each team's **stables** stand on the battlefield, beside its depot, just past the east end of the depot platform, so a cuirassier gets off the train, saddles up and rides straight into battle. Two stone golems stand in the stalls, and everyone can see them, but only a **saddle** (the cuirassier's) wakes one, and only at your own side's stables. With the saddle in hand (4), click inside the stables during a battle (or press E at a stall golem) and a **golem** rises out of the ground. It is shaped like a horse but made of rough stone, with crystals growing out of it at random. Every golem gets its own random crystal colour. You go straight up into the saddle. Without the saddle in your kit you can't ride a golem, not even your own.

- Mounted, you move at **11 m/s**, or **16 m/s** sprinting (a soldier on foot sprints at 8.5), and you sit high up. You can still shoot, slash and cast from the saddle.
- Riding drains **6 mana a second**. When your mana runs out you climb down. Press **E** to get down any time, and E beside your golem to climb back on. A golem left alone stands where you left it and never wanders.
- Galloping (over 6 m/s) through an enemy **tramples** them: 30 damage, no bleeding, once a second per soldier.
- **The bridle** (35¢, in slot 1 in place of a gun): up in the saddle, press **F** and the golem spreads **wings** of stone and crystal and takes to the air. WASD flies (15 m/s, **21 m/s** sprinting), **Space** climbs, **C** dives, up to 40 m over the ground. Flying drains **15 mana a second**. **F again** brings it down to land first (you can't get down with E in the air). If your mana runs out aloft, the golem glides down to land before you climb off.
- Golems can't be hurt; only the rider can. If the rider falls, the golem stays where he fell. Calling up a new golem crumbles the old one.
- Aboard a train the golem rides folded away. You stand like anyone else, it doesn't drain mana, and it comes back when you reach the far end. Golems all crumble when a battle ends.

### Field guns

Each side has five cannon behind its ridge, each with a swab hung on its carriage and an ammunition crate beside it. Every gun starts the battle **fouled**, and serving it takes four steps:

1. **Swab out the bore.** Take the gun's swab (E by the carriage; it goes in slot 5) and click at the muzzle: 4 seconds of scrubbing (an artilleryman's swab: under 2). Stay at the muzzle or the work stops.
2. **Load a round shot.** Take one from the crate (E; slot 6) and click at the muzzle of a clean gun.
3. **Ram it home** with the swab, at the muzzle: 3 seconds (an artilleryman's: about 1.4).
4. **Fire.** Stand at the trail behind the gun and press E to man it. The mouse lays the gun (the barrel turns 34° either way on its carriage and elevates from −5° to 24°), a red arc shows where the ball will come down, and a click fires. E, Space or a step away leaves the gun.

The ball flies at 72 m/s and drops with gravity. It **passes through everything but the earth**: walls, barricades, stakes, trains and soldiers. Every enemy it passes takes **120 damage** (no bleed), and every enemy work it passes through takes 450 (a barricade is smashed). It **wrecks the field** as it goes: a fence, a tree or a crate it passes through comes down at once; a stretch of stone wall, a well, a boulder or a tent takes two balls; a house, the barn, a palisade or an earthwork takes three. What comes down is gone till the next battle (see *A field that breaks* below). It skips off the ground twice, then rolls to a stop. Firing fouls the gun again. A fife speeds up the swabbing as it speeds up building. The swab and the ball can't leave the field: die or ride home and they go back to the gun.

Your inventory is the row of squares at the bottom middle of the screen: 1 to 3 are your class's kit, 4 is the Other slot (see below), and 5 and 6 appear when you pick up a swab or a round shot.

### The Other slot (4)

Every class has a fourth slot for one **item**, bought from the gunsmith (its *Other slot* row) and picked class by class on the loadout page (Esc → Loadout), where *Nothing* empties it. Press **4** to take the item up and **click** to use it. Uses marked *a life* come back each time you respawn. Worn items (siege armour, the advanced spell technique) can't be taken up: they work all the time.

| Item | Class | Price | Uses | What it does |
| --- | --- | --- | --- | --- |
| **Tar Bottle** | all | 15¢ | 3 a life | Click to throw (it arcs where you aim). It bursts on the first thing it hits, an enemy included: up to **14** damage within 3.2 m (a wall shields you), no bleed, and **a little fire** on every enemy it catches. |
| **Water Canteen** | all | 10¢ | 4 a life | Click to drink: your mana comes back **2.5×** as fast for 6 seconds. **Right click** throws the water over a burning comrade within 7 m (the one under the crosshair, or the nearest): he's put out at once, with no stamping. |
| **Bandages** | all | 12¢ | 2 a life | Click to bandage yourself: every bleeding wound closes at once, then you heal **25** over 3 seconds while your hands are busy wrapping (you can't attack meanwhile). |
| **Malt** | Officer | 20¢ | 1 a life | Drink it for a **12-second high**: you run 25% faster, swing and shoot 30% faster, reload 40% faster, and your mana comes back 2.5× as fast (toward the next Charge). Then the **crash**: for 10 seconds you move at 70% speed and your mana comes back at a third of its rate. |
| **Revolver Stock** | Officer | 25¢ | worn | A walnut shoulder stock. With the gun in hand press **Q** to clip it on (Q again takes it off). Clipped on: shots fly **2.5× truer** and lose far less accuracy with range, and hit **25% harder**; but reloads take **40% longer** and your mana comes back at **half** the rate. |
| **Magician Pistol** | Warlock | 30¢ | | A stage magician's single-shot pistol: 22 a shot (×1.5 to the head), a fair range (nothing like a musket's), and a quick 3-second reload. It rides in the Warlock's empty slot 1 (press 1 or 4). It takes **25 from his mana**. |
| **Ammo Box** | Artilleryman | standard issue | 5 + 5 + 5 a life | **5 round shot, 5 canister and 5 spherical case shot**, and a little fire pot. Take it up (4): **R** picks the round, **click** takes it into your arms to load at any clean gun, **Q** puts it in the fire pot first (2.5 s). **Red-hot shot** deals **260** to everyone it passes, 900 to works, and sets everything wooden near its path and where it lands on fire: cover, houses, crops, the enemy's works and gun carriages, which burn down (gone till the next battle), the fire leaping to cover close by. **Burning canister** is a short (16 m), savage cone of fire: light damage, but whoever it catches goes up in flames (engulfed), and the cover in it catches. **Case shot** flies like round shot and bursts in the air over the enemy (on its way down, about 3.5 m up, or as it passes over him): its balls rain down within 8 m. |
| **Portable Mortar** | Artilleryman | 40¢ | 1, with 8 shells | Take it up (4) and click to set it down in front of you. **E** beside it mans it (any comrade can): look where the shell should fall (a ring marks it, and the arc) and **click** to fire, one shell every 2.2 s, 8 to 90 m. The shell bursts where it lands for up to **75** (fading to nothing at 6.5 m; a wall shields you). E, Space or a step away leaves it. **Q** beside it packs it up again, with the shells left. |
| **Spyglass** | Officer | 25¢ | whenever it's ready | **Right click** to look through it (it zooms right in), **click** to mark the enemy you're looking at (220 m, in plain sight). For **12 seconds** your whole side sees him through walls as a red silhouette, and he takes **50% more damage** from everyone. Then 15 seconds to ready it again. |
| **Standard** | Musician | 30¢ | | Your side's colours on a staff (the stars and stripes, or the battle flag). While you hold it up, comrades within 14 m move **18% faster** and regain mana **60% faster** (not you). Every point of harm you take tears the flag and weakens the effect in step, until it's in rags; a new life brings a new flag. |
| **Prepackaged Powder** | Seaman | 25¢ | worn | **Six paper cartridges** in an oilskin pouch, **in place of the powder flask** (the HUD shows the cartridges instead). Each one **reloads the gun once**, whatever the gun, and reloads go **20% faster**. You **never go soggy** on the Naval map. Ignis and the fire grenade tear a cartridge open for their powder. Refilled when you respawn and at your station. |
| **Siege Armor** | Engineer | 35¢ | worn | Plate and a pot helmet. Balls (and shot, and canister) do **35% less**, blades **65% less**. But fire gets under it: **a little fire becomes a blaze** (you go down burning), and the iron **halves your mana**. |
| **Infernal** | Engineer | 30¢ | 1 a life | A landmine. Take it up (4) and **click to dig it in**: 3 seconds, standing still (moving or putting it away stops it). It lies in the ground until **an enemy steps on it**, then bursts for up to **110** (5.5 m, a wall shields you) and sets a little fire. Your side always sees it; the enemy only from within 5 m. Two of yours can lie in the field at once (a third takes up the oldest). Bots don't carry it. |
| **Advanced Spell Technique** | Warlock | 40¢ | worn | Gold light about the master grimoire. Mana comes back **35% faster**; bandaging or pouring for a comrade, and stamping out his flames, go **50% faster**; and all your healing (Mend's bandages, Quick Mend, your Garden, the bandages item) is **25% stronger**. But you hold only **75 blood**. |

Bots carry items too: some engineers wear siege armour, some Warlocks read the advanced technique, and some soldiers carry bandages, which they tie on once they're hurt and bleeding.

### The gunsmith and nickels

**Nickels (¢)** are the game's currency. You earn 2¢ for every kill (+1¢ if it was a headshot), 10¢ when your side wins a battle and 4¢ for a draw. Your purse is in the top-left corner.

Spend them with **Mr. Pettigrew, the gunsmith**, behind his counter in the saloon, under the balcony to the right of the bar. Press E to talk to him: the mouse is freed and his counter opens, with a tab for each class that has something for sale. Click a piece to look it over (its stats are drawn as bars, with a blue tick for what that class carries now), and click it again or press the button to buy or equip it. Keys work too: 1–9 pick, Enter buys or equips, ← → change class, E leaves. Each class carries the gun and the blade you last equipped for it. If that is your current class, you're holding it right away.

| Piece | Class | Price | Damage | Notes |
| --- | --- | --- | --- | --- |
| **Carbine** | Infantry | 10¢ | 18 (×1.2 to the head) | A cut-down musket. 5-second reload instead of 8. |
| **Horse Artillery Pistol** | Infantry | 20¢ | 20 per barrel (×1.25 to the head) | Two barrels over and under. The first shot is very accurate, the second throws wide. Reloads a barrel at a time, 4.5 s each. |
| **Sharpshooter Rifle** | Infantry | 25¢ | 45 (×2.4 to the head, so a headshot kills) | Very accurate, and aiming zooms in further. 12-second reload. |
| **Mousqueton** | Infantry | 30¢ | one ball of 17 + 6 buckshot × 4 | Buck and ball: the heavy ball goes where you aim, the buckshot spreads round it like a blunderbuss (fading by 30 m). 6.5-second reload. |
| **Doppel** | Infantry | 40¢ | 32 top (×2.1 to the head), 14 bottom (×1.2) | Two barrels, one over the other: a rifle on top (accurate, zooms in when aimed) and a carbine below. Fires the top barrel first, then the bottom. Reloads a barrel at a time, 6.5 s each. **E** pushes a **plug bayonet** into the bottom barrel: that barrel can't fire (only the top one loads), but **Q** then fixes the bayonet (see *Bayonets*). E again pulls it out. |
| **Fusil** | Infantry | 35¢ | 12, up to about 46 packed | A light charge and a 4.5-second reload. **Hold R** with it loaded to pour more powder in (up to 24 from the flask over 3 s); the load bar under the crosshair shows the charge. The more powder, the harder it hits (up to ×4), but past half a load a shot may **backfire** (10–40 damage to you, the round is lost), and **firing a full load bursts the gun** (the pouring stops at full, and the charge waits for the trigger): 55 to you and up to 50 to everyone within 5.5 m, comrades included. Explosions never bleed. |
| **Navy Pistol** | Seaman | 15¢ | 6 pellets × 6 (×1.5 to the head) | A pocket blunderbuss. Less shot and a shorter reach (full damage within 4 m, fading by 22 m), but a 4.5-second reload. |
| **Brass Pistol** | Officer | 12¢ | 5 pellets × 5 (×1.5 to the head) | A slightly weaker navy pistol for the officer. Full damage within 4 m, fading by 20 m; 4-second reload. |
| **Breech Revolver** | Officer | 40¢ | 8 a shot (×1.5 to the head) | Six shots. **Hold right click** to charge the chambers (one every 0.2 s, up to six), **let go** to fire them all at once in a wide fan. Its **first two reloads a life** swap the whole cylinder (1.1 s); after that it loads chamber by chamber (5.5 s, slower than the revolver). Every shot **heats** it (a fan far more; the gauge under the crosshair shows it, and it cools off a second after you stop): **overheat it** and it sets **a little fire** on you and can't be fired for **20 seconds**. Bots don't carry it. |
| **Steel Revolver** | Officer | 35¢ | 15 (×1.5 to the head) | A heavy six-gun: hits nearly twice as hard as the revolver, but a 7-second reload. A **pistol bayonet** is fixed under the barrel: click with an enemy within arm's reach (or with the cylinder empty) and you stab him instead (16, ×1.5 to the head). |
| **Spontoon** | Officer (slot 1) | 30¢ | 17 (×1.5 to the head) | An officer's half-pike, carried **in place of the revolver**. A long thrust (3 m, shorter than a pike), slow (1.15 s). Carrying it, **Charge costs 25 less mana**. |
| **Ornamental Knife** | Officer (slot 2) | 20¢ | 3.5 (×1.8 to the head) | The officer's pocket knife: just as feeble, and the same gift (the book learns **Hide**). And the **Charge** glyph fills only **two** of the page's places, so it can be cast with one more glyph (see *Charge* below). |
| **Hand Axe** | Infantry, Seaman, Musician (slot 2) | 20¢ | 16 (×1.8 to the head) | Takes the sabre's place. Shorter reach (1.85 m against 2.35 m), but it hits harder and swings faster. Bought once, equipped class by class. |
| **Pike** | Infantry, Cuirassier (slot 1) | 30¢ | 20 (×1.5 to the head) | Carried **in place of the musket**. A long thrust: 3.6 m of reach, a 1.05 s swing. **Charge**: sprint into a man with it and it kills him outright. |
| **Heavy Sabre** | Infantry (slot 2) | 25¢ | 15 (×2 to the head) | Longer (2.75 m) and a little harder than the sabre, but slower (0.85 s). The **side cuts** (left and right) hit for only 4 but **hamstring** the enemy: half speed for 2.5 s. **Charge** (sprinting): 50, and he bleeds 5 a second for 5 s. |
| **Boarding Axe** | Seaman (slot 2) | 30¢ | 11, or 26 with the spike (×1.6 / ×2 to the head) | **E** turns it about. The axe head is quick (0.5 s); the back spike is slow (1.3 s) but murderous. |
| **Boarding Pike** | Seaman (slot 2) | 25¢ | 14 (×1.6 to the head) | A long thrust (3.2 m), but slow (0.95 s). **Charge** (sprinting): 35, and he bleeds 5 a second for 5 s. |
| **Sword Bayonet** | Infantry (slot 2) | 20¢ | 10 (×2 to the head) | A short yataghan sword, a little weaker than the sabre (2.15 m reach, 0.6 s). With the **sharpshooter rifle** in hand, **Q** fixes it to the muzzle (see *Bayonets*); while it's fixed, slot 2 is empty. |
| **Pocket Knife** | Infantry, Seaman, Warlock, Musician (slot 2) | 10¢ | 3.5 (×1.8 to the head) | Very short (1.45 m), very quick (0.3 s), and barely wounds. With so little steel on him, a soldier carrying it masters his magic: his book learns the **Hide** glyph (see *Hide* above). |
| **Pickaxe** | Engineer (slot 1) | 20¢ | 11 (×1.8 to the head), +17 bleeding over 6 s | In place of the felling axe. Quicker (0.9 s against 1.45 s), but most of its harm is in the wound: 28 in all against the axe's 36. Hard on the enemy's works. |
| **Spade** | Engineer (slot 1) | 15¢ | 8 (×1.5 to the head) | In place of the felling axe. Quick but feeble. **E** at one of your side's finished barricades or stakes (not caltrops) banks earth against it: half again its strength, and it takes a third less damage. Once per work. |
| **Forgehammer** | Engineer (slot 1) | 45¢ | 34 (×1.6 to the head) | In place of the felling axe. A smith's great hammer: **very slow** (2.4 s a swing) and very heavy. **Hold the click to wind it up** (its runes glow white-hot), let go to swing: the longer you hold, the harder it lands, up to ×2.6 at 1.8 s, and a **fully wound blow to the head kills outright**. You walk at under half speed while winding up. **Hold right click to parry**: a blade that strikes you from the front does nothing, and **its wielder is stunned for 2 seconds**. You walk slowly and can't swing while parrying. |
| **Trowel** | Engineer (slot 2) | 20¢ | | In place of the hammer. It builds the same works, but **Q lays sandbags** instead of a barricade: 150 strength against the barricade's 320, but **balls and fire do nothing to them**. Only blades, blasts and cannon shot wear them down. |
| **Repeating Rifle** | Infantry | 45¢ | 24 (×1.4 to the head) | **Three shots**, half a second apart, then a 14-second reload that pours 12 powder a round (36 for a full load). Carrying it **halves your mana** (50). |
| **Prototype** | Infantry | 100¢ | 19 (×1.3 to the head) | The dearest thing in the shop: a magic-propelled rifle. **No powder** (so the wet can't spoil it), and it reloads in **0.6 s**. But every reload costs **30 mana**, spent as it begins: with too little, it won't load. |
| **Repeating Blunderbuss** | Seaman | 40¢ | 8 pellets × 6 per barrel (×1.5 to the head) | Two barrels side by side: **two blasts** 0.2 s apart, each lighter than the blunderbuss's, then a quick **4-second reload** that drinks **40 powder**. Carrying it **halves your mana** (50). |
| **Axe Gun** | Seaman | 35¢ | 7 pellets × 6 (×1.5 to the head) | A slimmer blunderbuss with a longer reach (full force to 12 m, fading by 55 m). **Q** swaps to the **axe** on its barrel: the engineer's felling axe (30, ×2.2 to the head, 1.45 s swing). Q again swaps back. Bots use the axe at close quarters too. |
| **Volley Gun** | Seaman | 60¢ | 9 balls × 11 (×1.5 to the head) | Nine barrels that **fire together** (as many as are loaded). Each barrel is loaded **on its own** (2 s each, 6 powder each); press **R again** to stop and keep what's loaded. A **Tempo** reload hurries only **3 barrels**. **Q** sets it on a **tripod** (1.2 s): its balls fly about a third as wide and hit **×1.35**, but you **can't move** (or jump, or put it away) until you pack it up with Q again, which takes **3 s**. Bots don't carry it. |
| **Hand Mortar** | Seaman | 45¢ | up to 50 (5 m blast) | Fires an iron **shell**, not a ball. **Click** to light the fuse (3.5 s), **click again** to fire it: it bounces and rolls like a fire grenade, then bursts for up to 50 (fading with distance, a wall shields you), with no bleed and no fire. Wait too long and it **bursts in the gun** (55 to you). Putting the gun away with the fuse lit drops the shell at your feet. 8-second reload, 16 powder. Bots don't carry it. |
| **Mace** | Juggernaut (slot 2) | 35¢ | 20 (×1.6 to the head) | In place of the knight's sword. Shorter and lighter, but armour does little against it, and four blows shatter it (see *The Juggernaut*). |
| **Crossbow** | Juggernaut (slot 1) | 40¢ | 6 (×1.5 to the head), bleeds | In place of the poleaxe. Three bolts that fly, a 5-second reload; bolts stay in the wound and sap mana until a Warlock heals it (see *The Juggernaut*). |
| **Bridle** | Cuirassier (slot 1) | 35¢ | | In place of a gun. Riding a golem, **F** takes it into the air (see *Golems*). |
| **Magicpiercer** | Juggernaut (slot 1) | 70¢ | 6 a round (×1.5 to the head) | In place of the poleaxe. A rune-cut Gatling gun: 5 s to set up (Q), 2.7 s to wind up (hold the click), then 18 rounds a second. 300 rounds a life, no reload, and you can't move while it is set up. |
| **Surgical Knife** | Warlock (slot 2) | 25¢ | 2.5 (×1.8 to the head) | A tiny (1.25 m), very quick (0.24 s) amputation knife that barely wounds. A Warlock carrying it holds **140 mana** instead of 100, and it comes back **1.5×** as fast. |
| **Drum** | Musician (slot 1) | 20¢ | | In place of the fife. **Hold the click** to beat it: comrades within 14 m **swing their blades 35% faster**. |
| **Bugle** | Musician (slot 1) | 30¢ | | In place of the fife. Every point of damage you deal **charges** it (120 to fill). Full, take it up and **click** to sound the call: you and every comrade within 16 m deal **double damage for 10 seconds**. Bots don't carry it. |
| **French Horn** | Musician (slot 1) | 35¢ | | In place of the fife. **Hold the click** to play: comrades within 14 m deal **20% more damage** and regain mana **75% faster**. |

The fife is still the musician's standard issue, and can be swapped back in from the loadout page or the gunsmith. A soldier never boosts himself with his own fife, drum or horn (the bugle's call does include the bugler). The horn's and the bugle's damage boosts multiply, with each other and with Anger.

### Bayonets

With the gun in hand (slot 1), **Q** fixes a bayonet to it, and Q again takes it off. Fixed, slot 1 is a thrusting blade: the gun can't be loaded or fired until the bayonet comes off (taking it on or off stops a reload). Click to stab straight ahead. In first person, **hold right click to level the piece** along your line of sight: the point drives exactly at the crosshair, a touch further. **Charge**: sprint into a man with any bayonet and it kills him outright. Bots fix bayonets at close quarters too.

| Bayonet | On | Damage | Reach | Notes |
| --- | --- | --- | --- | --- |
| **Bayonet** | Musket (standard issue) | 22 (×1.5 to the head) | 3.0 m | A triangular socket spike. 0.9 s a stab. |
| **Fixed Sword Bayonet** | Sharpshooter Rifle, with the sword bayonet in slot 2 | 30 (×1.6), side cuts 18 | 3.25 m | Harder and longer than the musket's. Drag the mouse left or right before clicking to **cut to the side**; otherwise it thrusts. |
| **Plug Bayonet** | Doppel, plugged with E first | 20 (×1.5) | 2.85 m | A dagger pushed into the bottom barrel. |

**Loadout (Esc → Loadout).** The pause menu has a loadout page for every class: pick the gun and blade each one carries from what you own, and see your soldier wearing it on a turntable (drag to turn him; the buttons under him show slot 1, 2 or 3 in his hands). Pieces you don't own can be tried on there, and bought right there too (the same prices as at the gunsmith). You can change any class's kit from anywhere, except the kit in your hands while you are on the battlefield during a battle.

There are no accounts: your nickels and guns are saved in your browser (local storage) and handed to the server when you join. Some bots carry gunsmith guns too.

**Officer's Charge.** Charge is a **spell** only an officer's book knows: open the book (3) and press **Q**. It costs **all your mana** (100; 75 with the spontoon), and the bar over your slots shows the mana gathered toward it. The Charge glyph fills the **whole page**, so it is cast alone, unless you carry the **ornamental knife**: then it fills two places, and goes with one other glyph. A bugle sounds, every comrade within **48 m** is caught up in it, and charging soldiers trail gold sparks. Bot officers sound the charge too.

| Incantation | Effect |
| --- | --- |
| Charge | For **8 seconds** you and every comrade near you move **65% faster**, swing **twice as fast**, and take **40% less** harm. |
| Charge + Float | **Flying Charge.** Every comrade near you takes **wing for 10 seconds** (as Mend + Float) and runs 20% faster. |
| Charge + Stick | **Stand Firm**, for **20 seconds**: everyone takes **60% less** harm, sappers build **twice as fast**, and a soldier with a **pike, boarding pike, heavy sabre, spontoon or any fixed bayonet** in hand can press **E** to brace: he crouches with the point out and can't move, and **any enemy who runs onto the point dies**. E or Space rises. |
| Charge + Ignis | **Fire Discipline**, for **18 seconds**: every gun near you loads in **60%** of the time, flies **twice as true** and hits **30% harder**, and every enemy it hits is **marked** for 6 seconds (seen through walls, and he takes 50% more harm). |
| Charge + Tempo | **Time Stop.** For **6 seconds** every enemy on the field is **frozen** where he stands: he can't move or act, but nothing can harm him either. Balls your side fires meanwhile **hang in the air** past the muzzle, and when time starts again they fly on the way they were going. |

The double-barrel pistol is no longer sold (any you owned are retired; your officer carries the revolver instead).

Seamen wear a flat cap; officers wear a kepi and epaulettes.

**Bleeding.** A blow that bleeds does only **half** its harm at once; the other half goes into the wound, on top of the bleeding it already causes (so the Damage column above is a blow's whole harm, and half of it now bleeds out). Every wound runs into one pool of bleeding, and bleeding **stacks without limit**. A new wound first makes the bleeding **last longer**, at the rate it already runs. Once it would run for about **30 seconds**, more wounds make it run **faster** instead. **Strong** blows lengthen it and quicken it at once: a sharpshooter's rifle or Doppel ball, the engineer's felling axe (and the axe gun's), the poleaxe, a charging blade, and a gun's canister, grapeshot and case shot. Bandages still close all of it at once. Blows that never bled (explosions, fire, round shot, magic) still land in full. As blood runs low the edges of the screen turn red. When your bleeding will kill you, the world drains to black and white and goes fuzzy as you fade. If bleeding finishes someone off, the kill goes to whoever wounded them last.

### A field that breaks

Everything on the battlefield can be destroyed except **the earth itself, the depots, their tracks and the tunnels** (and the depot stables; the station and the trains aren't on the field). Every house, barn, fence, stone wall, palisade, cheval-de-frise, barricade, earthwork, tree, boulder, haystack, tent, crate, wagon and obelisk is a piece of its own:

- **Ghost Fire** burns any of it down in 5 seconds, and the ghostly flames leap from piece to piece.
- **Cannon shot** smashes whatever it passes through: one ball for small things, two or three for big ones (see *Field guns*).
- **Red-hot shot and burning canister** set wooden things alight (houses, fences, palisades, tents, hay, the crop), but not stone, earth or living trees.

**Buildings come apart a piece at a time.** The farmhouse and the barn are built of separate wall panels (about 3 m each), door lintels, roof bays, the floor and the barn's loft. A cannon ball knocks a hole through just the panel it hits (two balls bring a panel down). A roof bay rests on the walls under its two eaves, and on the gable wall at either end: once every wall under one eave is gone, that bay caves in.

**Real fire burns slowly.** Red-hot shot and burning canister set a piece alight. It catches slowly, roars, blackens and burns through in its own time (a wall panel about 30 s, a roof bay 24, the floor 45, a fence 10–15, hay about 8). Once it has caught (4 s), it creeps on every 1.5 s to whatever touches it: the next panel of the same building (a burning wall soon sets the roof over it alight), the next patch of wheat, and now and then a nearby fence, haystack or tent (up to 4 leaps from where it was started). A burning roof that caves in sets the floor alight, and what has burned smoulders for a while. Ghost Fire still burns anything down in 5 seconds.

Whatever is destroyed is **gone for the rest of the battle**: shots, soldiers and sight pass through where it stood. The field is whole again when the next battle begins.

Bots only shoot at what they can **see**. Every wall blocks their sight, even their own side's barricades that their balls would fly through.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| W W (double-tap) or hold C | Sprint |
| Shift (hold) | Crouch: slower, steadier aim, a smaller target |
| Space | Jump (push off a wall while clinging) |
| Mouse | Look (click to capture the mouse) |
| Scroll wheel | Zoom smoothly from first person out to a far third-person view (V jumps between the two) |
| Ctrl | Shift-lock: in third person the camera sits over your right shoulder and you always face where it looks. Without it, you turn to face the way you walk and snap to the camera when you attack or aim |
| Middle-click | Aim down the sights (toggle; right-click still works while held). In third person, aiming pulls the camera into first-person sights |
| Y / N | Accept / decline a challenge to a duel |
| [ / ] / \\ / ' / ; / , | In the saloon: vote for Gettysburg, Fredericksburg, Hampton Roads, Fort Sumter, the March or the Convoy |
| W / S / A / D (at a dinghy's oars) | Pull, back water, turn her |
| E | In a golem's saddle: get down. Under Stand Firm, a pike or bayonet in hand: brace it. Beside a portable mortar: man it (or leave it). With the doppel in hand: plug or unplug its bottom barrel with the plug bayonet. On the Naval map: sit down in a dinghy (or get out of one), haul a comrade out of the water, take a round from an ironclad gun's rack. Otherwise: interact (sit, piano, pick up or drop, talk to the recruiting officer or the gunsmith, stamp out a burning comrade, accept a comrade's bandages, powder, tonic, whiskey, premium powder or flight); with stall rounds in the air, send them at the crosshair; with a boarding axe, turn it about; with a spade, bank earth against your works |
| F | Drink a tonic a comrade gave you (or, with no tonic, the whiskey) |
| H | With the pocket knife carried and the book open: inscribe Hide |
| 1 / 2 / 3 | Class gun / sabre / spellbook |
| 4 | The Other slot's item (tar bottle, canteen, bandages, malt, spyglass, standard) |
| 5 / 6 | A swab / a round shot picked up at a field gun |
| Click | Fire / slash / cast (or throw what you're holding; the Magicpiercer set up: hold to wind it up and keep firing) |
| Right-click | Aim the musket (spellbook: hold and flick to inscribe spells; spyglass: look through it; canteen: throw the water over a burning comrade; forgehammer: hold to parry) |
| R | Reload (spellbook: erase the inscribed spells; a loaded fusil: hold to pack in more powder; a volley gun mid-reload: stop, keeping the barrels loaded) |
| Q | The hammer out: lay out a barricade (sandbags with the trowel). With a musket, rifle (sword bayonet carried) or plugged doppel in hand: fix or take off the bayonet. With the axe gun: swap to its axe and back. With the volley gun: set up or pack up the tripod. With the Magicpiercer: set it up or pack it up (Q again mid-setup stops). An officer's gun with the revolver stock carried: clip it on or off. The book open as an officer: inscribe Charge. The ammo box in hand: heat the round in the fire pot. Beside your own portable mortar: pack it up. An ironclad's empty charge or grapeshot in your arms: tear it open into your flask |
| G | Dance |
| Tab | Scoreboard |
| Esc | Pause / settings / loadout |

## Layout

```
server/      Node + ws: matchmaking, rooms (phases, snapshots, props), bots
shared/      Code shared by server and client
  world.js     Builds the whole world as primitive "parts": battlefield, station, saloon, trains
  courthouse.js  The Appomattox courthouse and its fields (Corrupted mode), far east of everything else (COURT_X)
  town.js      The town map, Fredericksburg (TOWN_X): the alleys, the houses, the batteries at the alleys' ends, the street works
  naval.js     The Naval map, Hampton Roads (NAVAL_X): the quays, piers, the Monitor and the Virginia (two decks, iron and
               wood), the planks, the docks and dinghy moorings; and the port its steamships sail from (PORT_X)
  fortplan.js  The Fort map's plan (FORT_X): the fort's outline, heights and gates, the golems' and the steamer's lines, and
               the island's ground (used by the terrain, the trains and the builder)
  fort.js      The Fort map, Fort Sumter: the walls with their casemates, arcades, terreplein, parapet and barbette guns, the
               stair towers, the gates, the parade, the beach and its works, the landing stage, the gunboat
  marchplan.js The March map's plan (MARCH_X): the river's course and depth, the bridge sites, the lines of the two works and
               the trains, and its ground and water (used by the terrain, the water, the trains and the builder)
  convoyplan.js  The Convoy map's plan (CONVOY_X): where every car of the two trains stands, the cars drawn for a battle (from
               its seed), the line the trains run along (its curves), the supplies and the golems' pens
  convoy.js    The Convoy map: the two trains built car by car (the caboose, every kind of car in every slot, the tender,
               the engine), their ladders, platforms and couplings
  march.js     The March map: the Confederate railhead and the Union's road, the barricade, the laager, the guns, the bridge
               sites and their spans, the camps with their fire buckets, the woods and the burning country round about
  physics.js   Collision grid, character movement, moving trains and the rider handoff
  combat.js    Weapon stats, hitboxes, ray tests against the world and characters, sabre arcs
  train.js     30-second train timeline (arrive, board, depart, station↔field swap); what carries each side on each map
               (train, steamship or flying golems) and where its field train stops (and how high: the golems fly)
  terrain.js   Battlefield heightmap
  cannon.js    Field guns: serving them, aiming, the flying round shot, the floating gun's collisions
server/corrupted.js  Corrupted mode: the waves, the corrupted's wits (they are team-1 bots), their drops, the stand won or lost
client/      Three.js browser client (no build step; three is served from node_modules)
  js/weapons.js    Musket & sabre models, the reload choreography, sabre swing poses, first-person rig
  js/combathud.js  Blood drop, weapon slots, low-blood / critical screen effects, hit markers, death screen, fire overlay, spell chips
  js/powderbar.js  The powder flask: a heightmap pile of grains that slumps when scooped and fills as powder pours in
  js/cannons.js    The field guns drawn (carriage, barrel, swab, the red cloud) and their round shot in flight
  js/convoy.js     The Convoy drawn moving: the country streaming past along the battle's line, the track, the engineers
                   conjuring it, the wheels and side rods turning, the stacks' smoke, the penned golems
  js/naval.js      The Naval map's water (a moving swell), the dinghies (drawn, and rowed locally), the swim and soggy HUD
  js/inventory.js  The pictures on the inventory squares
  js/golems.js     The cuirassier's stone golems: horse-shaped rock with crystals of a random colour, galloping legs
  js/items.js      The Other slot's items as models (tar bottle, canteen, bandages, malt, spyglass, team standard, siege armour), the tome's gold light, a marked soldier's red silhouette
```

The client and server build the world from the same deterministic code, so collision is identical on both. Each client is authoritative over its own movement. The server simulates bots, the train schedule and the bar props, and sends snapshots at 20 Hz. Bots navigate with walkability grids built once at startup from the static world (one per region, plus one for the inside of each team's train, `server/nav.js`): when the straight line to where a bot is going is blocked, it follows an A* route smoothed to a few corners, and local steering takes it round things the grid doesn't know about (engineers' works, trains). Combat is server-authoritative for blood, bleeding, reload timing and sabre cooldowns. Clients detect their own hits against what they see and the server validates them (range, team, region, loaded state). Players riding a train send coordinates relative to the train, so riders stay smooth even at 40 m/s.
