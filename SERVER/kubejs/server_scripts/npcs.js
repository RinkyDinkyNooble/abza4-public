// CustomNPCs clones spawned as CustomNPCs' cloner spawns them, each set up through CustomNPCs' API from a compound of
// options:
//   skin     a pool of ABZA_NPC_SKINS (a random skin of it), or a texture; one ending in _slim.png gets slim arms
//   name     a name, or "random" (a first name of the skin's gender, from ABZA_NPC_NAMES)
//   title    the line under its name
//   respawn  seconds before it stands up again after dying; without it, its death is permanent
//   wander   it wanders this many blocks around where it spawned (1 to 50)
//   market   a page of ABZA_MARKETS, or a CustomNPCs market's name (the NPC becomes a trader)
//   faction  a faction's id
//   yaw      the direction it faces, in degrees
//   dialogs  a character of ABZA_NPC_DIALOGS (its dialogs by slot)
//   lines    a pool of ABZA_NPC_LINES (8 of each kind picked at random, again each time it loads)
//   people   a group of ABZA_NPC_GROUPS (npc_people.js), or one person's name: it is given that person, with their talk in
//            place of `dialogs` (npc_talk.js) and their own line before its pool's. Of several, one who suits it and doesn't
//            stand near already, the least given in this world so far; with nobody left it keeps `dialogs`. Without the
//            option, it is given one of its place's people, or of the group its dialogs or lines lead to (ABZA_NPC_GIVEN);
//            a named character is never given anybody
//   place    the place it belongs to (ABZA_TALK_PLACES); without it, by where it stands, its lines or its market
//   kit      a weapon kit of ABZA_NPC_KITS (its weapon, shots, health and tactics; npc_kits.js)
//   tier     the tier its kit's numbers come from (1 to 8; without it, the region it stands in)
//   size     its model's size (CustomNPCs' 5 is a grown adult); without it, a size at random from its kit's range or
//            ABZA_NPC_SIZES
//   pose     a pose of ABZA_NPC_POSES it holds while standing
//   cast     a named character of ABZA_NPC_CAST, whose options fill in any not given
//   hire     1: a guard for hire (with a kit, and no market; guards.js)
// Every NPC opens doors and, standing, turns its head to look; one without a kit is unarmed (no weapon, no guard
// duty) and notices things within 16 blocks. /armNPC gives NPCs already placed another kit (npc_kits.js).
const $AbzaNpcApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaNpcCloneStore = Java.loadClass('noppes.npcs.controllers.ServerCloneController')
const $AbzaNpcSpawner = Java.loadClass('noppes.npcs.packets.server.SPacketToolMobSpawner')
const $AbzaNpcEntity = Java.loadClass('noppes.npcs.entity.EntityNPCInterface')
const $AbzaNpcBox = Java.loadClass('net.minecraft.world.phys.AABB')

const ABZA_NPC_OPTIONS = ['skin', 'name', 'title', 'respawn', 'wander', 'market', 'faction', 'yaw', 'dialogs', 'lines',
    'kit', 'tier', 'size', 'pose', 'cast', 'hire', 'people', 'place']
// The sizes of NPCs without a size or a kit's range: least, most
const ABZA_NPC_SIZES = [4.8, 5.3]
const ABZA_NPC_LINE_TYPES = { interact: 0, attack: 1, world: 2, killed: 3, kill: 4 }
const ABZA_NPC_DIALOG_SLOTS = 12
// The blocks between two NPCs given the same person, at least
const ABZA_PEOPLE_APART = 64
const ABZA_NPC_TRADER = 1
const ABZA_NPC_RESPAWNS = 0
const ABZA_NPC_STAYS_DEAD = 3
const ABZA_NPC_WANDERING = 1
const ABZA_NPC_SLIM_MODEL = 'customnpcs:customnpcalex'
const ABZA_NPC_DOOR_OPEN = 1
const ABZA_NPC_HEAD_TURNS = 3
const ABZA_NPC_CALM_AGGRO = 16
const ABZA_NPC_NO_JOB = 0
// The dialogs of whoever trades and repairs
const ABZA_NPC_MENDS = 'quartermaster'

// A random entry of a list
function abzaNpcPick(list) {
    return list[Math.floor(Math.random() * list.length)]
}

// A skin from a pool (with its gender), or a texture given whole
function abzaNpcSkin(skin) {
    if (skin.indexOf(':') >= 0) return { texture: skin, gender: null }
    var pool = ABZA_NPC_SKINS[skin]
    var gender = abzaNpcPick(Object.keys(pool).filter(key => pool[key].length > 0))
    return { texture: abzaNpcPick(pool[gender]), gender: gender }
}

// A first name of a gender (either when it's null)
function abzaNpcRandomName(gender) {
    return abzaNpcPick(gender ? ABZA_NPC_NAMES[gender] : ABZA_NPC_NAMES.male.concat(ABZA_NPC_NAMES.female))
}

// What's wrong with a clone and its options, or null
function abzaNpcProblem(tab, name, options) {
    if (!$AbzaNpcCloneStore.Instance.getCloneData(null, name, tab)) return `no NPC clone ${name} in tab ${tab}`
    if (!options) return null
    var keys = options.getAllKeys().iterator()
    while (keys.hasNext()) {
        var key = String(keys.next())
        if (ABZA_NPC_OPTIONS.indexOf(key) < 0) return `unknown NPC option ${key}`
    }
    if (options.contains('cast') && !ABZA_NPC_CAST[String(options.getString('cast'))]) {
        return `no named character ${options.getString('cast')}`
    }
    if (options.contains('pose') && ABZA_NPC_POSES[String(options.getString('pose'))] === undefined) {
        return `no NPC pose ${options.getString('pose')}`
    }
    if (options.contains('hire') && (!options.contains('kit') || options.contains('market'))) {
        return 'a guard for hire needs a kit and no market'
    }
    if (options.contains('skin')) {
        var skin = String(options.getString('skin'))
        if (skin.indexOf(':') < 0 && !ABZA_NPC_SKINS[skin]) return `no NPC skin pool ${skin}`
    }
    if (options.contains('dialogs')) {
        var character = String(options.getString('dialogs'))
        if (!ABZA_NPC_DIALOGS[character]) return `no NPC dialogs for ${character}`
        var missing = ABZA_NPC_DIALOGS[character].filter(id => !$AbzaNpcApi.Instance().getDialogs().get(id))
        if (missing.length > 0) return `no dialog ${missing.join(', ')}: run /noppes dialog reload`
    }
    if (options.contains('people')) {
        var people = String(options.getString('people'))
        if (options.contains('cast')) return 'a named character is given nobody'
        if (!ABZA_NPC_GROUPS[people] && !ABZA_NPC_PEOPLE[people]) return `no NPC people ${people}`
        if (options.contains('hire') && !(ABZA_NPC_PEOPLE[people] && ABZA_NPC_PEOPLE[people].suits &&
            ABZA_NPC_PEOPLE[people].suits.indexOf('hire') >= 0)) return `${people} is no guard for hire`
        if (ABZA_NPC_PEOPLE[people] && !abzaPersonReady(people)) return `${people}'s dialogs aren't there: run /noppes dialog reload`
    }
    if (options.contains('place') && !ABZA_TALK_PLACES[String(options.getString('place'))]) {
        return `no place ${options.getString('place')}`
    }
    if (options.contains('lines') && !ABZA_NPC_LINES[String(options.getString('lines'))]) {
        return `no NPC lines ${options.getString('lines')}`
    }
    if (options.contains('kit') && !global.ABZA_NPC_KITS[String(options.getString('kit'))]) {
        return `no NPC kit ${options.getString('kit')}`
    }
    if (options.contains('tier') && (options.getInt('tier') < 1 || options.getInt('tier') > 8)) {
        return `tier ${options.getInt('tier')} isn't 1 to 8`
    }
    if (options.contains('size') && (options.getFloat('size') < 4.75 || options.getFloat('size') > 6)) {
        return `size ${options.getFloat('size')} isn't 4.75 to 6`
    }
    if (options.contains('respawn') && options.getInt('respawn') < 1) return 'respawn is under 1 second'
    if (options.contains('wander')) {
        var range = options.getInt('wander')
        if (range < 1 || range > 50) return `wander ${range} isn't 1 to 50`
    }
    return null
}

// Dialogue reads flags: hidden dialogs (ABZA_DIALOG_FLAGS, npc_story.js) marked read for a player from their stages.
// reached_t<n>: they've stood in tier n's region or a later one (the Moon 4; Interloper counts only after Umbra);
// interloper: they've stood on Interloper; every other: the stage abza_<flag>. Regions stood in are kept as stages
// (abza_reached_t<n>). medical.js's loop calls this every second with the player's region.
const abzaDialogFlagsSet = {}

function abzaUpdateDialogFlags(player, region) {
    var stages = player.stages
    if (String(player.level.getDimension()) == 'ad_astra:moon') region = 4
    if (region && !stages.has(`abza_reached_t${region}`)) stages.add(`abza_reached_t${region}`)
    var on = {}
    var reached = 0
    for (var t = 1; t <= 8; t++) {
        if (stages.has(`abza_reached_t${t}`) && (t < 8 || stages.has('abza_reached_t7'))) reached = t
    }
    for (var r = 1; r <= reached; r++) on[`reached_t${r}`] = true
    on.interloper = stages.has('abza_reached_t8')
    Object.keys(ABZA_DIALOG_FLAGS).forEach(flag => {
        if (!/^reached_t\d$|^interloper$/.test(flag)) on[flag] = stages.has(`abza_${flag}`)
    })
    var name = player.getName().getString()
    var set = abzaDialogFlagsSet[name] || (abzaDialogFlagsSet[name] = {})
    Object.keys(ABZA_DIALOG_FLAGS).forEach(flag => {
        var value = !!on[flag]
        if (set[flag] === value) return
        player.getServer().runCommandSilent(`noppes dialog ${value ? 'read' : 'unread'} ${name} ${ABZA_DIALOG_FLAGS[flag]}`)
        set[flag] = value
    })
}

PlayerEvents.loggedIn(event => {
    delete abzaDialogFlagsSet[event.player.getName().getString()]
})

// An NPC's lines: 8 of each kind at random from its pool (its stored "abza_lines"), so it says new things each time
// it loads (CustomNPCs holds 8 a kind); the first world line of an NPC given a person is that person's own. At a place with
// lines of its own to say (npc_talk.js) it has no world lines here
function abzaDealNpcLines(npc) {
    var pool = ABZA_NPC_LINES[String(npc.getStoreddata().get('abza_lines'))]
    var person = abzaPersonOf(npc)
    var advanced = npc.getAdvanced()
    var voiced = !!ABZA_TALK_ALOUD[abzaTalkPlace(npc).split('@')[0]]
    if (pool) Object.keys(pool).forEach(kind => {
        var lines = voiced && kind == 'world' ? [] : pool[kind].slice()
        for (var slot = 0; slot < 8; slot++) {
            var text = lines.length ? lines.splice(Math.floor(Math.random() * lines.length), 1)[0] : ''
            advanced.setLine(ABZA_NPC_LINE_TYPES[kind], slot, text, '')
        }
    })
    if (person && person.says && !voiced) advanced.setLine(ABZA_NPC_LINE_TYPES.world, 0, person.says[0], '')
}

// A character's dialogs as ABZA_NPC_DIALOGS lists them now, set again on an NPC spawned with an older list; the
// character is the one whose list holds the NPC's first dialog
function abzaDealNpcDialogs(npc) {
    var first = npc.getDialog(0)
    if (!first) return
    var character = Object.keys(ABZA_NPC_DIALOGS).filter(key => ABZA_NPC_DIALOGS[key].indexOf(first.getId()) >= 0)[0]
    if (!character) return
    var dialogs = $AbzaNpcApi.Instance().getDialogs()
    ABZA_NPC_DIALOGS[character].forEach((id, slot) => {
        var now = npc.getDialog(slot)
        if ((!now || now.getId() != id) && dialogs.get(id)) npc.setDialog(slot, dialogs.get(id))
    })
}

// The person an NPC was given (its stored "abza_person"), or undefined
function abzaPersonOf(npc) {
    var data = npc.getStoreddata()
    return data.has('abza_person') ? ABZA_NPC_PEOPLE[String(data.get('abza_person'))] : undefined
}

// Whether the pack has a person's talk: npc_talk.js's, or all of their dialogs
function abzaPersonReady(name) {
    var person = ABZA_NPC_PEOPLE[name]
    if (!person || person.open) return !!person
    var dialogs = $AbzaNpcApi.Instance().getDialogs()
    return person.dialogs.every(id => !!dialogs.get(id))
}

// The group, or the one person, an NPC's options name or lead to; null for none
function abzaPeopleGroup(options) {
    if (options.contains('people')) return String(options.getString('people'))
    if (options.contains('hire') || options.contains('cast')) return null
    var by = options.contains('dialogs') ? 'dialogs' : 'lines'
    return (options.contains(by) && ABZA_NPC_GIVEN[by][String(options.getString(by))]) || null
}

// The people given to NPCs near a spot, by name
function abzaPeopleNear(level, x, y, z) {
    var near = {}
    var r = ABZA_PEOPLE_APART
    level.getEntitiesOfClass($AbzaNpcEntity, new $AbzaNpcBox(x - r, y - r, z - r, x + r, y + r, z + r)).forEach(entity => {
        var data = $AbzaNpcApi.Instance().getIEntity(entity).getStoreddata()
        if (data.has('abza_person')) near[String(data.get('abza_person'))] = true
    })
    return near
}

// How many of a person's marks (title, skin, faction) an NPC's options carry; -1 when one of them is another
function abzaPersonMarks(person, options) {
    var marks = 0
    var other = ['title', 'skin', 'faction'].some(mark => {
        if (person[mark] === undefined) return false
        marks++
        return mark == 'faction' ? options.getInt(mark) != person[mark] : String(options.getString(mark)) != person[mark]
    })
    return other ? -1 : marks
}

// The name of the person an NPC with these options is given at a spot, or null: of its place's people and its group's, those
// who suit it and don't stand near, at a place that stands once its own before the group's; then the least given in this
// world so far (the server's abza_people), then the group's first, then those with the most marks of its own, then, for
// anyone but a trader of a place that isn't alone, those who suit the fewest others; then one at random
function abzaPickPerson(level, x, y, z, options, place) {
    if (!options || options.contains('cast')) return null
    var group = abzaPeopleGroup(options)
    if (group && ABZA_NPC_PEOPLE[group]) return group
    var kind = options.contains('hire') ? 'hire' : options.contains('market') ? 'shop' : options.contains('kit') ? 'guard' : 'talk'
    var once = !!place && !!ABZA_TALK_PLACES[place].once
    var given = level.getServer().persistentData.getCompound('abza_people')
    var near = abzaPeopleNear(level, x, y, z)
    var able = name => {
        var person = ABZA_NPC_PEOPLE[name]
        return !!person && person.suits.indexOf(kind) >= 0 && (person.shared || !near[name]) &&
            !((person.once || (once && person.places)) && given.getInt(name) > 0) && abzaPersonMarks(person, options) >= 0 && abzaPersonReady(name)
    }
    var own = place && !options.contains('people') ? Object.keys(ABZA_NPC_PEOPLE).filter(name =>
        ABZA_NPC_PEOPLE[name].places && ABZA_NPC_PEOPLE[name].places.indexOf(place) >= 0 && able(name)) : []
    var people = once && own.length > 0 ? own : own.concat((ABZA_NPC_GROUPS[group] || []).filter(able))
    if (people.length == 0) return null
    var narrow = (list, weigh) => {
        var least = list.reduce((low, name) => Math.min(low, weigh(name)), Infinity)
        return list.filter(name => weigh(name) == least)
    }
    people = narrow(people, name => given.getInt(name))
    var first = people.filter(name => ABZA_NPC_PEOPLE[name].first)
    if (first.length > 0) return abzaNpcPick(first)
    people = narrow(people, name => -abzaPersonMarks(ABZA_NPC_PEOPLE[name], options))
    if (once || kind != 'shop') people = narrow(people, name => ABZA_NPC_PEOPLE[name].suits.length)
    return abzaNpcPick(people)
}

// Gives an NPC a person, and counts them in this world
function abzaGivePerson(server, npc, name) {
    var given = server.persistentData.getCompound('abza_people')
    given.putInt(name, given.getInt(name) + 1)
    server.persistentData.put('abza_people', given)
    npc.getStoreddata().put('abza_person', name)
    abzaDealPersonDialogs(npc)
}

// The dialogs of the person an NPC was given, as ABZA_NPC_PEOPLE lists them now; none for one whose talk is npc_talk.js's,
// but for a guard for hire's terms
function abzaDealPersonDialogs(npc) {
    var person = abzaPersonOf(npc)
    if (person.open && npc.getStoreddata().has('abza_terms')) return
    var ids = person.dialogs || []
    var dialogs = $AbzaNpcApi.Instance().getDialogs()
    ids.forEach((id, slot) => {
        if (dialogs.get(id)) npc.setDialog(slot, dialogs.get(id))
    })
    for (var slot = ids.length; slot < ABZA_NPC_DIALOG_SLOTS; slot++) npc.setDialog(slot, null)
}

// Every NPC attacks its faction's enemies and defends its faction's members; its lines and dialogs are dealt
;['customnpcs:customnpc', 'customnpcs:customnpcalex'].forEach(type => EntityEvents.spawned(type, event => {
    var advanced = event.entity.advanced
    advanced.attackOtherFactions = true
    advanced.defendFaction = true
    var npc = $AbzaNpcApi.Instance().getIEntity(event.entity)
    if (npc.getStoreddata().has('abza_lines')) abzaDealNpcLines(npc)
    if (abzaPersonOf(npc)) abzaDealPersonDialogs(npc)
    else abzaDealNpcDialogs(npc)
    abzaTalkArrived(npc)
}))

// The options with a named character's filled in where they aren't given
function abzaNpcWithCast(options) {
    if (!options || !options.contains('cast')) return options
    var cast = ABZA_NPC_CAST[String(options.getString('cast'))]
    if (!cast) return options
    var merged = options.copy()
    Object.keys(cast).forEach(key => {
        if (merged.contains(key)) return
        var value = cast[key]
        if (typeof value == 'string') merged.putString(key, value)
        else if (key == 'size') merged.putFloat(key, value)
        else merged.putInt(key, value)
    })
    return merged
}

// Spawns clone <name> of tab <tab> at x y z with its options (a compound, or null). Returns the NPC, or why it failed.
function abzaSpawnNpcAt(level, x, y, z, tab, name, options) {
    options = abzaNpcWithCast(options)
    var problem = abzaNpcProblem(tab, name, options)
    if (problem) return problem
    var entity = $AbzaNpcSpawner.spawnClone($AbzaNpcCloneStore.Instance.getCloneData(null, name, tab), x, y, z, level)
    if (!entity || !entity.isAddedToWorld()) return `NPC clone ${name} in tab ${tab} didn't spawn`
    var npc = $AbzaNpcApi.Instance().getIEntity(entity)
    var option = key => options && options.contains(key)
    var display = npc.getDisplay()
    var gender = null
    if (option('skin')) {
        var skin = abzaNpcSkin(String(options.getString('skin')))
        display.setSkinTexture(skin.texture)
        display.setModel(skin.texture.endsWith('_slim.png') ? ABZA_NPC_SLIM_MODEL : null)
        gender = skin.gender
    }
    if (option('name')) {
        var given = String(options.getString('name'))
        display.setName(given == 'random' ? abzaNpcRandomName(gender) : given)
    }
    if (option('title')) display.setTitle(String(options.getString('title')))
    var stats = npc.getStats()
    if (option('respawn')) {
        stats.setRespawnType(ABZA_NPC_RESPAWNS)
        stats.setRespawnTime(options.getInt('respawn'))
    } else {
        stats.setRespawnType(ABZA_NPC_STAYS_DEAD)
    }
    npc.getAi().setDoorInteract(ABZA_NPC_DOOR_OPEN)
    if (option('wander')) {
        npc.getAi().setMovingType(ABZA_NPC_WANDERING)
        npc.getAi().setWanderingRange(options.getInt('wander'))
    } else {
        npc.getAi().setStandingType(ABZA_NPC_HEAD_TURNS)
    }
    if (option('size')) {
        display.setSize(options.getFloat('size'))
    } else {
        var kitSizes = option('kit') ? global.ABZA_NPC_KITS[String(options.getString('kit'))].size : null
        var sizes = kitSizes || ABZA_NPC_SIZES
        display.setSize(Math.round((sizes[0] + Math.random() * (sizes[1] - sizes[0])) * 100) / 100)
    }
    if (option('pose')) npc.getAi().setAnimation(ABZA_NPC_POSES[String(options.getString('pose'))])
    if (option('market')) {
        var market = String(options.getString('market'))
        if (!npc.getRole() || npc.getRole().getType() != ABZA_NPC_TRADER) npc.getMCEntity().advanced.setRole(ABZA_NPC_TRADER)
        if (global.ABZA_MARKETS[market]) {
            npc.getStoreddata().put('abza_market', market)
            abzaFillMarket(npc, market)
        } else {
            npc.getRole().setMarket(market)
        }
    }
    if (option('faction')) npc.setFaction(options.getInt('faction'))
    var data = npc.getStoreddata()
    var place = options ? abzaTalkPlaceFor(level, x, y, z, options) : null
    if (place) data.put('abza_place', abzaTalkInstance(place, x, z))
    if (gender) data.put('abza_gender', gender)
    if (option('cast')) data.put('abza_cast', String(options.getString('cast')))
    if (option('dialogs')) {
        var dialogs = $AbzaNpcApi.Instance().getDialogs(), set = String(options.getString('dialogs'))
        ABZA_NPC_DIALOGS[set].forEach((id, slot) => npc.setDialog(slot, dialogs.get(id)))
        if (set == ABZA_NPC_MENDS) data.put('abza_mends', 1)
        if (option('hire')) data.put('abza_terms', 1)
    }
    var person = abzaPickPerson(level, x, y, z, options, place)
    if (person) abzaGivePerson(level.getServer(), npc, person)
    if (option('lines')) data.put('abza_lines', String(options.getString('lines')))
    abzaDealNpcLines(npc)
    if (option('kit')) {
        npc.getStoreddata().put('abza_kit', String(options.getString('kit')))
        npc.getStoreddata().put('abza_tier', option('tier') ? options.getInt('tier') : abzaSpotTier(level, entity.blockPosition()))
        abzaApplyKit(npc, true)
        if (option('hire')) abzaSetUpHire(npc)
    } else {
        stats.setAggroRange(ABZA_NPC_CALM_AGGRO)
        npc.getInventory().setRightHand(null)
        npc.getInventory().setProjectile(null)
        npc.getMCEntity().advanced.setJob(ABZA_NPC_NO_JOB)
    }
    if (option('yaw')) npc.setRotation(options.getFloat('yaw'))
    npc.getMCEntity().setPersistenceRequired()
    npc.updateClient()
    abzaTalkArrived(npc)
    return npc
}
