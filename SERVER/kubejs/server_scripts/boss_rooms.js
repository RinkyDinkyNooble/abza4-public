// Boss rooms: a building's boss is woken by a player on its floor, calls its escort as its health falls, answers a
// target it can't reach, and on its death opens the room's exit and fills the way out, with a horde outside.
//
//   /bossMark wake <radius> <height>   the boss's cell; a player within radius of it across and 0 to height above
//                                      its floor wakes it (the region's final boss, carrying the room's keycard)
//   /bossMark wake <radius> <height> 1 the same in a round room: radius is measured from the cell's north-west corner
//   /bossMark escort                   a cell where its escort spawns, in waves at 75%, 50% and 25% health; a cell 3
//                                      or more above the boss's takes ranged or flying mobs (ABZA_BOSS_RANGED)
//   /bossMark escape                   a cell on the way out where mobs spawn when the boss dies
//   /bossMark arrive                   the building's entrance; a player's first time within ABZA_BOSS_ARRIVE blocks
//                                      of it starts the region's arrival horde for them
//   /bossMark lid <dx> <dy> <dz>       a box of cells that breaks open when the boss dies: from the mark's own cell to
//                                      the one that many blocks east, up and south of it (west, down and north where
//                                      a number is negative); everything in it goes
//   /bossMark gate <dx> <dy> <dz>      a box of cells, given as a lid's: the way in, shut while the boss lives and a
//                                      player stands in its room, open again otherwise. The light screens in it turn into
//                                      their shut kind; where it has none, its empty cells into black blocks; in a room with
//                                      mouths they are bricked up, a row a second from below
//   /bossMark light                    the middle of a hoop of dead posts, one of the Dreadmind's lights
//   /bossMark mouth <dx> 0 <dz>        the free cell over the middle of one of the Flesh Community's mouths, 3 by 3 of its
//                                      lips in the floor; the numbers lead to the middle of its lid, 3 by 3, lying on the
//                                      floor beside it, straight along one axis
//   /bossMark pore <radius> <rows> <hall>  the round lid in the Howitzer's floor, straight under the mark: its middle is the
//                                      north-west corner of the mark's column; radius and rows are the lid's, from the
//                                      floor's top row down, hall the radius of the floor round it
// A mark belongs to the nearest wake cell within ABZA_BOSS_ROOM_REACH blocks across. Keycard readers and keypads
// placed "disabled" in a room (building_commands.js) are its exits, enabled when the boss dies. The boss of a room with
// a lid and no such lock carries no keycard. The bosses of the places that stand once a world come back (ABZA_BOSS_BACK): once
// everybody has left, a player who steps into the room finds its lids whole and the boss awake.
const $AbzaBossUuid = Java.loadClass('java.util.UUID')
const $AbzaBossEffects = Java.loadClass('net.minecraft.world.effect.MobEffects')
const $AbzaBossEffect = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const $AbzaBossClip = Java.loadClass('net.minecraft.world.level.ClipContext')
const $AbzaBossClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block')
const $AbzaBossClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid')
const $AbzaBossHit = Java.loadClass('net.minecraft.world.phys.HitResult$Type')
const $AbzaBossParticles = Java.loadClass('net.minecraft.core.particles.ParticleTypes')
const $AbzaBossSounds = Java.loadClass('net.minecraft.sounds.SoundEvents')
const $AbzaBossSoundSource = Java.loadClass('net.minecraft.sounds.SoundSource')
const $AbzaBossTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaBossVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const $AbzaBossHordes = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')
const $AbzaBossBlock = Java.loadClass('net.minecraft.world.level.block.Block')
const $AbzaBossArea = Java.loadClass('net.minecraft.world.phys.AABB')
const $AbzaBossColour = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor')
const $AbzaBossBuiltIn = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
const $AbzaBossLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
const $AbzaBossDust = Java.loadClass('net.minecraft.core.particles.DustParticleOptions')
const $AbzaBossDustColour = Java.loadClass('org.joml.Vector3f')
const $AbzaBossList = Java.loadClass('net.minecraft.nbt.ListTag')
const $AbzaBossNbt = Java.loadClass('net.minecraft.nbt.NbtUtils')
const $AbzaBossFalling = Java.loadClass('net.minecraft.world.entity.item.FallingBlockEntity')
// What a Howitzer does by itself that its room does for it: its leap, its shells, its Vigils and its scents
const $AbzaBossOwnLeap = Java.loadClass('com.Harbinger.Spore.Sentities.AI.LeapGoal')
const $AbzaBossOwnShells = Java.loadClass('com.Harbinger.Spore.Sentities.AI.CalamitiesAI.ScatterShotRangedGoal')
const $AbzaBossOwnVigils = Java.loadClass('com.Harbinger.Spore.Sentities.AI.CalamitiesAI.CalamityVigilCall')
const $AbzaBossOwnScents = Java.loadClass('com.Harbinger.Spore.Sentities.AI.CalamitiesAI.SummonScentInCombat')

const ABZA_BOSS_ROLES = ['wake', 'escort', 'escape', 'arrive', 'lid', 'gate', 'light', 'mouth', 'pore', 'exit']
const ABZA_BOSS_ROOM_REACH = 44
const ABZA_BOSS_ARRIVE = 24
const ABZA_BOSS_WAVES = [0.75, 0.5, 0.25]
const ABZA_BOSS_MISSING = 10
// The most of a region's mobs in a room's waking box, and so many blocks round it, at once, its boss aside, by region; no
// limit for one not listed
const ABZA_BOSS_CROWD = { 5: 10, 6: 10, 7: 12, 8: 10 }
const ABZA_BOSS_CROWD_ROUND = 4
// A lid's longest side, in blocks; one in so many of its blocks breaks with its sound and splinters, the others vanish
const ABZA_BOSS_LID = { side: 32, struck: 4 }
// Never in a boss room's waves: mobs that break blocks, heal or hurt its boss, appear in a hole of air, stay a few
// seconds, or turn into another when two of them touch
const ABZA_BOSS_NEVER = ['infectious:giant_zombie', 'undead_revamp2:clogger',
    'undead_revamp2:thesmoker', 'infectious:mutant_zombie', 'infectious:mecha_zombie',
    'infectious:zombie_soldier', 'infectious:psycho_zombie', 'infectious:robotic_zombie', 'infectious:zombie_bomber',
    'infectious:zombie_farmer', 'infectious:zombie_lumberjack', 'infectious:zombie_miner',
    'prionmod:rooted', 'prionmod:boomer', 'prionmod:tumor', 'prionmod:lure', 'prionmod:nephthys', 'prionmod:strangler',
    'prionmod:deathworm', 'prionmod:vile', 'prionmod:envoy', 'prionmod:smoker', 'entomophobia:celestial_carrion',
    'the_eyes_are_back:eye_source_stage_1', 'the_eyes_are_back:eye_tree_stage_2', 'the_eyes_are_back:eye_tree_stage_3',
    'the_eyes_are_back:eye_colony', 'the_eyes_are_back:eye_colony_stage_2', 'the_eyes_are_back:eye_colony_stage_3',
    'the_eyes_are_back:e_ye_vedette', 'the_eyes_are_back:eye_vedette_stage_2', 'the_eyes_are_back:eye_turret',
    'the_eyes_are_back:eye_tumor', 'the_eyes_are_back:eye_squiggle', 'the_eyes_are_back:eye_human',
    'the_eyes_are_back:crawling_eye_human', 'the_eyes_are_back:flying_eye_ling',
    'the_flesh_that_hates:plaqueincubatorstart', 'the_flesh_that_hates:plaqueincubatorone']
// The only mobs a region's room calls, by class, where not all of its region's may come
const ABZA_BOSS_CALLED = {
    6: {
        common: ['the_flesh_that_hates:flesh_human', 'the_flesh_that_hates:flesh_villager', 'the_flesh_that_hates:flesh_vindicator',
            'the_flesh_that_hates:flesh_pillager', 'the_flesh_that_hates:plaquecreatureone'],
        mini: ['the_flesh_that_hates:bruteplaquecreatureone', 'the_flesh_that_hates:plaquecreaturetwo',
            'the_flesh_that_hates:flesh_hunter_two', 'the_flesh_that_hates:flesh_suffer']
    },
    7: {
        common: ['phayriosisreborn:primal_assaulter', 'phayriosisreborn:primal_spitter', 'phayriosisreborn:primal_injector',
            'phayriosisreborn:converted_phantom', 'phayriosisreborn:converted_llama', 'phayriosisreborn:converted_enderman'],
        mini: ['phayriosisreborn:immaculate_multiplier', 'phayriosisreborn:immaculate_bomber', 'phayriosisreborn:monstrosity',
            'phayriosisreborn:victim']
    },
    8: {
        common: ['spore:spitter', 'spore:gorgon', 'spore:conductor', 'spore:inf_evoker', 'spore:stalker', 'spore:leaper', 'spore:knight'],
        mini: ['spore:hevoker', 'spore:hvindicator', 'spore:wendigo']
    }
}
// Mobs that hit a player below them, ranged or flying, for escort cells above the boss
const ABZA_BOSS_RANGED = ['infectious:radioactive_zombie', 'undead_revamp2:theheavy', 'undead_revamp2:thepregnant',
    'infectious:zombie_spiter', 'infectious:acid_zombie', 'infectious:maggot_zombie',
    'prionmod:impaler', 'prionmod:vicoiousturret', 'entomophobia:myiatic_sheep',
    'the_eyes_are_back:medium_flying_eyeling', 'the_eyes_are_back:big_flying_eyeling', 'the_eyes_are_back:flying_eye_squid',
    'the_eyes_are_back:hyper_flying_eye',
    'phayriosisreborn:primal_assaulter', 'phayriosisreborn:primal_spitter', 'phayriosisreborn:primal_injector',
    'phayriosisreborn:converted_phantom', 'phayriosisreborn:immaculate_multiplier', 'phayriosisreborn:immaculate_bomber',
    'spore:spitter', 'spore:gorgon', 'spore:conductor', 'spore:hevoker', 'spore:hvindicator']
// The ranged answer: a target this far above it or across is out of reach; after OUT seconds out of reach, a blast
// WIND_UP ticks after its roar, stopped by any block between them
const ABZA_BOSS_REACH = { above: 3, across: 12, out: 3, windUp: 30, push: 1.2, range: 40 }
// Each boss's blast: what it does to a player, the seconds from one roar to the next at least, what it takes off a shield's
// durability, and the colour of its rings (startup_scripts/boss_blasts.js)
const ABZA_BOSS_BLASTS = {
    'infectious:ancient_zombie_boss': { damage: 6, every: 12, wear: 110, colour: 'green' },
    'prionmod:hive': { damage: 9, every: 10, wear: 150, colour: 'red' },
    'entomophobia:myiatic_cow': { damage: 16, every: 15, wear: 225, colour: 'amber' },
    'the_eyes_are_back:destroyer': { damage: 20, every: 8, wear: 450, colour: 'orange' },
    'the_flesh_that_hates:flesh_community': { damage: 50, every: 15, wear: 900, colour: 'yellow' },
    'phayriosisreborn:dreadmind': { damage: 38, every: 10, wear: 1100, colour: 'violet' }
}
// The Hive: on foot until this share of its health, then rooted where it stands. A tumor at most every so many seconds
// in each half, its growing ring up to this many blocks out, its blast from this far above its feet
const ABZA_BOSS_HIVE = { roots: 0.5, tumors: { hunting: 30, rooted: 20 }, ring: 22, above: 1.5 }
// The myiatic cow: it paws the ground for WIND ticks, then charges where its target stood, for RUN ticks or until a wall
// stops it, which stuns it; every REST seconds, every HERD.rest once its health is under HERD.share, when it also calls
// pests every HERD.every seconds. Its blast answers only a target this far above it
const ABZA_BOSS_COW = {
    near: 4, far: 24, wind: 26, run: 30, speed: 0.8, width: 2, push: 1.5, stun: 60, rest: 9, above: 3.5,
    herd: { share: 0.5, rest: 6, every: 14, count: 3 }
}
const ABZA_BOSS_PESTS = ['entomophobia:grub_pest', 'entomophobia:cockroach_pest', 'entomophobia:centipede_pest',
    'entomophobia:spider_pest']
// The eYe Destroyer flies: only a target it hasn't hit for this many seconds is out of its reach. Its blast leaves it at its
// eyes, or at the first point of its body with nothing between it and its target: its middle, then the corners, so far out
// from its middle and so high over its underside
const ABZA_BOSS_DESTROYER = { unhit: 8, middle: 1.75, out: 1.6, up: [0.2, 3.3] }
const $AbzaBossPose = Java.loadClass('net.minecraft.world.entity.Pose')
const $AbzaBossShield = Java.loadClass('me.xjqsh.lrtactical.item.FlashShieldItem')
// The Dreadmind never moves. The room keeps it blind, which stops its own calls, and calls for it: one flying or shooting
// common every CALLS.every seconds while it sees, as many at once as CALLS.most says for its share of health. One of the
// room's hoops is lit at a time; whoever is within NEAR blocks of its middle holds the light on the eye, which then neither
// calls nor blasts, and takes HARM times the damage. A hoop lasts HOLD seconds of that, and the next is lit REST seconds later
const ABZA_BOSS_DREADMIND = {
    id: 'phayriosisreborn:dreadmind', eye: 1.6, near: 3, hold: 12, rest: 5, harm: 2, look: 6,
    calls: { every: 5, most: [[0.75, 2], [0.5, 3], [0.25, 4], [0, 5]] },
    dead: 'abza:umbral_post_dead', lit: 'abza:umbral_post',
    bite: 'animation.dreadmindv2.bite'
}
// The Flesh Community's room has mouths in its floor, grown shut. One opens FIRST seconds into the fight and REST seconds after
// the last was shut, the one farthest from the boss: while it is open it gives the boss HEAL of its health a second and sends up
// a common every CALLS.every seconds, as many at once as CALLS.most says for its share of health. A player within NEAR blocks
// of its middle draws its lid over it, a cell a second, for good; with nobody there the lid slides back a cell every SLIP
// seconds. Once none is left the boss takes HARM times the damage. A target it hasn't hit for UNHIT seconds is out of its reach,
// wherever they stand, and none is for being far across
const ABZA_BOSS_COMMUNITY = {
    id: 'the_flesh_that_hates:flesh_community', near: 3, first: 6, rest: 20, slip: 3, heal: 0.005, harm: 1.5, unhit: 9,
    calls: { every: 6, most: [[0.75, 2], [0.5, 3], [0.25, 4], [0, 5]] },
    glow: [0.85, 0.88, 0.3], leap: { up: 0.62, on: 0.24 },
    rot: 'the_flesh_that_hates:decomposition'
}
// The Howitzer's room does its leaps and its shells for it.
// - leap: when somebody stands FROM to TO blocks from it across, it crouches for WIND ticks, a ring of dust ROUND blocks wide
//   round where they were as it began; then it comes down there FLIGHT ticks later, HIGH rows up between, and strikes whoever is
//   in the ring, up to OVER rows over the floor. The next one comes REST seconds later
// - hold: down within NEAR blocks of the lid's middle it breaks into the lid and hangs in it, SUNK rows deep, for so many
//   seconds as SECONDS says for each time, the last for every later one: it does nothing there and takes HARM times the damage.
//   The lid cracks from the middle outward, by one step of STEPS each time. A landing within GROAN blocks only makes the lid glow
//   under it, for a second or two
// - shells: every EVERY seconds at whoever is farther from it than REACH, as many as MOST says for its share of health, in an
//   arc that stays UNDER rows from the ceiling; each bursts BLAST blocks wide where they were, or at what it meets first
// - kept: what of Spore's may appear in the room beside what the room calls
// - parting: the seconds between its death and the lid's, the ticks from one ring of the lid to the next, and the seconds
//   everybody floats
const ABZA_BOSS_HOWITZER = {
    id: 'spore:howitzer', arms: 0.25,
    leap: { from: 6, to: 26, wind: 30, flight: 24, high: 7, round: 8, over: 10, rest: 9, wall: 4 },
    hold: { near: 8, seconds: [6, 8, 10, 12], sunk: 1.4, harm: 2, steps: 4, groan: 20 },
    shells: { every: 4, reach: 9, most: [[0.75, 1], [0.5, 2], [0.25, 3], [0, 4]], blast: 4, under: 3, muzzle: 7, spread: 3 },
    kept: ['spore:howitzer', 'spore:flesh_bomb', 'spore:howit_arm', 'spore:corpse_piece'],
    crack: 'betterblockz:cyberlight_secret_blockz_9',
    parting: { after: 2, ring: 3, float: 60 }
}
// The bosses that come back, those of the regions from FROM on. Everybody has left once no player is within AWAY blocks across.
// After that the boss is there again for a player without its region's reward, and for one who has it DAYS days after its death.
// Not while a player is within UNDER rows below a pore's lid, within LID blocks of any other lid, or beside the room and not in
// it: within ROUND blocks across, from LOW rows under its floor to OVER rows over its waking box
const ABZA_BOSS_BACK = { from: 5, away: 64, days: 3, under: 40, lid: 6, round: 12, low: 8, over: 2 }
// The creatures that bring a dead one of the flesh back, kept out of all of its boss's building
const ABZA_BOSS_REVIVERS = ['the_flesh_that_hates:flesh_justice', 'the_flesh_that_hates:flesh_cocoon']
// A way in: seconds from the boss's waking to its shutting, and seconds without a player in the room to its opening; its
// light screens and what they are shut with, or what its empty cells are; what a way in is bricked up with; what one of the
// Howitzer's grows shut with
const ABZA_BOSS_GATE = { delay: 8, empty: 10, open: 'abza_umbra:screen', shut: 'abza_umbra:screen_shut', black: 'abza:umbral_field',
    bricks: 'ad_astra:venus_sandstone_bricks', shell: ['lathe:spore__fungal_shell_slab', { type: 'double' }] }
// What no room of the Dreadmind's lets appear in it: growths, and what carries them
const ABZA_BOSS_ROOTED = /^phayriosisreborn:(bulb|dome|nucleus|carrier|infestation_root|hive|nest|next|scent)/
// Its living ground, turned to what it leaves dead, once it dies: so many blocks from it, across and up and down, in so many
// sweeps at most; and the ticks after its death in which nothing of Phayriosis' appears in its room
const ABZA_BOSS_REST = {
    across: 24, up: 20, down: 20, sweeps: 3, quiet: 60,
    kinds: [
        [/^phayriosisreborn:((oozing|putrid|burrowed)_)?phayrilesh(_dormant|_column|_mound)?$|^phayriosisreborn:(burrowed_)?nest_chambers$/, 'phayriosisreborn:dead_phayrilesh'],
        [/^phayriosisreborn:((oozing|putrid|burrowed)_)?phayrium(_dormant|_mound)?$|^phayriosisreborn:scaly_deposit$/, 'phayriosisreborn:deadphayrium'],
        [/^phayriosisreborn:((oozing|putrid|burrowed|unstable)_)?phayross(_dormant|_mound|_slab)?$|^phayriosisreborn:phayrost(_dormant)?$/, 'phayriosisreborn:deadphayross'],
        [/^phayriosisreborn:((oozing_)?converted_(log|wood)|convertedlogdormant|artery_(log|wood|stem|hyphae))$/, 'phayriosisreborn:deadlog'],
        [/^phayriosisreborn:(\w+_node|mound|hatched_mound|infestation|infestationactive|hellscapes_teeth|(vein|fiber)_\w+|(converted|parasitic)_webbing(_dormant)?|acid_puddle(_dormant)?|converted_(blood|remains|corpse)|primordial_(blood|remains|corpse|egg)|scarlet_egg|bone_(spikes|shoots_\w+)|phayrost_spikes(_dormant)?|pylon|rotting_corpse|bloodweed|conversion_lump)$/, 'minecraft:air']
    ]
}
// The title on a boss's death, by region
const ABZA_BOSS_TITLES = { 1: 'title.abza.boss_t1', 2: 'title.abza.boss_t2', 3: 'title.abza.boss_t3', 5: 'title.abza.boss_t5',
    6: 'title.abza.boss_t6', 7: 'title.abza.boss_t7', 8: 'title.abza.boss_t8' }

// The rooms and their marks, kept in the world's data
function abzaBossRooms(server) {
    if (global.ABZA_BOSS_DATA && global.ABZA_BOSS_DATA.server == server) return global.ABZA_BOSS_DATA.rooms
    var text = String(server.persistentData.getString('abza_boss_rooms'))
    var rooms = text ? JSON.parse(text) : { wakes: {}, marks: [] }
    global.ABZA_BOSS_DATA = { server: server, rooms: rooms }
    return rooms
}

function abzaBossSave(server) {
    server.persistentData.putString('abza_boss_rooms', JSON.stringify(abzaBossRooms(server)))
}

// Records a mark at a block
function abzaBossRecord(level, pos, role, radius, height, box, round) {
    var rooms = abzaBossRooms(level.getServer())
    var cell = { dim: String(level.getDimension()), x: pos.getX(), y: pos.getY(), z: pos.getZ() }
    if (role == 'wake') {
        cell.r = radius
        cell.h = height
        if (round) cell.round = true
        cell.woke = false
        cell.dead = false
        cell.wave = 0
        rooms.wakes[`${cell.dim} ${cell.x} ${cell.y} ${cell.z}`] = cell
    } else {
        cell.role = role
        if (box) cell.box = box
        rooms.marks.push(cell)
    }
    abzaBossSave(level.getServer())
}

// The wake cell a position belongs to: the nearest within reach in its dimension, or null
function abzaBossRoomOf(rooms, cell) {
    var best = null
    var bestDistance = 0
    Object.keys(rooms.wakes).forEach(key => {
        var wake = rooms.wakes[key]
        if (wake.dim != cell.dim) return
        var dx = Math.abs(wake.x - cell.x)
        var dz = Math.abs(wake.z - cell.z)
        if (dx > ABZA_BOSS_ROOM_REACH || dz > ABZA_BOSS_ROOM_REACH) return
        var distance = dx * dx + dz * dz + (wake.y - cell.y) * (wake.y - cell.y)
        if (best == null || distance < bestDistance) {
            best = key
            bestDistance = distance
        }
    })
    return best
}

// A room's marks of a role, in the order they were placed; each mark's room is kept once found
function abzaBossMarks(rooms, key, role) {
    return rooms.marks.filter(mark => {
        if (mark.role != role) return false
        if (!mark.room || !rooms.wakes[mark.room]) mark.room = abzaBossRoomOf(rooms, mark)
        return mark.room == key
    })
}

// The region's event horde for a player, unless one of theirs is running (Hordes runs one a player); its table's event
// mark keeps it from counting as a horde night (startup_scripts/hordes.js)
function abzaBossHorde(level, player, cell, event) {
    var id = `abza:t${abzaCellRegion(level, new BlockPos(cell.x, cell.y, cell.z))}_${event}`
    if (!global.ABZA_HORDES || !global.ABZA_HORDES.tables[id]) return
    var horde = $AbzaBossHordes.getData(level).getEvent(player.getUuid())
    if (horde && horde.isActive()) return
    level.getServer().runCommandSilent(`hordes start ${player.username} 0 ${id}`)
}

// A player's first time near a room's entrance: the arrival horde
function abzaBossArrivals(level, rooms, key, room, players) {
    var cells = abzaBossMarks(rooms, key, 'arrive')
    if (cells.length == 0) return
    if (!room.arrived) room.arrived = []
    for (var i = 0; i < players.size(); i++) {
        var player = players.get(i)
        var uuid = String(player.getStringUuid())
        if (player.isSpectator() || room.arrived.indexOf(uuid) >= 0) continue
        var near = cells.some(cell => Math.abs(player.getX() - cell.x) <= ABZA_BOSS_ARRIVE &&
            Math.abs(player.getZ() - cell.z) <= ABZA_BOSS_ARRIVE && Math.abs(player.getY() - cell.y) <= ABZA_BOSS_ARRIVE)
        if (!near) continue
        room.arrived.push(uuid)
        abzaBossSave(level.getServer())
        abzaBossHorde(level, player, cells[0], 'arrive')
    }
}

// /bossMark: the command block replaced by nothing, its cell recorded
function abzaBossMark(source, role, numbers) {
    if (ABZA_BOSS_ROLES.indexOf(role) < 0 || role == 'exit') return abzaCommandFail(source, `no boss mark ${role}`)
    var radius = numbers[0]
    var height = numbers[1]
    if (role == 'wake' && !(radius >= 1 && radius <= 48 && height >= 1 && height <= 48)) {
        return abzaCommandFail(source, 'a wake mark needs a radius and a height of 1 to 48')
    }
    var boxed = role == 'lid' || role == 'gate' || role == 'mouth' || role == 'pore'
    if (boxed && !(numbers.length == 3 && numbers.every(side => Math.abs(side) < ABZA_BOSS_LID.side))) {
        return abzaCommandFail(source, `a ${role} mark needs three numbers, each under ${ABZA_BOSS_LID.side} either way`)
    }
    if (role == 'mouth' && !(numbers[1] == 0 && (numbers[0] == 0) != (numbers[2] == 0))) {
        return abzaCommandFail(source, 'a mouth mark needs its lid straight along one axis: <dx> 0 0 or 0 0 <dz>')
    }
    if (role == 'pore' && !(numbers[0] >= 1 && numbers[1] >= 1 && numbers[2] >= numbers[0])) {
        return abzaCommandFail(source, 'a pore mark needs its lid\'s radius and rows and its hall\'s radius')
    }
    var pos = BlockPos.containing(source.position)
    source.level.removeBlock(pos, false)
    if (role == 'pore') {
        while (pos.getY() > source.level.getMinBuildHeight() && /:(air|cave_air|command_block)$/.test(String(source.level.getBlock(pos.below()).id))) pos = pos.below()
    }
    abzaBossRecord(source.level, pos, role, radius, height, boxed ? numbers : null, numbers[2] == 1)
    if (role == 'gate') abzaBossSheet(source.level, pos)
    if (role == 'mouth') abzaBossLid(source.level)
    return 1
}

// One of the region's mobs of a class, ranged ones only where asked and the region has some; a common one where the
// region has no mini-boss for a wave; or null
function abzaBossPick(region, mobClass, ranged) {
    var pool = Object.keys(global.ABZA_MOBS).filter(id => global.ABZA_MOBS[id][0] == region &&
        global.ABZA_MOBS[id][1] == mobClass && ABZA_BOSS_NEVER.indexOf(id) < 0 && ABZA_WATER_MOBS.indexOf(id) < 0)
    var called = ABZA_BOSS_CALLED[region]
    if (called && called[mobClass]) pool = called[mobClass]
    if (ranged) {
        var shooters = pool.filter(id => ABZA_BOSS_RANGED.indexOf(id) >= 0)
        if (shooters.length > 0) pool = shooters
    }
    if (pool.length == 0) return mobClass == 'mini' ? abzaBossPick(region, 'common', ranged) : null
    return pool[Math.floor(Math.random() * pool.length)]
}

// Spawns one of the region's mobs of a class at a recorded cell; the mob, or null
function abzaBossSpawn(level, cell, mobClass, ranged) {
    var pos = new BlockPos(cell.x, cell.y, cell.z)
    if (!level.isLoaded(pos)) return null
    var id = abzaBossPick(abzaCellRegion(level, pos), mobClass, ranged)
    if (!id) {
        console.error(`boss_rooms.js: no ${mobClass} mob for the region at ${cell.dim} ${cell.x} ${cell.y} ${cell.z}`)
        return null
    }
    global.ABZA_BOSS_CALLS = true
    try {
        return abzaSpawnOne(level, pos, id, null)
    } finally {
        global.ABZA_BOSS_CALLS = false
    }
}

// How many more of its region's mobs a room takes, its boss aside
function abzaBossSpace(level, room) {
    var region = abzaCellRegion(level, new BlockPos(room.x, room.y, room.z))
    var most = ABZA_BOSS_CROWD[region]
    if (most === undefined) return 999
    var here = 0
    level.getEntities().forEach(entity => { if (abzaBossOwn(region, room, entity)) here++ })
    return Math.max(0, most - here)
}

// Wakes a room's boss: the region's final boss at its cell, carrying the boss lock's keycard for its exit's chunk where
// the room has one or no lid; never in peaceful
function abzaBossWake(level, rooms, room, key) {
    if (String(level.getDifficulty().getKey()) == 'peaceful') return
    var boss = abzaBossSpawn(level, room, 'final', false)
    if (!boss) return
    var exit = abzaBossMarks(rooms, key, 'exit')[0]
    var data = boss.getPersistentData()
    data.putString('abza_boss_room', key)
    if (exit || abzaBossMarks(rooms, key, 'lid').concat(abzaBossMarks(rooms, key, 'pore')).length == 0) {
        var lock = exit || room
        data.put('abza_drop', abzaLockItem(level, 'boss', new BlockPos(lock.x, lock.y, lock.z)).save(new $AbzaBossTag()))
    }
    if (String(boss.type) == ABZA_BOSS_DREADMIND.id) abzaBossBlind(boss)
    if (String(boss.type) == ABZA_BOSS_HOWITZER.id) abzaBossReady(boss)
    abzaBossMarks(rooms, key, 'lid').forEach(cell => abzaBossLidKeep(level, cell))
    room.woke = true
    room.uuid = String(boss.getStringUuid())
    abzaBossSave(level.getServer())
}

// Whether a player stands in a room's waking box
function abzaBossInBox(room, player) {
    if (player.isSpectator()) return false
    var dy = player.getY() - room.y
    if (dy < -1 || dy > room.h) return false
    if (room.round) return abzaBossAcross(room, player.getX(), player.getZ()) <= room.r
    return Math.abs(player.getX() - room.x - 0.5) <= room.r && Math.abs(player.getZ() - room.z - 0.5) <= room.r
}

// How far a place is from a round room's middle, or a pore's, across
function abzaBossAcross(cell, x, z) {
    return Math.sqrt((x - cell.x) * (x - cell.x) + (z - cell.z) * (z - cell.z))
}

// A woken boss that is nowhere, not having died (cleared away by its mod, or by a peaceful world): once a player has
// stood on its floor for ABZA_BOSS_MISSING seconds the room sleeps again, and wakes a new one
function abzaBossMissing(level, room, key, players) {
    var here = false
    for (var i = 0; i < players.size(); i++) if (abzaBossInBox(room, players.get(i))) here = true
    var missing = here ? (global.ABZA_BOSS_GONE[key] || 0) + 1 : 0
    global.ABZA_BOSS_GONE[key] = missing
    if (missing < ABZA_BOSS_MISSING) return
    delete global.ABZA_BOSS_GONE[key]
    room.woke = false
    room.wave = 0
    abzaBossSave(level.getServer())
}

// The escort's waves. On the floor: commons, commons, then mini-bosses. Above it: ranged mini-bosses at the first
// half of its cells, then at the other half, then ranged commons at all; none past what the room takes
function abzaBossEscort(level, rooms, key, room, wave) {
    var space = abzaBossSpace(level, room)
    var cells = abzaBossMarks(rooms, key, 'escort')
    var above = cells.filter(cell => cell.y - room.y >= 3)
    var floor = cells.filter(cell => cell.y - room.y < 3)
    floor.forEach(cell => {
        if (space > 0 && abzaBossSpawn(level, cell, wave == 3 ? 'mini' : 'common', false)) space--
    })
    var half = Math.ceil(above.length / 2)
    above.forEach((cell, i) => {
        if (space <= 0) return
        var mob = null
        if (wave == 3) mob = abzaBossSpawn(level, cell, 'common', true)
        else if ((wave == 1) == (i < half)) mob = abzaBossSpawn(level, cell, 'mini', true)
        if (mob) space--
        var near = mob && mob.setTarget ? abzaBossNearest(mob, player => abzaBossInBox(room, player)) : null
        if (near) mob.setTarget(near)
    })
}

// What the scripts count for a boss, kept while the server runs
function abzaBossState(boss) {
    var uuid = String(boss.getStringUuid())
    if (!global.ABZA_BOSS_STATE[uuid]) global.ABZA_BOSS_STATE[uuid] = { out: 0, cool: 0, tumor: 0 }
    return global.ABZA_BOSS_STATE[uuid]
}

// Busy: frozen by its own attack, its rise or a wind-up
function abzaBossBusy(boss) {
    var slow = boss.getEffect($AbzaBossEffects.MOVEMENT_SLOWDOWN)
    return slow != null && slow.getAmplifier() >= 95
}

// The Hive, every second. On foot: its kills cleared (Prion stops a Hive at its first), a target found when it has
// none. Rooted: its ring kept growing. A wait set after each tumor it throws
function abzaBossHive(boss, room, share) {
    if (String(boss.type) != 'prionmod:hive') return
    var state = abzaBossState(boss)
    var hunting = share > ABZA_BOSS_HIVE.roots
    if (state.tumor > 0) {
        state.tumor--
        boss.deployTime = 40
    } else if (boss.deployTime > 60) {
        state.tumor = hunting ? ABZA_BOSS_HIVE.tumors.hunting : ABZA_BOSS_HIVE.tumors.rooted
    }
    boss.points = hunting ? 4 : 14
    if (hunting) {
        boss.kills = 0
        if (boss.rooted) {
            boss.rooted = false
            boss.setNoAi(false)
            boss.setPose($AbzaBossPose.STANDING)
        }
        var target = boss.getTarget()
        if (target && target.isAlive()) return
        var near = abzaBossNearest(boss, player => abzaBossInBox(room, player))
        if (near) boss.setTarget(near)
        return
    }
    if (boss.pointsused >= ABZA_BOSS_HIVE.ring) boss.pointsused = 64
    if (boss.rooted || !boss.onGround()) return
    boss.rooted = true
    boss.setNoAi(true)
    boss.setRooted()
    state.tumor = Math.min(state.tumor, 3)
}

// The myiatic cow, every second: a target found when it has none, its charge started, its pests called
function abzaBossCow(level, boss, room, share) {
    if (String(boss.type) != 'entomophobia:myiatic_cow') return
    var state = abzaBossState(boss)
    var herd = share <= ABZA_BOSS_COW.herd.share
    if (state.rest > 0) state.rest--
    if (state.pests > 0) state.pests--
    var target = boss.getTarget()
    if (!target || !target.isAlive()) {
        target = abzaBossNearest(boss, player => abzaBossInBox(room, player))
        if (!target) return
        boss.setTarget(target)
    }
    if (herd && !(state.pests > 0)) {
        state.pests = ABZA_BOSS_COW.herd.every
        for (var i = 0; i < ABZA_BOSS_COW.herd.count; i++) {
            var pest = abzaSpawnOne(level, boss.blockPosition(), ABZA_BOSS_PESTS[Math.floor(Math.random() * ABZA_BOSS_PESTS.length)], null)
            if (pest) pest.setTarget(target)
        }
    }
    if (state.rest > 0 || state.charging || abzaBossBusy(boss) || !boss.onGround()) return
    var dx = target.getX() - boss.getX()
    var dz = target.getZ() - boss.getZ()
    var across = Math.sqrt(dx * dx + dz * dz)
    if (across < ABZA_BOSS_COW.near || across > ABZA_BOSS_COW.far || Math.abs(target.getY() - boss.getY()) > 2) return
    if (!boss.hasLineOfSight(target)) return
    state.charging = true
    state.rest = herd ? ABZA_BOSS_COW.herd.rest : ABZA_BOSS_COW.rest
    level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.RAVAGER_ROAR,
        $AbzaBossSoundSource.HOSTILE, 3.0, 0.7)
    global.ABZA_BOSS_CHARGES.push({ boss: boss, target: target, state: state, wind: ABZA_BOSS_COW.wind, run: 0, hit: [] })
}

// A charge's tick: the wind-up, then the run and whom it hits; false once it is over
function abzaBossCharge(charge) {
    var boss = charge.boss
    var level = boss.level
    var cow = ABZA_BOSS_COW
    var over = () => {
        charge.state.charging = false
        boss.setMaxUpStep(0.6)
        return false
    }
    if (!boss.isAlive()) return over()
    var still = boss.getDeltaMovement().y()
    if (charge.wind > 0) {
        charge.wind--
        boss.setDeltaMovement(new $AbzaBossVec(0, Math.min(still, 0), 0))
        level.sendParticles($AbzaBossParticles.CAMPFIRE_COSY_SMOKE, boss.getX(), boss.getY() + 0.1, boss.getZ(), 2, 0.5, 0, 0.5, 0.01)
        if (charge.wind > 0) return true
        if (!charge.target.isAlive()) return over()
        var dx = charge.target.getX() - boss.getX()
        var dz = charge.target.getZ() - boss.getZ()
        var across = Math.max(0.01, Math.sqrt(dx * dx + dz * dz))
        charge.dx = dx / across
        charge.dz = dz / across
        charge.x = boss.getX()
        charge.z = boss.getZ()
        boss.setMaxUpStep(1)
        return true
    }
    charge.run++
    var gone = Math.abs(boss.getX() - charge.x) + Math.abs(boss.getZ() - charge.z)
    charge.x = boss.getX()
    charge.z = boss.getZ()
    if (charge.run > 3 && gone < cow.speed / 2) {
        boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.MOVEMENT_SLOWDOWN, cow.stun, 100, false, false))
        boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.WEAKNESS, cow.stun, 100, false, false))
        level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.RAVAGER_STUNNED,
            $AbzaBossSoundSource.HOSTILE, 3.0, 0.8)
        level.sendParticles($AbzaBossParticles.CRIT, boss.getX(), boss.getY() + 1.8, boss.getZ(), 20, 0.5, 0.2, 0.5, 0.1)
        return over()
    }
    if (charge.run > cow.run) return over()
    boss.setDeltaMovement(new $AbzaBossVec(charge.dx * cow.speed, Math.min(still, 0), charge.dz * cow.speed))
    boss.setYaw(Math.atan2(-charge.dx, charge.dz) * 57.29578)
    level.getPlayers().forEach(player => {
        var uuid = String(player.getStringUuid())
        if (charge.hit.indexOf(uuid) >= 0 || player.isSpectator() || player.isCreative() || !player.isAlive()) return
        if (Math.abs(player.getY() - boss.getY()) > cow.width || boss.distanceToEntity(player) > cow.width) return
        charge.hit.push(uuid)
        if (!boss.doHurtTarget(player)) return
        player.setMotionX(player.getMotionX() + charge.dx * cow.push)
        player.setMotionY(player.getMotionY() + 0.45)
        player.setMotionZ(player.getMotionZ() + charge.dz * cow.push)
        player.hurtMarked = true
    })
    return true
}

// A box given by a mark's cell and its three numbers, as [from, to] of each axis in the world
function abzaBossBox(cell) {
    var at = [cell.x, cell.y, cell.z]
    return [0, 1, 2].map(i => [at[i] + Math.min(0, cell.box[i]), at[i] + Math.max(0, cell.box[i])])
}

// Every cell of a mark's box
function abzaBossCells(cell, run) {
    var box = abzaBossBox(cell)
    for (var y = box[1][0]; y <= box[1][1]; y++) for (var x = box[0][0]; x <= box[0][1]; x++) for (var z = box[2][0]; z <= box[2][1]; z++) {
        run(new BlockPos(x, y, z))
    }
}

// Keeps where the light screens of a way in just recorded stand, and how
function abzaBossSheet(level, pos) {
    var marks = abzaBossRooms(level.getServer()).marks
    var mark = marks[marks.length - 1]
    mark.sheet = []
    abzaBossCells(mark, at => {
        var block = level.getBlock(at)
        if (String(block.id) != ABZA_BOSS_GATE.open) return
        var facing = {}
        block.properties.forEach((name, value) => { facing[String(name)] = String(value) })
        mark.sheet.push({ x: at.getX(), y: at.getY(), z: at.getZ(), as: facing })
    })
    abzaBossSave(level.getServer())
}

// The empty cells of a way in of the Howitzer's, one sign a cell in the order of its box: read as it is shut for the first time
function abzaBossSlit(level, cell) {
    cell.open = ''
    abzaBossCells(cell, at => { cell.open += level.getBlockState(at).isAir() ? '1' : '0' })
    abzaBossSave(level.getServer())
}

// Shuts or opens a room's way in, all of it at once; a cell somebody stands in is shut a second later
function abzaBossGate(level, rooms, key, shut) {
    if (abzaBossMarks(rooms, key, 'mouth').length > 0) return abzaBossBricks(level, rooms, key, shut)
    var gate = ABZA_BOSS_GATE
    abzaBossMarks(rooms, key, 'gate').forEach(cell => {
        if (!level.isLoaded(new BlockPos(cell.x, cell.y, cell.z))) return
        var changed = 0
        var turn = (pos, from, to, as) => {
            var block = level.getBlock(pos), id = String(block.id)
            if (id == to || (from.indexOf(id) < 0 && !(shut && block.blockState.isAir()))) return
            if (shut && !level.getEntities(null, new $AbzaBossArea(pos)).isEmpty()) return
            block.set(to, as, 18)
            changed++
        }
        if (abzaBossMarks(rooms, key, 'pore').length > 0) {
            if (!cell.open) {
                if (!shut) return
                abzaBossSlit(level, cell)
            }
            var n = 0
            abzaBossCells(cell, pos => {
                if (cell.open[n++] == '1') turn(pos, shut ? [] : [gate.shell[0]], shut ? gate.shell[0] : 'minecraft:air', shut ? gate.shell[1] : {})
            })
        } else if (cell.sheet && cell.sheet.length > 0) {
            cell.sheet.forEach(s => turn(new BlockPos(s.x, s.y, s.z), [gate.open, gate.shut], shut ? gate.shut : gate.open, s.as))
        } else abzaBossCells(cell, pos => turn(pos, shut ? [] : [gate.black], shut ? gate.black : 'minecraft:air', {}))
        if (changed) level.playSound(null, cell.x, cell.y, cell.z, shut ? $AbzaBossSounds.BEACON_DEACTIVATE : $AbzaBossSounds.BEACON_ACTIVATE,
            $AbzaBossSoundSource.BLOCKS, 3.0, 0.6)
    })
}

// A way in bricked up by one row more, the lowest that isn't whole, a cell somebody stands in left for the next time; or all
// its bricks broken out
function abzaBossBricks(level, rooms, key, shut) {
    var bricks = ABZA_BOSS_GATE.bricks
    abzaBossMarks(rooms, key, 'gate').forEach(cell => {
        if (!level.isLoaded(new BlockPos(cell.x, cell.y, cell.z))) return
        var changed = 0, row = null
        abzaBossCells(cell, pos => {
            var block = level.getBlock(pos)
            if (!shut) {
                if (String(block.id) != bricks) return
                if (changed++ % 2 == 0) level.levelEvent(2001, pos, $AbzaBossBlock.getId(block.blockState))
                level.removeBlock(pos, false)
                return
            }
            if (!block.blockState.isAir() || (row !== null && pos.getY() != row)) return
            if (!level.getEntities(null, new $AbzaBossArea(pos)).isEmpty()) return
            row = pos.getY()
            block.set(bricks, {}, 18)
            changed++
        })
        if (changed) level.playSound(null, cell.x, cell.y, cell.z, shut ? $AbzaBossSounds.STONE_PLACE : $AbzaBossSounds.WITHER_BREAK_BLOCK,
            $AbzaBossSoundSource.BLOCKS, 3.0, shut ? 0.6 : 0.8)
    })
}

// A room's way in, every second its boss lives: shut once it has been awake a while, open while nobody is in the room
function abzaBossWayIn(level, rooms, key, room, state, inside) {
    if (inside) state.awake = (state.awake || 0) + 1
    state.empty = inside ? 0 : (state.empty || 0) + 1
    if (inside && state.awake >= ABZA_BOSS_GATE.delay) abzaBossGate(level, rooms, key, true)
    else if (state.empty == ABZA_BOSS_GATE.empty) {
        state.awake = 0
        abzaBossGate(level, rooms, key, false)
    }
}

// Keeps the Dreadmind's own calls from starting
function abzaBossBlind(boss) {
    var blind = boss.getEffect($AbzaBossEffects.BLINDNESS)
    if (blind != null && blind.getDuration() > 400) return
    boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.BLINDNESS, 24000, 0, false, false))
}

// The posts of a hoop round its middle, dead ones lit or lit ones dead
function abzaBossHoop(level, cell, lit) {
    var mind = ABZA_BOSS_DREADMIND
    var from = lit ? mind.dead : mind.lit
    var to = Block.getBlock(lit ? mind.lit : mind.dead)
    for (var x = -mind.look; x <= mind.look; x++) for (var y = -mind.look; y <= mind.look; y++) for (var z = -mind.look; z <= mind.look; z++) {
        var pos = new BlockPos(cell.x + x, cell.y + y, cell.z + z)
        var state = level.getBlockState(pos)
        if (String(state.getBlock().id) == from) level.setBlock(pos, to.withPropertiesOf(state), 18)
    }
}

// The hoop that is lit first: the farthest from the room's way in
function abzaBossFirstHoop(hoops, gate) {
    if (!gate) return 0
    var far = hoops.map(cell => Math.pow(cell.x - gate.x, 2) + Math.pow(cell.y - gate.y, 2) + Math.pow(cell.z - gate.z, 2))
    return far.indexOf(Math.max.apply(null, far))
}

// The Dreadmind, every second: its lights, who holds one, and its calls
function abzaBossDreadmind(level, rooms, boss, key, room, share) {
    if (String(boss.type) != ABZA_BOSS_DREADMIND.id) return
    var mind = ABZA_BOSS_DREADMIND
    var state = abzaBossState(boss)
    abzaBossBlind(boss)
    var players = []
    level.getPlayers().forEach(player => { if (player.isAlive() && abzaBossInBox(room, player)) players.push(player) })
    abzaBossWayIn(level, rooms, key, room, state, players.length > 0)
    var hoops = abzaBossMarks(rooms, key, 'light')
    if (state.hoop === undefined) {
        hoops.forEach(cell => abzaBossHoop(level, cell, false))
        state.hoop = -1
        state.last = -1
        state.dark = 0
        state.call = mind.calls.every
    }
    if (players.length == 0) {
        state.held = false
        if (state.empty >= ABZA_BOSS_GATE.empty) {
            abzaBossClear(level, room)
            if (state.hoop >= 0) abzaBossHoop(level, hoops[state.hoop], false)
            state.hoop = -1
            state.last = -1
            state.dark = 0
        }
        return
    }
    if (state.hoop < 0 && hoops.length > 0 && --state.dark <= 0) {
        var others = hoops.map((cell, i) => i).filter(i => i != state.last || hoops.length == 1)
        state.hoop = state.last == -1 ? abzaBossFirstHoop(hoops, abzaBossMarks(rooms, key, 'gate')[0]) : others[Math.floor(Math.random() * others.length)]
        state.burnt = 0
        abzaBossHoop(level, hoops[state.hoop], true)
        level.playSound(null, hoops[state.hoop].x, hoops[state.hoop].y, hoops[state.hoop].z, $AbzaBossSounds.BEACON_ACTIVATE,
            $AbzaBossSoundSource.HOSTILE, 4.0, 1.4)
    }
    var hoop = state.hoop >= 0 ? hoops[state.hoop] : null
    var held = hoop != null && players.some(player => {
        var dx = player.getX() - hoop.x - 0.5, dy = player.getY() + 0.9 - hoop.y - 0.5, dz = player.getZ() - hoop.z - 0.5
        return dx * dx + dy * dy + dz * dz <= mind.near * mind.near
    })
    if (held && !state.held) {
        if (boss.setAnimation) boss.setAnimation(mind.bite)
        level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.WARDEN_HURT, $AbzaBossSoundSource.HOSTILE, 4.0, 0.6)
    }
    state.held = held
    if (held && !global.ABZA_BOSS_HELD[boss.getStringUuid()]) global.ABZA_BOSS_HELD[boss.getStringUuid()] = { boss: boss, health: boss.getHealth() }
    var bar = global.ABZA_BARS ? global.ABZA_BARS[String(boss.getStringUuid())] : null
    if (bar) bar.bar.setColor(held ? $AbzaBossColour.BLUE : $AbzaBossColour.RED)
    if (held) {
        abzaBossBeam(level, hoop, boss)
        state.call = mind.calls.every
        if (++state.burnt >= mind.hold) {
            abzaBossHoop(level, hoop, false)
            level.playSound(null, hoop.x, hoop.y, hoop.z, $AbzaBossSounds.BEACON_DEACTIVATE, $AbzaBossSoundSource.HOSTILE, 4.0, 1.4)
            state.last = state.hoop
            state.hoop = -1
            state.dark = mind.rest
            state.held = false
        }
        return
    }
    if (--state.call > 0) return
    state.call = mind.calls.every
    abzaBossCall(level, rooms, key, boss, room, share)
}

// A floor's blocks by a sign each, at most so many kinds
const ABZA_BOSS_SIGNS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

function abzaBossFloorName(pore) {
    return `abza_boss_floor ${pore.dim} ${pore.x} ${pore.y} ${pore.z}`
}

// The floor of a round hall with a pore's lid in it, as it stands once its building is whole: each block's state once, and one
// sign a cell of the square round it, row by row; kept in the world's data by the mark's cell
function abzaBossFloorKeep(level, pore) {
    var states = [], cells = '', list = new $AbzaBossList(), r = pore.box[2]
    for (var y = -1; y >= -pore.box[1]; y--) for (var x = -r; x < r; x++) for (var z = -r; z < r; z++) {
        var state = level.getBlockState(new BlockPos(pore.x + x, pore.y + y, pore.z + z))
        if (abzaBossAcross({ x: 0, z: 0 }, x + 0.5, z + 0.5) > r || state.isAir()) {
            cells += '.'
            continue
        }
        var n = states.findIndex(other => other.equals(state))
        if (n < 0) {
            n = states.push(state) - 1
            list.add($AbzaBossNbt.writeBlockState(state))
        }
        cells += ABZA_BOSS_SIGNS[n]
    }
    var kept = new $AbzaBossTag()
    kept.put('states', list)
    kept.putString('cells', cells)
    level.getServer().persistentData.put(abzaBossFloorName(pore), kept)
}

// The same read back, once a session: {lid: its cells from the middle outward, floor: the others}, each {pos, state, far: from the
// middle, dx, dz}
function abzaBossFloor(level, pore) {
    var name = abzaBossFloorName(pore)
    if (global.ABZA_BOSS_FLOORS[name]) return global.ABZA_BOSS_FLOORS[name]
    var kept = level.getServer().persistentData.getCompound(name), r = pore.box[2]
    var list = kept.getList('states', 10), cells = String(kept.getString('cells')), states = [], lookup = $AbzaBossBuiltIn.BLOCK.asLookup()
    for (var i = 0; i < list.size(); i++) states.push($AbzaBossNbt.readBlockState(lookup, list.getCompound(i)))
    var floor = { lid: [], floor: [], crack: Block.getBlock(ABZA_BOSS_HOWITZER.crack).defaultBlockState() }, n = 0
    for (var y = -1; y >= -pore.box[1]; y--) for (var x = -r; x < r; x++) for (var z = -r; z < r; z++) {
        var sign = cells[n++]
        if (!sign || sign == '.') continue
        var far = abzaBossAcross({ x: 0, z: 0 }, x + 0.5, z + 0.5)
        ;(far <= pore.box[0] ? floor.lid : floor.floor).push({
            pos: new BlockPos(pore.x + x, pore.y + y, pore.z + z), state: states[ABZA_BOSS_SIGNS.indexOf(sign)], far: far, dx: x + 0.5, dz: z + 0.5
        })
    }
    floor.lid.sort((a, b) => a.far - b.far)
    return global.ABZA_BOSS_FLOORS[name] = floor
}

// Whether a crack runs through a cell of the lid, so far from its middle, once it has cracked so many steps: seven bent lines
// outward and pieces of rings between them
function abzaBossCracked(cell, radius, steps) {
    if (cell.far > radius * steps / ABZA_BOSS_HOWITZER.hold.steps) return false
    var turn = Math.atan2(cell.dz, cell.dx)
    for (var i = 0; i < 7; i++) {
        var off = turn - i * 0.8976 - 0.22 * Math.sin(cell.far * 1.1 + i * 2.1)
        off = Math.abs(off - 6.2832 * Math.round(off / 6.2832))
        if (off * cell.far < 0.62) return true
    }
    var ring = Math.round(cell.far / 3)
    return ring > 0 && Math.abs(cell.far - ring * 3) < 0.5 && Math.sin(turn * 5 + ring * 1.7) > 0.45
}

// A hall's floor held as it is drawn while its boss lives, the lid with its cracks: every cell of the lid looked at each tick, the
// rest within a second; whoever began to fall through a cell that was gone stands on it again
function abzaBossFloorHold(level, room, pore, tick) {
    var floor = abzaBossFloor(level, pore), mended = false
    var hold = (cell, state) => {
        if (level.getBlockState(cell.pos).equals(state)) return
        level.setBlock(cell.pos, state, 18)
        mended = true
    }
    var glow = global.ABZA_BOSS_GLOWS[room.uuid]
    if (glow && glow.until < tick) {
        delete global.ABZA_BOSS_GLOWS[room.uuid]
        glow = null
    }
    var cracks = room.cracks || 0
    if (floor.shown != cracks || glow || floor.glowed) {
        floor.shown = cracks
        floor.glowed = !!glow
        floor.lid.forEach(cell => {
            var lit = abzaBossCracked(cell, pore.box[0], cracks) ||
                (glow && Math.abs(cell.dx - glow.dx) + Math.abs(cell.dz - glow.dz) < 9 && abzaBossCracked(cell, pore.box[0], 99))
            cell.now = lit ? floor.crack : cell.state
        })
    }
    floor.lid.forEach(cell => hold(cell, cell.now))
    for (var i = tick % 20; i < floor.floor.length; i += 20) hold(floor.floor[i], floor.floor[i].state)
    if (!mended) return
    level.getEntities().forEach(entity => {
        var y = entity.getY()
        if (entity.isPlayer() || !entity.isLiving() || y >= pore.y || y < pore.y - 1.5 || entity.isNoGravity()) return
        if (abzaBossAcross(pore, entity.getX(), entity.getZ()) <= pore.box[2]) entity.setPosition(entity.getX(), pore.y, entity.getZ())
    })
}

// The Howitzer as its room keeps it: its own leaps and stomps never come, its arms hold for a share of its health each, and it
// never turns nuclear
function abzaBossReady(boss) {
    boss.setLeapTicks(100)
    boss.setRightArmHp(boss.getMaxHealth() * ABZA_BOSS_HOWITZER.arms)
    boss.setLeftArmHp(boss.getMaxHealth() * ABZA_BOSS_HOWITZER.arms)
}

// Its own leap, shells, Vigils and scents taken from it, each time it is loaded
function abzaBossTame(boss, state) {
    if (state.tamed == boss) return
    state.tamed = boss
    var own = []
    boss.goalSelector.getAvailableGoals().forEach(entry => {
        var goal = entry.getGoal()
        if (goal instanceof $AbzaBossOwnLeap || goal instanceof $AbzaBossOwnShells || goal instanceof $AbzaBossOwnVigils || goal instanceof $AbzaBossOwnScents) own.push(goal)
    })
    own.forEach(goal => boss.goalSelector.removeGoal(goal))
}

// The Howitzer, every second: its target, its leap begun, its shells, and where it may be
function abzaBossHowitzer(level, rooms, boss, key, room, share) {
    if (String(boss.type) != ABZA_BOSS_HOWITZER.id) return
    var how = ABZA_BOSS_HOWITZER, state = abzaBossState(boss), pore = abzaBossMarks(rooms, key, 'pore')[0]
    var players = []
    level.getPlayers().forEach(player => { if (player.isAlive() && abzaBossInBox(room, player)) players.push(player) })
    abzaBossWayIn(level, rooms, key, room, state, players.length > 0)
    abzaBossTame(boss, state)
    boss.setLeapTicks(100)
    if (boss.isRadioactive()) {
        var data = new $AbzaBossTag()
        boss.addAdditionalSaveData(data)
        data.putInt('ores', 0)
        data.putInt('nuke', 0)
        boss.readAdditionalSaveData(data)
    }
    if (state.leap || state.hang) return
    abzaBossLoose(boss)
    if (boss.getY() < room.y - 0.5 || (room.round && abzaBossAcross(room, boss.getX(), boss.getZ()) > room.r + 2)) {
        boss.setPosition(room.x + 0.5, room.y, room.z + 0.5)
    }
    state.rest = state.rest === undefined ? how.leap.rest : state.rest - 1
    state.shell = state.shell === undefined ? how.shells.every : state.shell - 1
    if (players.length == 0) {
        state.held = false
        if (state.empty != ABZA_BOSS_GATE.empty) return
        abzaBossClear(level, room)
        room.cracks = 0
        abzaBossSave(level.getServer())
        boss.setPosition(room.x + 0.5, room.y, room.z + 0.5)
        return
    }
    var target = boss.getTarget()
    if (!target || !target.isAlive() || (target.isPlayer() && !abzaBossInBox(room, target))) {
        target = abzaBossNearest(boss, player => abzaBossInBox(room, player))
        if (!target) return
        boss.setTarget(target)
    }
    var dx = target.getX() - boss.getX(), dz = target.getZ() - boss.getZ()
    var across = Math.sqrt(dx * dx + dz * dz)
    if (state.rest <= 0 && boss.onGround() && !abzaBossBusy(boss) && across >= how.leap.from && across <= how.leap.to) {
        return abzaBossCrouch(level, boss, room, state, target)
    }
    if (across > how.leap.from) boss.getNavigation().moveTo(target, 1)
    if (state.shell <= 0 && boss.distanceToEntity(target) > how.shells.reach) {
        state.shell = how.shells.every
        var most = how.shells.most.find(step => share > step[0]) || how.shells.most[0]
        for (var i = 0; i < most[1]; i++) abzaBossShell(boss, target, i)
    }
}

// A leap begins: where it will come down is settled, inside the hall
function abzaBossCrouch(level, boss, room, state, target) {
    var leap = ABZA_BOSS_HOWITZER.leap
    var x = target.getX(), z = target.getZ(), wide = room.r - leap.wall
    if (room.round) {
        var far = abzaBossAcross(room, x, z)
        if (far > wide) {
            x = room.x + (x - room.x) * wide / far
            z = room.z + (z - room.z) * wide / far
        }
    }
    boss.setStun(0)
    boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.MOVEMENT_SLOWDOWN, leap.wind + leap.flight, 100, false, false))
    level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.RAVAGER_ROAR, $AbzaBossSoundSource.HOSTILE, 5.0, 0.5)
    state.leap = { boss: boss, room: room, state: state, x: x, z: z, wind: leap.wind, fly: 0 }
    global.ABZA_BOSS_LEAPS.push(state.leap)
}

// A ring of dust on the floor, or in the air
function abzaBossRing(level, x, y, z, radius, dust) {
    var many = Math.round(radius * 5)
    for (var i = 0; i < many; i++) {
        var turn = 6.2832 * i / many
        level.sendParticles(dust, x + radius * Math.cos(turn), y, z + radius * Math.sin(turn), 1, 0.05, 0.02, 0.05, 0)
    }
}

// A leap's tick: the crouch with its ring, the flight, the landing, and the boss in the lid; false once it is over
function abzaBossLeap(leap) {
    var boss = leap.boss, how = ABZA_BOSS_HOWITZER, level = boss.level, room = leap.room
    var over = () => {
        leap.state.leap = null
        leap.state.hang = null
        leap.state.held = false
        leap.state.rest = how.leap.rest
        abzaBossLoose(boss)
        return false
    }
    if (!boss.isAlive() || boss.isRemoved()) return over()
    if (leap.state.hang) return abzaBossHang(leap, over)
    if (leap.wind > 0) {
        if (leap.wind-- % 3 == 0) abzaBossRing(level, leap.x, room.y + 0.15, leap.z, how.leap.round, $AbzaBossParticles.CAMPFIRE_COSY_SMOKE)
        boss.setDeltaMovement(new $AbzaBossVec(0, Math.min(0, boss.getDeltaMovement().y()), 0))
        boss.setYaw(Math.atan2(boss.getX() - leap.x, leap.z - boss.getZ()) * 57.29578)
        if (leap.wind > 0) return true
        level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.RAVAGER_ATTACK, $AbzaBossSoundSource.HOSTILE, 5.0, 0.5)
        leap.from = boss.getY()
    }
    var flight = how.leap.flight, left = flight - leap.fly
    if (left > 0) {
        var arc = n => 4 * how.leap.high * (n / flight) * (1 - n / flight) + leap.from + (room.y - leap.from) * n / flight
        leap.fly++
        boss.fallDistance = 0
        boss.setDeltaMovement(new $AbzaBossVec((leap.x - boss.getX()) / left, arc(leap.fly) - boss.getY(), (leap.z - boss.getZ()) / left))
        boss.hurtMarked = true
        return true
    }
    if (!boss.onGround() && ++leap.fly < flight + 40) return true
    abzaBossLand(level, boss, room, leap)
    if (!leap.state.hang) return over()
    return true
}

// It is down: whoever is in the ring is struck twice, as its own landing does; the lid under it groans or breaks open
function abzaBossLand(level, boss, room, leap) {
    var how = ABZA_BOSS_HOWITZER, x = boss.getX(), z = boss.getZ()
    boss.setDeltaMovement($AbzaBossVec.ZERO)
    level.playSound(null, x, room.y, z, $AbzaBossSounds.GENERIC_EXPLODE, $AbzaBossSoundSource.HOSTILE, 5.0, 0.5)
    level.sendParticles($AbzaBossParticles.EXPLOSION_EMITTER, x, room.y + 0.5, z, 3, 2, 0.2, 2, 0)
    var struck = []
    level.getEntities().forEach(entity => {
        if (!entity.isLiving() || !entity.isAlive() || String(entity.type).startsWith('spore:') || (entity.isPlayer() && (entity.isCreative() || entity.isSpectator()))) return
        if (abzaBossAcross({ x: x, z: z }, entity.getX(), entity.getZ()) <= how.leap.round && Math.abs(entity.getY() - room.y) <= how.leap.over) struck.push(entity)
    })
    struck.forEach(entity => {
        for (var i = 0; i < 2 && entity.isAlive(); i++) {
            entity.invulnerableTime = 0
            boss.doHurtTarget(entity)
        }
    })
    if (!room.round) return
    var off = abzaBossAcross(room, x, z)
    if (off > how.hold.groan) return
    level.playSound(null, room.x, room.y, room.z, $AbzaBossSounds.WARDEN_DIG, $AbzaBossSoundSource.BLOCKS, 5.0, 0.5)
    if (off > how.hold.near) {
        global.ABZA_BOSS_GLOWS[room.uuid] = { dx: x - room.x, dz: z - room.z, until: level.getServer().getTickCount() + 30 }
        return
    }
    leap.landed = (leap.state.landed || 0) + 1
    leap.state.landed = leap.landed
    room.cracks = Math.min(how.hold.steps, (room.cracks || 0) + 1)
    abzaBossSave(level.getServer())
    var seconds = how.hold.seconds
    leap.state.hang = { x: x, z: z, yaw: boss.getYaw(), left: 20 * seconds[Math.min(room.cracks, seconds.length) - 1] }
    leap.state.held = true
    level.playSound(null, x, room.y, z, $AbzaBossSounds.WITHER_BREAK_BLOCK, $AbzaBossSoundSource.BLOCKS, 5.0, 0.5)
    global.ABZA_BOSS_HELD[boss.getStringUuid()] = { boss: boss, health: boss.getHealth(), harm: how.hold.harm }
}

// A boss that hung in the lid moves and falls again
function abzaBossLoose(boss) {
    if (boss.isNoGravity()) boss.setNoGravity(false)
    if (boss.isNoAi()) boss.setNoAi(false)
}

// The boss in the lid, a tick: it can't move, turn or strike
function abzaBossHang(leap, over) {
    var boss = leap.boss, hang = leap.state.hang, hold = ABZA_BOSS_HOWITZER.hold, room = leap.room
    boss.setNoGravity(true)
    boss.setNoAi(true)
    boss.setDeltaMovement($AbzaBossVec.ZERO)
    boss.setPosition(hang.x, room.y - hold.sunk, hang.z)
    boss.setYaw(hang.yaw)
    if (hang.left % 20 == 0) {
        boss.level.sendParticles($AbzaBossParticles.DAMAGE_INDICATOR, hang.x, room.y + 3, hang.z, 8, 2, 1, 2, 0.1)
        abzaBossBar(boss, true)
    }
    if (--hang.left > 0) return true
    boss.setPosition(hang.x, room.y, hang.z)
    abzaBossBar(boss, false)
    boss.level.playSound(null, hang.x, room.y, hang.z, $AbzaBossSounds.RAVAGER_ROAR, $AbzaBossSoundSource.HOSTILE, 5.0, 0.7)
    return over()
}

// A boss's bar blue while it takes more harm
function abzaBossBar(boss, blue) {
    var bar = global.ABZA_BARS ? global.ABZA_BARS[String(boss.getStringUuid())] : null
    if (bar) bar.bar.setColor(blue ? $AbzaBossColour.BLUE : $AbzaBossColour.RED)
}

// A shell of the Howitzer's own, sent on an arc of the room's
function abzaBossShell(boss, target, n) {
    var shells = ABZA_BOSS_HOWITZER.shells, spread = n == 0 ? 0 : shells.spread
    var aim = { x: target.getX() + (Math.random() * 2 - 1) * spread, y: target.getY(), z: target.getZ() + (Math.random() * 2 - 1) * spread }
    global.ABZA_BOSS_SHELL = { boss: boss, aim: aim }
    try {
        boss.performRangedAttack(target, 0)
    } finally {
        global.ABZA_BOSS_SHELL = false
    }
}

// The motion a shell starts with to be at a place so many ticks later, by an arrow's own fall and drag; and how high it rises
function abzaBossThrow(dx, dy, dz, ticks) {
    var drag = 0.99, fall = 0.05, sum = (1 - Math.pow(drag, ticks)) / (1 - drag)
    var up = (dy + fall / (1 - drag) * (ticks - sum)) / sum
    var y = 0, high = 0, v = up
    for (var i = 0; i < ticks; i++) {
        y += v
        v = v * drag - fall
        high = Math.max(high, y)
    }
    return { x: dx / sum, y: up, z: dz / sum, high: high }
}

// A shell under way, a tick: the ring where it will burst, and its burst there or before what it is about to meet. It harms
// whoever is near and nothing else
function abzaBossShellFly(shell) {
    var bomb = shell.bomb, level = bomb.level, shells = ABZA_BOSS_HOWITZER.shells
    if (bomb.isRemoved()) return false
    if (shell.ticks % 5 == 0 && shell.ticks > 5) {              // kept on its arc, whatever its world's gravity
        var way = abzaBossThrow(shell.aim.x - bomb.getX(), shell.aim.y + 0.5 - bomb.getY(), shell.aim.z - bomb.getZ(), shell.ticks)
        bomb.setDeltaMovement(new $AbzaBossVec(way.x, way.y, way.z))
        bomb.hurtMarked = true
    }
    if (shell.ticks % 4 == 0) abzaBossRing(level, shell.aim.x, shell.aim.y + 0.15, shell.aim.z, shells.blast, $AbzaBossParticles.SMOKE)
    var at = bomb.position(), motion = bomb.getDeltaMovement(), next = at.add(motion)
    var burst = null
    if (--shell.ticks <= 1) burst = [shell.aim.x, shell.aim.y + 0.5, shell.aim.z]
    else {
        var hit = level.clip(new $AbzaBossClip(at, next.add(motion.scale(0.5)), $AbzaBossClipBlock.COLLIDER, $AbzaBossClipFluid.NONE, bomb))
        if (hit.getType() != $AbzaBossHit.MISS || level.getEntities(bomb, bomb.getBoundingBox().expandTowards(motion.scale(1.5)).inflate(1)).stream()
            .anyMatch(entity => entity.isLiving() && entity.isAlive() && !entity.isSpectator() && !String(entity.type).startsWith('spore:'))) burst = [at.x(), at.y(), at.z()]
    }
    if (!burst) return true
    bomb.discard()
    level.playSound(null, burst[0], burst[1], burst[2], $AbzaBossSounds.GENERIC_EXPLODE, $AbzaBossSoundSource.HOSTILE, 4.0, 0.8)
    level.sendParticles($AbzaBossParticles.EXPLOSION_EMITTER, burst[0], burst[1], burst[2], 3, 1.2, 0.6, 1.2, 0)
    if (!shell.boss.isAlive()) return false
    var box = new $AbzaBossArea(burst[0], burst[1], burst[2], burst[0], burst[1], burst[2]).inflate(shells.blast)
    level.getEntities(shell.boss, box).forEach(entity => {
        if (!entity.isLiving() || !entity.isAlive() || String(entity.type).startsWith('spore:')) return
        var dx = entity.getX() - burst[0], dy = entity.getY() + entity.getBbHeight() / 2 - burst[1], dz = entity.getZ() - burst[2]
        if (dx * dx + dy * dy + dz * dz <= shells.blast * shells.blast) entity.attack(shell.boss.damageSources().mobAttack(shell.boss), shell.harm)
    })
    return false
}

// After the Howitzer's death: what it dropped is moved off the lid; then the lid breaks from the middle outward, a ring at a time,
// and everybody in the room floats. Kept up until it is open, by whoever comes back to it
function abzaBossParting(level, rooms, key, room) {
    if (room.opened || global.ABZA_BOSS_PARTINGS[key]) return
    var pore = abzaBossMarks(rooms, key, 'pore')[0]
    if (!pore || !level.isLoaded(new BlockPos(pore.x, pore.y, pore.z))) return
    global.ABZA_BOSS_PARTINGS[key] = { level: level, room: room, pore: pore, ticks: 0, next: 0 }
}

// A dead boss's room, every second: left when no player is near, and asleep again, its lids whole and its mouths no longer covered, when a player
// the boss comes back for stands in it after that
function abzaBossBack(level, rooms, key, room) {
    var back = ABZA_BOSS_BACK, pore = abzaBossMarks(rooms, key, 'pore')[0], lids = abzaBossMarks(rooms, key, 'lid')
    if (pore && !room.opened) return
    var near = 0, beside = 0, due = false, stage = 'abza_final_t' + room.region
    var late = room.died === undefined || Number(level.getTime()) - room.died >= back.days * 24000
    level.getPlayers().forEach(player => {
        if (player.isSpectator()) return
        var across = abzaBossAcross(pore || room, player.getX(), player.getZ()), inside = abzaBossInBox(room, player)
        if (across <= back.away) near++
        if (pore && across <= pore.box[0] + 1 && player.getY() < pore.y - 0.5 && player.getY() > pore.y - back.under) beside++
        if (lids.length > 0 && !inside && abzaBossBeside(room, player)) beside++
        if (lids.some(cell => abzaBossAtLid(cell, player, inside ? 1 : back.lid))) beside++
        if (player.isAlive() && inside && (late || !player.stages.has(stage))) due = true
    })
    if (!room.left) {
        if (near > 0) return
        room.left = true
        return abzaBossSave(level.getServer())
    }
    if (!due || beside > 0 || String(level.getDifficulty().getKey()) == 'peaceful') return
    if (pore) {
        if (!level.isAreaLoaded(new BlockPos(pore.x, pore.y, pore.z), pore.box[2])) return
        abzaBossFloor(level, pore).shown = -1
    }
    if (!lids.every(cell => abzaBossLidKept(level, cell))) return
    lids.forEach(cell => abzaBossLidBack(level, cell))
    abzaBossMarks(rooms, key, 'mouth').forEach(mouth => { mouth.shut = false })
    room.dead = room.woke = room.opened = room.left = false
    room.wave = room.cracks = 0
    abzaBossSave(level.getServer())
}

// Whether a player is close round a room at its height
function abzaBossBeside(room, player) {
    var back = ABZA_BOSS_BACK, up = player.getY() - room.y
    return Math.abs(player.getX() - room.x - 0.5) <= room.r + back.round && Math.abs(player.getZ() - room.z - 0.5) <= room.r + back.round &&
        up >= -back.low && up <= room.h + back.over
}

// Whether a player is within so many blocks of a lid's box
function abzaBossAtLid(cell, player, blocks) {
    var box = abzaBossBox(cell), at = [player.getX(), player.getY(), player.getZ()]
    return at.every((v, i) => v >= box[i][0] - blocks - (i == 1 ? 2 : 0) && v <= box[i][1] + 1 + blocks)
}

function abzaBossPart(key, part) {
    var how = ABZA_BOSS_HOWITZER.parting, level = part.level, pore = part.pore, room = part.room
    var floor = abzaBossFloor(level, pore), radius = pore.box[0]
    var after = part.ticks++ - how.after * 20
    var inside = entity => Math.abs(entity.getY() - room.y) <= room.h + 4 && abzaBossAcross(pore, entity.getX(), entity.getZ()) <= pore.box[2] + 4
    var over = entity => entity.getY() > pore.y - 3 && entity.getY() < pore.y + 8 && abzaBossAcross(pore, entity.getX(), entity.getZ()) < radius + 1.5
    if (part.ticks == 1) floor.lid.forEach(cell => { if (abzaBossCracked(cell, radius, 99)) level.setBlock(cell.pos, floor.crack, 18) })
    level.getEntities().forEach(entity => {
        var id = String(entity.type)
        if (after < 0 && id == 'minecraft:item' && over(entity)) {
            var turn = Math.atan2(entity.getZ() - pore.z, entity.getX() - pore.x)
            entity.setPosition(pore.x + (radius + 3) * Math.cos(turn), pore.y + 0.2, pore.z + (radius + 3) * Math.sin(turn))
            entity.setDeltaMovement($AbzaBossVec.ZERO)
        }
        if (part.ticks % 10 == 1 && entity.isLiving() && !id.startsWith('spore:') && inside(entity)) {
            entity.addEffect(new $AbzaBossEffect($AbzaBossEffects.SLOW_FALLING, how.float * 20, 0, false, false))
        }
    })
    if (after < 0 || after % how.ring != 0) return true
    var ring = after / how.ring
    if (ring > radius + 1) {
        delete global.ABZA_BOSS_PARTINGS[key]
        room.opened = true
        abzaBossSave(level.getServer())
        return false
    }
    var broken = 0
    floor.lid.forEach(cell => {
        if (cell.far < ring - 1 || cell.far >= ring) return
        for (var up = 1; up <= 6; up++) {                       // what lies on it goes with it
            var above = new BlockPos(cell.pos.getX(), pore.y - 1 + up, cell.pos.getZ())
            if (!level.getBlockState(above).isAir()) level.removeBlock(above, false)
        }
        if (level.getBlockState(cell.pos).isAir()) return
        if (broken++ % ABZA_BOSS_LID.struck == 0) {
            level.levelEvent(2001, cell.pos, $AbzaBossBlock.getId(cell.state))
            $AbzaBossFalling.fall(level, cell.pos, cell.state).disableDrop()
        } else level.setBlock(cell.pos, Block.getBlock('minecraft:air').defaultBlockState(), 18)
    })
    level.playSound(null, pore.x, pore.y, pore.z, $AbzaBossSounds.WITHER_BREAK_BLOCK, $AbzaBossSoundSource.BLOCKS, 4.0, 0.4 + 0.03 * ring)
    return true
}

// A line of light from a hoop to the eye
function abzaBossBeam(level, hoop, boss) {
    var from = new $AbzaBossVec(hoop.x + 0.5, hoop.y + 0.5, hoop.z + 0.5)
    var to = new $AbzaBossVec(boss.getX(), boss.getY() + ABZA_BOSS_DREADMIND.eye, boss.getZ())
    var length = to.subtract(from).length()
    for (var step = 0; step < length; step += 0.5) {
        var point = from.add(to.subtract(from).scale(step / length))
        level.sendParticles($AbzaBossParticles.END_ROD, point.x(), point.y(), point.z(), 1, 0.03, 0.03, 0.03, 0)
    }
}

// Whether a boss may call one more: fewer of its calls are there than its share of health allows, and the room takes it
function abzaBossMayCall(level, key, room, calls, share) {
    var most = calls.most.find(step => share > step[0]) || calls.most[0]
    var here = 0
    level.getEntities().forEach(entity => { if (entity.isAlive() && entity.getPersistentData().getString('abza_boss_call') == key) here++ })
    return here < most[1] && abzaBossSpace(level, room) > 0
}

// One more of its region's at the Dreadmind's side, at a mark over it, while fewer than its health allows are there
function abzaBossCall(level, rooms, key, boss, room, share) {
    if (!abzaBossMayCall(level, key, room, ABZA_BOSS_DREADMIND.calls, share)) return
    var cells = abzaBossMarks(rooms, key, 'escort').filter(cell => cell.y - room.y >= 3)
    if (cells.length == 0) return
    var mob = abzaBossSpawn(level, cells[Math.floor(Math.random() * cells.length)], 'common', true)
    if (!mob) return
    mob.getPersistentData().putString('abza_boss_call', key)
    var near = abzaBossNearest(mob, player => abzaBossInBox(room, player))
    if (near) mob.setTarget(near)
    if (boss.setAnimation) boss.setAnimation(ABZA_BOSS_DREADMIND.bite)
    level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.WARDEN_ROAR, $AbzaBossSoundSource.HOSTILE, 3.0, 0.7)
}

// The blocks of three by three cells round a column, on a row: each with how it stands; the empty ones left out
function abzaBossNine(level, x0, y, z0) {
    var nine = []
    for (var x = x0 - 1; x <= x0 + 1; x++) for (var z = z0 - 1; z <= z0 + 1; z++) {
        var block = level.getBlock(new BlockPos(x, y, z))
        if (block.blockState.isAir()) continue
        var as = {}
        block.properties.forEach((name, value) => { as[String(name)] = String(value) })
        nine.push({ x: x, z: z, id: String(block.id), as: as })
    }
    return nine
}

// Keeps the lid and the lips of the mouth just recorded, as they are drawn
function abzaBossLid(level) {
    var marks = abzaBossRooms(level.getServer()).marks
    var mouth = marks[marks.length - 1]
    mouth.shut = false
    mouth.lid = abzaBossNine(level, mouth.x + mouth.box[0], mouth.y, mouth.z + mouth.box[2])
    mouth.lips = abzaBossNine(level, mouth.x, mouth.y - 1, mouth.z)
    abzaBossSave(level.getServer())
}

// The cells a mouth's lid has to go to lie over it
function abzaBossWay(mouth) {
    return Math.abs(mouth.box[0]) + Math.abs(mouth.box[2])
}

// A mouth's lid moved from so many cells on its way to so many
function abzaBossSlide(level, mouth, from, to) {
    var dx = -Math.sign(mouth.box[0]), dz = -Math.sign(mouth.box[2])
    var at = (cell, gone) => new BlockPos(cell.x + dx * gone, mouth.y, cell.z + dz * gone)
    mouth.lid.forEach(cell => {
        var pos = at(cell, from)
        if (String(level.getBlock(pos).id) == cell.id) level.setBlock(pos, Block.getBlock('minecraft:air').defaultBlockState(), 18)
    })
    mouth.lid.forEach(cell => level.getBlock(at(cell, to)).set(cell.id, cell.as, 18))
}

// A mouth's lips, grown together in the floor or parted
function abzaBossLips(level, mouth, open) {
    mouth.lips.forEach(cell => {
        level.getBlock(new BlockPos(cell.x, mouth.y - 1, cell.z)).set(open ? 'minecraft:air' : cell.id, open ? {} : cell.as, 18)
    })
}

// A mouth as it stands between two fights: its lid over it for good, or beside it and its lips shut
function abzaBossMouthRest(level, mouth) {
    if (!level.isLoaded(new BlockPos(mouth.x, mouth.y, mouth.z))) return
    for (var gone = 0; gone <= abzaBossWay(mouth); gone++) abzaBossSlide(level, mouth, gone, 0)
    if (mouth.shut) abzaBossSlide(level, mouth, 0, abzaBossWay(mouth))
    abzaBossLips(level, mouth, false)
}

// The lid over a mouth, for good
function abzaBossMouthShut(level, mouth, slid) {
    abzaBossSlide(level, mouth, slid, abzaBossWay(mouth))
    abzaBossLips(level, mouth, false)
    mouth.shut = true
    level.playSound(null, mouth.x, mouth.y, mouth.z, $AbzaBossSounds.ANVIL_LAND, $AbzaBossSoundSource.BLOCKS, 4.0, 0.5)
}

// The Flesh Community, every second: its target, its room's mouths, who shuts the open one, and what comes out of it
function abzaBossCommunity(level, rooms, boss, key, room, share) {
    var community = ABZA_BOSS_COMMUNITY
    if (String(boss.type) != community.id) return
    var state = abzaBossState(boss)
    var players = []
    level.getPlayers().forEach(player => { if (player.isAlive() && abzaBossInBox(room, player)) players.push(player) })
    abzaBossWayIn(level, rooms, key, room, state, players.length > 0)
    var mouths = abzaBossMarks(rooms, key, 'mouth')
    if (state.mouth === undefined) {
        mouths.forEach(mouth => abzaBossMouthRest(level, mouth))
        state.mouth = -1
        state.wait = community.first
    }
    if (players.length == 0) {
        state.weak = false
        if (state.empty < ABZA_BOSS_GATE.empty) return
        if (state.mouth >= 0) abzaBossMouthRest(level, mouths[state.mouth])
        state.mouth = -1
        state.wait = community.first
        abzaBossClear(level, room)
        return
    }
    var target = boss.getTarget()
    if (!target || !target.isAlive() || (target.isPlayer() && !abzaBossInBox(room, target))) {
        var near = abzaBossNearest(boss, player => abzaBossInBox(room, player))
        if (near) boss.setTarget(near)
    }
    abzaBossCured(level, room)
    var left = mouths.filter(mouth => !mouth.shut)
    state.weak = mouths.length > 0 && left.length == 0
    if (state.weak) {
        if (!global.ABZA_BOSS_HELD[boss.getStringUuid()]) {
            global.ABZA_BOSS_HELD[boss.getStringUuid()] = { boss: boss, health: boss.getHealth(), harm: community.harm }
        }
        level.sendParticles($AbzaBossParticles.DAMAGE_INDICATOR, boss.getX(), boss.getY() + 2, boss.getZ(), 6, 1, 1, 1, 0.1)
    }
    var bar = global.ABZA_BARS ? global.ABZA_BARS[String(boss.getStringUuid())] : null
    if (bar) bar.bar.setColor(state.weak ? $AbzaBossColour.BLUE : $AbzaBossColour.RED)
    if (left.length == 0) return
    if (state.mouth < 0) {
        if (--state.wait > 0) return
        var far = left.map(mouth => Math.pow(mouth.x + 0.5 - boss.getX(), 2) + Math.pow(mouth.z + 0.5 - boss.getZ(), 2))
        state.mouth = mouths.indexOf(left[far.indexOf(Math.max.apply(null, far))])
        state.slid = 0
        state.alone = 0
        state.call = 2
        abzaBossLips(level, mouths[state.mouth], true)
        level.playSound(null, mouths[state.mouth].x, mouths[state.mouth].y, mouths[state.mouth].z, $AbzaBossSounds.WARDEN_AGITATED, $AbzaBossSoundSource.HOSTILE, 4.0, 0.6)
        return
    }
    var mouth = mouths[state.mouth]
    var held = players.some(player => Math.max(Math.abs(player.getX() - mouth.x - 0.5), Math.abs(player.getZ() - mouth.z - 0.5)) <= community.near &&
        Math.abs(player.getY() - mouth.y) <= 2)
    state.alone = held ? 0 : state.alone + 1
    var slid = held ? state.slid + 1 : state.slid > 0 && state.alone % community.slip == 0 ? state.slid - 1 : state.slid
    if (slid >= abzaBossWay(mouth)) {
        abzaBossMouthShut(level, mouth, state.slid)
        abzaBossSave(level.getServer())
        state.mouth = -1
        state.wait = community.rest
        level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.WARDEN_HURT, $AbzaBossSoundSource.HOSTILE, 4.0, 0.6)
        return
    }
    if (slid != state.slid) {
        abzaBossSlide(level, mouth, state.slid, slid)
        state.slid = slid
        level.playSound(null, mouth.x, mouth.y, mouth.z, $AbzaBossSounds.GRINDSTONE_USE, $AbzaBossSoundSource.BLOCKS, 4.0, 0.5)
    }
    level.playSound(null, mouth.x, mouth.y, mouth.z, $AbzaBossSounds.WARDEN_HEARTBEAT, $AbzaBossSoundSource.HOSTILE, 4.0, 0.8)
    if (boss.getHealth() < boss.getMaxHealth()) {
        boss.heal(boss.getMaxHealth() * community.heal)
        abzaBossFeed(level, mouth, boss)
    }
    if (--state.call > 0) return
    state.call = community.calls.every
    if (abzaBossMayCall(level, key, room, community.calls, share)) abzaBossClimb(level, key, room, mouth)
}

// A stream from a mouth to the boss it feeds, the colour of what lies in it
function abzaBossFeed(level, mouth, boss) {
    var glow = ABZA_BOSS_COMMUNITY.glow
    var dust = new $AbzaBossDust(new $AbzaBossDustColour(glow[0], glow[1], glow[2]), 1.6)
    var from = new $AbzaBossVec(mouth.x + 0.5, mouth.y, mouth.z + 0.5)
    var to = new $AbzaBossVec(boss.getX(), boss.getY() + 1.5, boss.getZ())
    var length = to.subtract(from).length()
    for (var step = 0; step < length; step += 0.6) {
        var along = step / length, point = from.add(to.subtract(from).scale(along))
        level.sendParticles(dust, point.x(), point.y() + 2 * Math.sin(3.1416 * along), point.z(), 1, 0.1, 0.1, 0.1, 0)
    }
}

// One of the region's leaps up out of a mouth at the nearest player
function abzaBossClimb(level, key, room, mouth) {
    var mob = abzaBossSpawn(level, mouth, 'common', false)
    if (!mob) return
    mob.getPersistentData().putString('abza_boss_call', key)
    mob.setPosition(mouth.x + 0.5, mouth.y - 0.9, mouth.z + 0.5)
    var near = abzaBossNearest(mob, player => abzaBossInBox(room, player))
    var leap = ABZA_BOSS_COMMUNITY.leap
    var dx = near ? near.getX() - mob.getX() : 1, dz = near ? near.getZ() - mob.getZ() : 0
    var across = Math.max(0.01, Math.sqrt(dx * dx + dz * dz))
    mob.setDeltaMovement(new $AbzaBossVec(dx / across * leap.on, leap.up, dz / across * leap.on))
    mob.hurtMarked = true
    if (near) mob.setTarget(near)
    level.playSound(null, mouth.x, mouth.y, mouth.z, $AbzaBossSounds.SLIME_BLOCK_BREAK, $AbzaBossSoundSource.HOSTILE, 3.0, 0.5)
}

// The rot the flesh takes from what lies in its own mouths, off every one of it in the room
function abzaBossCured(level, room) {
    var rot = $AbzaBossBuiltIn.MOB_EFFECT.get(new $AbzaBossLocation(ABZA_BOSS_COMMUNITY.rot))
    if (!rot) return
    level.getEntities().forEach(entity => {
        var kind = global.ABZA_MOBS[String(entity.type)]
        if (kind && kind[0] == 6 && abzaBossNear(room, entity) && entity.hasEffect(rot)) entity.removeEffect(rot)
    })
}

// Everything of its region's in a room but its boss, taken away once nobody is left in it
function abzaBossClear(level, room) {
    var gone = [], region = abzaCellRegion(level, new BlockPos(room.x, room.y, room.z))
    level.getEntities().forEach(entity => { if (abzaBossOwn(region, room, entity)) gone.push(entity) })
    gone.forEach(entity => entity.discard())
}

// Whether a mob is of a room's region, in its waking box or close round it, and not its boss
function abzaBossOwn(region, room, entity) {
    var kind = global.ABZA_MOBS[String(entity.type)]
    if (!kind || kind[0] != region || String(entity.getStringUuid()) == room.uuid) return false
    return entity.isAlive() && abzaBossNear(room, entity)
}

function abzaBossNear(room, entity) {
    var across = room.r + ABZA_BOSS_CROWD_ROUND, up = entity.getY() - room.y
    if (room.round && abzaBossAcross(room, entity.getX(), entity.getZ()) > across) return false
    return Math.abs(entity.getX() - room.x) <= across && Math.abs(entity.getZ() - room.z) <= across &&
        up >= -ABZA_BOSS_CROWD_ROUND && up <= room.h + ABZA_BOSS_CROWD_ROUND
}

// The nearest player to a mob of those a test passes, spectators and creative players aside; or null
function abzaBossNearest(mob, test) {
    var best = null
    mob.level.getPlayers().forEach(player => {
        if (player.isSpectator() || player.isCreative() || !player.isAlive() || !test(player)) return
        if (!best || mob.distanceToEntity(player) < mob.distanceToEntity(best)) best = player
    })
    return best
}

// A target out of its reach for long enough: a roar, then a blast WIND_UP ticks later
function abzaBossReach(server, boss) {
    var blast = ABZA_BOSS_BLASTS[String(boss.type)]
    if (!blast) return
    var state = abzaBossState(boss)
    if (state.cool > 0) state.cool--
    var rooted = boss.rooted === true
    var target = !rooted ? boss.getTarget() : abzaBossNearest(boss, player =>
        boss.distanceToEntity(player) <= ABZA_BOSS_REACH.range && boss.hasLineOfSight(player))
    if (!target || !target.isPlayer() || !target.isAlive() || abzaBossBusy(boss) || state.held) {
        state.out = 0
        return
    }
    var dx = target.getX() - boss.getX()
    var dz = target.getZ() - boss.getZ()
    var cow = String(boss.type) == 'entomophobia:myiatic_cow'
    var above = cow ? ABZA_BOSS_COW.above : String(boss.type) == 'prionmod:hive' ? ABZA_BOSS_HIVE.above : ABZA_BOSS_REACH.above
    var destroyer = String(boss.type) == 'the_eyes_are_back:destroyer'
    var community = String(boss.type) == ABZA_BOSS_COMMUNITY.id
    if (community) state.unhit = (state.unhit || 0) + 1
    var out = destroyer || rooted || state.unhit > ABZA_BOSS_COMMUNITY.unhit || target.getY() - boss.getY() >= above ||
        (!community && Math.sqrt(dx * dx + dz * dz) >= (cow ? ABZA_BOSS_COW.far : ABZA_BOSS_REACH.across))
    state.out = out ? state.out + 1 : 0
    if (state.out < (destroyer ? ABZA_BOSS_DESTROYER.unhit : ABZA_BOSS_REACH.out) || state.cool > 0) return
    state.out = 0
    state.cool = blast.every
    var wind = ABZA_BOSS_REACH.windUp
    boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.MOVEMENT_SLOWDOWN, wind, 100, false, false))
    boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.WEAKNESS, wind, 100, false, false))
    if (boss.setAnimation && String(boss.type) != ABZA_BOSS_COMMUNITY.id) {
        boss.setAnimation(String(boss.type) == ABZA_BOSS_DREADMIND.id ? ABZA_BOSS_DREADMIND.bite : 'animation.ancient_zombie_boss.attack4')
    }
    boss.level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.WARDEN_SONIC_CHARGE,
        $AbzaBossSoundSource.HOSTILE, 3.0, 0.8)
    global.ABZA_BOSS_SHOTS.push({ boss: boss, target: target, at: server.getTickCount() + wind })
}

// The first block between a point of a boss and a target's eyes, or a miss
function abzaBossLine(boss, from, to) {
    return boss.level.clip(new $AbzaBossClip(from, to, $AbzaBossClipBlock.COLLIDER, $AbzaBossClipFluid.NONE, boss))
}

// The Destroyer's middle and the corners of its body, the lower ones first
function abzaBossBody(boss) {
    var body = ABZA_BOSS_DESTROYER
    var points = [new $AbzaBossVec(boss.getX(), boss.getY() + body.middle, boss.getZ())]
    body.up.forEach(up => [-body.out, body.out].forEach(x => [-body.out, body.out].forEach(z =>
        points.push(new $AbzaBossVec(boss.getX() + x, boss.getY() + up, boss.getZ() + z)))))
    return points
}

// The share of a blast that gets past a player's shield, from 1 (no shield, or turned away) to 0. One in the main hand and
// turned to where the blast comes from loses the blast's wear; one with less left than that breaks and lets the rest through
function abzaBossPast(target, from, wear) {
    var stack = target.getMainHandItem()
    if (!(stack.getItem() instanceof $AbzaBossShield) || !target.isBlocking()) return 1
    if (target.getLookAngle().dot(from.subtract(target.getEyePosition())) <= 0) return 1
    var left = stack.getMaxDamage() - stack.getDamageValue()
    stack.hurtAndBreak(Math.min(wear, left), target, holder => holder.getLevel().broadcastEntityEvent(holder, 47))
    target.level.playSound(null, target.getX(), target.getY(), target.getZ(), $AbzaBossSounds.SHIELD_BLOCK,
        $AbzaBossSoundSource.PLAYERS, 1.0, 0.7)
    return Math.max(0, 1 - left / wear)
}

// The blast: along the line from its eyes to the target's, stopped by the first block in the way; a shield that takes all of it
// halves the push
function abzaBossBlast(shot) {
    var boss = shot.boss
    var target = shot.target
    var blast = ABZA_BOSS_BLASTS[String(boss.type)]
    if (!boss.isAlive() || !target.isAlive() || target.level != boss.level) return
    if (boss.distanceToEntity(target) > ABZA_BOSS_REACH.range) return
    var level = boss.level
    var from = boss.getEyePosition()
    var to = target.getEyePosition()
    var hit = abzaBossLine(boss, from, to)
    var blocked = hit.getType() != $AbzaBossHit.MISS
    if (blocked && String(boss.type) == 'the_eyes_are_back:destroyer') {
        var seen = abzaBossBody(boss).find(point => abzaBossLine(boss, point, to).getType() == $AbzaBossHit.MISS)
        if (seen) {
            from = seen
            blocked = false
        }
    }
    var end = blocked ? hit.getLocation() : to
    var length = end.subtract(from).length()
    var rings = $AbzaBossBuiltIn.PARTICLE_TYPE.get(new $AbzaBossLocation(`abza:blast_${blast.colour}`)) || $AbzaBossParticles.SONIC_BOOM
    for (var step = 1; step < length; step += 1.5) {
        var point = from.add(end.subtract(from).scale(step / length))
        level.sendParticles(rings, point.x(), point.y(), point.z(), 1, 0, 0, 0, 0)
    }
    level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.WARDEN_SONIC_BOOM,
        $AbzaBossSoundSource.HOSTILE, 3.0, 0.8)
    if (blocked) return
    var past = abzaBossPast(target, from, blast.wear)
    var push = past > 0 ? ABZA_BOSS_REACH.push : ABZA_BOSS_REACH.push / 2
    if (past > 0) target.attack(boss.damageSources().sonicBoom(boss), blast.damage * past)
    var dx = target.getX() - boss.getX()
    var dz = target.getZ() - boss.getZ()
    var across = Math.max(0.01, Math.sqrt(dx * dx + dz * dz))
    target.setMotionX(target.getMotionX() + dx / across * push)
    target.setMotionY(target.getMotionY() + (past > 0 ? 0.35 : 0.175))
    target.setMotionZ(target.getMotionZ() + dz / across * push)
    target.hurtMarked = true
}

// A dead Dreadmind's ground: every block of ABZA_BOSS_REST's kinds round it turned to what it leaves, a row a tick from the
// lowest up; then the same rows once more, and again while a sweep still found one
function abzaBossRest(job) {
    var level = job.level
    for (var x = -job.across; x <= job.across; x++) for (var z = -job.across; z <= job.across; z++) {
        var pos = new BlockPos(job.x + x, job.y, job.z + z)
        if (!level.isLoaded(pos)) continue
        var id = String(level.getBlockState(pos).getBlock().id)
        if (!id.startsWith('phayriosisreborn:')) continue
        var kind = ABZA_BOSS_REST.kinds.find(k => k[0].test(id))
        if (!kind) continue
        level.setBlock(pos, Block.getBlock(kind[1]).defaultBlockState(), 18)
        job.found++
    }
    if (++job.y <= job.top) return true
    var again = job.sweep == 1 || job.found > 0 && job.sweep < ABZA_BOSS_REST.sweeps
    job.sweep++
    job.found = 0
    job.y = job.low
    return again
}

// A lid broken open: every cell of its box emptied, some of its blocks with their own sound and splinters
function abzaBossOpen(level, cell) {
    var box = abzaBossBox(cell)
    var count = 0
    abzaBossCells(cell, pos => {
        var state = level.getBlockState(pos)
        if (state.isAir()) return
        if (count++ % ABZA_BOSS_LID.struck == 0) level.levelEvent(2001, pos, $AbzaBossBlock.getId(state))
        level.removeBlock(pos, false)
    })
    level.playSound(null, (box[0][0] + box[0][1]) / 2, (box[1][0] + box[1][1]) / 2, (box[2][0] + box[2][1]) / 2,
        $AbzaBossSounds.WITHER_BREAK_BLOCK, $AbzaBossSoundSource.BLOCKS, 4.0, 0.6)
}

function abzaBossLidName(cell) {
    return `abza_boss_lid ${cell.dim} ${cell.x} ${cell.y} ${cell.z}`
}

// Whether every cell of a mark's box is loaded: its corners stand for it
function abzaBossBoxLoaded(level, cell) {
    var box = abzaBossBox(cell)
    return box[0].every(x => box[2].every(z => level.isLoaded(new BlockPos(x, cell.y, z))))
}

// A lid as it stands before it breaks for the first time: each block's state once, and one sign a cell of its box, a point for an
// empty one; kept in the world's data by the mark's cell
function abzaBossLidKeep(level, cell) {
    var data = level.getServer().persistentData, name = abzaBossLidName(cell)
    if (data.contains(name) || !abzaBossBoxLoaded(level, cell)) return
    var states = [], signs = '', list = new $AbzaBossList()
    abzaBossCells(cell, pos => {
        var state = level.getBlockState(pos)
        if (state.isAir()) {
            signs += '.'
            return
        }
        var n = states.findIndex(other => other.equals(state))
        if (n < 0) {
            n = states.push(state) - 1
            list.add($AbzaBossNbt.writeBlockState(state))
        }
        signs += ABZA_BOSS_SIGNS[n]
    })
    if (states.length == 0) return
    var kept = new $AbzaBossTag()
    kept.put('states', list)
    kept.putString('cells', signs)
    data.put(name, kept)
}

// Whether a lid can be laid again now
function abzaBossLidKept(level, cell) {
    return level.getServer().persistentData.contains(abzaBossLidName(cell)) && abzaBossBoxLoaded(level, cell)
}

// A lid laid again as it stood
function abzaBossLidBack(level, cell) {
    var kept = level.getServer().persistentData.getCompound(abzaBossLidName(cell)), lookup = $AbzaBossBuiltIn.BLOCK.asLookup()
    var list = kept.getList('states', 10), signs = String(kept.getString('cells')), states = [], n = 0
    for (var i = 0; i < list.size(); i++) states.push($AbzaBossNbt.readBlockState(lookup, list.getCompound(i)))
    abzaBossCells(cell, pos => {
        var sign = signs[n++]
        if (sign && sign != '.') level.setBlock(pos, states[ABZA_BOSS_SIGNS.indexOf(sign)], 18)
    })
    level.playSound(null, cell.x, cell.y, cell.z, $AbzaBossSounds.STONE_PLACE, $AbzaBossSoundSource.BLOCKS, 4.0, 0.5)
}

// The boss's death: the room's exits enabled and its lids opened, the way out filled, and the players in the room told
function abzaBossDied(level, key) {
    var server = level.getServer()
    var rooms = abzaBossRooms(server)
    var room = rooms.wakes[key]
    if (!room || room.dead) return
    room.dead = true
    room.left = false
    room.died = Number(level.getTime())
    delete global.ABZA_BOSS_FULL[key]
    abzaBossSave(server)
    var enable = new $AbzaBossTag()
    enable.putBoolean('disabled', false)
    abzaBossMarks(rooms, key, 'exit').forEach(cell => {
        var pos = new BlockPos(cell.x, cell.y, cell.z)
        var blockEntity = level.isLoaded(pos) ? level.getBlockEntity(pos) : null
        if (blockEntity) abzaMergeBlockData(blockEntity, enable)
        else console.error(`boss_rooms.js: no exit to enable at ${cell.dim} ${cell.x} ${cell.y} ${cell.z}`)
    })
    abzaBossMarks(rooms, key, 'lid').forEach(cell => abzaBossLidKeep(level, cell))
    abzaBossMarks(rooms, key, 'lid').forEach(cell => abzaBossOpen(level, cell))
    abzaBossGate(level, rooms, key, false)
    if (abzaBossMarks(rooms, key, 'light').length > 0) {
        abzaBossMarks(rooms, key, 'light').forEach(cell => abzaBossHoop(level, cell, true))
        abzaBossClear(level, room)
        var rest = ABZA_BOSS_REST
        global.ABZA_BOSS_RESTS.push({ level: level, x: room.x, y: room.y - rest.down, z: room.z, low: room.y - rest.down, top: room.y + rest.up, across: rest.across, sweep: 1, found: 0 })
    }
    var mouths = abzaBossMarks(rooms, key, 'mouth')
    if (mouths.length > 0) {
        mouths.forEach(mouth => {
            if (mouth.shut) return
            abzaBossMouthRest(level, mouth)
            abzaBossMouthShut(level, mouth, 0)
        })
        abzaBossSave(server)
        abzaBossClear(level, room)
    }
    if (abzaBossMarks(rooms, key, 'pore').length > 0) {
        abzaBossClear(level, room)
        level.getEntities().forEach(entity => { if (String(entity.type) == 'spore:flesh_bomb' && abzaBossNear(room, entity)) entity.discard() })
        abzaBossParting(level, rooms, key, room)
    }
    var space = abzaBossSpace(level, room)
    abzaBossMarks(rooms, key, 'escape').forEach((cell, i) => {
        if (space > 0 && abzaBossSpawn(level, cell, i % 3 == 2 ? 'mini' : 'common', false)) space--
    })
    if (mouths.length > 0 || abzaBossMarks(rooms, key, 'light').concat(abzaBossMarks(rooms, key, 'pore')).length > 0) {
        global.ABZA_BOSS_QUIET.push(room)
        server.scheduleInTicks(ABZA_BOSS_REST.quiet, () => { global.ABZA_BOSS_QUIET = global.ABZA_BOSS_QUIET.filter(other => other != room) })
    }
    var title = ABZA_BOSS_TITLES[abzaCellRegion(level, new BlockPos(room.x, room.y, room.z))] || ABZA_BOSS_TITLES[1]
    level.getPlayers().forEach(player => {
        if (Math.abs(player.getX() - room.x) > ABZA_BOSS_ROOM_REACH || Math.abs(player.getZ() - room.z) > ABZA_BOSS_ROOM_REACH) return
        server.runCommandSilent(`title ${player.username} title {"translate":"${title}","color":"dark_red"}`)
        abzaBossHorde(level, player, room, 'escape')
    })
}

global.ABZA_BOSS_STATE = {}
global.ABZA_BOSS_GONE = {}
global.ABZA_BOSS_SHOTS = []
global.ABZA_BOSS_CHARGES = []
global.ABZA_BOSS_RESTS = []
global.ABZA_BOSS_QUIET = []
global.ABZA_BOSS_FULL = {}
global.ABZA_BOSS_HELD = {}
global.ABZA_BOSS_LEAPS = []
global.ABZA_BOSS_SHELLS = []
global.ABZA_BOSS_SHELL = false
global.ABZA_BOSS_FLOORS = {}
global.ABZA_BOSS_GLOWS = {}
global.ABZA_BOSS_PARTINGS = {}
global.ABZA_BOSS_PORES = {}

// A world loads: nothing of the last one's bosses is kept
ServerEvents.loaded(event => {
    global.ABZA_BOSS_STATE = {}
    global.ABZA_BOSS_GONE = {}
    global.ABZA_BOSS_SHOTS = []
    global.ABZA_BOSS_CHARGES = []
    global.ABZA_BOSS_RESTS = []
    global.ABZA_BOSS_QUIET = []
    global.ABZA_BOSS_FULL = {}
    global.ABZA_BOSS_HELD = {}
    global.ABZA_BOSS_LEAPS = []
    global.ABZA_BOSS_SHELLS = []
    global.ABZA_BOSS_FLOORS = {}
    global.ABZA_BOSS_GLOWS = {}
    global.ABZA_BOSS_PARTINGS = {}
    global.ABZA_BOSS_PORES = {}
})

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var role = ctx => String(Arguments.WORD.getResult(ctx, 'role'))
    var number = (ctx, name) => Arguments.INTEGER.getResult(ctx, name)
    event.register(Commands.literal('bossMark').requires(source => source.hasPermission(2))
        .then(Commands.argument('role', Arguments.WORD.create(event))
            .executes(ctx => abzaBossMark(ctx.source, role(ctx), []))
            .then(Commands.argument('first', Arguments.INTEGER.create(event))
                .then(Commands.argument('second', Arguments.INTEGER.create(event))
                    .executes(ctx => abzaBossMark(ctx.source, role(ctx), [number(ctx, 'first'), number(ctx, 'second')]))
                    .then(Commands.argument('third', Arguments.INTEGER.create(event))
                        .executes(ctx => abzaBossMark(ctx.source, role(ctx),
                            [number(ctx, 'first'), number(ctx, 'second'), number(ctx, 'third')])))))))
})

// Every second: rooms woken by a player in their box; woken bosses' escort waves and ranged answer
ServerEvents.tick(event => {
    var server = event.server
    if (server.getTickCount() % 20 != 0) return
    var rooms = abzaBossRooms(server)
    var keys = Object.keys(rooms.wakes)
    if (keys.length == 0) return
    server.getAllLevels().forEach(level => {
        var players = level.getPlayers()
        if (players.isEmpty()) return
        var dim = String(level.getDimension())
        keys.forEach(key => {
            var room = rooms.wakes[key]
            if (room.dim != dim) return
            if (room.dead) return abzaBossParting(level, rooms, key, room)
            abzaBossArrivals(level, rooms, key, room, players)
            if (!room.woke) {
                for (var i = 0; i < players.size(); i++) {
                    if (!abzaBossInBox(room, players.get(i))) continue
                    abzaBossWake(level, rooms, room, key)
                    break
                }
                return
            }
            var boss = level.getEntity($AbzaBossUuid.fromString(room.uuid))
            if (!boss) abzaBossMissing(level, room, key, players)
            delete global.ABZA_BOSS_FULL[key]
            if (!boss || !boss.isAlive()) return
            if (String(boss.type) == ABZA_BOSS_DREADMIND.id) global.ABZA_BOSS_FULL[key] = { room: room, full: abzaBossSpace(level, room) <= 0 }
            delete global.ABZA_BOSS_GONE[key]
            boss.setNoActionTime(0)
            var share = boss.getHealth() / boss.getMaxHealth()
            var due = ABZA_BOSS_WAVES.filter(wave => share <= wave).length
            while (room.wave < due) {
                room.wave++
                abzaBossEscort(level, rooms, key, room, room.wave)
                abzaBossSave(server)
            }
            abzaBossHive(boss, room, share)
            abzaBossCow(level, boss, room, share)
            abzaBossDreadmind(level, rooms, boss, key, room, share)
            abzaBossCommunity(level, rooms, boss, key, room, share)
            abzaBossHowitzer(level, rooms, boss, key, room, share)
            if (String(boss.type) != ABZA_BOSS_HOWITZER.id) abzaBossReach(server, boss)
        })
    })
})

// Every second, in worlds with nobody in them too: the rooms whose boss comes back
ServerEvents.tick(event => {
    var server = event.server
    if (server.getTickCount() % 20 != 10) return
    var rooms = abzaBossRooms(server)
    Object.keys(rooms.wakes).forEach(key => {
        var room = rooms.wakes[key]
        if (!room.dead) return
        var level = server.getLevel(room.dim)
        if (!level) return
        if (room.region === undefined) room.region = Number(abzaCellRegion(level, new BlockPos(room.x, room.y, room.z)))
        if (room.region >= ABZA_BOSS_BACK.from) abzaBossBack(level, rooms, key, room)
    })
})

// Charges under way
ServerEvents.tick(event => {
    if (global.ABZA_BOSS_CHARGES.length == 0) return
    global.ABZA_BOSS_CHARGES = global.ABZA_BOSS_CHARGES.filter(charge => abzaBossCharge(charge))
})

// The Howitzer's leaps and its shells under way
ServerEvents.tick(event => {
    if (global.ABZA_BOSS_LEAPS.length > 0) global.ABZA_BOSS_LEAPS = global.ABZA_BOSS_LEAPS.filter(leap => abzaBossLeap(leap))
    if (global.ABZA_BOSS_SHELLS.length > 0) global.ABZA_BOSS_SHELLS = global.ABZA_BOSS_SHELLS.filter(shell => abzaBossShellFly(shell))
})

// The marks of the pores, found once for as many marks as there are
function abzaBossPores(rooms) {
    if (global.ABZA_BOSS_PORES.marks != rooms.marks.length) {
        global.ABZA_BOSS_PORES = { marks: rooms.marks.length, all: rooms.marks.filter(mark => mark.role == 'pore') }
    }
    return global.ABZA_BOSS_PORES.all
}

// The floors with a pore under them: held while their boss lives and somebody is near, and the lids of those that died
ServerEvents.tick(event => {
    var server = event.server, tick = server.getTickCount(), rooms = abzaBossRooms(server)
    Object.keys(global.ABZA_BOSS_PARTINGS).forEach(key => abzaBossPart(key, global.ABZA_BOSS_PARTINGS[key]))
    abzaBossPores(rooms).forEach(pore => {
        var room = rooms.wakes[pore.room || abzaBossRoomOf(rooms, pore)]
        if (!room || room.dead) return
        var level = server.getLevel(pore.dim), at = new BlockPos(pore.x, pore.y, pore.z)
        if (!level || !level.isLoaded(at)) return
        if (!level.isAreaLoaded(at, pore.box[2])) return
        if (!server.persistentData.contains(abzaBossFloorName(pore))) {
            var search = global.ABZA_PLACE_SEARCH                   // not while unique_places.js still lays it, piece by piece
            if (search && search.piece !== undefined && !search.placed) return
            abzaBossFloorKeep(level, pore)
        }
        var near = false
        level.getPlayers().forEach(player => { if (abzaBossAcross(pore, player.getX(), player.getZ()) < 96) near = true })
        if (near) abzaBossFloorHold(level, room, pore, tick)
    })
})

// Nobody digs a hall's floor away while its boss lives
BlockEvents.broken(event => {
    var rooms = abzaBossRooms(event.server), pos = event.block.pos
    if (abzaBossPores(rooms).some(pore => {
        if (pore.dim != String(event.level.getDimension())) return false
        if (pos.getY() >= pore.y || pos.getY() < pore.y - pore.box[1] || abzaBossAcross(pore, pos.getX() + 0.5, pos.getZ() + 0.5) > pore.box[2]) return false
        var room = rooms.wakes[pore.room || abzaBossRoomOf(rooms, pore)]
        return room && !room.dead
    })) event.cancel()
})

// Whatever of Spore's appears in a room with a pore but what the room calls: refused before its boss wakes, while it lives, and for
// as long after its death as ABZA_BOSS_REST.quiet. The Howitzer's shells but the room's own too; those start on their arc
EntityEvents.spawned(event => {
    var mob = event.entity, id = String(mob.type)
    if (!id.startsWith('spore:')) return
    var level = event.level, dim = String(level.getDimension()), rooms = abzaBossRooms(level.getServer())
    var pore = abzaBossPores(rooms).find(mark => mark.dim == dim && abzaBossAcross(mark, mob.getX(), mob.getZ()) < ABZA_BOSS_ROOM_REACH)
    if (!pore) return
    var room = rooms.wakes[pore.room || abzaBossRoomOf(rooms, pore)]
    if (!room || (room.dead && !global.ABZA_BOSS_QUIET.includes(room)) || !abzaBossNear(room, mob)) return
    if (id == 'spore:flesh_bomb') {
        var shell = global.ABZA_BOSS_SHELL
        if (!shell || room.dead) return event.cancel()
        var shells = ABZA_BOSS_HOWITZER.shells, x = shell.boss.getX(), y = shell.boss.getY() + shells.muzzle, z = shell.boss.getZ()
        var ticks = 50, way = null
        while (ticks > 8) {
            way = abzaBossThrow(shell.aim.x - x, shell.aim.y + 0.5 - y, shell.aim.z - z, ticks)
            if (y + way.high <= room.y + room.h + 2 - shells.under) break
            ticks -= 2
        }
        mob.setPosition(x, y, z)
        mob.setDeltaMovement(new $AbzaBossVec(way.x, way.y, way.z))
        global.ABZA_BOSS_SHELLS.push({ bomb: mob, boss: shell.boss, aim: shell.aim, ticks: ticks, harm: mob.getDamage() })
        return
    }
    if (!global.ABZA_BOSS_CALLS && !ABZA_BOSS_HOWITZER.kept.includes(id)) event.cancel()
})

// The dead ground of a boss that died
ServerEvents.tick(event => {
    if (global.ABZA_BOSS_RESTS.length == 0) return
    global.ABZA_BOSS_RESTS = global.ABZA_BOSS_RESTS.filter(job => abzaBossRest(job))
})

// Whatever of Phayriosis' appears in the Dreadmind's room: no growth ever, and nothing while the room is full or right
// after the boss's death
EntityEvents.spawned(event => {
    var id = String(event.entity.type)
    if (!id.startsWith('phayriosisreborn:') || id == ABZA_BOSS_DREADMIND.id || !global.ABZA_MOBS[id]) return
    var full = Object.keys(global.ABZA_BOSS_FULL).map(key => global.ABZA_BOSS_FULL[key])
    if (full.some(entry => entry.room.dim == String(event.level.getDimension()) && abzaBossNear(entry.room, event.entity) &&
        (entry.full || ABZA_BOSS_ROOTED.test(id)))) event.cancel()
    else if (global.ABZA_BOSS_QUIET.some(room => room.dim == String(event.level.getDimension()) && abzaBossNear(room, event.entity))) event.cancel()
})

// Whatever of the flesh appears in a room with mouths but what the room calls: refused while its boss lives, before it wakes
// too, and for as long after its death as ABZA_BOSS_REST.quiet; what brings the dead back, in all of the building
EntityEvents.spawned(event => {
    var id = String(event.entity.type)
    if (!id.startsWith('the_flesh_that_hates:') || global.ABZA_BOSS_CALLS || !global.ABZA_MOBS[id]) return
    var level = event.level, dim = String(level.getDimension()), mob = event.entity
    var rooms = abzaBossRooms(level.getServer())
    var refused = Object.keys(rooms.wakes).some(key => {
        var room = rooms.wakes[key]
        if (room.dim != dim || (room.dead && !global.ABZA_BOSS_QUIET.includes(room))) return false
        if (Math.abs(mob.getX() - room.x) > ABZA_BOSS_ROOM_REACH || Math.abs(mob.getZ() - room.z) > ABZA_BOSS_ROOM_REACH) return false
        if (String(mob.getStringUuid()) == room.uuid || abzaBossMarks(rooms, key, 'mouth').length == 0) return false
        return ABZA_BOSS_REVIVERS.includes(id) || abzaBossNear(room, mob)
    })
    if (refused) event.cancel()
})

// Blasts whose wind-up is over
ServerEvents.tick(event => {
    if (global.ABZA_BOSS_SHOTS.length == 0) return
    var now = event.server.getTickCount()
    var due = global.ABZA_BOSS_SHOTS.filter(shot => shot.at <= now)
    if (due.length == 0) return
    global.ABZA_BOSS_SHOTS = global.ABZA_BOSS_SHOTS.filter(shot => shot.at > now)
    due.forEach(shot => abzaBossBlast(shot))
})

// A room's boss dies
EntityEvents.death(event => {
    var data = event.entity.getPersistentData()
    if (!data.contains('abza_boss_room')) return
    var hang = abzaBossState(event.entity).hang                 // a Howitzer in the lid drops what it has on it, not under it
    if (hang) event.entity.setPosition(hang.x, event.entity.getY() + ABZA_BOSS_HOWITZER.hold.sunk + 0.1, hang.z)
    delete global.ABZA_BOSS_STATE[String(event.entity.getStringUuid())]
    abzaBossDied(event.entity.level, String(data.getString('abza_boss_room')))
})

// A Dreadmind somebody holds the light on, a Flesh Community whose mouths are all shut: whatever health it lost since the last
// tick, taken again, or as much of it as HARM says
ServerEvents.tick(event => {
    Object.keys(global.ABZA_BOSS_HELD).forEach(uuid => {
        var held = global.ABZA_BOSS_HELD[uuid]
        if (!held.boss.isAlive() || !(abzaBossState(held.boss).held || abzaBossState(held.boss).weak)) {
            delete global.ABZA_BOSS_HELD[uuid]
            return
        }
        var lost = held.health - held.boss.getHealth()
        if (lost > 0) held.boss.setHealth(Math.max(1, held.boss.getHealth() - lost * ((held.harm || ABZA_BOSS_DREADMIND.harm) - 1)))
        held.health = held.boss.getHealth()
    })
})

// The Destroyer or the Flesh Community hits a player: that one is in its reach
EntityEvents.hurt(event => {
    var boss = event.source.actual
    if (!boss || !event.entity.isPlayer()) return
    var community = String(boss.type) == ABZA_BOSS_COMMUNITY.id
    if (!community && String(boss.type) != 'the_eyes_are_back:destroyer') return
    if (boss.getPersistentData().contains('abza_boss_room')) abzaBossState(boss)[community ? 'unhit' : 'out'] = 0
})
