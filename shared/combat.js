// Combat rules and ray tests shared by the server (bots, validation) and the client (hit detection).
import { groundHeight, floorHeight } from './terrain.js';

export const MAX_BLOOD = 100;
export const RESPAWN_SECONDS = 6;

export const WEAPONS = [
  // 0: Springfield rifled musket. Hitscan, long range, one shot then a long reload.
  { key: 'musket', name: 'Musket', cls: 0, price: 0, damage: 25, headMult: 1, bleed: 5, bleedTime: 5, range: 240, reload: 8, cap: 1, rof: 0, hip: 0.022, ads: 0.0025, powder: 10,
    blurb: 'Standard issue. Hard-hitting and accurate at long range, with the full 8-second reload.' },
  // 1: Cavalry sabre. Four-directional slashes; headshots deal double.
  { key: 'sabre', name: 'Sabre', damage: 12, headMult: 2, bleed: 3, bleedTime: 3, reach: 2.35, cooldown: 0.62 },
  // 2: Naval blunderbuss. A fistful of shot: brutal up close, little past 30 m, and a long reload.
  //    `damage` and `bleed` are per pellet; pellets lose force between falloff[0] and falloff[1] metres.
  { key: 'blunderbuss', name: 'Blunderbuss', cls: 1, price: 0, damage: 8, headMult: 1.5, bleed: 1, bleedTime: 4, range: 45, reload: 11, cap: 1, rof: 0, hip: 0.075, ads: 0.06, pellets: 9, falloff: [6, 32], minFall: 0.15, powder: 18,
    blurb: 'Standard issue. Nine balls of shot that wreck anyone up close, then an 11-second reload.' },
  // 3: Officer's revolver. Six quick shots that sting rather than kill.
  { key: 'revolver', name: 'Revolver', cls: 2, price: 0, damage: 8, headMult: 1.5, bleed: 1, bleedTime: 2, range: 100, reload: 4, cap: 6, rof: 0.3, hip: 0.03, ads: 0.006, pistol: true, powder: 1,
    blurb: 'Standard issue. Six quick shots that sting rather than kill, then a 4-second reload.' },
  // ---- sold by the saloon gunsmith for nickels
  // 4: Cavalry carbine. A cut-down musket: quicker to load, lighter ball.
  { key: 'carbine', name: 'Carbine', cls: 0, price: 10, damage: 18, headMult: 1.2, bleed: 4, bleedTime: 4, range: 180, reload: 5, cap: 1, rof: 0, hip: 0.02, ads: 0.004, zs: 0.76, powder: 8,
    blurb: 'A cut-down musket. Reloads in 5 seconds instead of 8, but the lighter ball hits for 18.' },
  // 5: Navy pistol. A pocket blunderbuss: fewer, lighter pellets, but quick to reload.
  { key: 'navy', name: 'Navy Pistol', cls: 1, price: 15, damage: 6, headMult: 1.5, bleed: 1, bleedTime: 3, range: 32, reload: 4.5, cap: 1, rof: 0, hip: 0.07, ads: 0.055, pellets: 6, falloff: [4, 22], minFall: 0.15, pistol: true, powder: 9,
    blurb: 'A pocket blunderbuss. Six lighter pellets and a shorter reach, but it reloads in 4.5 seconds.' },
  // 6: Double-barrelled pistol. Two big shots, then a slow reload one barrel at a time.
  //    perRound: each barrel loads in reload/cap seconds, so stopping early keeps what is loaded.
  //    Retired from the gunsmith's stock (`retired`): nobody can buy or carry it any more; it stays listed so the ids hold.
  { key: 'double', name: 'Double-Barrel Pistol', cls: 2, price: 40, retired: true, noBot: true, damage: 20, headMult: 1.6, bleed: 2, bleedTime: 3, range: 70, reload: 8, cap: 2, rof: 0.25, hip: 0.032, ads: 0.008, pistol: true, perRound: true, powder: 5,
    blurb: 'Two heavy shots back to back. Reloads one barrel at a time (4 s each); switch weapons mid-reload to go with just one.' },
  // 7: Sharpshooter rifle (Whitworth pattern). A long reload, but it kills, especially through the head.
  { key: 'rifle', strong: true, name: 'Sharpshooter Rifle', cls: 0, price: 25, damage: 45, headMult: 2.4, bleed: 6, bleedTime: 5, range: 340, reload: 12, cap: 1, rof: 0, hip: 0.045, ads: 0.0008, zoom: 30, zs: 1.1, powder: 12,
    blurb: 'A marksman\'s rifle. 45 to the body and a one-shot kill to the head, but a 12-second reload.' },
  // ---- magic
  // 8: The spellbook every soldier carries in slot 3. Not a weapon itself: it casts spells.
  { key: 'spellbook', name: 'Spellbook' },
  // 9: Ignis fireball: a packet of gunpowder lit by magic and flung. The flame cauterizes, so no bleed.
  { key: 'ignis', name: 'Ignis Fireball', damage: 9, headMult: 1.5, bleed: 0, bleedTime: 1 },
  // 10: burning (a flame trap, or a fire nobody stamped out). Used for kill credit.
  { key: 'flames', name: 'Flames', damage: 0, headMult: 1, bleed: 0, bleedTime: 1 },
  // 11: the magical fire grenade (Ignis + Stick + Float). Blast damage falls off with distance; no bleed.
  { key: 'grenade', name: 'Fire Grenade', damage: 0, headMult: 1, bleed: 0, bleedTime: 1 },
  // ---- the newer classes' kit
  // 12: the engineer's felling axe. A slow, heavy swing that splits skulls (and barricades: `struct` x damage).
  { key: 'axe', strong: true, name: 'Felling Axe', damage: 30, headMult: 2.2, bleed: 6, bleedTime: 4, reach: 2.2, cooldown: 1.45, rate: 0.62, struct: 3 },
  // 13: the engineer's hammer. Not a weapon: it builds barricades, stakes and caltrops.
  { key: 'hammer', name: 'Hammer' },
  // 14: the musician's fife. Not a weapon: its tune quickens the reloads and the building of comrades nearby.
  { key: 'fife', name: 'Fife' },
  // 15: an engineer's stakes biting whoever blunders into them (used for kill credit).
  { key: 'stakes', name: 'Stakes', damage: 7, headMult: 1, bleed: 3, bleedTime: 3 },
  // 16: a ruby bolt of the Warlock's Mend. It heals; listed so the server can name it.
  { key: 'mend', name: 'Mend' },
  // ---- the field guns (shared/cannon.js)
  // 17: a swab picked up from beside a gun: the sponge end cleans the bore, the rammer end rams the shot home
  { key: 'swab', name: 'Swab' },
  // 18: a round shot taken from a gun's ammunition crate, carried in both hands to the muzzle
  { key: 'roundshot', name: 'Round Shot' },
  // 19: the ball itself (used for kill credit)
  { key: 'cannon', name: 'Cannon', damage: 120, headMult: 1, bleed: 0, bleedTime: 1 },
  // 20: a bolt of lightning (Float + Stick) flung from a crackling blue hand. It steals powder from whoever it strikes.
  { key: 'lightning', name: 'Lightning', damage: 10, headMult: 1.5, bleed: 0, bleedTime: 1 },
  // 21: a field gun's canister: a can of musket balls that bursts at the muzzle (used for kill credit)
  //     `damage` and `bleed` are per ball, falling off between falloff[0] and falloff[1] metres, as with the blunderbuss
  { key: 'canister', strong: true, name: 'Canister', damage: 22, headMult: 1.5, bleed: 3, bleedTime: 4, pellets: 24, falloff: [15, 60], minFall: 0.2 },
  // ---- more of the gunsmith's stock
  // 22: horse artillery pistol: a long-barrelled two-shot horse pistol. The first barrel is bored true, the second
  //     throws wide (`spreads`: accuracy multiplier per shot, in the order they are fired). Loads a barrel at a time.
  { key: 'horsepistol', name: 'Horse Artillery Pistol', cls: 0, price: 20, damage: 20, headMult: 1.25, bleed: 4, bleedTime: 4, range: 150, reload: 9, cap: 2, rof: 0.35, hip: 0.028, ads: 0.004, pistol: true, perRound: true, spreads: [0.45, 2.4], powder: 8,
    blurb: 'Two barrels over and under. The first shot flies true, the second throws wide. Each hits for 20; reloads a barrel at a time (4.5 s each).' },
  // 23: mousqueton: one heavy ball (`slug`) on top of a charge of buckshot that spreads like a blunderbuss.
  //     `pellets` counts the slug too; `damage`/`bleed` are per buckshot pellet, `pelletSpread` their extra cone.
  { key: 'mousqueton', name: 'Mousqueton', cls: 0, price: 30, damage: 4, headMult: 1.5, bleed: 0.5, bleedTime: 3, range: 110, reload: 6.5, cap: 1, rof: 0, hip: 0.03, ads: 0.006, pellets: 7, slug: 17, slugBleed: 3, pelletSpread: 0.055, falloff: [5, 30], minFall: 0.15, zs: 0.8, powder: 12,
    blurb: 'Buck and ball: one heavy ball for 17 and six buckshot for 4 each in a spread around it. Reloads in 6.5 s.' },
  // 24: fusil: a light, quick-loading gun with a weak charge, unless you pack it. Hold R with it loaded to pour in more
  //     powder (see PACK): the more powder, the harder it hits, and the likelier it bursts in your hands.
  { key: 'fusil', name: 'Fusil', cls: 0, price: 35, damage: 12, headMult: 1.5, bleed: 3, bleedTime: 4, range: 200, reload: 4.5, cap: 1, rof: 0, hip: 0.022, ads: 0.003, zs: 1.04, powder: 6, packs: true,
    blurb: 'A light charge for 12, loaded in 4.5 s. Hold R with it loaded to pack in more powder: up to 4x the punch, but a heavy charge can backfire, and firing a full one blows the gun apart.' },
  // 25: the officer's brass pistol: a small navy pistol
  { key: 'brass', name: 'Brass Pistol', cls: 2, price: 12, damage: 5, headMult: 1.5, bleed: 1, bleedTime: 3, range: 28, reload: 4, cap: 1, rof: 0, hip: 0.065, ads: 0.05, pellets: 5, falloff: [4, 20], minFall: 0.15, pistol: true, powder: 7,
    blurb: 'A little brass scattergun. Five light pellets up close, then a 4-second reload.' },
  // 26: the hand axe: a short blade for slot 2 (in place of the sabre) for the classes in `melee`. Less reach, more bite,
  //     a quicker swing. Bought once, then equipped class by class.
  { key: 'handaxe', name: 'Hand Axe', melee: [0, 1, 5], price: 20, damage: 16, headMult: 1.8, bleed: 4, bleedTime: 3, reach: 1.85, cooldown: 0.5, rate: 1.25, struct: 2,
    blurb: 'A tomahawk for close work. Shorter reach than the sabre, but it hits for 16 and swings quicker.' },
  // 27: a fusil packed too full: the backfire, or the burst (used for damage and kill credit). Explosions never bleed.
  { key: 'fusilburst', name: 'Burst Fusil', damage: 0, headMult: 1, bleed: 0, bleedTime: 1 },
  // ---- the newer blades. `slot1`: the classes that can carry it in slot 1, in place of their gun (or felling axe);
  //      `melee`: the classes that can carry it in slot 2, in place of the sabre (see kitOf).
  //      `thrust`: it stabs straight ahead rather than slashing. `charge`: what a blow struck while sprinting does
  //      (`kill`: kills outright; else `damage`, plus `bleed` over `bleedTime` s). `side`: what the side cuts (slashes
  //      left and right) do instead, and the seconds they `slow` the victim for. `alt`: a second grip, swapped with E.
  //      `bash`: right click strikes a stunning blow. `reinforce`: E on one of your own works shores it up.
  // 28: the infantry pike: a long ash pole with an iron head, carried in place of the musket. Run at a man with it
  //     levelled and it goes clean through him.
  { key: 'pike', name: 'Pike', slot1: [0, 7], price: 30, damage: 20, headMult: 1.5, bleed: 4, bleedTime: 4, reach: 3.6, cooldown: 1.05, rate: 0.8, struct: 1.2,
    thrust: true, charge: { kill: true },
    blurb: 'Carried in place of the musket. A long thrust (3.6 m) that hits for 20. Sprint into a man with it levelled and it kills him outright.' },
  // 29: the sapper's pickaxe: quicker than the felling axe, and most of its harm is in the wound it leaves
  { key: 'pickaxe', name: 'Pickaxe', slot1: [3], price: 20, damage: 11, headMult: 1.8, bleed: 17, bleedTime: 6, reach: 2.1, cooldown: 0.9, rate: 0.95, struct: 2.5,
    blurb: 'Carried in place of the felling axe. Swings quicker but hits for only 11; the point leaves a deep wound that bleeds 17 more over 6 seconds. Good against works.' },
  // 30: the heavy sabre: longer and a little harder than the cavalry sabre, but slower. The side cuts barely wound,
  //     but they hamstring a man (slow him). A charge cuts deep, but doesn't kill outright.
  { key: 'heavysabre', name: 'Heavy Sabre', melee: [0, 7], price: 25, damage: 15, headMult: 2, bleed: 4, bleedTime: 3, reach: 2.75, cooldown: 0.85, rate: 0.78, struct: 1,
    side: { damage: 4, bleed: 0, slow: 2.5 }, charge: { damage: 50, bleed: 25, bleedTime: 5 },
    blurb: 'Longer reach (2.75 m) and 15 a cut, but slower. Side cuts hit for only 4 but slow the enemy for 2.5 s. Sprint in for a charging cut: 50, and he bleeds 5 a second for 5 s.' },
  // 31: the sapper's spade: a poor weapon, but with E it banks earth up against your own barricades and stakes
  { key: 'spade', name: 'Spade', slot1: [3], price: 15, damage: 8, headMult: 1.5, bleed: 1, bleedTime: 2, reach: 2.2, cooldown: 0.72, rate: 1.1, struct: 1.5, reinforce: true,
    blurb: 'Carried in place of the felling axe. Quick, but hits for only 8. Press E at one of your own barricades or stakes to bank earth against it: half again its strength, and it takes a third less damage.' },
  // 32: the boarding axe. E turns it about: the axe head is quick and light, the back spike slow and murderous.
  { key: 'boardaxe', name: 'Boarding Axe', melee: [1], price: 30, damage: 11, headMult: 1.6, bleed: 3, bleedTime: 3, reach: 2.0, cooldown: 0.5, rate: 1.3, struct: 2,
    alt: { damage: 26, headMult: 2, bleed: 6, bleedTime: 4, cooldown: 1.3, rate: 0.68, struct: 1.5 },
    blurb: 'Press E to turn it about. The axe head is quick (11 a cut, 0.5 s); the back spike is slow (1.3 s) but hits for 26, double to the head.' },
  // 33: the boarding pike: a short pike for a ship's deck. A charge hurts, but doesn't kill outright.
  { key: 'boardpike', name: 'Boarding Pike', melee: [1], price: 25, damage: 14, headMult: 1.6, bleed: 3, bleedTime: 3, reach: 3.2, cooldown: 0.95, rate: 0.82, struct: 1,
    thrust: true, charge: { damage: 35, bleed: 25, bleedTime: 5 },
    blurb: 'A long thrust (3.2 m) for 14, but slow. Sprint into a man with it for 35, and he bleeds 5 a second for 5 s.' },
  // 34: the pocket knife: very short, very quick, and right click cracks the hilt into a man's face to stun him
  //     It barely wounds, but with so little steel about him a soldier carrying it commands his magic better: his
  //     spellbook learns a sixth glyph, Hide (`hide`), which takes two of the page's three places.
  { key: 'knife', name: 'Pocket Knife', melee: [0, 1, 4, 5], price: 10, damage: 3.5, headMult: 1.8, bleed: 1.5, bleedTime: 2, reach: 1.45, cooldown: 0.3, rate: 2, struct: 0.4,
    hide: true,
    blurb: 'Very short (1.45 m) and quick, but it barely wounds: 3.5 a cut. With so little steel on him, a soldier carrying it masters his magic: his book learns a sixth glyph, Hide (press Q in the book, or E if Q already holds Mend or Charge; H works too). Hide takes two of the page\'s three places.' },
  // 35: the Warlock's blood dagger (Mend + Ignis + Float): a flying blade of magic that drinks blood and mana
  { key: 'dagger', name: 'Blood Dagger', damage: 15, headMult: 1.3, bleed: 0, bleedTime: 1 },
  // 36: the harm a whiskey-numbed soldier stored up, landing all at once (kill credit goes to whoever dealt the last of it)
  { key: 'numb', name: 'Whiskey', damage: 0, headMult: 1, bleed: 0, bleedTime: 1 },
  // ---- bayonets. `fixed`: the gun this blade is fixed to. With it fixed (Q, the gun in hand) slot 1 is a thrusting
  //      blade in place of the gun (see kitOf), and the gun can't be loaded or fired until it is taken off again.
  //      `cuts`: the slashes left and right are cuts (with the `side` numbers), not thrusts.
  // 37: the musket's socket bayonet: a long triangular spike. Sprint into a man with it and it goes clean through.
  { key: 'bayonet', name: 'Bayonet', fixed: 0, damage: 22, headMult: 1.5, bleed: 5, bleedTime: 4, reach: 3.0, cooldown: 0.9, rate: 0.9, struct: 1,
    thrust: true, charge: { kill: true } },
  // 38: the sword bayonet: a short yataghan-bladed sword for slot 2, a little weaker than the sabre. With the
  //     sharpshooter rifle in hand, Q fixes it to the rifle's muzzle (and slot 2 is empty until it comes off).
  { key: 'swordbayo', name: 'Sword Bayonet', melee: [0], price: 20, damage: 10, headMult: 2, bleed: 2.5, bleedTime: 3, reach: 2.15, cooldown: 0.6, rate: 1.03, struct: 1,
    blurb: 'A short sword, a little weaker than the sabre: 10 a cut. With the sharpshooter rifle in hand, press Q to fix it to the muzzle: a longer, harder bayonet that cuts to the sides too. Fixed, it can\'t be drawn on its own until you take it off (Q).' },
  // 39: the sword bayonet fixed to the rifle: a longer, heavier thrust than the musket's, and it cuts to the sides too
  { key: 'riflebayo', name: 'Fixed Sword Bayonet', fixed: 7, from: 38, damage: 30, headMult: 1.6, bleed: 6, bleedTime: 4, reach: 3.25, cooldown: 0.95, rate: 0.88, struct: 1.2,
    thrust: true, cuts: true, side: { damage: 18, bleed: 4, slow: 0 }, charge: { kill: true } },
  // 40: the doppel: a gun of two barrels, one over the other. The top is rifled (a lighter sharpshooter rifle), the
  //     bottom a smoothbore (a lighter carbine). `barrels`: the weapon each barrel fires as (top first, see barrelOf).
  //     E pushes a plug bayonet (`plug`) into the bottom barrel's muzzle: that barrel can't fire, but Q then fixes it.
  { key: 'doppel', strong: true, name: 'Doppel', cls: 0, price: 40, damage: 32, headMult: 2.1, bleed: 5, bleedTime: 5, range: 300, reload: 13, cap: 2, rof: 0.35, hip: 0.04, ads: 0.0012, perRound: true, zs: 1.04, zoom: 36, powder: 10,
    barrels: [41, 42], plug: 43,
    blurb: 'Two barrels, one over the other: a rifle on top (32, x2.1 to the head) and a carbine below (14). Loads a barrel at a time (6.5 s each). Press E to plug the bottom barrel with a plug bayonet, then Q to fix it and stab.' },
  // 41, 42: the doppel's barrels (their numbers, and used for kill credit). `barrel`: not a gun of its own.
  { key: 'doppeltop', strong: true, name: 'Doppel', barrel: true, damage: 32, headMult: 2.1, bleed: 5, bleedTime: 5, range: 300, hip: 0.04, ads: 0.0012 },
  { key: 'doppellow', name: 'Doppel', barrel: true, damage: 14, headMult: 1.2, bleed: 3, bleedTime: 4, range: 170, hip: 0.024, ads: 0.005 },
  // 43: the plug bayonet: a dagger whose grip pushes into the doppel's bottom barrel
  { key: 'plugbayo', name: 'Plug Bayonet', fixed: 40, damage: 20, headMult: 1.5, bleed: 5, bleedTime: 4, reach: 2.85, cooldown: 0.85, rate: 0.93, struct: 1,
    thrust: true, charge: { kill: true } },
  // ---- the repeaters, the seaman's new pieces, the Warlock's knife and the musician's instruments.
  //      `manaCap` / `manaRegen`: carrying it multiplies the soldier's mana supply and its regeneration (see manaFor).
  // 44: the repeating rifle: three shots (half a second apart) before a long, powder-hungry reload. All that
  //     clockwork about him leaves a soldier only half his mana.
  { key: 'repeater', name: 'Repeating Rifle', cls: 0, price: 45, damage: 24, headMult: 1.4, bleed: 4, bleedTime: 4, range: 220, reload: 14, cap: 3, rof: 0.5, hip: 0.024, ads: 0.003, zs: 1.02, powder: 12,
    manaCap: 0.5,
    blurb: 'Three hard-hitting shots, half a second apart, then a 14-second reload that drinks 36 powder. Carrying it halves your mana.' },
  // 45: the repeating blunderbuss: a double-barrelled scattergun. Two blasts in quick succession, each lighter than
  //     the blunderbuss's, and a very short reload, but a ton of powder. It too halves the mana.
  { key: 'dblbuss', name: 'Repeating Blunderbuss', cls: 1, price: 40, damage: 6, headMult: 1.5, bleed: 0.8, bleedTime: 4, range: 40, reload: 4, cap: 2, rof: 0.2, hip: 0.075, ads: 0.06, pellets: 8, falloff: [5, 28], minFall: 0.15, zs: 0.7, powder: 20,
    manaCap: 0.5,
    blurb: 'Two barrels side by side: two blasts of eight pellets in quick succession, then a 4-second reload that takes 40 powder. Carrying it halves your mana.' },
  // 46: the axe gun: a slimmer, longer-ranged blunderbuss with an axe head under the muzzle. Q swaps to the axe
  //     (`fixBlade`, fixed as a bayonet is: see bayonetFor), which cuts as the engineer's felling axe does.
  { key: 'axegun', name: 'Axe Gun', cls: 1, price: 35, damage: 6, headMult: 1.5, bleed: 1, bleedTime: 4, range: 75, reload: 9, cap: 1, rof: 0, hip: 0.045, ads: 0.022, pellets: 7, falloff: [12, 55], minFall: 0.2, zs: 0.95, powder: 14,
    fixBlade: 47,
    blurb: 'A slim blunderbuss with a long reach: seven pellets that keep their bite out to 12 m and carry past 50. Q swaps to the axe on its barrel: the engineer\'s own felling axe.' },
  // 47: the axe gun's axe, swung as the felling axe is
  { key: 'axegunaxe', strong: true, name: 'Axe Gun\'s Axe', fixed: 46, damage: 30, headMult: 2.2, bleed: 6, bleedTime: 4, reach: 2.2, cooldown: 1.45, rate: 0.62, struct: 3 },
  // 48: the volley gun: nine barrels fired together. Each barrel is loaded on its own (R again stops); a Tempo reload
  //     speeds only `tempoMax` of them. Q sets it on a tripod: truer and deadlier, but you can't move till it's packed up.
  { key: 'volley', name: 'Volley Gun', cls: 1, price: 60, damage: 11, headMult: 1.5, bleed: 2, bleedTime: 4, range: 140, reload: 18, cap: 9, rof: 0, hip: 0.05, ads: 0.026, zs: 0.88, powder: 6,
    perRound: true, volley: true, tempoMax: 3, drillEach: true, tripod: true, noBot: true,
    blurb: 'Nine barrels that fire together: 9 balls of 11. Every barrel is loaded on its own (2 s each; R again stops). Q sets it on a tripod: tighter and harder-hitting, but you can\'t move until you pack it up.' },
  // 49: the hand mortar: it fires a shell rather than a ball. Click to light the fuse (cook it), click again to fire.
  //     The shell bounces about and bursts when the fuse runs out (see MORTAR); hold it too long and it goes off in the gun.
  { key: 'mortar', name: 'Hand Mortar', cls: 1, price: 45, damage: 50, headMult: 1, bleed: 0, bleedTime: 1, range: 60, reload: 8, cap: 1, rof: 0, hip: 0.03, ads: 0.02, zs: 0.55, powder: 16,
    mortar: true, noBot: true,
    blurb: 'Fires an iron shell instead of a ball. Click to light the fuse, click again to fire it: it bounces and bursts for up to 50 when the fuse runs out (3.5 s). Wait too long and it bursts in your hands.' },
  // 50: the surgical knife: a feeble, tiny, quick blade, but the Warlock carrying it has more mana, and it comes back faster
  { key: 'scalpel', name: 'Surgical Knife', melee: [4], price: 25, damage: 2.5, headMult: 1.8, bleed: 1, bleedTime: 2, reach: 1.25, cooldown: 0.24, rate: 2.3, struct: 0.3,
    manaCap: 1.4, manaRegen: 1.5,
    blurb: 'A surgeon\'s amputation knife. Tiny reach (1.25 m) and 2.5 a cut, but very quick. A Warlock carrying it holds 140 mana instead of 100, and it comes back half again as fast.' },
  // ---- the musician's instruments (slot 1, in place of the fife; `instrument` says which). Played like the fife
  //      (hold the click) except the bugle, which is charged by the damage the musician deals and sounded once full.
  // 51: the drum: comrades within earshot swing their blades faster (DRUM)
  { key: 'drum', name: 'Drum', slot1: [5], price: 20, instrument: 'drum',
    blurb: 'A side drum in place of the fife. Hold the click to beat it: comrades nearby swing their blades a third faster.' },
  // 52: the bugle: deal damage to charge it; when it is full, click to sound the call (BUGLE)
  { key: 'bugle', name: 'Bugle', slot1: [5], price: 30, instrument: 'bugle', noBot: true,
    blurb: 'Deal damage to charge it (120). When it\'s full, take it up and click: you and every comrade near you hit twice as hard for 10 seconds.' },
  // 53: the French horn: comrades within earshot hit harder and regain mana faster (HORN)
  { key: 'horn', name: 'French Horn', slot1: [5], price: 35, instrument: 'horn',
    blurb: 'A French horn in place of the fife. Hold the click to play: comrades nearby hit 20% harder and regain mana 75% faster.' },
  // ---- the Other slot (slot 4): one item a class carries besides its kit. 54 is the slot itself (p.weapon while the
  //      item is in hand); 55.. are the items. `item`: the classes that can carry it. `uses`: how many a soldier has
  //      each life (none: as often as he likes). `passive`: worn, not used (it works whether it is in hand or not).
  // 54: the Other slot in hand
  { key: 'itemslot', name: 'Other' },
  // 55: the tar bottle: thrown, it bursts in flame where it lands (see TAR), a little fire on everyone it catches
  { key: 'tar', name: 'Tar Bottle', item: [0, 1, 2, 3, 4, 5, 6], price: 15, uses: 3, damage: 14, headMult: 1, bleed: 0, bleedTime: 1,
    blurb: 'A bottle of pine tar with a burning rag in the neck. Click to throw it: it bursts in flames where it lands, for up to 14 and a little fire on everyone it catches. Three a life.' },
  // 56: the water canteen: a drink quickens the mana for a few seconds; right click douses a burning comrade at once
  { key: 'canteen', name: 'Water Canteen', item: [0, 1, 2, 3, 4, 5, 6], price: 10, uses: 4,
    blurb: 'Click to drink: your mana comes back 2.5x as fast for 6 seconds. Right click throws the water over a burning comrade and puts him out at once, no stamping needed. Four swigs a life.' },
  // 57: bandages: tear off the bleeding at once, then heal over a few seconds while you wrap yourself up
  { key: 'bandages', name: 'Bandages', item: [0, 1, 2, 3, 4, 5, 6], price: 12, uses: 2,
    blurb: 'Click to bandage yourself: every bleeding wound closes at once, then you heal 25 over 3 seconds while you wrap it (your hands are busy). Two rolls a life.' },
  // 58: malt liquor (the officer's): a high, then a crash (see MALT)
  { key: 'malt', name: 'Malt', item: [2], price: 20, uses: 1,
    blurb: 'A bottle of strong malt. Drink it for 12 seconds of fire: faster on your feet, faster cuts and shots, quicker reloads, and Charge fills by itself. Then the crash: slow legs, and no Charge, for 10 seconds. One a life.' },
  // 59: the spyglass (the officer's): spot an enemy (see SPYGLASS)
  { key: 'spyglass', name: 'Spyglass', item: [2], price: 25,
    blurb: 'Right click to look through it; click to mark the enemy you are looking at. For 12 seconds your whole side sees him through walls, and he takes 50% more damage. Then 15 seconds to ready it again.' },
  // 60: the regimental standard (the musician's): comrades near it are quicker and regain mana faster (see STANDARD)
  { key: 'standard', name: 'Standard', item: [5], price: 30,
    blurb: 'Your side\'s colours on a staff. While you hold it up, comrades near you move 18% faster and regain mana 60% faster. Every blow you take tears the flag a little more, and weakens it, until you respawn.' },
  // 61: siege armour (the engineer's): proof against blades and good against balls, but fire gets in (see SIEGE)
  { key: 'siegearmor', name: 'Siege Armor', item: [3], price: 35, passive: true,
    blurb: 'Heavy plate and a pot helmet. Bullets do 35% less, blades 65% less. But a little fire becomes a blaze (you go down burning), and the iron halves your mana. Worn, not used.' },
  // 62: an advanced spell technique (the Warlock's): see TOME
  { key: 'tome', name: 'Advanced Spell Technique', item: [4], price: 40, passive: true,
    blurb: 'A gilded treatise for the master grimoire. Mana comes back 35% faster, bandaging and stamping out comrades goes 50% faster, and all your healing is 25% stronger. But it costs you your health: 75 blood, not 100. Read, not used.' },
  // ---- the officer's update: a steel revolver, its stock, the spontoon and the ornamental knife
  // 63: the steel revolver: a heavier six-gun, slow to load, with a pistol bayonet fixed under the barrel. `stab`: what a
  //     click does with an enemy within the bayonet's reach (or with the cylinder empty): a quick lunge (see PISTOL_BAYONET).
  { key: 'steelrev', name: 'Steel Revolver', cls: 2, price: 35, damage: 15, headMult: 1.5, bleed: 2, bleedTime: 3, range: 115, reload: 7, cap: 6, rof: 0.42, hip: 0.032, ads: 0.005, pistol: true, powder: 2,
    stab: 64,
    blurb: 'A heavy steel six-gun: 15 a shot, but a 7-second reload. A pistol bayonet is fixed under the barrel: click with an enemy within arm\'s reach (or the cylinder empty) to stab him.' },
  // 64: the steel revolver's pistol bayonet (its numbers, and kill credit)
  { key: 'pbayo', name: 'Pistol Bayonet', damage: 16, headMult: 1.5, bleed: 4, bleedTime: 3, reach: 2.1, cooldown: 0.7, rate: 1, struct: 0.6 },
  // 65: the revolver stock (the officer's Other slot): Q with the gun in hand clips it on, and Q again takes it off. Fixed,
  //     the gun is far steadier and hits harder, but loads slower and the officer's mana comes back slower (see STOCK).
  { key: 'stock', name: 'Revolver Stock', item: [2], price: 25, passive: true, stock: true,
    blurb: 'A walnut shoulder stock. With your gun in hand, press Q to clip it on: far more accurate (above all at long range) and 25% more damage, but reloads take 40% longer and your mana comes back at half the rate. Q again takes it off.' },
  // 66: the spontoon: the officer's half-pike, carried in place of his gun. Longer than a sabre, not so long as a pike,
  //     moderate and slow. Carrying it, the officer's Charge costs `chargeLess` less mana.
  { key: 'spontoon', name: 'Spontoon', slot1: [2], price: 30, damage: 17, headMult: 1.5, bleed: 4, bleedTime: 4, reach: 3.0, cooldown: 1.15, rate: 0.75, struct: 1,
    thrust: true, chargeLess: 25, brace: true,
    blurb: 'An officer\'s half-pike, carried in place of the revolver. A long thrust (3 m) for 17, but slow (1.15 s). Carrying it, Charge costs 25 less mana.' },
  // 67: the ornamental knife: the officer's pocket knife. The same little blade and the same gift (Hide), and with it the
  //     Charge glyph fills only two of the page's places (`chargeSize`), so it can be cast with one more.
  { key: 'ornknife', name: 'Ornamental Knife', melee: [2], price: 20, damage: 3.5, headMult: 1.8, bleed: 1.5, bleedTime: 2, reach: 1.45, cooldown: 0.3, rate: 2, struct: 0.4,
    hide: true, chargeSize: 2,
    blurb: 'A gilt dress dirk, as feeble as the pocket knife (3.5 a cut) and with the same gift: your book learns Hide. And Charge fills only two of the page\'s three places, so it can be cast with one more glyph: Charge + Float, + Stick, + Ignis or + Tempo.' },
  // ---- the Warlock's and the artilleryman's new things for the Other slot
  // 68: the magician pistol (the Warlock's Other slot): a single-shot pistol, quick to load. `gun`: it is a firearm, and
  //     a Warlock carrying it has it in slot 1 (where he has nothing else); `manaLess`: it costs him that much mana.
  { key: 'magicpistol', name: 'Magician Pistol', item: [4], price: 30, gun: true, damage: 22, headMult: 1.5, bleed: 2, bleedTime: 3, range: 90, reload: 3, cap: 1, rof: 0, hip: 0.03, ads: 0.006, pistol: true, powder: 6,
    manaLess: 25, noBot: true,
    blurb: 'A stage magician\'s single-shot pistol: 22 a shot at a fair range (nothing like a musket), and a quick 3-second reload. Carried, it rides in your empty slot 1 (press 1 or 4). It takes 25 from your mana.' },
  // 69: the ammo box (the artilleryman's Other slot, standard issue): round shot, canister and spherical case shot to
  //     carry to any gun, and a little fire pot to heat round shot red hot, or to set canister burning (see AMMOBOX)
  { key: 'ammobox', name: 'Ammo Box', item: [6], price: 0, std: true,
    blurb: 'Standard issue. Five round shot, five canister and five spherical case shot, and a little fire pot. Take it up (4): R picks the round, click takes it in your arms to load into any gun, Q heats it in the fire first: red-hot shot deals terrible damage and sets the field ablaze; burning canister is a short, savage blast of fire.' },
  // 70: the portable mortar (the artilleryman's Other slot): set it down, man it (E), fire its shells; Q beside it packs it up
  { key: 'pmortar', name: 'Portable Mortar', item: [6], price: 40, noBot: true,
    blurb: 'A little coehorn mortar and 8 shells. Take it up (4) and click to set it down. E mans it: look where the shell should fall, click to fire, and it bursts for heavy damage all round. Q beside it packs it up again, with the shells left.' },
  // 71..74: what the new rounds do (their damage, and kill credit). Hotshot: a round shot heated red in the fire pot;
  //     case shot: a shell of musket balls that bursts in the air over the enemy; the portable mortar's shell; burning
  //     canister (per ball, falling off between falloff[0] and falloff[1] m)
  { key: 'hotshot', name: 'Hotshot', damage: 260, headMult: 1, bleed: 0, bleedTime: 1 },
  { key: 'caseshot', strong: true, name: 'Case Shot', damage: 0, headMult: 1, bleed: 3, bleedTime: 4 },
  { key: 'pmshell', name: 'Mortar Shell', damage: 0, headMult: 1, bleed: 0, bleedTime: 1 },
  { key: 'hotcan', name: 'Burning Canister', damage: 6, headMult: 1.3, bleed: 0, bleedTime: 1, pellets: 24, falloff: [4, 14], minFall: 0 },
  // ---- the cuirassier
  // 75: the saddle (the cuirassier's Other slot, standard issue): click with it in hand at a stable to call up a golem
  //     and ride it (see GOLEM)
  { key: 'saddle', name: 'Saddle', item: [7], price: 0, std: true,
    blurb: 'Standard issue. Ride the train to the field, take it up (4) at the stables beside your depot and click: a stone golem rises to carry you. E gets down and up again. Riding drains your mana.' },
  // 76: trampled under a golem (its damage, and kill credit)
  { key: 'golem', name: 'Golem', damage: 30, headMult: 1, bleed: 0, bleedTime: 1 },
  // ---- the Fallen update: the Juggernaut (unlocked by beating 10 waves of the Corrupted mode), and the corrupted
  // 77: the Juggernaut's knight's sword (his slot 2, standard issue): a long, broad blade, a good reach and a hard cut
  { key: 'knightsword', name: "Knight's Sword", melee: [8], price: 0, damage: 26, headMult: 1.6, bleed: 6, bleedTime: 4, reach: 3.0, cooldown: 0.8, rate: 0.8, struct: 1.4,
    blurb: 'Standard issue. A long, broad blade: 26 a cut (more to the head) with a good reach (3 m), at a steady pace.' },
  // 78: the Juggernaut's poleaxe (his slot 1, in place of a gun): an axe, a hammer and a spike on a long haft. It reaches
  //     very far and cleaves terribly, but it comes round very slowly.
  { key: 'poleaxe', strong: true, name: 'Poleaxe', slot1: [8], price: 0, damage: 62, headMult: 1.5, bleed: 10, bleedTime: 4, reach: 4.4, cooldown: 2.2, rate: 0.42, struct: 3,
    blurb: 'Standard issue. A great axe on a long haft: 62 a blow, with a huge reach (4.4 m), but it swings very slowly.' },
  // 79: the Juggernaut's shield (his Other slot, standard issue): held up, it stops every ball that comes at it from the
  //     front; a click shoves it into whoever is in front of him
  { key: 'shield', name: 'Kite Shield', item: [8], price: 0, std: true,
    blurb: 'Standard issue. Take it up (4) and hold it out: every ball, buckshot and canister ball coming at you from the front glances off. Click to bash whoever is before you: a little harm, and it staggers him.' },
  // 80: a corrupted soldier's claws (their damage is set by the wave; kill credit)
  { key: 'claws', name: 'Corrupted Claws', damage: 12, headMult: 1, bleed: 3, bleedTime: 3 },
  // 81: the shield's rim in the face (kill credit)
  { key: 'shieldbash', name: 'Shield Bash', damage: 8, headMult: 1, bleed: 0, bleedTime: 1 },
  // ---- the engineer's update
  // 82: the forgehammer (the engineer's slot 1, in place of the felling axe): a smith's great hammer. Every swing is very
  //     slow and very heavy. `forge`: hold the click to wind it up (FORGE): the longer, the harder, and a full blow to the
  //     head kills outright; right click held up parries, and whoever strikes into the parry is stunned.
  { key: 'forgehammer', name: 'Forgehammer', slot1: [3], price: 45, damage: 34, headMult: 1.6, bleed: 0, bleedTime: 1, reach: 2.6, cooldown: 2.4, rate: 0.4, struct: 4,
    forge: true,
    blurb: 'A smith\'s great hammer, carried in place of the felling axe. Very slow (2.4 s) and very heavy (34). Hold the click to wind it up: the longer you hold (up to 1.8 s), the harder it lands, and a full blow to the head kills outright. You walk slowly while winding up. Hold right click to parry: whoever strikes you meanwhile is stunned for 2 seconds.' },
  // 83: the trowel (the engineer's slot 2, in place of the hammer): it builds the same works, but Q lays sandbags
  //     rather than a barricade (STRUCTS.sandbags). `tool`: not a blade.
  { key: 'trowel', name: 'Trowel', melee: [3], price: 20, tool: true, trowel: true,
    blurb: 'A mason\'s trowel, carried in place of the hammer. It builds the same works, but Q lays a wall of sandbags rather than a barricade: far weaker, but balls and fire do nothing to it. Only blades, blasts and cannon shot wear it down.' },
  // 84: the infernal (the engineer's Other slot): a landmine. Click to plant it (INFERNAL.plant s, standing still); it
  //     waits in the earth till an enemy treads on it, and bursts. One a life. (Its damage, and kill credit.)
  { key: 'infernal', name: 'Infernal', item: [3], price: 30, uses: 1, noBot: true, damage: 110, headMult: 1, bleed: 0, bleedTime: 1,
    blurb: 'An infernal machine: a shell packed with powder and a pressure fuse. Take it up (4) and click to dig it in (3 seconds, standing still). It lies in the ground till an enemy steps on it, then bursts for up to 110 (5.5 m; a wall shields you). Your side sees it; the enemy only from close by. One a life.' },
  // ---- the Naval map (Hampton Roads)
  // 85: drowned (kill credit goes to whoever wounded him last, if anyone did)
  { key: 'drowned', name: 'Drowned', damage: 0, headMult: 1, bleed: 0, bleedTime: 1 },
  // 86: an ironclad's grapeshot: nine heavy balls in a canvas stand that bursts at the muzzle, a tighter, longer cone
  //     than canister (per ball, falling off between falloff[0] and falloff[1] m). It carries its own charge.
  { key: 'grapeshot', strong: true, name: 'Grapeshot', damage: 38, headMult: 1.3, bleed: 4, bleedTime: 4, pellets: 9, falloff: [35, 150], minFall: 0.35 },
  // 87: chain shot: two balls chained together, whirling end over end. A wide swath, cutting down men and timber, but it
  //     flies wild and drops quickly. It needs an empty charge loaded first.
  { key: 'chainshot', name: 'Chain Shot', damage: 95, headMult: 1, bleed: 6, bleedTime: 4 },
  // 88: bar shot: two half balls on an iron bar: a narrower swath than chain shot but heavier, and it smashes wood
  { key: 'barshot', name: 'Bar Shot', damage: 115, headMult: 1, bleed: 4, bleedTime: 4 },
  // 89: an empty charge fired alone: no ball, but the muzzle blast still maims whoever stands before the gun
  { key: 'blank', name: 'Muzzle Blast', damage: 30, headMult: 1, bleed: 0, bleedTime: 1 },
  // 90: prepackaged powder (the seaman's Other slot): paper cartridges in an oilskin pouch (see PREPACK)
  { key: 'prepack', name: 'Prepackaged Powder', item: [1], price: 25, passive: true,
    blurb: 'Six paper cartridges, measured out ashore and sealed in an oilskin pouch, in place of the powder flask. Each one loads your gun once, whatever it is, and 20% quicker; the wet can\'t get at them, so you never go soggy. Ignis and the fire grenade tear one open for their powder. Refilled when you respawn and at your station. Worn, not used.' },
  // ---- the Juggernaut's armoury
  // 91: the mace (the Juggernaut's slot 2, in place of the knight's sword): a flanged iron head on a short haft. Less
  //     reach and less bite than the sword, but `shatter`: against armour (plate, siege armour) most of the blow gets
  //     through, and enough blows break the armour for good (see SHATTER).
  { key: 'mace', name: 'Mace', melee: [8], price: 35, damage: 20, headMult: 1.6, bleed: 2, bleedTime: 3, reach: 2.4, cooldown: 0.78, rate: 0.82, struct: 2,
    shatter: true,
    blurb: 'A flanged iron mace, carried in place of the knight\'s sword. Shorter (2.4 m) and lighter (20 a blow), but armour does little against it: plate and siege armour let most of the blow through, and four blows shatter them for the rest of that life.' },
  // 92: the Magicpiercer (the Juggernaut's slot 1, in place of the poleaxe): a magical Gatling gun. `gatling`: it must
  //     be set up on its tripod first (GATLING.setup s; Q again packs it), then the trigger held winds the barrels up
  //     (GATLING.spin s) before it fires, a round every `rof` s while held. `noReload`: the hopper holds `cap` rounds a
  //     life, and that is all.
  { key: 'magicpiercer', name: 'Magicpiercer', cls: 8, price: 70, damage: 6, headMult: 1.5, bleed: 0.5, bleedTime: 2, range: 120, reload: 0, cap: 300, rof: 0.055, hip: 0.028, ads: 0.022, zs: 1, powder: 0,
    tripod: true, gatling: true, noReload: true, noBot: true,
    blurb: 'A Gatling gun bored with runes, carried in place of the poleaxe. Q sets it up (5 s: the tripod, the barrels, the hopper); hold the click and the barrels wind up for nearly 3 seconds, then it spits 18 arcane rounds a second while you hold. 300 rounds a life, and no reload. You can\'t move while it is set up.' },
  // ---- the crossbow, the breech revolver and the bridle
  // 93: the crossbow (the Juggernaut's slot 1, in place of the poleaxe): three bolts in a box magazine, a decent reload,
  //     and little harm, but every bolt bleeds and `bolt`: it flies as a fast projectile (BOLT), not a hitscan ball. A
  //     bolt that strikes stays in the wound until a Warlock heals it, and saps the victim's mana (see boltMana).
  { key: 'crossbow', name: 'Crossbow', cls: 8, price: 40, damage: 6, headMult: 1.5, bleed: 9, bleedTime: 5, range: 110, reload: 5, cap: 3, rof: 0.55, hip: 0.018, ads: 0.003, zs: 0.82, powder: 0,
    bolt: true, noBot: true,
    blurb: 'A steel crossbow with a box of three bolts, carried in place of the poleaxe. Each bolt does little harm (6) but bleeds, and it flies (fast, but not in an instant). A bolt stays in the wound until a Warlock heals it: every bolt stuck in a man takes 15% off his mana and 25% off how fast it comes back. 5-second reload.' },
  // 94: the breech revolver (the officer's): `breech`: hold right click to charge the chambers one by one (up to six),
  //     let go to fire them all at once. Its first two reloads a life swap the whole cylinder (quick); after that it is
  //     loaded chamber by chamber, slower than the revolver. Firing heats it (BREECH): too hot, it burns you and must cool.
  { key: 'breechrev', name: 'Breech Revolver', cls: 2, price: 40, damage: 8, headMult: 1.5, bleed: 1, bleedTime: 2, range: 100, reload: 5.5, cap: 6, rof: 0.3, hip: 0.03, ads: 0.006, pistol: true, powder: 1,
    breech: true, noBot: true,
    blurb: 'A breech-loading six-gun. Hold right click to charge its chambers (up to six), let go to fire them all at once. Its first two reloads a life swap the whole cylinder in a moment; after that it is loaded chamber by chamber, slower than the revolver. Firing heats it, a fan of shots most of all: overheat it and it burns your hand, and it must cool for 20 seconds.' },
  // 95: the bridle (the cuirassier's slot 1, in place of a gun): with it, F while riding a golem takes it into the air
  //     (GOLEM.fly). Flying drains mana quicker. F again lands it first, then it walks on.
  { key: 'bridle', name: 'Bridle', slot1: [7], price: 35, bridle: true, noBot: true,
    blurb: 'A rune-stitched bridle, carried in place of a gun. Riding a golem, press F and it takes to the air: Space climbs, C dives, and it flies faster than it gallops, but drains your mana far quicker. F again brings it down to land.' },
  // 96: the Prototype: a magic-propelled rifle, the dearest thing the gunsmith sells. No powder (`powder: 0`): every
  //     reload is paid in mana instead (`manaReload`), and it loads in next to no time. Hits about as hard as a carbine.
  //     The water can't spoil it (no powder to soak).
  { key: 'prototype', name: 'Prototype', cls: 0, price: 100, damage: 19, headMult: 1.3, bleed: 3, bleedTime: 4, range: 200, reload: 0.6, cap: 1, rof: 0, hip: 0.02, ads: 0.0035, zs: 0.95, powder: 0,
    manaReload: 30, noBot: true,
    blurb: 'A magic-propelled rifle, the dearest thing in the shop. Needs no powder and reloads in 0.6 seconds, hitting about as hard as a carbine (19). But every reload costs 30 mana.' },
];
// p.weapon holds the slot in hand: GUN (the class's firearm) or SABRE.
export const MUSKET = 0, SABRE = 1, BLUNDERBUSS = 2, REVOLVER = 3, CARBINE = 4, NAVY_PISTOL = 5, DOUBLE_PISTOL = 6, RIFLE = 7;
export const SPELLBOOK = 8, IGNIS = 9, FLAMES = 10, GRENADE_W = 11;
export const AXE = 12, BUILD_HAMMER = 13, FIFE_W = 14, STAKES_W = 15, MEND_W = 16;
// carried things: they take slots 4 and 5 while you have them (an artilleryman's own swab is his slot 1)
export const SWAB_W = 17, SHOT_W = 18, CANNON_W = 19, LIGHTNING_W = 20, CANISTER_W = 21;
export const HORSE_PISTOL = 22, MOUSQUETON = 23, FUSIL = 24, BRASS_PISTOL = 25, HAND_AXE = 26, FUSIL_BURST = 27;
export const PIKE = 28, PICKAXE = 29, HEAVY_SABRE = 30, SPADE = 31, BOARD_AXE = 32, BOARD_PIKE = 33, KNIFE = 34, DAGGER_W = 35, NUMB_W = 36;
export const BAYONET = 37, SWORD_BAYONET = 38, RIFLE_BAYONET = 39, DOPPEL = 40, DOPPEL_TOP = 41, DOPPEL_LOW = 42, PLUG_BAYONET = 43;
export const REPEATER = 44, DBL_BUSS = 45, AXE_GUN = 46, AXE_GUN_AXE = 47, VOLLEY = 48, MORTAR_W = 49, SCALPEL = 50;
export const DRUM_W = 51, BUGLE_W = 52, HORN_W = 53;
// the Other slot (slot 4) and its items
export const ITEM_W = 54, TAR_I = 55, CANTEEN_I = 56, BANDAGES_I = 57, MALT_I = 58, SPYGLASS_I = 59, STANDARD_I = 60, SIEGE_I = 61, TOME_I = 62;
// the officer's update, and the Warlock's and the artilleryman's new things
export const STEEL_REV = 63, PISTOL_BAYONET = 64, STOCK_I = 65, SPONTOON = 66, ORN_KNIFE = 67, MAGIC_I = 68, AMMOBOX_I = 69, PMORTAR_I = 70;
export const HOTSHOT_W = 71, CASESHOT_W = 72, PMSHELL_W = 73, HOTCAN_W = 74;
// the cuirassier's saddle (his Other slot), and a golem's hooves (kill credit)
export const SADDLE_I = 75, GOLEM_W = 76;
// the Fallen update: the Juggernaut's sword, poleaxe and shield; the corrupted's claws, and the shield's bash
export const KNIGHT_SWORD = 77, POLEAXE = 78, SHIELD_I = 79, CLAW_W = 80, SHIELD_BASH_W = 81;
// the engineer's update: the forgehammer, the trowel and the infernal
export const FORGEHAMMER = 82, TROWEL = 83, INFERNAL_I = 84;
// the Naval map: drowned (kill credit), the ironclads' grape, chain and bar shot and a blank's muzzle blast; the
// seaman's prepackaged powder
export const DROWN_W = 85, GRAPE_W = 86, CHAIN_W = 87, BAR_W = 88, BLANK_W = 89, PREPACK_I = 90;
// the Juggernaut's armoury: the mace (slot 2) and the Magicpiercer (slot 1)
export const MACE = 91, MAGICPIERCER = 92;
// the crossbow (the Juggernaut's), the breech revolver (the officer's) and the bridle (the cuirassier's)
export const CROSSBOW = 93, BREECH_REV = 94, BRIDLE = 95;
// the Prototype: a magic-propelled rifle loaded with mana rather than powder
export const PROTOTYPE = 96;
// The crossbow's bolt: it flies at `speed` m/s, dropping under `grav`, for at most `life` s. A man holds no more than
// `max` bolts stuck in him; each takes `mana` off his mana cap and `regen` off its rate (no lower than `minMana` and
// `minRegen` of them).
export const BOLT = { speed: 95, grav: 3.5, life: 2.5, max: 6, mana: 0.15, regen: 0.25, minMana: 0.1, minRegen: 0.1 };
export const boltMana = (n) => ({
  max: Math.max(BOLT.minMana, 1 - BOLT.mana * Math.max(0, n | 0)),
  regen: Math.max(BOLT.minRegen, 1 - BOLT.regen * Math.max(0, n | 0)),
});
// The breech revolver: right click held charges a chamber every `charge` s; let go, they all fire together, flying
// `fanSpread`x as wide. Its first `quick` reloads a life take `fast` s (the cylinder swapped whole); later ones take the
// gun's own reload. Every round fired heats it by `heat` (`fan` a round in a fan of shots); past `max` it burns its
// owner (a little fire) and is locked for `lock` s while it cools. Otherwise it sheds `cool` a second, starting `delay`
// s after the last shot.
export const BREECH = { charge: 0.2, fanSpread: 1.7, quick: 2, fast: 1.1, heat: 7, fan: 12, max: 100, lock: 20, cool: 9, delay: 0.8 };
// its heat now (0..max), from the heat `h` it had at `at` (ms), and the lock it is cooling under until `lock` (ms)
export function breechHeat(h, at, lock, now) {
  if (lock > now) return BREECH.max * Math.min(1, (lock - now) / (BREECH.lock * 1000));
  return Math.max(0, (h || 0) - BREECH.cool * Math.max(0, (now - (at || 0)) / 1000 - BREECH.delay));
}
// The mace against armour: plate and siege armour let `through` of its blow in (instead of their usual share), and
// `blows` blows from maces shatter a man's armour for the rest of his life (it no longer turns anything).
export const SHATTER = { through: 0.85, blows: 4 };
// The Magicpiercer: `setup` s to set it up (the tripod unfolded, the barrel cluster seated, the hopper hooked on: the
// stages split at `stages`), `pack` s to pack it away; held, the barrels take `spin` s to wind up before the first round,
// and `spinDown` s to run down when let go. `slack`: rounds the server lets a gunner run ahead of the barrels (for lag).
export const GATLING = { setup: 5, pack: 3.5, spin: 2.7, spinDown: 1.6, stages: [0.4, 0.75], slack: 6 };
// how long a gun takes to set up on its tripod, and to pack it away (the volley gun, or the Magicpiercer)
export const setupOf = (W) => (W && W.gatling ? GATLING.setup : TRIPOD.setup);
export const packOf = (W) => (W && W.gatling ? GATLING.pack : TRIPOD.pack);
// Prepackaged powder: in place of a flask, `carts` paper cartridges a life (and refilled at the station). Each one loads
// the gun once, whatever it is, in `reload`x the time; the wearer never goes soggy. Ignis and the fire grenade tear one
// open for their powder.
export const PREPACK = { carts: 6, reload: 0.8 };
// what a round costs from the flask
export const powderPer = (W) => (W.powder ? W.powder : 0);
// the hammer is the engineer's slot-2 tool (standard issue), so the trowel can be swapped back for it
WEAPONS[BUILD_HAMMER].melee = [3];
WEAPONS[BUILD_HAMMER].tool = true;
WEAPONS[BUILD_HAMMER].blurb = 'Standard issue. With it out, Q, E and R lay out a barricade, stakes or caltrops; click to set the frame down, then hold the click on it to hammer it up.';
// The forgehammer: `full` s of winding up for the hardest blow, which hits `max`x as hard (and kills outright to the
// head). Winding up, you walk at `slow` of your speed. Parrying (right click held), you walk at `parrySlow` of it, can't
// swing, and a blade that strikes you from within `arc` radians of where you face does nothing: its wielder is stunned
// for `stun` s. A parry can be raised again `cd` s after it is lowered.
export const FORGE = { full: 1.8, max: 2.6, slow: 0.45, parrySlow: 0.6, arc: 1.25, stun: 2, cd: 0.4 };
// The infernal: dug in over `plant` s within `reach` m ahead (you may move no more than `budge` m meanwhile); it arms
// `arm` s later. An enemy stepping within `trigger` m of it sets it off: up to `damage` within `radius` m (a wall
// shields you), and a little fire. The enemy sees it only within `seen` m.
export const INFERNAL = { plant: 3, reach: 1.1, budge: 0.8, arm: 1.2, trigger: 1.05, radius: 5.5, damage: 110, seen: 5 };
// the fife is one of the musician's instruments too (standard issue), so a drum, bugle or horn can be swapped back for it
WEAPONS[FIFE_W].slot1 = [5];
WEAPONS[FIFE_W].instrument = 'fife';
WEAPONS[FIFE_W].blurb = 'Standard issue. Hold the click to play: comrades nearby reload half again as fast and build quicker.';
// The bayonet Q fixes to this gun (with this slot-2 blade carried, and the doppel plugged or not), or -1 for none:
// the musket's socket bayonet, the sword bayonet on the rifle, the plug bayonet in the doppel; the axe gun's axe.
export function bayonetFor(gun, blade, plug) {
  if (WEAPONS[gun] && WEAPONS[gun].fixBlade != null) return WEAPONS[gun].fixBlade;
  if (gun === MUSKET) return BAYONET;
  if (gun === RIFLE && blade === SWORD_BAYONET) return RIFLE_BAYONET;
  if (gun === DOPPEL && plug) return PLUG_BAYONET;
  return -1;
}
// Which weapon a gun's next shot fires as: a doppel fires its top barrel first (and only that one when plugged),
// then the bottom one. Any other gun is itself.
export function barrelOf(gun, ammo, plug) {
  const W = WEAPONS[gun];
  if (!W || !W.barrels) return gun;
  return plug || ammo >= W.cap ? W.barrels[0] : W.barrels[1];
}
// a gun's numbers as carried: a plugged doppel has only its top barrel to load (one round, at a barrel's pace)
const _plugged = new Map();
export function gunStats(gun, plug) {
  const W = WEAPONS[gun];
  if (!plug || !W || !W.plug) return W;
  if (!_plugged.has(gun)) _plugged.set(gun, { ...W, cap: 1, reload: W.reload / W.cap });
  return _plugged.get(gun);
}
// does a thrusting blade thrust on this swing? (`cuts`: the swings left and right are cuts instead)
export const thrustsOn = (W, dir) => !!W && !!W.thrust && !(W.cuts && dir <= 1);
// the felling axe is an engineer's slot-1 piece too (standard issue), so his pickaxe and spade can be swapped back for it
WEAPONS[AXE].slot1 = [3];
// the sabre is no longer the only blade: an engineer swings an axe. `struct`: damage multiplier against structures.
WEAPONS[SABRE].rate = 1;
WEAPONS[SABRE].struct = 1;
export const GUN = MUSKET;
// every firearm (anything with an effective range), and the ones the gunsmith sells
export const GUNS = WEAPONS.map((w, i) => i).filter((i) => WEAPONS[i].range && !WEAPONS[i].barrel && !WEAPONS[i].item);
// every firearm with a model of its own, the Other slot's guns (the magician pistol) included
export const FIREARMS = WEAPONS.map((w, i) => i).filter((i) => WEAPONS[i].range && !WEAPONS[i].barrel);
// blades a class can carry in slot 2 instead of the sabre
export const BLADES = WEAPONS.map((w, i) => i).filter((i) => WEAPONS[i].melee);
// blades a class can carry in slot 1 instead of its gun (or the felling axe)
export const PICKS = WEAPONS.map((w, i) => i).filter((i) => WEAPONS[i].slot1);
// the items for the Other slot
export const ITEMS = WEAPONS.map((w, i) => i).filter((i) => WEAPONS[i].item);
export const SHOP = [...GUNS, ...BLADES, ...PICKS, ...ITEMS].filter((i) => WEAPONS[i].price > 0 && !WEAPONS[i].retired);
// can this class carry item g in its Other slot?
export const itemFits = (g, cls) => !!WEAPONS[g] && !!WEAPONS[g].item && WEAPONS[g].item.includes(cls);
// the item a class carries in its Other slot (from `items`, one per class), or -1 for none
export function itemOf(cls, items) {
  const c = CLASSES[cls] ? cls : 0;
  const g = items && items[c];
  return itemFits(g, c) ? g : -1;
}
// standard issue in the Other slot: the artilleryman's ammo box (`std`); every other class starts with it empty
export const defaultItems = () => CLASSES.map((c, i) => ITEMS.find((g) => WEAPONS[g].std && itemFits(g, i)) ?? -1);
// the item a class carries as a gun in slot 1 (the Warlock's magician pistol), or -1
export function itemGunOf(cls, items) {
  const c = CLASSES[cls] ? cls : 0;
  const g = itemOf(c, items);
  return g >= 0 && WEAPONS[g].gun && (CLASSES[c].slot1 === 'none') ? g : -1;
}
// a firearm's ball (or shot, or canister), as siege armour sees it; and a blade
export const isBullet = (w) => !!WEAPONS[w] && ((!!WEAPONS[w].range && !WEAPONS[w].mortar) || !!WEAPONS[w].barrel || w === CANISTER_W || w === HOTCAN_W || w === CASESHOT_W || w === GRAPE_W);
export const isBladeW = (w) => !!WEAPONS[w] && !!WEAPONS[w].reach;
// can this class carry this blade in slot 2?
// (a class whose slot 2 is a tool, the engineer's hammer or trowel, carries no sabre there)
export const bladeFits = (b, cls) => (b === SABRE ? !(CLASSES[cls] && CLASSES[cls].slot2 === 'hammer') : !!WEAPONS[b] && !!WEAPONS[b].melee && WEAPONS[b].melee.includes(cls));
// can this class carry this blade in slot 1?
export const slot1Fits = (g, cls) => !!WEAPONS[g] && !!WEAPONS[g].slot1 && WEAPONS[g].slot1.includes(cls);
// a blade's numbers in the grip it is held in (`alt`: the boarding axe turned about to the spike)
export const bladeStats = (w, alt) => (alt && WEAPONS[w] && WEAPONS[w].alt ? { ...WEAPONS[w], ...WEAPONS[w].alt } : WEAPONS[w]);
// which slot holds blade w: the slot-1 blades (an engineer's axe, a pike...) or slot 2
export const slotOfBlade = (w) => (WEAPONS[w] && (WEAPONS[w].slot1 || WEAPONS[w].fixed != null) ? MUSKET : SABRE);
// Hamstrung (the heavy sabre's side cuts): you move at `slow` of your speed. Stunned (the pocket knife's bash): you
// can neither move nor attack.
export const AFFLICT = { slow: 0.5 };

// The fusil's packed charge. Holding R pours powder in: `load` runs 0..1 in `fill` seconds, using up to `powder` from the
// flask, and the shot hits (1 + mult * load) times as hard. Past `risky` a shot may backfire (chance rising to `chance`
// near a full load), hurting only you; firing a full load (`full` or more) blows the gun apart, hurting you and everyone near.
// A full charge just sits in the gun until it is fired.
export const PACK = {
  fill: 3, powder: 24, mult: 3, risky: 0.5, chance: 0.7, full: 0.98,
  backfire: [10, 30], // self damage: a + b * load
  boom: { self: 55, damage: 50, radius: 5.5 },
};
export const fusilMult = (load) => 1 + PACK.mult * Math.max(0, Math.min(1, load));
export const backfireChance = (load) => (load <= PACK.risky ? 0 : PACK.chance * ((Math.min(1, load) - PACK.risky) / (1 - PACK.risky)) ** 2);

// Every class has three slots: 1 (`slot1`: its gun, or an axe, a fife, or nothing), 2 (`slot2`: the sabre or a hammer)
// and 3 (a spellbook; `grimoire` for the Warlock's master copy). A class without a gun still carries the musket's
// numbers internally (`gun`), but can never load or fire it.
export const CLASSES = [
  { key: 'infantry', name: 'Infantry', gun: MUSKET, blurb: 'The backbone of the army. Rifled musket: hard-hitting and accurate at long range, with the full 8-second reload.' },
  { key: 'seaman', name: 'Seaman', gun: BLUNDERBUSS, blurb: 'A brawler off the gunboats. Blunderbuss: a cone of shot that wrecks anyone up close, then an 11-second reload.' },
  { key: 'officer', name: 'Officer', gun: REVOLVER, charge: true, blurb: 'Leads from the front. Six-shot revolver: quick but light. Damage builds Charge; when it is full, press Q with the sabre drawn.' },
  { key: 'engineer', name: 'Engineer', gun: MUSKET, slot1: 'axe', slot2: 'hammer', blade: BUILD_HAMMER, blurb: 'Digs in and holds the line. A felling axe that hits like a train (slow, deadly to the head) and a hammer: with it out, Q, E and R lay out a barricade, stakes or caltrops, then click to build.' },
  { key: 'warlock', name: 'Warlock', gun: MUSKET, slot1: 'none', grimoire: true, blurb: 'A master of the book, and nothing else. A sabre, and the red master grimoire: every spell for less mana, faster mana, and a fifth glyph, Mend (press Q in the book), whose power is not yet known.' },
  { key: 'musician', name: 'Musician', gun: MUSKET, slot1: 'fife', blurb: 'Keeps the regiment\'s spirits up. A sabre, and a fife: hold the click to play, and every comrade nearby reloads and builds faster.' },
  { key: 'artillery', name: 'Artilleryman', gun: MUSKET, slot1: 'swab', blurb: 'Serves the big guns. A sabre, and his own brass-bound swab, which cleans and rams a cannon more than twice as fast as the common swab lying by the gun. Fetch a round shot from the pile of balls by the gun, or canister from its crate, and let fly.' },
  { key: 'cuirassier', name: 'Cuirassier', gun: MUSKET, slot1: 'none', optGuns: [CARBINE, FUSIL], unlockWins: 5, cuirass: true, blade: HEAVY_SABRE,
    blurb: 'Heavy cavalry in a steel cuirass: blades barely bite, balls a little less, but it leaves room for only 75 powder. A heavy sabre, and a saddle: call up a stone golem at the stables and ride down the enemy. Carries a carbine or fusil if you own one.' },
  // the Fallen update: earned by beating 10 waves of the Corrupted mode (`unlockWaves`). Plate armour (`plate`: see PLATE),
  // no magic at all (`nobook`: no spellbook in slot 3; `nomagic`: the enemy's spells can't touch him either), a poleaxe in
  // slot 1 (`pick`), a knight's sword in slot 2 and a shield in the Other slot. Bots never take this class.
  { key: 'juggernaut', name: 'Juggernaut', gun: MUSKET, slot1: 'none', pick: POLEAXE, blade: KNIGHT_SWORD, optGuns: [MAGICPIERCER, CROSSBOW], unlockWaves: 10, plate: true, nobook: true, nomagic: true,
    blurb: 'A knight in full plate: balls, blades and blasts barely dent him, but fire gets under the plate and roasts him. No magic at all, and none can be worked on him by the enemy. A poleaxe with a terrible reach and a terrible slowness, a knight\'s sword, and a shield that turns every ball from the front.' },
];
// The Juggernaut's plate: everything but fire does `damage`x; fire (burning, tar, red-hot shot, burning canister) does
// `fire`x, and a little fire on him becomes a blaze. He walks at `speed` of a soldier's pace.
export const PLATE = { damage: 0.35, fire: 1.6, speed: 0.9 };
// the fire that gets under plate (as opposed to the spells, which can't touch a Juggernaut at all)
export const FIRE_WEAPONS = new Set([FLAMES, TAR_I, HOTSHOT_W, HOTCAN_W]);
// the spells a Juggernaut shrugs off when the enemy works them on him
export const MAGIC_WEAPONS = new Set([IGNIS, LIGHTNING_W, DAGGER_W, GRENADE_W]);
export const plated = (cls) => !!(CLASSES[cls] && CLASSES[cls].plate);
export const noMagic = (cls) => !!(CLASSES[cls] && CLASSES[cls].nomagic);
export const hasBook = (cls) => !(CLASSES[cls] && CLASSES[cls].nobook);
// The shield held up: a ball coming at him from within `arc` radians of the way he faces glances off. A click bashes
// the enemy before him (within `reach` m, `cone` rad of his aim) for SHIELD_BASH_W's damage, staggering him for `stun`
// s, once every `cd` s.
export const SHIELD = { arc: 1.25, reach: 2.2, cone: 0.75, stun: 0.7, cd: 0.9 };
// what each slot holds for a class: slot1 'gun' | 'axe' | 'fife' | 'swab' | 'none' | 'melee'; slot2 'sabre' | 'axe' | 'hammer' | 'melee'.
// `blade` (a weapon id) is the slot-2 blade this soldier picked for the class (SABRE, HAND_AXE or one of BLADES); a
// hand axe in slot 2 shows as 'axe' with `hatchet: true`, the newer blades as 'melee'. `pick` is the slot-1 blade
// picked instead of the gun (or the felling axe), from PICKS, shown as 'melee'. w1 / w2: the blade (weapon id) in
// slot 1 / 2, or -1 if that slot holds no blade.
// `fix`: a bayonet fixed to the gun (see bayonetFor), or -1: slot 1 is then that blade, and the sword bayonet, fixed
// to the rifle, leaves slot 2 empty ('none').
// `items` (one per class): a Warlock carrying the magician pistol in his Other slot has it in slot 1 ('gun').
export function kitOf(cls, blade, pick = -1, fix = -1, items = null) {
  const ci = CLASSES[cls] ? cls : 0, c = CLASSES[ci];
  let slot1 = c.slot1 || 'gun', slot2 = c.slot2 || 'sabre', hatchet = false, w1 = -1, w2 = -1, bridle = false;
  // the engineer's trowel in place of his hammer: Q lays sandbags, not a barricade
  const trowel = slot2 === 'hammer' && blade === TROWEL && bladeFits(TROWEL, ci);
  if (slot1 === 'none' && items && itemGunOf(ci, items) >= 0) slot1 = 'gun';
  // the cuirassier: slot 1 is empty unless his loadout names a carbine or fusil he owns (handed in as `pick`)
  if (slot1 === 'none' && c.optGuns && c.optGuns.includes(pick)) slot1 = 'gun';
  if (slot1 === 'axe') w1 = AXE;
  // a musician's instrument: slot 1 still plays ('fife'), `inst` says which instrument it is
  let inst = slot1 === 'fife' ? FIFE_W : -1;
  if (pick !== AXE && slot1Fits(pick, ci)) {
    if (WEAPONS[pick].instrument) { if (slot1 === 'fife') inst = pick; }
    // the cuirassier's bridle: nothing in hand, but his golem can fly
    else if (WEAPONS[pick].bridle) bridle = true;
    else { slot1 = 'melee'; w1 = pick; }
  }
  if (slot2 === 'sabre') {
    w2 = SABRE;
    if (blade === HAND_AXE && bladeFits(HAND_AXE, ci)) { slot2 = 'axe'; hatchet = true; w2 = HAND_AXE; }
    else if (blade !== SABRE && blade !== HAND_AXE && bladeFits(blade, ci)) { slot2 = 'melee'; w2 = blade; }
  }
  const B = WEAPONS[fix];
  if (B && B.fixed != null && slot1 === 'gun') {
    slot1 = 'melee'; w1 = fix;
    if (B.from != null && w2 === B.from) { slot2 = 'none'; w2 = -1; }
  }
  // `knife`: the pocket knife (or the officer's ornamental knife) is carried, and the book knows Hide.
  // `officer`: the book knows Charge; `chargeSize`: the places the Charge glyph fills (two with the ornamental knife);
  // `chargeLess`: how much less mana it costs (the spontoon)
  const B1 = WEAPONS[w1], B2 = WEAPONS[w2];
  return {
    slot1, slot2, trowel, bridle, forge: !!(B1 && B1.forge), grimoire: !!c.grimoire, hatchet, w1, w2, knife: !!((B1 && B1.hide) || (B2 && B2.hide)), inst, book: !c.nobook,
    officer: !!c.charge, chargeSize: (B2 && B2.chargeSize) || (B1 && B1.chargeSize) || 3, chargeLess: (B1 && B1.chargeLess) || (B2 && B2.chargeLess) || 0,
  };
}
// the instrument a class carries (FIFE_W, DRUM_W, BUGLE_W or HORN_W), or -1 for a class without one
export const instrumentOf = (cls, loadout) => kitOf(cls, undefined, pickOf(cls, loadout)).inst;
// does this class (carrying slot-1 pick `pick`) have a firearm in slot 1?
export const hasGun = (cls, pick) => kitOf(cls, undefined, pick).slot1 === 'gun';
// the blade in hand for a slot, or -1 if that slot holds no blade
export function meleeIn(cls, slot, blade, pick, fix = -1) {
  const k = kitOf(cls, blade, pick, fix);
  return slot === SABRE ? k.w2 : slot === MUSKET ? k.w1 : -1;
}
// The slot-1 blade a class carries in place of its gun (or felling axe), or -1.
export function pickOf(cls, loadout) {
  const c = CLASSES[cls] ? cls : 0;
  const g = loadout && loadout[c];
  if (CLASSES[c].optGuns && CLASSES[c].optGuns.includes(g)) return g;
  if (g !== AXE && slot1Fits(g, c)) return g;
  // a class whose slot 1 is a blade of its own (the Juggernaut's poleaxe)
  return CLASSES[c].pick != null ? CLASSES[c].pick : -1;
}
export const defaultLoadout = () => CLASSES.map((c) => c.gun);
export const defaultBlades = () => CLASSES.map((c) => (c.blade != null ? c.blade : SABRE));
// The slot-2 blade a class carries: its pick if that suits the class, else the sabre.
export function bladeOf(cls, blades) {
  const c = CLASSES[cls] ? cls : 0;
  const b = blades && blades[c];
  return bladeFits(b, c) ? b : CLASSES[c].blade != null ? CLASSES[c].blade : SABRE;
}
// The gun a class carries: its loadout pick if that suits the class, else standard issue.
// `items`: a Warlock's magician pistol (his Other slot) is his gun.
export function gunOf(cls, loadout, items = null) {
  const c = CLASSES[cls] ? cls : 0;
  if (items) { const ig = itemGunOf(c, items); if (ig >= 0) return ig; }
  const g = loadout && loadout[c];
  return WEAPONS[g] && gunFits(g, c) && !WEAPONS[g].retired ? g : CLASSES[c].gun;
}
// ============================================================== black powder
// Every soldier carries a powder flask. Loading a gun pours powder from it: `powder` on a gun is the cost of one
// round, so a revolver's six chambers take a little each and a blunderbuss takes a great fistful. The flask is
// refilled on respawning and at your own station. A short flask loads as many rounds as it can pay for.
export const POWDER = { max: 100, ignis: 6 };
// can class c carry gun g in slot 1? (its own guns, or a cuirassier's carbine or fusil)
export const gunFits = (g, c) => !!WEAPONS[g] && (WEAPONS[g].cls === c || (!!CLASSES[c] && !!CLASSES[c].optGuns && CLASSES[c].optGuns.includes(g)));
// The cuirassier's cuirass: blades do `melee`x, balls `shot`x, and it takes `powder` off the flask.
export const CUIRASS = { melee: 0.5, shot: 0.85, powder: 25 };
// (prepackaged powder: no flask at all, only its cartridges)
export const powderMax = (cls, items = null) => (items && itemOf(cls, items) === PREPACK_I ? 0 : POWDER.max - (CLASSES[cls] && CLASSES[cls].cuirass ? CUIRASS.powder : 0));
// The stone golems: called up at a stable (within `stable` m) with the saddle. Ridden, it runs at `walk` / `sprint` m/s and
// leaps `jump`, the rider sits `seat` m up, and it drains `drain` mana a second (at none, the rider is thrown off).
// Galloping (over `trample` m/s) through an enemy deals `damage` (no bleed), once a `cd` s per soldier, within `reach` m.
// `seat`: how far up the rider's model is drawn; `lift`: how far up that puts his eyes and hitbox; `h`: the height he
// needs to pass under something, mounted.
export const GOLEM = { stable: 7, walk: 11, sprint: 16, jump: 8.5, seat: 1.1, lift: 0.92, h: 2.6, drain: 6, trample: 6, damage: 30, cd: 1.0, reach: 1.35, mount: 3 };
// The bridle: a golem in the air flies at `speed` / `sprint` m/s, climbs and dives at `climb`, comes down at `land` when
// landing, no higher than `ceiling` m over the ground, and drains `drain` mana a second. Out of mana aloft, it is
// brought down (draining nothing) for up to `grace` s before the rider is thrown.
GOLEM.fly = { speed: 15, sprint: 21, climb: 7, land: 6, ceiling: 40, drain: 15, grace: 10 };
// the wins it takes to sign up for a class (the cuirassier: 5)
export const winsFor = (c) => (CLASSES[c] && CLASSES[c].unlockWins) || 0;
// the Corrupted waves it takes to sign up for a class (the Juggernaut: 10, beaten in one stand)
export const wavesFor = (c) => (CLASSES[c] && CLASSES[c].unlockWaves) || 0;
// `carts`: prepackaged cartridges in hand instead of a flask (or null): one loads every round missing, or nothing
export function powderPlan(W, ammo, powder, carts = null) {
  const missing = Math.max(0, W.cap - ammo);
  if (carts != null) return { n: carts > 0 || !W.powder ? missing : 0, cost: 0, cart: carts > 0 && missing > 0 && !!W.powder };
  const per = powderPer(W);
  const n = per > 0 ? Math.min(missing, Math.floor((powder + 1e-6) / per)) : missing;
  return { n, cost: n * per };
}

// Seconds to load one round of a perRound gun (or the whole reload otherwise).
export const roundTime = (W) => (W.perRound ? W.reload / W.cap : W.reload);

// Nickels: the currency the gunsmith takes.
export const NICKELS = { kill: 2, head: 1, win: 10, draw: 4 };

// Officer's Charge: a spell of his own (the Charge glyph), paid for with all his mana. For `duration` s he and every
// comrade within `radius` m move `speed`x as fast, swing `attack`x as fast and take `armor`x the harm.
// Its variants (the ornamental knife makes room on the page for a second glyph):
//   fly   (+ Float): every comrade near takes wing for `dur` s, and runs `speed`x as fast
//   stand (+ Stick): `dur` s of standing firm: sappers build `build`x as fast, everyone takes `armor`x the harm, and a
//                    soldier with a pike, bayonet or heavy blade can brace (E): crouched with the point out, he kills any
//                    enemy who runs onto it (within `reach` m beyond the blade, `cone` radians either side of it)
//   fire  (+ Ignis): `dur` s of fire discipline: guns load `reload`x the time, fly `spread`x as wide, hit `damage`x as
//                    hard, and every enemy they hit is marked (as by the spyglass) for `mark` s
//   stop  (+ Tempo): time stops for `dur` s: every enemy is frozen where he stands (and can't be harmed); balls fired
//                    meanwhile hang in the air and fly on, the way they were going, when time starts again
// `max` is kept for the bugle (CHARGE.max is no longer the officer's bar).
export const CHARGE = {
  max: 100, radius: 48, duration: 8, speed: 1.65, attack: 2, armor: 0.6,
  fly: { dur: 10, speed: 1.2 },
  stand: { dur: 20, build: 2, armor: 0.4, reach: 1.4, cone: 0.5 },
  fire: { dur: 18, reload: 0.6, spread: 0.45, damage: 1.3, mark: 6 },
  stop: { dur: 6 },
};
// what Charge costs an officer: all his mana (less the spontoon's discount)
export const chargeCost = (max, less = 0) => Math.max(1, Math.round(max - less));
// the blades that can be braced under Charge + Stick (in hand, slot 1 or 2)
export const bracesW = (w) => !!WEAPONS[w] && (!!WEAPONS[w].brace || w === BAYONET || w === RIFLE_BAYONET || w === PLUG_BAYONET || w === HEAVY_SABRE || w === PIKE || w === BOARD_PIKE);

// Guns have no hard range limit: a ball flies until it hits something (SHOT_REACH caps the raycast).
// Instead each gun's `range` is its effective range, and accuracy drops off past it: rangeSpread adds
// extra cone (radians) that grows with the square of distance / range, so a longer-ranged gun loses
// accuracy more slowly. At its effective range a gun picks up RANGE_DRIFT extra; at twice it, 4x that.
export const SHOT_REACH = 1000;
export const RANGE_DRIFT = 0.004;
export function rangeSpread(W, d) {
  const r = d / W.range;
  return RANGE_DRIFT * r * r;
}

// Damage multiplier for a pellet that travelled d metres.
export function pelletFalloff(W, d) {
  if (!W.falloff) return 1;
  const [a, b] = W.falloff;
  if (d <= a) return 1;
  return Math.max(W.minFall || 0, 1 - (d - a) / (b - a));
}

// Snapshot flag bits (shared with the client and bots)
export const F = {
  MOVE: 1, GROUND: 2, SIT: 4, DANCE: 8, SPRINT: 16, PIANO: 64,
  DEAD: 128, SABRE: 256, RELOAD: 512, ADS: 1024, BLEED: 2048, CHARGED: 4096, BOOK: 8192, FLAME: 16384,
  // set by the client
  CROUCH: 32, CLING: 262144, CLING_L: 524288, FLOATAIM: 1048576, LEAP: 2097152, STAMP: 4194304,
  // set by the server
  BURN: 32768, ENGULF: 65536, STICK: 131072, HOT: 8388608,
  // the gun floating over the shoulder, loading itself; a fire grenade in hand (and cooking)
  FLOATGUN: 16777216, GRENADE: 33554432, COOK: 67108864,
  // a musician playing the fife, and a soldier within earshot of one (quicker reloads and building)
  FIFE: 134217728, INSPIRED: 268435456,
  // a swab or a round shot in hand (picked up at a field gun)
  SWAB: 536870912, SHOT: 1073741824,
};
// flags the server owns (anything else in a client's flags is passed through)
export const SERVER_FLAGS = F.DEAD | F.SABRE | F.BLEED | F.CHARGED | F.BOOK | F.FLAME | F.BURN | F.ENGULF | F.STICK | F.HOT | F.FLOATGUN | F.GRENADE | F.COOK
  | F.FIFE | F.INSPIRED | F.SWAB | F.SHOT;

// The fife: comrades within `radius` m of a musician playing it reload `reload`x and build `build`x as fast.
export const FIFE = { radius: 14, reload: 1.5, build: 1.75 };
// The drum: comrades within `radius` m swing their blades `rate`x as fast.
export const DRUM = { radius: 14, rate: 1.35 };
// The French horn: comrades within `radius` m deal `damage`x the harm and regain mana `mana`x as fast.
export const HORN = { radius: 14, damage: 1.2, mana: 1.75 };
// The bugle: `max` damage dealt by the musician charges it; sounded, it gives him and every comrade within `radius` m
// `damage`x the harm for `dur` s.
export const BUGLE = { max: 120, radius: 16, dur: 10, damage: 2 };
// Floating Reload cast by a musician (who has no gun to load): his fife, drum or horn floats up over his shoulder and
// plays itself for `dur` s, as if he were playing it, while his hands are free for the sabre. (Not the bugle.)
export const FLOAT_INST = { dur: 12 };
// The volley gun's tripod: `setup` s to set it up, `pack` s to pack it away (you can't move meanwhile). Set up, its
// balls fly `spread`x as wide and hit `damage`x as hard.
export const TRIPOD = { setup: 1.2, pack: 3, spread: 0.35, damage: 1.35 };
// The hand mortar's shell: a `fuse` once lit, fired at `speed` (aimed `lift` above the crosshair). It bursts for up to
// `damage` (falling to nothing at `radius`; no bleed, no fire); burst in the gun, it deals `self` to the gunner.
export const MORTAR = { fuse: 3.5, speed: 26, lift: 0.14, damage: 50, radius: 5, self: 55 };

// ============================================================== magic
// Spells are inscribed with mouse flicks while holding right-click (book drawn), up to three per cast,
// then cast together with a left click. Index = the spell id sent over the wire.
export const SPELLS = [
  { key: 'ignis', name: 'Ignis', dir: 'up', color: '#ff7a2a' },
  { key: 'float', name: 'Float', dir: 'down', color: '#bfe9ff' },
  { key: 'tempo', name: 'Tempo', dir: 'right', color: '#ffd25a' },
  { key: 'stick', name: 'Stick', dir: 'left', color: '#9be06a' },
  // only the Warlock's master grimoire has the fifth glyph (Q: see bookKeys)
  { key: 'mend', name: 'Mend', dir: 'diag', color: '#ff4a6a', master: true },
  // a soldier carrying the pocket knife learns the sixth: Hide (E, or Q if it is his only extra glyph; or H). It is a heavy glyph:
  // it fills two of the page's three places (`size`).
  { key: 'hide', name: 'Hide', dir: 'diag-down', color: '#b48cff', knife: true, size: 2 },
  // only an officer's book has Charge (Q). It fills the whole
  // page, unless he carries the ornamental knife: then it takes two places (see kitOf's chargeSize).
  { key: 'charge', name: 'Charge', dir: 'diag', color: '#ffc23a', officer: true, size: 3 },
];
export const IGNIS_S = 0, FLOAT_S = 1, TEMPO_S = 2, STICK_S = 3, MEND_S = 4, HIDE_S = 5, CHARGE_S = 6;
// how many of the page's places a run of glyphs fills (Hide takes two; Charge three, or `chargeSize`)
export const glyphLoad = (seq, chargeSize = 3) => seq.reduce((n, i) => n + (i === CHARGE_S ? chargeSize : (SPELLS[i] && SPELLS[i].size) || 1), 0);
// does this soldier's book know glyph i? (Mend: the master grimoire; Hide: the pocket knife carried; Charge: an officer)
export const knowsGlyph = (i, grimoire, knife, officer = false) => !!SPELLS[i] && (!SPELLS[i].master || grimoire) && (!SPELLS[i].knife || knife) && (!SPELLS[i].officer || officer);
// The glyphs beyond the four flicks are inscribed with keys: Q is the class's own (Mend for the Warlock, Charge for the
// officer), E the pocket knife's Hide. A soldier with only Hide inscribes it with Q. Returns [Q glyph, E glyph] (-1: none).
export function bookKeys(kit) {
  const own = kit && kit.grimoire ? MEND_S : kit && kit.officer ? CHARGE_S : -1;
  const hide = kit && kit.knife ? HIDE_S : -1;
  return own >= 0 ? [own, hide] : [hide, -1];
}
export const MAX_GLYPHS = 3;
// regen per second; a master of the book (the Warlock) regains it faster and pays `master` of every cast's cost
export const MANA = { max: 100, regen: 2.5, masterRegen: 4, master: 0.8 };
export const manaRegen = (cls) => (kitOf(cls).grimoire ? MANA.masterRegen : MANA.regen);
// mana after regenerating from `base` (stored at time `at`, ms) up to time `now` (ms), up to `max`
export const manaAt = (base, at, now, regen = MANA.regen, max = MANA.max) => Math.min(max, base + (regen * Math.max(0, now - at)) / 1000);
// A soldier's mana supply as carried: the gun in slot 1 (a repeater halves it) and the slot-2 blade (the surgical
// knife raises it, and quickens it) change the class's numbers. `horn`: within earshot of a French horn.
// Returns { max, regen }.
// x: the Other slot's part in it: {items (one per class), water (a canteen drunk), rally (0..1: a standard's strength nearby)}.
// Siege armour halves the mana; the advanced spell technique, a drink of water and a standard nearby quicken it.
// x.stock: the revolver stock is fixed to the gun (its mana comes back slower); x.malt: 1 high on malt, -1 crashing.
// The magician pistol costs the Warlock some of his mana.
export function manaFor(cls, loadout, blades, horn = false, x = null) {
  const items = x ? x.items : null;
  const k = kitOf(cls, bladeOf(cls, blades), pickOf(cls, loadout), -1, items);
  const G = k.slot1 === 'gun' ? WEAPONS[gunOf(cls, loadout, items)] : null, B = WEAPONS[k.w2];
  const it = x ? itemOf(cls, x.items) : -1;
  // crossbow bolts stuck in him sap it
  const bm = boltMana(x ? x.bolts : 0);
  const max = Math.round(MANA.max * ((G && G.manaCap) || 1) * ((B && B.manaCap) || 1) * (it === SIEGE_I ? SIEGE.mana : 1) * bm.max) - (it === MAGIC_I ? WEAPONS[MAGIC_I].manaLess : 0);
  const regen = manaRegen(cls) * ((B && B.manaRegen) || 1) * (horn ? HORN.mana : 1) * (it === TOME_I ? TOME.regen : 1)
    * (x && x.water ? CANTEEN.mana : 1) * (x && x.rally > 0 ? 1 + (STANDARD.mana - 1) * Math.min(1, x.rally) : 1)
    * (x && x.stock && it === STOCK_I ? STOCK.mana : 1) * (x && x.malt > 0 ? MALT.mana : x && x.malt < 0 ? MALT.crashMana : 1) * bm.regen;
  return { max, regen };
}
// the most blood a soldier holds: the advanced spell technique costs a Warlock a quarter of it
export const hpMaxOf = (cls, items) => (itemOf(cls, items) === TOME_I ? TOME.hp : MAX_BLOOD);

// ============================================================== the Other slot's items
// Tar bottle: thrown at `speed` (aimed `lift` above the crosshair), it bursts where it first strikes: up to `damage`
// (falling to `min` of it at `radius` m; a wall shields you), no bleed, and a little fire on every enemy it catches.
export const TAR = { speed: 17, lift: 0.12, radius: 3.2, damage: 14, min: 0.4, life: 5 };
// Water canteen: a swig makes mana come back `mana`x as fast for `dur` s; right click throws it over a burning comrade
// within `reach` m and puts him out at once. `cd`: seconds between swigs.
export const CANTEEN = { dur: 6, mana: 2.5, reach: 7, cd: 1.2 };
// Bandages: every bleeding wound closed at once, then `heal` blood over `dur` s, the hands busy wrapping
export const BANDAGES = { heal: 25, dur: 3 };
// Malt: for `dur` s you run `speed`x as fast, swing and shoot `rate`x as fast, reload `reload`x as fast and your mana
// comes back `mana`x as fast (toward the next Charge); then for `crash` s you move at `slow` of your speed and your mana
// comes back at `crashMana` of its rate.
export const MALT = { dur: 12, crash: 10, speed: 1.25, rate: 1.3, reload: 1.4, mana: 2.5, crashMana: 0.35, slow: 0.7, drink: 1.1 };
// The revolver stock, fixed: the gun is `spread`x as wide (and loses `drift`x as much accuracy with range), hits
// `damage`x as hard and takes `reload`x as long to load; the mana comes back at `mana` of its rate.
export const STOCK = { spread: 0.4, drift: 0.3, damage: 1.25, reload: 1.4, mana: 0.5 };
// The ammo box: what it holds each life, and the fire pot: `heat` s to heat a round shot red hot (or set canister
// burning). Hotshot: `damage` to every enemy it passes (see HOTSHOT_W), `struct` to works; everything wooden within
// `burnR` m of where it passes and lands catches fire (cover, works, gun carriages, crops). Spherical case shot bursts
// in the air `burstH` m over the ground on its way down (or when it passes within `near` m of an enemy): `balls` balls
// of `damage` each, raining down within `radius` m. Burning canister: a short cone of fire (see HOTCAN_W) that sets
// whoever it catches ablaze (engulfed) and the cover in its cone alight, out to `range` m.
export const AMMOBOX = { round: 5, can: 5, caseShot: 5, heat: 2.5, struct: 900, burnR: 3.2, burstH: 3.5, near: 4, balls: 30, damage: 14, radius: 8,
  hotcan: { range: 16, cone: 0.32 } };
// The portable mortar: `shells` a life; set down within `reach` m; man it from within `man` m, pack it with Q from
// within `man` m. Its shell flies on a high arc (no further than `range` m, no nearer than `min`) and bursts where it
// lands: up to `damage` (falling to nothing at `radius` m; a wall shields you), no bleed. `cd` s between shots.
export const PMORTAR = { shells: 8, reach: 2.2, man: 2.0, range: 90, min: 8, damage: 75, radius: 6.5, cd: 2.2, speed: 36, gravity: 14 };
// Spyglass: an enemy looked at within `range` m and clicked is marked for `mark` s (seen through walls by the marker's
// side, and he takes `damage`x the harm); then `reload` s before it can mark again. Looking through it: `zoom` fov.
export const SPYGLASS = { range: 220, mark: 12, reload: 15, damage: 1.5, zoom: 20 };
// Standard: held up, comrades within `radius` m move `speed`x as fast and regain mana `mana`x as fast, both scaled by
// what is left of the flag (it starts at `hp`, and every point of harm its bearer takes tears off one)
export const STANDARD = { radius: 14, speed: 1.18, mana: 1.6, hp: 100 };
// Siege armour: balls do `shot`x, blades `melee`x; a little fire on it becomes a blaze; the mana is `mana`x
export const SIEGE = { shot: 0.65, melee: 0.35, mana: 0.5 };
// Advanced spell technique: mana `regen`x as fast, helping a comrade (bandaging, pouring, stamping) `help`x as fast,
// every heal `heal`x as strong, and only `hp` blood
export const TOME = { regen: 1.35, help: 1.5, heal: 1.25, hp: 75 };
// how fast the Other slot has a soldier moving: a comrade's standard nearby (rally 0..1), high on malt, or crashing
// off it (`crash` counts only once the high is over)
export const itemSpeedK = (rally, high, crash) => (rally > 0 ? 1 + (STANDARD.speed - 1) * Math.min(1, rally) : 1) * (high ? MALT.speed : crash ? MALT.slow : 1);
export const castCost = (c, cls) => (kitOf(cls).grimoire ? Math.round(c.cost * MANA.master) : c.cost);

// Known casts, keyed by their spell keys (in any order: see castOf).
// light: seconds of drawing & lighting the powder before it can be thrown; burn: how long the lit packet lasts in hand.
// powder: what the cast takes from the powder flask.
export const CASTS = {
  ignis: { key: 'ignis', name: 'Ignis', cost: 20, light: 0.95, burn: 12, powder: POWDER.ignis },
  tempo: { key: 'tempo', name: 'Tempo', cost: 25, blurb: 'your next reload takes 2 seconds' },
  'tempo+ignis': { key: 'hotshot', name: 'Hotshot', cost: 30, blurb: 'your next reload is hotshot: more damage, no bleeding, and it sets the enemy alight' },
  'ignis+stick': { key: 'trap', name: 'Flame Trap', cost: 35, blurb: 'hands on the ground lay a flame trap; cast it at one of your side\'s finished barricades, stakes or caltrops and it melts in, turning the work molten' },
  stick: { key: 'stick', name: 'Stick', cost: 20, blurb: 'sticky hands: climb walls and hang off trains for 24 seconds' },
  float: { key: 'float', name: 'Float', cost: 30, blurb: 'aim the arc and click to leap' },
  'tempo+float': { key: 'floatgun', name: 'Floating Reload', cost: 15, blurb: 'your next reload floats over your shoulder and loads itself (a musician\'s instrument floats up and plays itself)' },
  'tempo+stick': { key: 'rico', name: 'Ricochet', cost: 25, blurb: 'your next reload\'s rounds ricochet off the ground up to 3 times' },
  'tempo+stick+float': { key: 'stall', name: 'Stall Shot', cost: 35, blurb: 'your next reload\'s rounds hang in the air until you press E' },
  'ignis+stick+float': { key: 'grenade', name: 'Fire Grenade', cost: 40, powder: 10, blurb: 'a flaming grenade: click to cook it, click again to throw' },
  'ignis+float': { key: 'hover', name: 'Levitate Cannon', cost: 35, blurb: 'a nearby cannon floats on a red cloud for 30 seconds, and can be pushed' },
  'float+stick': { key: 'lightning', name: 'Lightning', cost: 30, blurb: 'your hand crackles with lightning: click to loose it, and steal powder from whoever it strikes' },
  'ignis+tempo+stick': { key: 'rage', name: 'Anger', cost: 40, blurb: 'your blade is set alight: harder, bleeding, faster cuts, and you take less damage, for 18 seconds' },
  // the Warlock's Mend glyph (master grimoire only)
  mend: { key: 'bandage', name: 'Mend', cost: 25, blurb: 'enchanted bandages: click a comrade to offer them, and heal him while you both stand still' },
  'mend+ignis': { key: 'redpowder', name: 'Mend Powder', cost: 25, blurb: 'enchanted red powder: click a comrade to offer it, and fill his powder flask while you both stand still' },
  'mend+tempo': { key: 'quickmend', name: 'Quick Mend', cost: 30, blurb: 'a lightning-quick heal for the comrade under your crosshair' },
  'mend+float': { key: 'wings', name: 'Wings', cost: 65, blurb: 'wings: fly for 12 seconds' },
  'mend+stick': { key: 'tonic', name: 'Tonic', cost: 30, blurb: 'a healing tonic to offer a comrade: he drinks it when he likes, for blood and damage resistance' },
  'mend+ignis+stick': { key: 'whiskey', name: 'Whiskey', cost: 35, blurb: 'a bottle of whiskey to offer a comrade: drunk, he feels nothing for 12 seconds (and runs faster), then takes 80% of it at once' },
  'mend+ignis+tempo': { key: 'premium', name: 'Premium Powder', cost: 40, blurb: 'a pack of blue premium powder to offer a comrade: 40 powder that loads faster, hits harder and flies true at any range' },
  'mend+float+stick': { key: 'flight', name: 'Gift of Flight', cost: 45, blurb: 'a flying spell to offer a comrade: if he takes it, he flies for 12 seconds' },
  'mend+stick+tempo': { key: 'garden', name: 'Garden', cost: 45, blurb: 'the ground glows green and sprouts flowers and vines: comrades standing in it heal slowly, for 12 seconds' },
  'mend+ignis+float': { key: 'dagger', name: 'Blood Dagger', cost: 35, blurb: 'a dagger of magic flies forward: whoever it strikes has his blood and mana drained into you' },
  'mend+float+tempo': { key: 'revive', name: 'Revive', cost: 60, blurb: 'raise a fallen comrade\'s body close by: he is back in the fight where he fell' },
  // Hide (the pocket knife's glyph)
  hide: { key: 'hide', name: 'Hide', cost: 30, blurb: 'you vanish for up to 12 seconds: firing or cutting shows you again' },
  'mend+hide': { key: 'bloodmana', name: 'Blood Magic', cost: 20, blurb: 'for a minute, a spell you lack the mana for is paid for with your blood' },
  'ignis+hide': { key: 'ghostfire', name: 'Ghost Fire', cost: 40, blurb: 'a cone of white ghostly flame: it hurts nobody, but sets the enemy\'s cannons alight and burns down works, walls and houses' },
  'float+hide': { key: 'cloud', name: 'Dark Cloud', cost: 35, blurb: 'a dark cloud creeps across the field the way you aimed it: inside it you cannot be seen, for 30 seconds' },
  'stick+hide': { key: 'dual', name: 'Duplicate', cost: 35, blurb: 'your weapons are doubled for 30 seconds: two guns fire together, two blades cut harder' },
  'tempo+hide': { key: 'hollow', name: 'Hollow Points', cost: 25, blurb: 'your next reload loads hollow points: they seek out an enemy near your aim, but hit a little lighter' },
  // the officer's Charge (`charge`: it costs all his mana, see chargeCost), and with the ornamental knife its variants
  charge: { key: 'charge', name: 'Charge', cost: 100, charge: true, blurb: 'every comrade near you charges: faster feet, faster blades, and they take less harm' },
  'charge+float': { key: 'chargefly', name: 'Flying Charge', cost: 100, charge: true, blurb: 'every comrade near you takes wing for a while, and runs a little faster' },
  'charge+stick': { key: 'chargestand', name: 'Stand Firm', cost: 100, charge: true, blurb: 'every comrade near you stands firm: far less harm, quicker building, and pikes and bayonets can be braced (E)' },
  'charge+ignis': { key: 'chargefire', name: 'Fire Discipline', cost: 100, charge: true, blurb: 'every gun near you loads quicker, flies truer and hits harder, and marks whoever it hits' },
  'charge+tempo': { key: 'timestop', name: 'Time Stop', cost: 100, charge: true, blurb: 'time stops for 6 seconds: the enemy is frozen, and your shots hang in the air until it starts again' },
};
// the casts that put something in the casting hand until it is used: a crackling hand, bandages, red powder, a tonic,
// whiskey, premium powder, a flying spell
export const HELD_CASTS = ['lightning', 'bandage', 'redpowder', 'tonic', 'whiskey', 'premium', 'flight'];
// the held things that are offered to a comrade (he accepts with E)
export const OFFER_CASTS = ['bandage', 'redpowder', 'tonic', 'whiskey', 'premium', 'flight'];
// Whiskey: once drunk, `dur` s of Numb (no harm taken: it is stored up, and `keep` of it lands at once when Numb
// wears off), running `speed`x as fast.
export const WHISKEY = { dur: 12, keep: 0.8, speed: 1.3 };
// Premium powder: a pack holds `pack`; the flask holds up to `max` of it, on top of the black. A reload paid for in
// premium powder takes `reload`x as long, hits `damage`x as hard and loses no accuracy with range.
export const PREMIUM = { pack: 40, max: 100, reload: 0.6, damage: 1.25 };
// Gift of Flight: wings for `dur` s (as Mend + Float)
export const FLIGHT = { dur: 12 };
// Garden: `radius` m of glowing ground, healing comrades in it `heal` blood a second, for `dur` s
export const GARDEN = { radius: 6.5, heal: 3, dur: 12, max: 1 };
// Blood Dagger: flies at `speed` m/s for up to `range` m; a hit deals `damage` (no bleed), drains `mana` mana, and the
// caster drinks both
export const DAGGER = { speed: 55, range: 60, damage: 15, mana: 25, radius: 0.18 };
// Revive: a comrade's body within `reach` m rises with `hp` blood. A body lies `CORPSE.life` s where it fell.
export const REVIVE = { reach: 6, hp: 50 };
export const CORPSE = { life: 20 };
// Hide: unseen for up to `dur` s
export const HIDE = { dur: 12 };
// Blood Magic: for `dur` s a cast you lack the mana for takes the rest from your blood (1 blood a mana, never the last `floor`)
export const BLOODMANA = { dur: 60, floor: 5 };
// Ghost Fire: a cone `range` m long, `cone` radians either side. Enemy cannons in it burn for `cannon` s (they cannot
// be served or fired); enemy works burn for `structSecs` s, losing `structRate` of their strength a second; walls,
// houses and other cover in it burn for `burn` s and then are gone till the next battle, the fire leaping to cover
// within `spread` m after `spreadT` s, at most `gens` times over.
export const GHOSTFIRE = { range: 16, cone: 0.5, cannon: 30, structSecs: 10, structRate: 0.13, burn: 5, spread: 6, spreadT: 1.6, gens: 3 };
// Real fire (red-hot shot, burning canister) in the field's cover burns slowly: a piece burns for its `fuel` seconds
// (a wall panel 30, a roof bay 24, a fence ~12, hay ~8; `jitter`: give or take that share), and once it has taken hold
// (`hold` s) it tries every `tick` s to catch what touches it: `near` m gap within a building (`nearChance`, or `up` for
// the roof over a burning wall), `crop` for the next patch of wheat, and `far` m to anything else (`farChance`, up to
// `gens` leaps from where it was set). Stone, earth and living trees never catch.
// Tinder (the March map's barricade and laager, `tinder` on their pieces): it catches from any flame that touches it
// (an Ignis packet, a tar bottle, a fire grenade, as well as red-hot shot and burning canister), takes hold in `hold`
// s, and fire runs along it: every `tick` s a burning piece tries to catch any tinder within `far` m (`chance`), with
// no limit to how far it goes from where it was set.
export const TINDER = { hold: 1.5, far: 3.2, chance: 0.32, kindle: 1.4 };
// Fire buckets (the March map): carried in the hands (E to pick one up or put it down), filled by wading into the river
// with it, and thrown (click) on whatever burns up to `reach` m ahead: everything burning within `radius` m of where
// the water lands is put out (cover, works, a gun's carriage, a soldier on fire). Buckets start the battle full.
export const BUCKET = { reach: 6, radius: 2.4, r: 0.2 };
// Bridges (the March map): each span takes `strikes` blows of an engineer's hammer to throw across, from within
// `reach` m of it.
export const BRIDGE = { strikes: 6, reach: 4.6 };
export const COVERFIRE = { tick: 1.5, hold: 4, jitter: 0.15, near: 0.8, nearChance: 0.22, up: 0.4, crop: 0.3, far: 2.0, farChance: 0.06, gens: 4 };
// how long a piece of cover with no `fuel` of its own burns in real fire
export const coverFuel = (g) => g.fuel || 6 + g.r * 3;
// Dark Cloud: a cloud `radius` m across drifting `speed` m/s for `dur` s; anyone in it is hidden
export const CLOUD = { radius: 5, speed: 1.6, dur: 30, max: 1 };
// Duplicate: `dur` s; a gun fires two balls at once, a blade cuts `melee`x as hard
// Bleeding. Every wound runs into one pool of bleeding, which stacks without limit. A blow that bleeds (and does harm)
// does only `shift` of its harm at once: the rest goes into the wound, on top of its own bleeding. Adding to the pool
// makes the bleeding last longer first (at the rate it already runs), until it would run `cap` s; past that, it runs
// faster instead. A `strong` blow (a rifle ball, the engineer's axe, a gun's canister or grape) does both at once: it
// lengthens the bleeding by its own time and quickens it too.
export const BLEED = { shift: 0.5, cap: 30 };
export const DUAL = { dur: 30, melee: 1.7 };
// Hollow points: a ball bends toward an enemy within `cone` radians of the aim and `range` m; it hits `damage`x as hard
export const HOLLOW = { cone: 0.14, range: 60, damage: 0.85 };
// The order of the glyphs doesn't matter: a cast is looked up by its glyphs sorted into spell-id order,
// so Ignis + Tempo is Hotshot just as Tempo + Ignis is.
const glyphSetKey = (keys) => keys.map((k) => SPELLS.findIndex((sp) => sp.key === k)).sort((a, b) => a - b).join(',');
const CAST_BY_SET = new Map(Object.entries(CASTS).map(([k, c]) => [glyphSetKey(k.split('+')), c]));
export const castOf = (seq, chargeSize = 3) => (seq.every((i) => SPELLS[i]) && glyphLoad(seq, chargeSize) <= MAX_GLYPHS && CAST_BY_SET.get(glyphSetKey(seq.map((i) => SPELLS[i].key)))) || null;
// True when more glyphs (in any order) could still turn `seq` into a known cast: Stick + Float is on its way
// to Stall Shot or Fire Grenade even though it is no spell itself.
const CAST_SETS = Object.keys(CASTS).map((k) => k.split('+').map((key) => SPELLS.findIndex((sp) => sp.key === key)));
export const castCanGrow = (seq, chargeSize = 3) => glyphLoad(seq, chargeSize) < MAX_GLYPHS && CAST_SETS.some((set) => {
  if (set.length <= seq.length || glyphLoad(set, chargeSize) > MAX_GLYPHS) return false;
  const left = [...set];
  return seq.every((i) => { const j = left.indexOf(i); if (j < 0) return false; left.splice(j, 1); return true; });
});

// Lightning (Float + Stick): the crackling hand lasts `hold` s; the bolt reaches `range` m and steals `steal` powder.
// A bolt that strikes a soldier carrying a cannon shot blows the shot apart instead, and its charge gives `shot` powder.
export const ZAP = { hold: 15, range: 70, steal: 20, shot: 8 };
// Anger (Ignis + Tempo + Stick): for `dur` s blades hit `damage`x harder and bleed `bleed`x as much, swing `rate`x as
// fast, and you take `armor`x the damage.
export const RAGE = { dur: 18, damage: 1.5, bleed: 2, rate: 1.5, armor: 0.7 };
// Mend and Mend + Ignis: the bandages (or red powder) last `hold` s in hand; offer them to a comrade within `reach` m
// (the offer stands `offer` s). While tending, both stand still: `heal` blood a second, or `powder` powder a second.
export const TEND = { hold: 30, reach: 3, offer: 10, heal: 10, powder: 20, stop: 4.5 };
// Mend + Tempo: `heal` blood at once to a comrade up to `range` m away.
export const QUICKMEND = { heal: 33, range: 8 };
// Mend + Float: wings for `dur` s. `speed` m/s across, `climb` m/s up (Space) and down (crouch).
export const WINGS = { dur: 12, speed: 9.5, climb: 6.5 };
// Mend + Stick: the tonic, once drunk, heals `heal` and for `dur` s you take `armor`x the damage.
export const TONIC = { heal: 20, dur: 30, armor: 0.7 };
// The second snapshot flag word (the first is full): what the newer spells show on a soldier.
export const F2 = {
  RAGE: 1, WINGS: 2, ZAP: 4, BANDAGE: 8, REDPOWDER: 16, TONIC: 32, TENDING: 64, TENDED: 128, TONICUP: 256,
  // carrying canister rather than a round shot (with F.SHOT)
  CANISTER: 512,
  // the newest spells: whiskey, premium powder or a flying spell in hand; numb with whiskey; unseen (Hide, or inside a
  // dark cloud); weapons doubled; hollow points loaded; blood magic
  WHISKEY: 1024, PREMIUM: 2048, FLIGHT: 4096, NUMB: 8192, HIDDEN: 16384, DUAL: 32768, HOLLOW: 65536, BLOODMANA: 131072,
  // a bayonet fixed to the gun; a doppel's bottom barrel plugged with its plug bayonet
  FIX: 262144, PLUG: 524288,
  // a volley gun set on its tripod; within earshot of a drum, of a French horn; a bugle's call ringing; a mortar's fuse lit
  TRIPOD: 1048576, DRUMMED: 2097152, HORNED: 4194304, BUGLED: 8388608, MCOOK: 16777216,
  // the Other slot: its item in hand; marked through an enemy's spyglass; high on malt; bandaging himself
  ITEM: 33554432, MARKED: 67108864, MALT: 134217728, BANDAGING: 268435456,
};
// The third flag word: the officer's update and the artilleryman's new things.
export const F3 = {
  // the revolver stock fixed to the gun; braced with the point out (Charge + Stick); frozen by a Time Stop
  STOCK: 1, BRACE: 2, FROZEN: 4,
  // the variants of Charge running on this soldier: flying charge, stand firm, fire discipline
  CFLY: 8, CSTAND: 16, CFIRE: 32,
  // carrying a red-hot round shot or burning canister (with F.SHOT); case shot (with F.SHOT); manning a portable mortar
  HOTSHOT: 64, CASESHOT: 128, PMAN: 256,
  // riding a stone golem
  MOUNT: 512,
  // a musician's instrument floating over his shoulder, playing itself (Floating Reload)
  FLOATINST: 1024,
  // the Naval map: soggy (his powder won't take), swimming, drowning; sitting in a dinghy, at its oars
  SOGGY: 2048, SWIM: 4096, DROWN: 8192, BOAT: 16384, OARS: 32768,
  // carrying an empty charge, chain shot, bar shot or grapeshot from an ironclad's rack (with F.SHOT)
  NCHARGE: 65536, NCHAIN: 131072, NBAR: 262144, NGRAPE: 524288,
  // a golem in the air (the cuirassier's bridle)
  GFLY: 1048576,
};
export const HELD_F2 = { lightning: F2.ZAP, bandage: F2.BANDAGE, redpowder: F2.REDPOWDER, tonic: F2.TONIC, whiskey: F2.WHISKEY, premium: F2.PREMIUM, flight: F2.FLIGHT };

// Tempo: the next reload, of any gun, takes this long.
export const TEMPO_RELOAD = 2;
// Hotshot rounds hit harder, cauterize (no bleed) and set a little fire on whoever they strike.
export const HOTSHOT = { damage: 1.35 };
// Stick: the green residue lasts this long.
export const STICK_SECONDS = 24;
// Float: the leap's reach and the time spent aiming before the magic fades.
export const FLOAT = { range: 30, aim: 12 };
// Flame traps: radius (m), how long one smoulders, how many a soldier may have laid at once.
export const TRAP = { radius: 1.6, life: 40, max: 2 };
// Ricochet rounds: bounces off the ground (any surface facing up more than `floor`), each bounce keeping `keep` of the damage.
export const RICO = { bounces: 3, keep: 0.85, floor: 0.55 };
// Stall rounds hang `hold` m past the muzzle for up to `life` seconds; press E to send them all at the crosshair.
export const STALL = { hold: 1.3, life: 30, max: 8 };
// Fire grenade: `hold` s in hand before the magic fades (uncooked); a `fuse` once cooked. Thrown at `speed` and
// bounced about by the world. The blast deals up to `damage` (falling to nothing at `radius`) and sets a little fire;
// let it go off in your own hand and it deals `self`.
export const GRENADE = { hold: 20, fuse: 3.5, speed: 15, lift: 0.4, gravity: 14, r: 0.12, bounce: 0.32, slide: 0.55, roll: 0.35, radius: 5.5, damage: 55, self: 60 };

// Fire. A little fire (a hotshot, a fireball, a brush with a flame trap) is wiped off by hand: you can't attack
// while you do it. Stand in a trap longer than `engulf` seconds and you go up: you fall on your back and burn
// (`rate` blood a second) until you die or a comrade stamps it out (`stamp` seconds within `reach` m).
export const FIRE = { wipe: 1.6, wipeDmg: 2, engulf: 0.9, rate: 3.5, stamp: 1.8, reach: 2.2 };
// The flung fireball. A heavy packet: fast, with a gentle drop.
export const FIREBALL = { speed: 30, gravity: 7, life: 2.5, radius: 0.22 };
// Advance a fireball {x,y,z,vx,vy,vz} by dt (identical on the server and the client)
export function stepFireball(b, dt) {
  b.vy -= FIREBALL.gravity * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
}

// Surface normal where a ray (unit direction d) struck the world at (x,y,z): the terrain's slope, or the
// face of whichever box collider the point lies on. Returns [nx, ny, nz].
export function hitNormal(env, x, y, z, dx, dy, dz) {
  let best = null, bestD = 0.06;
  const n = env.gather(x, z, 0.6);
  for (let i = 0; i < n; i++) {
    const c = env._cols[i];
    if (c.noShot) continue;
    const rx = x - (c.x + env._ox[i]), rz = z - (c.z + env._oz[i]);
    const lx = c.cos * rx - c.sin * rz, lz = c.sin * rx + c.cos * rz, ly = y - c.y;
    if (Math.abs(lx) > c.hx + 0.06 || Math.abs(ly) > c.hy + 0.06 || Math.abs(lz) > c.hz + 0.06) continue;
    // the face the point is closest to
    const fx = Math.abs(c.hx - Math.abs(lx)), fy = Math.abs(c.hy - Math.abs(ly)), fz = Math.abs(c.hz - Math.abs(lz));
    let nl;
    if (fy <= fx && fy <= fz) { if (fy < bestD) { bestD = fy; nl = [0, Math.sign(ly) || 1, 0]; } }
    else if (fx <= fz) { if (fx < bestD) { bestD = fx; nl = [Math.sign(lx) || 1, 0, 0]; } }
    else if (fz < bestD) { bestD = fz; nl = [0, 0, Math.sign(lz) || 1]; }
    if (nl) best = [c.cos * nl[0] + c.sin * nl[2], nl[1], -c.sin * nl[0] + c.cos * nl[2]];
  }
  if (!best) {
    // terrain: the slope from the heightmap
    const e = 0.4;
    const gx = (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e);
    const gz = (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e);
    const L = Math.hypot(gx, 1, gz);
    best = [-gx / L, 1 / L, -gz / L];
  }
  // always face back towards where the ray came from
  if (best[0] * dx + best[1] * dy + best[2] * dz > 0) best = [-best[0], -best[1], -best[2]];
  return best;
}
// A ray bouncing off the ground: the reflected direction, or null if the surface is a wall (or the sky).
export function ricochetDir(env, x, y, z, dx, dy, dz) {
  const nrm = hitNormal(env, x, y, z, dx, dy, dz);
  if (nrm[1] < RICO.floor) return null;
  const k = 2 * (dx * nrm[0] + dy * nrm[1] + dz * nrm[2]);
  let rx = dx - k * nrm[0], ry = dy - k * nrm[1], rz = dz - k * nrm[2];
  // a ball skipping off the earth leaves at a shallow angle
  ry = Math.max(0.04, Math.min(ry, 0.45));
  const L = Math.hypot(rx, ry, rz) || 1;
  return [rx / L, ry / L, rz / L];
}

// Advance a thrown grenade {x,y,z,vx,vy,vz,rest} by dt, bouncing off the world (identical on the server and the client).
export function stepGrenade(env, g, dt) {
  if (g.rest) return;
  const SUB = 3, h = dt / SUB;
  for (let s = 0; s < SUB; s++) {
    g.vy -= GRENADE.gravity * h;
    const dx = g.vx * h, dy = g.vy * h, dz = g.vz * h;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) continue;
    const ux = dx / len, uy = dy / len, uz = dz / len;
    const t = raycastWorld(env, g.x, g.y, g.z, ux, uy, uz, len + GRENADE.r);
    if (t >= len + GRENADE.r - 1e-4) {
      g.x += dx; g.y += dy; g.z += dz;
      continue;
    }
    // sit on the surface it struck, and bounce (a tar bottle bursts here: `hit`)
    g.hit = true;
    const hx = g.x + ux * t, hy = g.y + uy * t, hz = g.z + uz * t;
    const nrm = hitNormal(env, hx, hy, hz, ux, uy, uz);
    g.x = hx + nrm[0] * GRENADE.r; g.y = hy + nrm[1] * GRENADE.r; g.z = hz + nrm[2] * GRENADE.r;
    if (g.tar || g.impact) { g.vx = g.vy = g.vz = 0; g.rest = true; return; }
    const vn = g.vx * nrm[0] + g.vy * nrm[1] + g.vz * nrm[2];
    // a glancing touch of the ground (rolling) drags at it harder than a bounce does
    const slide = nrm[1] > 0.6 && vn > -3 ? GRENADE.roll : GRENADE.slide;
    const tx = g.vx - vn * nrm[0], ty = g.vy - vn * nrm[1], tz = g.vz - vn * nrm[2];
    g.vx = tx * slide - vn * nrm[0] * GRENADE.bounce;
    g.vy = ty * slide - vn * nrm[1] * GRENADE.bounce;
    g.vz = tz * slide - vn * nrm[2] * GRENADE.bounce;
    if (nrm[1] > 0.6 && Math.hypot(g.vx, g.vy, g.vz) < 0.8) { g.vx = g.vy = g.vz = 0; g.rest = true; return; }
  }
  if (g.y < -30) g.rest = true;
}

// Hitboxes, relative to a character's feet. pose: 0 standing, 1 crouching, 2 down on the ground (burning).
export const HEAD = { y: 1.55, r: 0.36 };
export const BODY = { y0: 0.0, y1: 1.3, r: 0.44 };
const POSES = [
  { hy: 1.55, by: 1.3 },
  { hy: 1.08, by: 0.88 },
  { hy: 0.4, by: 0.55 },
  // 3: in the saddle of a golem (the golem itself can't be hurt: only the rider, sitting up on it)
  { hy: 1.55 + 0.92, by: 1.3 + 0.92, y0: 0.95 },
];
export const poseOf = (f, g3 = 0) => (g3 & F3.MOUNT ? 3 : f & F.ENGULF ? 2 : f & F.CROUCH ? 1 : 0);

function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - r * r;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  let t = -b - s;
  if (t < 0) t = -b + s;
  return t < 0 ? -1 : t;
}

function rayCylinder(ox, oy, oz, dx, dy, dz, cx, cz, y0, y1, r) {
  let best = -1;
  const lx = ox - cx, lz = oz - cz;
  const a = dx * dx + dz * dz;
  if (a > 1e-9) {
    const b = lx * dx + lz * dz;
    const c = lx * lx + lz * lz - r * r;
    const disc = b * b - a * c;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      for (const t of [(-b - s) / a, (-b + s) / a]) {
        if (t < 0) continue;
        const y = oy + dy * t;
        if (y >= y0 && y <= y1) { best = t; break; }
      }
    }
  }
  if (Math.abs(dy) > 1e-9) {
    for (const yc of [y0, y1]) {
      const t = (yc - oy) / dy;
      if (t < 0 || (best >= 0 && t >= best)) continue;
      const x = ox + dx * t - cx, z = oz + dz * t - cz;
      if (x * x + z * z <= r * r) best = t;
    }
  }
  return best;
}

// Ray (unit direction) against a character standing at feet position (px,py,pz).
// Returns { t, head } for the nearest hit or null.
export function rayCharacter(ox, oy, oz, dx, dy, dz, px, py, pz, maxT = Infinity, pose = 0) {
  const P = POSES[pose] || POSES[0];
  const th = raySphere(ox, oy, oz, dx, dy, dz, px, py + P.hy, pz, HEAD.r);
  const tb = rayCylinder(ox, oy, oz, dx, dy, dz, px, pz, py + (P.y0 || BODY.y0), py + P.by, BODY.r);
  let t = -1, head = false;
  if (th >= 0 && (tb < 0 || th <= tb)) { t = th; head = true; }
  else if (tb >= 0) t = tb;
  if (t < 0 || t > maxT) return null;
  return { t, head };
}

// Ray against an oriented (yaw-only) box collider. Returns entry distance or -1.
export function rayBox(ox, oy, oz, dx, dy, dz, c, cx, cz) {
  const rx = ox - cx, rz = oz - cz;
  const lox = c.cos * rx - c.sin * rz, loz = c.sin * rx + c.cos * rz, loy = oy - c.y;
  const ldx = c.cos * dx - c.sin * dz, ldz = c.sin * dx + c.cos * dz, ldy = dy;
  let t0 = 0, t1 = Infinity;
  const axes = [[lox, ldx, c.hx], [loy, ldy, c.hy], [loz, ldz, c.hz]];
  for (const [o, d, h] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < -h || o > h) return -1;
      continue;
    }
    let a = (-h - o) / d, b = (h - o) / d;
    if (a > b) { const s = a; a = b; b = s; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  return t0;
}

// Does collider c stop a ray fired by `team`? Structures only stop shots they're built to, and only the enemy's.
const stopsRay = (c, team) => !c.noShot && !(c.team !== undefined && c.team === team);

// First solid thing along a ray: colliders (incl. trains and structures) and terrain. Returns distance (<= maxT).
// team: whose shot it is (a barricade lets its own side's shots through); -1 for anything else.
export function raycastWorld(env, ox, oy, oz, dx, dy, dz, maxT, team = -1) {
  let best = maxT;
  const SEG = 4;
  for (let s = 0; s < best; s += SEG) {
    const mid = Math.min(s + SEG / 2, best);
    const n = env.gather(ox + dx * mid, oz + dz * mid, SEG / 2 + 0.5);
    for (let i = 0; i < n; i++) {
      const c = env._cols[i];
      if (!stopsRay(c, team)) continue;
      const t = rayBox(ox, oy, oz, dx, dy, dz, c, c.x + env._ox[i], c.z + env._oz[i]);
      if (t >= 0 && t < best) best = t;
    }
  }
  // terrain (and the water over it, on the Naval map): march, then bisect
  const STEP = 0.75;
  let prev = 0;
  for (let t = STEP; t <= best + STEP; t += STEP) {
    const tt = Math.min(t, best);
    const x = ox + dx * tt, z = oz + dz * tt;
    if (oy + dy * tt < floorHeight(x, z)) {
      let lo = prev, hi = tt;
      for (let k = 0; k < 8; k++) {
        const m = (lo + hi) / 2;
        if (oy + dy * m < floorHeight(ox + dx * m, oz + dz * m)) hi = m;
        else lo = m;
      }
      return Math.min(best, hi);
    }
    prev = tt;
    if (tt >= best) break;
  }
  return best;
}
// The nearest structure a ray fired by `team` strikes within maxT: { t, sid } or null. Only structures that stop
// that team's shots count (an enemy barricade), unless `all` (a blade can hack at stakes, too).
export function rayStructure(env, ox, oy, oz, dx, dy, dz, maxT, team = -1, all = false) {
  let best = null;
  const n = env.dyn ? env.dyn.length : 0;
  for (let i = 0; i < n; i++) {
    const c = env.dyn[i];
    if (c.cannon || c.team === team) continue;
    if (all ? !c.hit : !stopsRay(c, team)) continue;
    const t = rayBox(ox, oy, oz, dx, dy, dz, c, c.x, c.z);
    if (t >= 0 && t <= maxT && (!best || t < best.t)) best = { t, sid: c.sid };
  }
  return best;
}

// Direction a sabre blade points (camera-local, -Z forward) for slash `dir` at swing angle `a`.
// dir: 0 = right→left, 1 = left→right, 2 = overhead (top→down), 3 = rising (bottom→up)
export const SLASH_ARC = [
  { a0: -1.45, a1: 1.3 },
  { a0: 1.45, a1: -1.3 },
  { a0: 1.55, a1: -0.95 },
  { a0: -1.15, a1: 1.05 },
];
export const SLASH_NAMES = ['right-to-left', 'left-to-right', 'overhead', 'rising'];
export function bladeDir(dir, a, out = [0, 0, 0]) {
  if (dir <= 1) {
    // horizontal sweep around the vertical axis, slightly lifted, slight diagonal
    const lift = 0.08 + (dir === 0 ? -1 : 1) * a * 0.12;
    const cl = Math.cos(lift);
    out[0] = -Math.sin(a) * cl;
    out[1] = Math.sin(lift);
    out[2] = -Math.cos(a) * cl;
  } else {
    // vertical sweep around the camera's right axis, angled a touch inwards
    const yaw = 0.12;
    const ca = Math.cos(a);
    out[0] = -Math.sin(yaw) * ca;
    out[1] = Math.sin(a);
    out[2] = -Math.cos(yaw) * ca;
  }
  return out;
}

// Timing of one sabre swing (seconds)
export const SWING = { windup: [0.16, 0.16, 0.24, 0.17], strike: 0.17, recover: 0.3 };
