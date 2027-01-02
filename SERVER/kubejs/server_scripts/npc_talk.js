// priority: -10
// The people's talk: what an NPC given a person (npcs.js) says and can be asked, worked out as they are spoken to, from
// the tables of npc_talk_<collection>.js and npc_people.js
// - their lines are CustomNPCs dialogs that only the server holds: each is sent to the one player it opens for, with the
//   options that player has just then (six at most), before CustomNPCs opens it
// - who is met for the first time says their opening. After that, first what just happened (news, pieces with lately), then
//   their own news, a job (once a day), a piece for the day, and last a line for somebody they know
// - a trader who has nothing new to say opens their shop at once; a guard for hire does so with their terms from the second
//   talk of a day on
// - pieces: an NPC keeps a few for good (its stored abza_pieces); the others are for a day, the one heard longest ago first,
//   never twice from one mouth, nor two people's on one day
// - jobs: a place that stands once has a few open at a time, drawn from those whose giver stands there. Whoever gave one
//   takes it in, or somebody else of the place while they aren't there; where nobody is left, the place itself
// - the work of a region's Survivors (ABZA_NPC_TAKES) is taken in by anybody with their lines
// - at some places one of the people can be asked, any number of times, when the player's next horde night comes
//   (ABZA_TALK_WATCH; horde_nights.js counts the nights)
// - who has nothing new and no business says their greeting aloud, and no window opens
// - what is said aloud, by the moment: every so often, near a player, the line with the most conditions that all hold, none
//   twice a day at a place, a person's own every third day at most
//
// A player's own record is abza_talk in their persistent data, the world's in the server's (open jobs, who stands where).
// Conditions are lists, a name and its values; a ! before the name turns it round (ABZA_TALK_ASKS has them all).
// /abza talk <who|jobs|job <name>|forget>: the person looked at, this place's jobs, one job opened, a player's record
//   emptied (operators)
const $AbzaTalkApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaTalkDialogs = Java.loadClass('noppes.npcs.controllers.DialogController')
const $AbzaTalkQuests = Java.loadClass('noppes.npcs.controllers.QuestController')
const $AbzaTalkCategory = Java.loadClass('noppes.npcs.controllers.data.DialogCategory')
const $AbzaTalkNumbers = Java.loadClass('noppes.npcs.NBTTags')
const $AbzaTalkPlayerData = Java.loadClass('noppes.npcs.controllers.data.PlayerData')
const $AbzaTalkPackets = Java.loadClass('noppes.npcs.packets.Packets')
const $AbzaTalkSync = Java.loadClass('noppes.npcs.packets.client.PacketSyncUpdate')
const $AbzaTalkTakeIn = Java.loadClass('noppes.npcs.packets.client.PacketQuestCompletion')
const $AbzaTalkUtil = Java.loadClass('noppes.npcs.NoppesUtilServer')
const $AbzaTalkInteract = Java.loadClass('noppes.npcs.api.event.NpcEvent$InteractEvent')
const $AbzaTalkOpen = Java.loadClass('noppes.npcs.api.event.DialogEvent$OpenEvent')
const $AbzaTalkOption = Java.loadClass('noppes.npcs.api.event.DialogEvent$OptionEvent')
const $AbzaTalkTurnedIn = Java.loadClass('noppes.npcs.api.event.QuestEvent$QuestTurnedInEvent')
const $AbzaTalkTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaTalkList = Java.loadClass('net.minecraft.nbt.ListTag')

const ABZA_TALK_RULES = {
    options: 6,             // what CustomNPCs' screen shows of a line's options
    near: 64,               // blocks within which people belong to one place
    hearing: 16,            // blocks from a player to whoever speaks aloud
    pair: 8,                // blocks between two who speak with each other
    aloud: [18, 40],        // seconds from one line said aloud at a place to the next: least, most
    reply: 3,               // seconds from a line to its answer
    rest: 1,                // days until a place says a line again
    own: 3,                 // the same for what is somebody's own
    greeting: 4,            // seconds between two greetings said aloud by one person to the same player
    line: 41,               // letters on one line of an option
    spot: 16,               // blocks from where a job's taker stood that end it, once nobody of the place is left
    wait: 4                 // seconds a player stands there first
}
// CustomNPCs' numbers: dialog options, roles, respawning, sync kinds, its data's version; an option's colour, a new one's
const ABZA_TALK_QUIT = 0, ABZA_TALK_TO = 1, ABZA_TALK_COMMAND = 4
const ABZA_TALK_TRADER = 1, ABZA_TALK_FOLLOWER = 2, ABZA_TALK_RESPAWNS = 0
const ABZA_TALK_SYNC_QUEST = 2, ABZA_TALK_SYNC_DIALOG = 4, ABZA_TALK_REV = 18
const ABZA_TALK_COLOR = 14737632, ABZA_TALK_NEW = 16767360
const ABZA_TALK_BUTTONS = {
    trade: { title: "Let's trade.", command: 'abza market @dp stored' },
    fix: { title: 'Fix my gear.', command: 'abza repair @dp' },
    hire: { title: 'I could use a guard.' },
    leave: { title: '[Leave.]' },
    drop: { title: '[Give up.]' }
}
const ABZA_TALK_RECENT = ['lately', 'attack', 'hurt']
const ABZA_TALK_STANCES = { friendly: 1, neutral: 0, hostile: -1 }

// ---- the tables, joined
const ABZA_TALK_LINES = {}, ABZA_TALK_PIECES = {}, ABZA_TALK_JOBS = {}, ABZA_TALK_ALOUD = {}, ABZA_TALK_ALONE = {}
const ABZA_TALK_WATCH = {}
const ABZA_TALK_JOB_OF = {}         // a job's name by its quest

function abzaTalkJoin(into, from) {
    Object.keys(from).forEach(key => into[key] = from[key])
}
Object.keys(ABZA_TALK).forEach(collection => {
    var table = ABZA_TALK[collection]
    abzaTalkJoin(ABZA_TALK_LINES, table.lines)
    abzaTalkJoin(ABZA_TALK_PIECES, table.pieces)
    abzaTalkJoin(ABZA_TALK_JOBS, table.jobs)
    abzaTalkJoin(ABZA_TALK_ALONE, table.alone)
    abzaTalkJoin(ABZA_TALK_WATCH, table.watch)
    abzaTalkJoin(ABZA_NPC_PEOPLE, table.people)
    Object.keys(table.jobs).forEach(name => ABZA_TALK_JOB_OF[table.jobs[name].id] = name)
    table.aloud.forEach(entry => entry.places.forEach(place => {
        if (!ABZA_TALK_ALOUD[place]) ABZA_TALK_ALOUD[place] = []
        ABZA_TALK_ALOUD[place].push(entry)
    }))
})

// ---- small things
const abzaTalkNpc = entity => $AbzaTalkApi.Instance().getIEntity(entity)
const abzaTalkPick = list => list[Math.floor(Math.random() * list.length)]
const abzaTalkDay = server => Math.floor(server.getOverworld().getDayTime() / 24000)
const abzaTalkClock = server => Math.floor(server.getOverworld().getTime() / 20)
function abzaTalkKeys(tag) {
    var out = [], keys = tag.getAllKeys().iterator()
    while (keys.hasNext()) out.push(String(keys.next()))
    return out
}

// A part of a record (a player's or the server's persistent data), made when it isn't there
function abzaTalkBook(data, name) {
    if (!data.contains('abza_talk')) data.put('abza_talk', new $AbzaTalkTag())
    var all = data.getCompound('abza_talk')
    if (!all.contains(name)) all.put(name, new $AbzaTalkTag())
    return all.getCompound(name)
}
const abzaTalkOwn = (player, name) => abzaTalkBook(player.getPersistentData(), name)
const abzaTalkWorld = (server, name) => abzaTalkBook(server.persistentData, name)

// The person an NPC was given, or the named character it is; '' for neither
function abzaTalkKey(npc) {
    var data = npc.getStoreddata()
    return data.has('abza_person') ? String(data.get('abza_person')) : data.has('abza_cast') ? String(data.get('abza_cast')) : ''
}
const abzaTalkPlace = npc => npc.getStoreddata().has('abza_place') ? String(npc.getStoreddata().get('abza_place')) : ''
// A place's rules by the name of one of them ("t1_holdout@120,-40")
const abzaTalkRules = place => ABZA_TALK_PLACES[place.split('@')[0]]

// A text in the player's language, its {me} and {name:key}, {they:key}... filled; the English where there is none
function abzaTalkWords(player, text, npc) {
    var words = ABZA_TALK_LANG[String(player.getLanguage())]
    var said = (words && words[text]) || text
    if (said.indexOf('{') < 0) return said
    return said.replace(/\{(\w+)(?::(\w+))?\}/g, (whole, what, key) => {
        if (what == 'me') return npc ? String(npc.getName()) : ''
        var who = npc ? abzaTalkRecord(player.server, abzaTalkPlace(npc), key) : null
        if (!who) return whole
        if (what == 'name') return who.name
        var forms = who.gender == 'female' ? { they: 'she', them: 'her', their: 'her' } : { they: 'he', them: 'him', their: 'his' }
        var form = forms[what.toLowerCase()]
        return what.substring(0, 1) == 'T' ? form.substring(0, 1).toUpperCase() + form.substring(1) : form
    })
}

// ---- who stands where: the people loaded now by place, and in the world's record those of the places that stand once
if (!global.abzaTalkHere) global.abzaTalkHere = {}

// The place an NPC with these options belongs to at a spot: the one it names, the unique place it stands in, or by its lines,
// its market or the named character it is; null for none
function abzaTalkPlaceFor(level, x, y, z, options) {
    if (options.contains('place')) return String(options.getString('place'))
    var lines = String(options.getString('lines')), market = String(options.getString('market'))
    var suits = rules => rules.lines.indexOf(lines) >= 0 || (!!rules.markets && rules.markets.indexOf(market) >= 0)
    var unique = typeof abzaPlaceAt == 'function' ? abzaPlaceAt(level, BlockPos.containing(x, y, z)) : null
    if (unique) {
        var there = ABZA_TALK_PLACES[unique.id]
        return there && (options.contains('cast') || suits(there)) ? unique.id : null
    }
    if (options.contains('cast')) {
        var cast = String(options.getString('cast'))
        return Object.keys(ABZA_TALK_PLACES).find(key => !!ABZA_TALK_PLACES[key].cast && ABZA_TALK_PLACES[key].cast.indexOf(cast) >= 0) || null
    }
    var dimension = String(level.getDimension())
    return Object.keys(ABZA_TALK_PLACES).find(key => {
        var rules = ABZA_TALK_PLACES[key]
        return suits(rules) && (rules.dimension ? rules.dimension == dimension : !rules.spot)
    }) || null
}

// One of the places of that kind: itself where it stands once, else the one that stands near, or a new one named by its spot
function abzaTalkInstance(place, x, z) {
    if (ABZA_TALK_PLACES[place].once) return place
    return Object.keys(global.abzaTalkHere).find(name => {
        if (name.indexOf(place + '@') != 0) return false
        var at = name.split('@')[1].split(',')
        return Math.abs(Number(at[0]) - x) <= ABZA_TALK_RULES.near && Math.abs(Number(at[1]) - z) <= ABZA_TALK_RULES.near
    }) || `${place}@${Math.floor(x)},${Math.floor(z)}`
}

// An NPC that belongs to a place, placed or loaded: among those here now, and in the world's record
function abzaTalkArrived(npc) {
    var place = abzaTalkPlace(npc)
    if (!place || !abzaTalkRules(place)) return
    var entity = npc.getMCEntity()
    if (!global.abzaTalkHere[place]) global.abzaTalkHere[place] = {}
    global.abzaTalkHere[place][String(npc.getUUID())] = entity
    var key = abzaTalkKey(npc)
    if (!key || !abzaTalkRules(place).once) return
    var data = npc.getStoreddata(), record = new $AbzaTalkTag()
    record.putString('name', String(npc.getName()))
    record.putString('gender', data.has('abza_gender') ? String(data.get('abza_gender')) : '')
    record.putString('in', String(entity.getLevel().getDimension()))
    record.putInt('x', npc.getHomeX())
    record.putInt('y', npc.getHomeY())
    record.putInt('z', npc.getHomeZ())
    var all = abzaTalkWorld(entity.getServer(), 'here')
    if (!all.contains(place)) all.put(place, new $AbzaTalkTag())
    all.getCompound(place).put(key, record)
}

// Those of a place who are loaded, with dead also those who lie dead until they stand up again: [{ key, npc, entity }]
function abzaTalkPeople(place, dead) {
    var here = global.abzaTalkHere[place]
    if (!here) return []
    var out = []
    Object.keys(here).forEach(id => {
        var entity = here[id]
        if (entity.isRemoved()) delete here[id]
        else if (dead || entity.isAlive()) {
            var npc = abzaTalkNpc(entity), one = { key: abzaTalkKey(npc), npc: npc, entity: entity }
            out.push(one)
        }
    })
    return out
}

// A person of a place, alive and near where they belong, or undefined
function abzaTalkFind(place, key) {
    return abzaTalkPeople(place).find(one => {
        if (one.key != key) return false
        var dx = one.entity.getX() - one.npc.getHomeX(), dz = one.entity.getZ() - one.npc.getHomeZ()
        return dx * dx + dz * dz <= ABZA_TALK_RULES.near * ABZA_TALK_RULES.near
    })
}

// A person's name and gender, from who is here or from the world's record, and from that their spot; null for neither
function abzaTalkRecord(server, place, key) {
    var kept = abzaTalkWorld(server, 'here').getCompound(place)
    if (kept.contains(key)) {
        var record = kept.getCompound(key)
        return {
            name: String(record.getString('name')), gender: String(record.getString('gender')),
            dimension: String(record.getString('in')), x: record.getInt('x'), y: record.getInt('y'), z: record.getInt('z')
        }
    }
    var one = abzaTalkFind(place, key)
    if (!one) return null
    var data = one.npc.getStoreddata()
    return { name: String(one.npc.getName()), gender: data.has('abza_gender') ? String(data.get('abza_gender')) : '' }
}

// ---- conditions, asked of { player, who (CustomNPCs' player), npc, key, person, place, reading (the line being opened) }
function abzaTalkAt(player, npc, reading) {
    var key = abzaTalkKey(npc), line = ABZA_TALK_LINES[reading]
    if (line && line.of && !line.job && line.of != key) key = line.of
    return {
        player: player, who: abzaTalkNpc(player), npc: npc, key: key, person: ABZA_NPC_PEOPLE[key], place: abzaTalkPlace(npc),
        reading: reading || 0
    }
}

const abzaTalkRead = (at, id) => at.reading == id || at.who.hasReadDialog(id)

// Whether a player has talked with somebody before
function abzaTalkMet(at, key) {
    var person = ABZA_NPC_PEOPLE[key]
    var ids = !person ? ABZA_NPC_DIALOGS[key] || [] : person.open ? person.open.concat(person.trades || []) : person.dialogs
    return ids.some(id => abzaTalkRead(at, id))
}

function abzaTalkCarries(player, id, count) {
    var found = 0
    for (var i = 0; i < player.inventory.getContainerSize(); i++) {
        var stack = player.inventory.getItem(i)
        if (!stack.isEmpty() && stack.id == id) found += stack.getCount()
    }
    return found >= count
}

function abzaTalkScore(player, objective, op, value) {
    var board = player.getScoreboard(), name = player.getName().getString()
    var found = board.getObjective(objective)
    if (!found || !board.hasPlayerScore(name, found)) return false
    var score = board.getOrCreatePlayerScore(name, found).getScore()
    return op == 'equal' ? score == value : op == 'bigger' ? score > value : score < value
}

// Within so many blocks of a place that stands once, across
function abzaTalkNearPlace(player, id, reach) {
    var place = typeof ABZA_PLACES == 'undefined' ? null : ABZA_PLACES.find(one => one.id == id)
    var saved = place ? abzaPlaceSaved(player.server, id) : null
    if (!saved || String(player.level.getDimension()) != (place.dimension || 'minecraft:overworld')) return false
    var west = saved.getInt('x') - place.gate, south = saved.getInt('z')
    var dx = Math.max(west - player.getX(), 0, player.getX() - west - place.chunks[0] * 16)
    var dz = Math.max(south - place.chunks[1] * 16 - player.getZ(), 0, player.getZ() - south)
    return dx * dx + dz * dz <= reach * reach
}

function abzaTalkInBuilding(player, id) {
    if (typeof abzaBuildingAt != 'function') return false
    var provider = $AbzaFindRegistration.LOSTCITY_FEATURE.get().getDimensionInfo(player.level)
    return !!provider && abzaBuildingAt(provider, Math.floor(player.getX()) >> 4, Math.floor(player.getZ()) >> 4) == id
}

// The days since something happened to a player, or an attack to a place
function abzaTalkSince(at, what) {
    var server = at.player.server
    var times = what == 'attack' ? abzaTalkWorld(server, 'attacked') : abzaTalkOwn(at.player, 'times')
    var name = what == 'attack' ? at.place : what
    return times.contains(name) ? abzaTalkDay(server) - times.getInt(name) : Infinity
}

const ABZA_TALK_ASKS = {
    read: (at, id) => abzaTalkRead(at, id),
    met: (at, key) => abzaTalkMet(at, key),
    quest: (at, id) => at.who.hasFinishedQuest(id),
    active: (at, id) => at.who.hasActiveQuest(id),
    stand: (at, faction, stance) => at.who.factionStatus(faction) == ABZA_TALK_STANCES[stance],
    score: (at, objective, op, value) => abzaTalkScore(at.player, objective, op, value),
    night: at => at.player.level.getDayTime() % 24000 >= 12000,
    hours: (at, start, end) => {
        var hour = (at.player.level.getDayTime() / 1000 + 6) % 24
        return start <= end ? hour >= start && hour < end : hour >= start || hour < end
    },
    rain: at => at.player.level.isRaining(),
    thunder: at => at.player.level.isThundering(),
    hurt: at => at.player.getHealth() < at.player.getMaxHealth() / 2,
    carries: (at, id, count) => abzaTalkCarries(at.player, id, count),
    somebody: (at, job) => abzaTalkWorld(at.player.server, 'done').contains(job),
    here: (at, key) => !!abzaTalkFind(at.place, key),
    days: (at, count) => {
        var met = abzaTalkOwn(at.player, 'met')
        return met.contains(at.key) && abzaTalkDay(at.player.server) - met.getInt(at.key) >= count
    },
    attack: at => abzaTalkPeople(at.place).some(one => one.entity.isAttacking()),
    stage: (at, name) => at.player.stages.has(name),
    been: (at, id) => abzaTalkOwn(at.player, 'been').contains(id),
    lately: (at, what, within) => abzaTalkSince(at, what) <= within,
    fact: (at, name) => abzaTalkOwn(at.player, 'facts').contains(name) || abzaTalkWorld(at.player.server, 'facts').contains(name),
    place: (at, id, reach) => abzaTalkNearPlace(at.player, id, reach),
    in: (at, dimension) => String(at.player.level.getDimension()) == dimension,
    biome: (at, id) => String(at.player.level.getBiome(at.player.blockPosition()).unwrapKey().get().location()) == id,
    above: (at, y) => at.player.getY() > y,
    under: (at, y) => at.player.getY() < y,
    building: (at, id) => abzaTalkInBuilding(at.player, id),
    horde: (at, least, most) => {
        var nights = typeof abzaHordeNights == 'function' ? abzaHordeNights(at.player) : null
        return nights !== null && nights >= least && nights <= most
    }
}

function abzaTalkHolds(at, condition) {
    var no = condition[0].indexOf('!') == 0
    var kind = no ? condition[0].substring(1) : condition[0]
    var holds = kind == 'any' ? condition[1].some(one => abzaTalkHolds(at, one)) :
        ABZA_TALK_ASKS[kind](at, condition[1], condition[2], condition[3])
    return no ? !holds : !!holds
}
const abzaTalkAll = (at, when) => !when || when.every(condition => abzaTalkHolds(at, condition))
const abzaTalkIsRecent = when => !!when && when.some(condition => ABZA_TALK_RECENT.indexOf(condition[0]) >= 0)
const abzaTalkWeight = when => when ? when.length : 0

// A fact for the lines that ask for it, about a player or, given the server, the whole world
function abzaTalkFact(of, name) {
    abzaTalkBook(of.persistentData, 'facts').putBoolean(name, true)
}

// Something that happened to a player, for the lines that say so for a day or two
function abzaTalkHappened(player, what) {
    abzaTalkOwn(player, 'times').putInt(what, abzaTalkDay(player.server))
}

// ---- pieces
const abzaTalkTempers = tempers => tempers.reduce((all, one) => all.concat(ABZA_TALK_FAMILIES[one] || [one]), [])
const abzaTalkApart = (a, b) => ABZA_TALK_APART.some(pair =>
    (a.indexOf(pair[0]) >= 0 && b.indexOf(pair[1]) >= 0) || (a.indexOf(pair[1]) >= 0 && b.indexOf(pair[0]) >= 0))

function abzaTalkKind(npc) {
    var role = npc.getRole() ? npc.getRole().getType() : 0
    return role == ABZA_TALK_TRADER ? 'shop' : role == ABZA_TALK_FOLLOWER ? 'hire' : npc.getStoreddata().has('abza_kit') ? 'guard' : 'talk'
}

// Whether a piece may be dealt to a person of a kind (abzaTalkKind) at a place
function abzaTalkFits(piece, person, place, kind) {
    if (person.deal.indexOf(piece.kind) < 0 || piece.suits.indexOf(kind) < 0) return false
    if (piece.temper && abzaTalkTempers(piece.temper).indexOf(person.temper) < 0) return false
    if (piece.tags && person.tags && abzaTalkApart(piece.tags, person.tags)) return false
    var name = place.split('@')[0], tier = ABZA_TALK_PLACES[name].tier
    return piece.tiers ? tier >= piece.tiers[0] && tier <= piece.tiers[1] : piece.places.indexOf(name) >= 0
}

// The pieces an NPC keeps for good, dealt the first time they are asked for: one of a kind, none a neighbour has, the least
// given in this world first
function abzaTalkKept(at) {
    var person = at.person, data = at.npc.getStoreddata()
    if (data.has('abza_pieces')) return String(data.get('abza_pieces')).split(' ').filter(id => ABZA_TALK_PIECES[id])
    if (!person.deal || !person.kept || !at.place) return []
    var given = abzaTalkWorld(at.player.server, 'pieces'), taken = {}, tags = (person.tags || []).slice(), out = []
    abzaTalkPeople(at.place, true).forEach(one => {
        var theirs = one.npc.getStoreddata()
        if (theirs.has('abza_pieces')) String(theirs.get('abza_pieces')).split(' ').forEach(id => taken[id] = true)
    })
    var kinds = person.deal.filter(kind => kind != 'fresh'), as = abzaTalkKind(at.npc)
    while (kinds.length && out.length < person.kept) {
        var kind = kinds.splice(Math.floor(Math.random() * kinds.length), 1)[0]
        var fits = Object.keys(ABZA_TALK_PIECES).filter(id => {
            var piece = ABZA_TALK_PIECES[id]
            return piece.kind == kind && !taken[id] && !abzaTalkApart(piece.tags || [], tags) && abzaTalkFits(piece, person, at.place, as)
        })
        if (!fits.length) continue
        var least = fits.reduce((low, id) => Math.min(low, given.getInt(id)), Infinity)
        var dealt = abzaTalkPick(fits.filter(id => given.getInt(id) == least))
        given.putInt(dealt, least + 1)
        tags = tags.concat(ABZA_TALK_PIECES[dealt].tags || [])
        out.push(dealt)
    }
    if (out.length) data.put('abza_pieces', out.join(' '))
    return out
}

// The piece a person has for a player today, or null: of those that fit and hold, never told by this mouth nor heard today,
// the ones with the most conditions, then the one heard longest ago. asked: one that answers a question; recent: one about
// what just happened
function abzaTalkFresh(at, asked, recent) {
    var person = at.person
    if (!person.deal || person.deal.indexOf('fresh') < 0 || !at.place) return null
    var today = abzaTalkDay(at.player.server), heard = abzaTalkOwn(at.player, 'heard'), days = abzaTalkOwn(at.player, 'days')
    var mouths = abzaTalkOwn(at.player, 'mouths'), as = abzaTalkKind(at.npc)
    var fits = Object.keys(ABZA_TALK_PIECES).filter(id => {
        var piece = ABZA_TALK_PIECES[id], line = ABZA_TALK_LINES[id]
        return piece.fresh && !!line.ask == asked && abzaTalkIsRecent(line.when) == recent && !mouths.contains(`${id} ${at.key}`) &&
            !(days.contains(id) && days.getInt(id) == today) && abzaTalkFits(piece, person, at.place, as) && abzaTalkAll(at, line.when)
    })
    if (!fits.length) return null
    var most = fits.reduce((top, id) => Math.max(top, abzaTalkWeight(ABZA_TALK_LINES[id].when)), 0)
    fits = fits.filter(id => abzaTalkWeight(ABZA_TALK_LINES[id].when) == most)
    var longest = fits.reduce((low, id) => Math.min(low, heard.getInt(id)), Infinity)
    return Number(abzaTalkPick(fits.filter(id => heard.getInt(id) == longest)))
}

// The question of the day a player can put to a person: chosen once a day, no neighbour's, kept until it is asked
function abzaTalkAskedToday(at) {
    var today = abzaTalkDay(at.player.server), deals = abzaTalkOwn(at.player, 'deals')
    abzaTalkKeys(deals).forEach(key => {
        if (Number(String(deals.getString(key)).split(' ')[0]) != today) deals.remove(key)
    })
    if (!deals.contains(at.key)) {
        var id = abzaTalkFresh(at, true, true) || abzaTalkFresh(at, true, false)
        var others = abzaTalkKeys(deals).map(key => Number(String(deals.getString(key)).split(' ')[1]))
        deals.putString(at.key, `${today} ${id && others.indexOf(id) < 0 ? id : 0}`)
    }
    var kept = Number(String(deals.getString(at.key)).split(' ')[1])
    return kept && ABZA_TALK_LINES[kept] ? kept : null
}

// ---- jobs. A place's board in the world's record: { open: [{ job, by }], rest: [the days its other slots are free again] }
function abzaTalkBoard(server, place) {
    var text = String(abzaTalkWorld(server, 'boards').getString(place))
    return text ? JSON.parse(text) : { open: [], rest: [] }
}
const abzaTalkBoardSave = (server, place, board) => abzaTalkWorld(server, 'boards').putString(place, JSON.stringify(board))

// The people of a place who can give a job: loaded, and sure to stand up again after dying
function abzaTalkGivers(place, name) {
    var givers = abzaTalkPeople(place, true).filter(one => ABZA_TALK_JOBS[name].by.indexOf(one.key) >= 0)
    if (!global.abzaTalkRefused) global.abzaTalkRefused = {}
    return givers.filter(one => {
        if (one.npc.getStats().getRespawnType() == ABZA_TALK_RESPAWNS) return true
        if (!global.abzaTalkRefused[`${one.key} ${name}`]) {
            global.abzaTalkRefused[`${one.key} ${name}`] = true
            console.error(`npc_talk.js: job ${name} stays shut: ${one.key} at ${place} was placed without respawn, so they could die for good with it`)
        }
        return false
    }).map(one => one.key)
}

// The place's open jobs, new ones drawn for free slots from those the player who is here could take: the least done first,
// one a giver
function abzaTalkJobs(at) {
    var rules = at.place ? abzaTalkRules(at.place) : null
    if (!rules || !rules.once || !rules.jobs) return []
    var server = at.player.server, board = abzaTalkBoard(server, at.place), done = abzaTalkWorld(server, 'done')
    var before = JSON.stringify(board), today = abzaTalkDay(server)
    board.open = board.open.filter(one => ABZA_TALK_JOBS[one.job] && abzaTalkGivers(at.place, one.job).indexOf(one.by) >= 0)
    board.rest = board.rest.filter(free => free > today)
    while (board.open.length + board.rest.length < rules.jobs) {
        var able = []
        Object.keys(ABZA_TALK_JOBS).forEach(name => {
            var job = ABZA_TALK_JOBS[name]
            if (board.open.some(one => one.job == name) || (done.contains(name) && !job.again) || !abzaTalkAll(at, job.when)) return
            var by = abzaTalkGivers(at.place, name).filter(key => !board.open.some(one => one.by == key))
            if (by.length) able.push({ job: name, by: abzaTalkPick(by), times: done.getInt(name) })
        })
        if (!able.length) break
        var least = able.reduce((low, one) => Math.min(low, one.times), Infinity)
        var drawn = abzaTalkPick(able.filter(one => one.times == least))
        board.open.push({ job: drawn.job, by: drawn.by })
    }
    if (JSON.stringify(board) != before) abzaTalkBoardSave(server, at.place, board)
    return board.open
}

// The job a person has open for a player, or null: one refused is asked once more another day, one given up not again that day
function abzaTalkOffer(at) {
    var refused = abzaTalkOwn(at.player, 'refused'), today = abzaTalkDay(at.player.server)
    var dropped = abzaTalkOwn(at.player, 'dropped')
    var open = abzaTalkJobs(at).find(one => {
        if (one.by != at.key || (dropped.contains(one.job) && dropped.getInt(one.job) == today)) return false
        var job = ABZA_TALK_JOBS[one.job]
        if (at.who.hasActiveQuest(job.id) || (at.who.hasFinishedQuest(job.id) && !job.again) || !abzaTalkAll(at, job.when)) return false
        var no = refused.contains(one.job) ? String(refused.getString(one.job)).split(' ') : [0, 0]
        return Number(no[0]) == 0 || (Number(no[0]) == 1 && Number(no[1]) < today)
    })
    return open ? open.job : null
}

// The jobs a player has in hand: { quest, name, job, place, by }, the place and giver from their record
function abzaTalkInHand(player) {
    var mine = abzaTalkOwn(player, 'jobs')
    return abzaTalkKeys(mine).map(quest => {
        var kept = String(mine.getString(quest)).split(' ')
        return { quest: Number(quest), name: ABZA_TALK_JOB_OF[quest], job: ABZA_TALK_JOBS[ABZA_TALK_JOB_OF[quest]], place: kept[0], by: kept[1] }
    }).filter(one => one.job)
}

// Who takes a job in, and where
function abzaTalkTaker(hand) {
    if (!hand.job.to) return { place: hand.place, key: hand.by }
    var place = (ABZA_NPC_PEOPLE[hand.job.to].places || []).find(name => ABZA_TALK_PLACES[name].once) || hand.place
    return { place: place, key: hand.job.to }
}

const abzaTalkComplete = (player, quest) => $AbzaTalkQuests.instance.get(quest).questInterface.isCompleted(player)

// The player's own copy of a job's quest: who takes it in by name, the words that take it in, all in their language
function abzaTalkSendQuest(player, hand, thanks) {
    var quest = $AbzaTalkQuests.instance.get(hand.quest)
    if (!quest) return
    var taker = abzaTalkTaker(hand), who = abzaTalkRecord(player.server, taker.place, taker.key)
    var tag = quest.save(new $AbzaTalkTag())
    ;['Title', 'Text', 'CompleteText'].forEach(key => tag.putString(key, abzaTalkWords(player, String(tag.getString(key)), null)))
    if (thanks) tag.putString('CompleteText', abzaTalkWords(player, thanks, null))
    var where = taker.place ? abzaTalkRules(taker.place) : null
    if (who) tag.putString('CompleterNpc', where ? `${who.name}, ${abzaTalkWords(player, where.name, null)}` : who.name)
    $AbzaTalkPackets.send(player, new $AbzaTalkSync(quest.category.id, ABZA_TALK_SYNC_QUEST, tag))
}

// Opens the window that takes a job in
function abzaTalkTakeIn(player, hand, thanks) {
    abzaTalkSendQuest(player, hand, thanks)
    $AbzaTalkPackets.send(player, new $AbzaTalkTakeIn(hand.quest))
}

// The finished job an NPC can take in for a player, its window opened: from whoever it is for, or, while they aren't there,
// from anybody else of their place
function abzaTalkTakesIn(player, npc) {
    var place = abzaTalkPlace(npc), key = abzaTalkKey(npc)
    if (!place) return false
    var hand = abzaTalkInHand(player).find(one => {
        var taker = abzaTalkTaker(one)
        return taker.place == place && abzaTalkNpc(player).hasActiveQuest(one.quest) && abzaTalkComplete(player, one.quest) &&
            (taker.key == key || !abzaTalkFind(place, taker.key))
    })
    if (!hand) return false
    abzaTalkTakeIn(player, hand, abzaTalkTaker(hand).key == key ? null : hand.job.elsewhere)
    return true
}

// The same for a quest that anybody with an NPC's lines takes in (ABZA_NPC_TAKES), all but a guard on hire
function abzaTalkTakesWork(player, npc) {
    var data = npc.getStoreddata(), quest = data.has('abza_lines') ? ABZA_NPC_TAKES[String(data.get('abza_lines'))] : null
    if (!quest || !abzaTalkNpc(player).hasActiveQuest(quest) || !abzaTalkComplete(player, quest)) return false
    if (abzaTalkKind(npc) == 'hire' && npc.getMCEntity().role.hasOwner()) return false
    $AbzaTalkPackets.send(player, new $AbzaTalkTakeIn(quest))
    return true
}

function abzaTalkEnd(player, quest) {
    abzaTalkNpc(player).stopQuest(quest)
    abzaTalkOwn(player, 'jobs').remove(String(quest))
}

// Every second for a player with jobs: what they have reached or been told counts; and where everybody of the place a job is
// for is gone for good, the place takes it in, or ends it unfinished
function abzaTalkMind(player) {
    var hands = abzaTalkInHand(player)
    if (!hands.length) return
    var who = abzaTalkNpc(player), waits = global.abzaTalkWaits || (global.abzaTalkWaits = {})
    hands.forEach(hand => {
        if (!who.hasActiveQuest(hand.quest)) {
            abzaTalkOwn(player, 'jobs').remove(String(hand.quest))
            return
        }
        if (hand.job.spots) {
            var at = { player: player, who: who, npc: null, key: hand.by, person: ABZA_NPC_PEOPLE[hand.by], place: hand.place, reading: 0 }
            if (ABZA_TALK_LINES[hand.quest + 7]) abzaTalkKnown(hand.job.spots.map((when, i) => hand.quest + 7 + i))
            var goals = $AbzaTalkQuests.instance.get(hand.quest).getObjectives(who)
            hand.job.spots.forEach((when, i) => {
                if (goals[i] && !goals[i].isCompleted() && abzaTalkAll(at, when)) goals[i].setProgress(1)
            })
        }
        var taker = abzaTalkTaker(hand), spot = abzaTalkRecord(player.server, taker.place, taker.key), id = `${player.getName().getString()} ${hand.quest}`
        var empty = spot && spot.dimension && String(player.level.getDimension()) == spot.dimension &&
            Math.abs(player.getX() - spot.x) <= ABZA_TALK_RULES.spot && Math.abs(player.getZ() - spot.z) <= ABZA_TALK_RULES.spot &&
            !abzaTalkPeople(taker.place, true).length
        if (!empty) {
            delete waits[id]
            return
        }
        waits[id] = (waits[id] || 0) + 1
        if (waits[id] % 20 != ABZA_TALK_RULES.wait) return
        var alone = ABZA_TALK_ALONE[taker.place] || hand.job.elsewhere
        if (abzaTalkComplete(player, hand.quest)) {
            abzaTalkTakeIn(player, hand, alone)
            return
        }
        abzaTalkEnd(player, hand.quest)
        player.tell(Text.of(abzaTalkWords(player, alone, null)).gray())
    })
}

// ---- the next horde
// Who of a place is asked when it comes: the first of those named for it who stands there, else a guard, else anybody who
// neither trades nor is for hire; null for nobody
function abzaTalkWatcher(place) {
    var watch = ABZA_TALK_WATCH[place.split('@')[0]]
    if (!watch) return null
    var able = abzaTalkPeople(place).filter(one => ABZA_NPC_PEOPLE[one.key] && ABZA_NPC_PEOPLE[one.key].open)
    able.sort((a, b) => String(a.npc.getUUID()) < String(b.npc.getUUID()) ? -1 : 1)
    var named = watch.who.map(key => able.find(one => one.key == key)).find(one => one)
    return named || able.find(one => abzaTalkKind(one.npc) == 'guard') || able.find(one => abzaTalkKind(one.npc) == 'talk') || null
}

// The question about it that an NPC leaves open beside a line, or null: at every greeting and beside the person's others
function abzaTalkHordeAsk(at, line) {
    if (!at.place || line.kind == 'offer' || line.kind == 'watch' || line.alone) return null
    var watcher = abzaTalkWatcher(at.place)
    if (!watcher || String(watcher.npc.getUUID()) != String(at.npc.getUUID())) return null
    return ABZA_TALK_WATCH[at.place.split('@')[0]].lines.find(id => abzaTalkAll(at, ABZA_TALK_LINES[id].when)) || null
}

// ---- what is said and offered
function abzaTalkIsOpen(at, id) {
    var line = ABZA_TALK_LINES[id]
    return !abzaTalkRead(at, line.until || id) && abzaTalkAll(at, line.when)
}

// What an NPC does beside talking, opened at once when there is nothing new to say: 'shop' or 'hire' (theirs from the second
// talk of a day on); null for neither
function abzaTalkBusiness(at) {
    if (at.person.buttons || at.npc.getStoreddata().has('abza_mends')) return null
    var kind = abzaTalkKind(at.npc)
    return kind == 'shop' || kind == 'hire' ? kind : null
}

function abzaTalkButtons(at) {
    if (at.person && at.person.buttons) return at.person.buttons
    if (at.npc.getStoreddata().has('abza_mends')) return ['trade', 'fix']
    var kind = abzaTalkKind(at.npc)
    return kind == 'shop' ? ['trade'] : kind == 'hire' ? ['hire'] : []
}

// The dialog of a guard for hire's terms that a player would be shown, or 0
function abzaTalkTerms(at) {
    for (var slot = 0; slot < ABZA_NPC_DIALOG_SLOTS; slot++) {
        var dialog = at.npc.getDialog(slot)
        if (dialog && dialog.getAvailability().isAvailable(at.who)) return dialog.getId()
    }
    return 0
}

// The job a person has open for a player that they have already spoken of, or null
function abzaTalkSpokenOf(at) {
    var job = abzaTalkOffer(at)
    return job && abzaTalkOwn(at.player, 'hooked').contains(job) ? ABZA_TALK_JOBS[job] : null
}

// The job of a person's that a player has in hand, unfinished; of somebody of their place who isn't there, too
function abzaTalkUndone(at) {
    return abzaTalkInHand(at.player).find(one => one.place == at.place && at.who.hasActiveQuest(one.quest) &&
        (one.by == at.key || !abzaTalkFind(at.place, one.by)))
}

const ABZA_TALK_GREETS = ['back', 'news', 'visit', 'hook', 'waiting', 'after']

// The questions a line leaves open, in order: a job's, what follows the line, then the person's others, and from the second
// talk on what was dealt them
function abzaTalkQuestions(at, id) {
    var line = ABZA_TALK_LINES[id], person = at.person || {}
    if (line.kind == 'offer') return [id + 1, id + 4]
    if (line.to == 'none') return []
    if (line.to) return line.to.filter(ask => abzaTalkIsOpen(at, ask))
    var greets = ABZA_TALK_GREETS.indexOf(line.kind) >= 0 || (line.kind == 'piece' && !line.ask)
    var ids = (line.then || []).slice()
    if (!line.alone) {
        var others = line.kind == 'open' ? person.o : greets ? person.b : person.t
        ids = ids.concat((others || []).filter(ask => ids.indexOf(ask) < 0 && ask != (line.root || id)))
    }
    ids = ids.filter(ask => abzaTalkIsOpen(at, ask))
    if (line.kind == 'hook') ids.unshift(id - 6)
    if (line.alone || line.kind == 'open' || abzaTalkOwn(at.player, 'talks').getInt(at.key) < (greets ? 1 : 2)) return ids
    if (greets && line.kind != 'hook') {
        var spoken = abzaTalkSpokenOf(at), undone = abzaTalkUndone(at)
        if (spoken) ids.unshift(spoken.id)
        if (undone) ids.push(undone.quest + 5)
    }
    if (!person.deal) return ids
    var kept = abzaTalkKept(at).map(Number).filter(ask => ask != id && abzaTalkIsOpen(at, ask))
    if (kept.length) ids.push(kept[0])
    var today = abzaTalkAskedToday(at)
    if (today && today != id && !abzaTalkOwn(at.player, 'mouths').contains(`${today} ${at.key}`)) ids.push(today)
    return ids
}

// A question as a player reads it; one that gives a job up says so, on a line of its own where both don't fit on one
function abzaTalkAsked(at, id) {
    var title = abzaTalkWords(at.player, ABZA_TALK_LINES[id].ask, at.npc)
    if (ABZA_TALK_LINES[id].kind != 'dropped') return title
    var drop = abzaTalkWords(at.player, ABZA_TALK_BUTTONS.drop.title, at.npc)
    return title + (title.length + drop.length < ABZA_TALK_RULES.line ? ' ' : '\\n') + drop
}

// A line as a player sees it: its text and its options, each with what picking it does. Where there are more questions than
// room, what follows the line, a job's words and the one about the next horde stay, then those with the most conditions; the
// others come another time
function abzaTalkView(at, id) {
    var line = ABZA_TALK_LINES[id], seen = abzaTalkOwn(at.player, 'seen'), ids = abzaTalkQuestions(at, id)
    var horde = abzaTalkHordeAsk(at, line)
    if (horde) ids.push(horde)
    var foot = line.kind == 'offer' ? [] : abzaTalkButtons(at).map(name => {
        if (name == 'hire') return { title: ABZA_TALK_BUTTONS.hire.title, type: ABZA_TALK_TO, to: abzaTalkTerms(at) }
        return { title: ABZA_TALK_BUTTONS[name].title, type: ABZA_TALK_COMMAND, command: ABZA_TALK_BUTTONS[name].command }
    }).filter(option => option.type != ABZA_TALK_TO || option.to)
    foot.push({ title: ABZA_TALK_BUTTONS.leave.title, type: ABZA_TALK_QUIT })
    var room = ABZA_TALK_RULES.options - foot.length
    if (ids.length > room) {
        var follows = line.then || []
        var weigh = ask => follows.indexOf(ask) >= 0 || ABZA_TALK_LINES[ask].job || ask == horde ? 100 : ABZA_TALK_PIECES[ask] ? -1 :
            abzaTalkWeight(ABZA_TALK_LINES[ask].when)
        var chosen = ids.map((ask, i) => ({ ask: ask, weight: weigh(ask) * 100 - i })).sort((a, b) => b.weight - a.weight)
            .slice(0, room).map(one => one.ask)
        ids = ids.filter(ask => chosen.indexOf(ask) >= 0)
    }
    var options = ids.map(ask => {
        var there = ABZA_TALK_LINES[ask]
        return {
            title: abzaTalkAsked(at, ask), type: ABZA_TALK_TO, to: ask, quest: there.quest || 0, ask: true,
            color: there.when && there.kind == 'ask' && !seen.contains(String(ask)) ? ABZA_TALK_NEW : ABZA_TALK_COLOR
        }
    })
    foot.forEach(option => {
        option.title = abzaTalkWords(at.player, option.title, at.npc)
        options.push(option)
    })
    return { text: abzaTalkWords(at.player, line.say, at.npc), options: options }
}

// A line for somebody they know: the first whose conditions hold, or, of those that always do, the one after the last said
function abzaTalkBack(at) {
    var fits = at.person.back.filter(id => abzaTalkAll(at, ABZA_TALK_LINES[id].when))
    return ABZA_TALK_LINES[fits[0]].when ? fits[0] : fits[(fits.indexOf(abzaTalkOwn(at.player, 'back').getInt(at.key)) + 1) % fits.length]
}

// The line an NPC greets a player with, or null for a trader, or a guard for hire already talked to today, with nothing new
// to say
function abzaTalkGreeting(at) {
    var person = at.person, business = abzaTalkBusiness(at), today = abzaTalkDay(at.player.server)
    var holds = id => abzaTalkAll(at, ABZA_TALK_LINES[id].when)
    var talked = abzaTalkOwn(at.player, 'last'), rested = !talked.contains(at.key) || talked.getInt(at.key) < today
    var hire = business == 'hire' && rested
    if (hire) business = null
    if (!abzaTalkMet(at, at.key)) {
        return person.trades && abzaTalkKind(at.npc) == 'shop' ? person.trades : person.open.find(holds)
    }
    if (person.visits) {
        var data = at.player.getPersistentData(), key = `abza_visit_${person.open[0]}`
        var made = person.visits.filter(id => at.who.hasReadDialog(id)).length
        if (data.contains(key) && data.getInt(key) == today) return made ? person.visits[made - 1] : person.open[0]
        if (made < person.visits.length) return person.visits[made]
    }
    var news = (person.news || []).filter(id => !at.who.hasReadDialog(id) && holds(id))
    var recent = news.find(id => abzaTalkIsRecent(ABZA_TALK_LINES[id].when))
    if (recent) return recent
    var event = business ? null : abzaTalkFresh(at, false, true)
    if (event) return event
    if (news.length) return news[0]
    var after = Object.keys(ABZA_TALK_JOBS).map(name => ABZA_TALK_JOBS[name]).find(job => job.by.indexOf(at.key) >= 0 &&
        at.who.hasFinishedQuest(job.id) && !at.who.hasActiveQuest(job.id) && !at.who.hasReadDialog(job.id + 3))
    if (after) return after.id + 3
    var undone = rested ? abzaTalkUndone(at) : null
    if (undone) return undone.quest + 2
    var job = abzaTalkOffer(at), hooked = abzaTalkOwn(at.player, 'hooked')
    if (job && !(hooked.contains(job) && hooked.getInt(job) == today)) return ABZA_TALK_JOBS[job].id + 6
    if (person.waits && holds(person.waits)) return person.waits
    if (!business) {
        // A guard for hire has this one talk a day: a line for the moment goes first, else their own and a day's piece take turns
        var own = abzaTalkBack(at)
        if (hire && (ABZA_TALK_LINES[own].when || abzaTalkOwn(at.player, 'talks').getInt(at.key) % 2)) return own
        return (rested && !person.visits && abzaTalkFresh(at, false, false)) || own
    }
    var seen = abzaTalkOwn(at.player, 'seen')
    var opened = !person.waits && (person.b || []).some(id => ABZA_TALK_LINES[id].when && !seen.contains(String(id)) && abzaTalkIsOpen(at, id))
    return opened ? abzaTalkBack(at) : null
}

// Whether a greeting is all a person has for a player: one for somebody they know, or one read before, that leaves nothing to
// pick but the way out, and has words to be said aloud
function abzaTalkIsSpent(at, id) {
    var line = ABZA_TALK_LINES[id]
    if (line.kind != 'back' && !at.who.hasReadDialog(id)) return false
    return abzaTalkView(abzaTalkAt(at.player, at.npc, id), id).options.length == 1 && !!abzaTalkSpoken(at.player, line.say, at.npc)
}

// ---- CustomNPCs' side: dialogs only the server knows, and what a player's game is sent of them
// A dialog as CustomNPCs reads it
function abzaTalkDialogTag(id, title, text, quest, options) {
    var tag = new $AbzaTalkTag(), list = new $AbzaTalkList()
    tag.putInt('DialogId', id)
    tag.putInt('ModRev', ABZA_TALK_REV)
    tag.putString('DialogTitle', title)
    tag.putString('DialogText', text)
    tag.putInt('DialogQuest', quest)
    tag.putInt('OptionFactions1', -1)
    tag.putInt('OptionFactions2', -1)
    options.forEach((option, slot) => {
        var row = new $AbzaTalkTag(), inner = new $AbzaTalkTag()
        inner.putString('Title', option.title)
        inner.putInt('OptionType', option.type)
        inner.putInt('Dialog', option.to || -1)
        inner.putInt('DialogColor', option.color || ABZA_TALK_COLOR)
        row.putInt('OptionSlot', slot)
        row.put('Option', inner)
        list.add(row)
    })
    tag.put('Options', list)
    return tag
}

// The server's dialogs of some lines, made where they aren't there (their first use, or after /noppes dialog reload), in
// place of any file's with the same number, each with six blank options
function abzaTalkKnown(ids) {
    var controller = $AbzaTalkDialogs.instance, ours = global.abzaTalkMade
    if (!ours || ours.controller != controller) global.abzaTalkMade = ours = { controller: controller, ids: {} }
    ids = ids.filter(id => ABZA_TALK_LINES[id] && !(ours.ids[id] && controller.hasDialog(id)))
    if (!ids.length) return
    ids.forEach(id => ours.ids[id] = true)
    var blank = [], list = new $AbzaTalkList(), numbers = new $AbzaTalkList(), made = {}
    for (var slot = 0; slot < ABZA_TALK_RULES.options; slot++) blank.push({ title: '', type: ABZA_TALK_QUIT })
    ids.forEach(id => {
        list.add(abzaTalkDialogTag(id, ABZA_TALK_LINES[id].ask || '', '', ABZA_TALK_LINES[id].quest || -1, blank))
        var number = new $AbzaTalkTag()
        number.putInt('Slot', id)
        number.putInt('Integer', id)
        numbers.add(number)
    })
    var tag = new $AbzaTalkTag(), category = new $AbzaTalkCategory()
    tag.put('Dialogs', list)
    category.readNBT(tag)
    category.dialogs().forEach(dialog => made[dialog.getId()] = dialog)
    // The controller's map is by whole numbers, which a script's own aren't in it: CustomNPCs makes a map by them here
    var byNumber = $AbzaTalkNumbers.getIntegerIntegerMap(numbers)
    byNumber.replaceAll((id, same) => made[id])
    controller.dialogs.putAll(byNumber)
}

// Gives a player's game a dialog, in a category it already has
function abzaTalkSendDialog(player, tag) {
    var known = $AbzaTalkDialogs.instance.get(ABZA_DIALOG_FLAGS.reached_t1)
    $AbzaTalkPackets.send(player, new $AbzaTalkSync(known.category.id, ABZA_TALK_SYNC_DIALOG, tag))
}

if (!global.abzaTalkShown) global.abzaTalkShown = {}

// Before CustomNPCs opens one of these lines for a player: their game is given the line, and of each question's answer just
// that it is there
global.abzaTalkOpened = event => {
    var id = event.dialog.getId()
    if (!ABZA_TALK_LINES[id]) return
    var player = event.player.getMCEntity(), at = abzaTalkAt(player, event.npc, id), view = abzaTalkView(at, id)
    var asks = view.options.filter(option => option.ask)
    abzaTalkKnown(asks.map(option => option.to))
    asks.forEach(option => {
        if (option.quest) {
            abzaTalkSendQuest(player, { quest: option.quest, job: ABZA_TALK_JOBS[ABZA_TALK_JOB_OF[option.quest]], place: at.place, by: at.key })
            abzaTalkSendGoals(player, option.quest)
        }
        abzaTalkSendDialog(player, abzaTalkDialogTag(option.to, option.title, '', option.quest || -1, []))
    })
    abzaTalkSendDialog(player, abzaTalkDialogTag(id, '', view.text, -1, view.options))
    global.abzaTalkShown[player.getName().getString()] = { id: id, options: view.options }
    abzaTalkTold(at, id, view.options)
}

// The goals of a job that asks to be told things, by the names its quest shows them under
function abzaTalkSendGoals(player, quest) {
    for (var goal = quest + 7; goal < quest + 10; goal++) {
        if (!ABZA_TALK_LINES[goal]) continue
        abzaTalkKnown([goal])
        abzaTalkSendDialog(player, abzaTalkDialogTag(goal, abzaTalkWords(player, ABZA_TALK_LINES[goal].ask, null), '', -1, []))
    }
}

// What a person hands over with an answer: once a player, whoever says it and wherever, as the player's record has it; into
// the bag, or at their feet when that is full
function abzaTalkGive(player, id, things) {
    var given = abzaTalkOwn(player, 'given')
    if (given.contains(String(id))) return
    given.putInt(String(id), abzaTalkDay(player.server))
    things.forEach(thing => player.give(thing.length > 2 ? Item.of(thing[0], thing[1], thing[2]) : Item.of(thing[0], thing[1])))
}

// What a line that opens leaves in the player's record
function abzaTalkTold(at, id, options) {
    var player = at.player, line = ABZA_TALK_LINES[id], today = abzaTalkDay(player.server)
    var met = abzaTalkOwn(player, 'met'), seen = abzaTalkOwn(player, 'seen')
    if (at.key) {
        if (!met.contains(at.key)) met.putInt(at.key, today)
        abzaTalkOwn(player, 'last').putInt(at.key, today)
    }
    options.forEach(option => {
        if (option.ask && ABZA_TALK_LINES[option.to].when) seen.putBoolean(String(option.to), true)
    })
    if (line.kind == 'open' || ABZA_TALK_GREETS.indexOf(line.kind) >= 0 || (line.kind == 'piece' && !line.ask)) {
        var talks = abzaTalkOwn(player, 'talks')
        talks.putInt(at.key, talks.getInt(at.key) + 1)
    }
    if (line.gives) abzaTalkGive(player, id, line.gives)
    if (line.kind == 'back') abzaTalkOwn(player, 'back').putInt(at.key, id)
    if (line.kind == 'hook') abzaTalkOwn(player, 'hooked').putInt(line.job, today)
    if (at.person && at.person.visits && (line.kind == 'open' || line.kind == 'visit')) {
        player.getPersistentData().putInt(`abza_visit_${at.person.open[0]}`, today)
    }
    if (ABZA_TALK_PIECES[id] && ABZA_TALK_PIECES[id].fresh) {
        abzaTalkOwn(player, 'heard').putInt(String(id), abzaTalkClock(player.server) + 1)
        abzaTalkOwn(player, 'days').putInt(String(id), today)
        abzaTalkOwn(player, 'mouths').putBoolean(`${id} ${at.key}`, true)
    }
    if (line.kind == 'taken') {
        abzaTalkOwn(player, 'jobs').putString(String(line.quest), `${at.place} ${at.key}`)
        ;['refused', 'dropped', 'hooked'].forEach(name => abzaTalkOwn(player, name).remove(line.job))
        at.who.removeDialog(line.quest + 3)
        for (var goal = line.quest + 7; goal < line.quest + 10; goal++) if (ABZA_TALK_LINES[goal]) at.who.removeDialog(goal)
    } else if (line.kind == 'declined') {
        var refused = abzaTalkOwn(player, 'refused')
        var times = refused.contains(line.job) ? Number(String(refused.getString(line.job)).split(' ')[0]) : 0
        refused.putString(line.job, `${times + 1} ${today}`)
    } else if (line.kind == 'dropped') {
        abzaTalkEnd(player, ABZA_TALK_JOBS[line.job].id)
        abzaTalkOwn(player, 'dropped').putInt(line.job, today)
    }
    player.server.scheduleInTicks(1, () => {
        if (!player.isRemoved()) abzaTalkMind(player)
    })
}

// An option picked: CustomNPCs asks its own dialog's option what to do, so that is told what this player was shown there
global.abzaTalkPicked = event => {
    if (!ABZA_TALK_LINES[event.dialog.getId()]) return
    var shown = global.abzaTalkShown[event.player.getMCEntity().getName().getString()]
    var picked = shown && shown.id == event.dialog.getId() ? shown.options[event.option.getSlot()] : null
    event.option.optionType = picked ? picked.type : ABZA_TALK_QUIT
    event.option.dialogId = picked && picked.to ? picked.to : -1
    event.option.command = picked && picked.command ? picked.command : ''
}

// A greeting said aloud in place of a window, a few seconds after the last at the soonest
if (!global.abzaTalkGreeted) global.abzaTalkGreeted = {}
function abzaTalkGreet(at, id) {
    var name = at.player.getName().getString(), last = global.abzaTalkGreeted[name]
    var by = String(at.npc.getUUID()), now = at.player.server.getTickCount()
    if (last && last.by == by && Math.abs(now - last.at) < ABZA_TALK_RULES.greeting * 20) return
    global.abzaTalkGreeted[name] = { by: by, at: now }
    abzaTalkSay({ npc: at.npc, entity: at.npc.getMCEntity() }, ABZA_TALK_LINES[id].say)
    abzaTalkTold(at, id, [])
    if (!at.who.hasReadDialog(id)) at.who.addDialog(id)
}

// An NPC spoken to: a finished job first, then its greeting; without one, CustomNPCs opens its shop or its terms, a trader's
// with a line for somebody they know over it
global.abzaTalkClicked = event => {
    var npc = event.npc, player = event.player.getMCEntity(), entity = npc.getMCEntity()
    if (abzaTalkTakesIn(player, npc) || abzaTalkTakesWork(player, npc)) {
        event.setCanceled(true)
        entity.addInteract(player)
        return
    }
    var at = abzaTalkAt(player, npc, 0), kind = abzaTalkKind(npc)
    if (!at.person || !at.person.open || (kind == 'hire' && entity.role.hasOwner())) return
    var id = abzaTalkGreeting(at), over = ''
    if (!id && kind == 'shop') {
        var fresh = abzaTalkFresh(at, false, true) || abzaTalkFresh(at, false, false), said = fresh || abzaTalkBack(at)
        over = abzaTalkSpoken(player, ABZA_TALK_LINES[said].say, npc)
        if (fresh) abzaTalkTold(at, fresh, [])
        else abzaTalkOwn(player, 'back').putInt(at.key, said)
    }
    if (kind == 'shop') npc.getAdvanced().setLine(ABZA_NPC_LINE_TYPES.interact, 0, over, '')
    if (!id) return
    event.setCanceled(true)
    entity.addInteract(player)
    if (abzaTalkIsSpent(at, id)) {
        abzaTalkGreet(abzaTalkAt(player, npc, id), id)
        return
    }
    abzaTalkKnown([id])
    $AbzaTalkUtil.openDialog(player, entity, $AbzaTalkDialogs.instance.get(id))
}

// A job handed in: done in this world, and its slot free again some days later
global.abzaTalkHandedIn = event => {
    var quest = event.quest.getId(), name = ABZA_TALK_JOB_OF[quest]
    if (!name) return
    var player = event.player.getMCEntity(), server = player.server
    var hand = abzaTalkInHand(player).find(one => one.quest == quest), done = abzaTalkWorld(server, 'done')
    done.putInt(name, done.getInt(name) + 1)
    abzaTalkHappened(player, 'job_' + name)
    if (!hand) return
    abzaTalkOwn(player, 'jobs').remove(String(quest))
    var board = abzaTalkBoard(server, hand.place), left = board.open.filter(one => one.job != name)
    if (left.length == board.open.length) return
    board.open = left
    board.rest.push(abzaTalkDay(server) + abzaTalkRules(hand.place).rest)
    abzaTalkBoardSave(server, hand.place, board)
}

// CustomNPCs posts these on its own bus: each listener is registered once, its handler read fresh; a talk is looked at after
// every other script has (a trader's stock, the orders)
if (!global.abzaTalkListening) {
    global.abzaTalkListening = true
    ;[['lowest', $AbzaTalkInteract, 'abzaTalkClicked'], ['normal', $AbzaTalkOpen, 'abzaTalkOpened'],
        ['normal', $AbzaTalkOption, 'abzaTalkPicked'], ['normal', $AbzaTalkTurnedIn, 'abzaTalkHandedIn']].forEach(row => {
        $AbzaTalkApi.Instance().events().addListener(row[0], false, row[1], event => {
            try {
                if (global[row[2]]) global[row[2]](event)
            } catch (error) {
                console.error(`npc_talk.js: ${row[2]} failed: ${error}`)
            }
        })
    })
}

// ---- said aloud. A place's state while a player is near: { next, queue: [{ at, one, text }] }; the world's record has the
// day each line was last said at a place
if (!global.abzaTalkVoices) global.abzaTalkVoices = {}

// A text as it is said aloud: its stage directions left out
const abzaTalkSpoken = (player, text, npc) => abzaTalkWords(player, text, npc).replace(/\([^)]*\) ?/g, '')

function abzaTalkSay(one, text) {
    var reach = ABZA_TALK_RULES.hearing + 4
    one.entity.getLevel().getPlayers().forEach(player => {
        if (player.distanceToEntitySqr(one.entity) <= reach * reach) one.npc.sayTo(abzaTalkNpc(player), abzaTalkSpoken(player, text, one.npc))
    })
}

// What could be said now near a player: [{ weight, rest, lines: [{ one, text }] }]. A place's lines weigh by their conditions;
// the people's own come after them, then the pool their building gave them
function abzaTalkSayable(place, player, speakers) {
    var at = { player: player, who: abzaTalkNpc(player), npc: null, key: '', person: null, place: place, reading: 0 }
    var out = [], reach = ABZA_TALK_RULES.pair * ABZA_TALK_RULES.pair
    ;(ABZA_TALK_ALOUD[place.split('@')[0]] || []).forEach(entry => {
        var tempers = entry.temper ? abzaTalkTempers(entry.temper) : null, cast = []
        var fits = entry.lines.every(row => {
            // Whoever has spoken and is named again speaks again; one of several, only after somebody else
            var again = row[0] ? cast.find((one, i) => row[0].indexOf(one.key) >= 0 && (row[0].length == 1 || i < cast.length - 1)) : null
            if (again) {
                cast.push(again)
                return true
            }
            var able = speakers.filter(one => !cast.some(other => other.entity == one.entity) && (!row[0] || row[0].indexOf(one.key) >= 0) &&
                (!tempers || (!!ABZA_NPC_PEOPLE[one.key] && tempers.indexOf(ABZA_NPC_PEOPLE[one.key].temper) >= 0)) &&
                (!cast.length || cast[0].entity.distanceToEntitySqr(one.entity) <= reach))
            if (able.length) cast.push(abzaTalkPick(able))
            return able.length > 0
        })
        if (!fits) return
        at.key = cast[0].key
        at.npc = cast[0].npc
        if (!abzaTalkAll(at, entry.when)) return
        out.push({ weight: 2 + abzaTalkWeight(entry.when), rest: ABZA_TALK_RULES.rest, lines: entry.lines.map((row, i) => ({ one: cast[i], text: row[1] })) })
    })
    speakers.forEach(one => {
        var person = ABZA_NPC_PEOPLE[one.key], data = one.npc.getStoreddata()
        var pool = data.has('abza_lines') ? ABZA_NPC_LINES[String(data.get('abza_lines'))] : null
        if (person && person.says) person.says.forEach(text => out.push({ weight: 1.5, rest: ABZA_TALK_RULES.own, lines: [{ one: one, text: text }] }))
        if (pool && pool.world) pool.world.forEach(text => out.push({ weight: 1, rest: ABZA_TALK_RULES.rest, lines: [{ one: one, text: text }] }))
    })
    return out
}

// The days lines were last said, by place and line, without those that have rested
function abzaTalkSaid(server) {
    var said = abzaTalkWorld(server, 'said'), today = abzaTalkDay(server), most = Math.max(ABZA_TALK_RULES.rest, ABZA_TALK_RULES.own)
    abzaTalkKeys(said).forEach(line => {
        if (Math.abs(today - said.getInt(line)) >= most) said.remove(line)
    })
    return said
}

function abzaTalkVoice(place, player, clock) {
    var voice = global.abzaTalkVoices[place] || (global.abzaTalkVoices[place] = { next: clock + 4, queue: [] })
    if (voice.queue.length) {
        if (clock < voice.queue[0].at) return
        var row = voice.queue.shift()
        if (!row.one.entity.isRemoved() && row.one.entity.isAlive()) abzaTalkSay(row.one, row.text)
        return
    }
    if (clock < voice.next) return
    var aloud = ABZA_TALK_RULES.aloud, reach = ABZA_TALK_RULES.hearing * ABZA_TALK_RULES.hearing
    voice.next = clock + aloud[0] + Math.floor(Math.random() * (aloud[1] - aloud[0]))
    var speakers = abzaTalkPeople(place).filter(one => player.distanceToEntitySqr(one.entity) <= reach)
    if (!speakers.length) return
    var said = abzaTalkSaid(player.server), today = abzaTalkDay(player.server), named = one => `${place} ${one.lines[0].text}`
    var able = abzaTalkSayable(place, player, speakers).filter(one =>
        !said.contains(named(one)) || Math.abs(today - said.getInt(named(one))) >= one.rest)
    if (!able.length) return
    var most = able.reduce((top, one) => Math.max(top, one.weight), 0)
    var chosen = abzaTalkPick(able.filter(one => one.weight == most))
    said.putInt(named(chosen), today)
    chosen.lines.slice(1).forEach((line, i) => voice.queue.push({ at: clock + (i + 1) * ABZA_TALK_RULES.reply, one: line.one, text: line.text }))
    abzaTalkSay(chosen.lines[0].one, chosen.lines[0].text)
}

// ---- every second: the voices of the places players stand in, their jobs, where they have been and what befell them
ServerEvents.tick(event => {
    var server = event.server, tick = server.getTickCount()
    if (tick % 20 != 7) return
    var clock = Math.floor(tick / 20), near = {}, reach = ABZA_TALK_RULES.near * ABZA_TALK_RULES.near
    server.getPlayerList().getPlayers().forEach(player => {
        if (player.isSpectator() || !player.isAlive()) return
        abzaTalkMind(player)
        Object.keys(global.abzaTalkHere).forEach(place => {
            if (near[place]) return
            var one = abzaTalkPeople(place)[0]
            if (one && String(one.entity.getLevel().getDimension()) == String(player.level.getDimension()) &&
                player.distanceToEntitySqr(one.entity) <= reach) near[place] = player
        })
        if (clock % 5 != 0) return
        var there = typeof abzaPlaceAt == 'function' ? abzaPlaceAt(player.level, player.blockPosition()) : null
        if (there) abzaTalkOwn(player, 'been').putBoolean(there.id, true)
        var times = abzaTalkOwn(player, 'times')
        for (var t = 1; t <= 8; t++) {
            if (times.contains('final_t' + t) || !player.stages.has('abza_final_t' + t)) continue
            abzaTalkHappened(player, 'final_t' + t)
            abzaTalkHappened(player, 'boss')
        }
    })
    Object.keys(near).forEach(place => {
        if (abzaTalkPeople(place).some(one => one.entity.isAttacking())) abzaTalkWorld(server, 'attacked').putInt(place, abzaTalkDay(server))
        if (ABZA_TALK_ALOUD[place.split('@')[0]]) abzaTalkVoice(place, near[place], clock)
    })
})

EntityEvents.death('minecraft:player', event => abzaTalkHappened(event.entity, 'death'))

// A horde night ended alive, as the questbook's stages are told of it
const abzaTalkQuestStage = typeof global.abzaQuestStage == 'function' ? global.abzaQuestStage : null
global.abzaQuestStage = (player, step) => {
    if (abzaTalkQuestStage) abzaTalkQuestStage(player, step)
    if (step == 'horde') abzaTalkHappened(player, 'horde')
}

// A player back: their jobs' quests with the takers' names again
PlayerEvents.loggedIn(event => {
    var player = event.player
    delete global.abzaTalkShown[player.getName().getString()]
    player.server.scheduleInTicks(40, () => {
        if (player.isRemoved()) return
        var hands = abzaTalkInHand(player)
        hands.forEach(hand => {
            abzaTalkSendQuest(player, hand)
            abzaTalkSendGoals(player, hand.quest)
        })
        if (hands.length) $AbzaTalkPlayerData.get(player).updateClient = true
    })
})

// ---- /abza talk
// The person of a place a player looks at, nearest to the middle of their view
function abzaTalkLookedAt(player) {
    var best = null, look = player.getLookAngle()
    Object.keys(global.abzaTalkHere).forEach(place => abzaTalkPeople(place).forEach(one => {
        var dx = one.entity.getX() - player.getX(), dy = one.entity.getY() - player.getY(), dz = one.entity.getZ() - player.getZ()
        var far = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (far > 12 || String(one.entity.getLevel().getDimension()) != String(player.level.getDimension())) return
        var turn = (dx * look.x() + dy * look.y() + dz * look.z()) / Math.max(far, 0.1)
        if (!best || turn > best.turn) best = { turn: turn, one: one, place: place }
    }))
    return best
}

function abzaTalkCommand(player, what, name) {
    var tell = text => player.tell(Text.of(text).gray())
    if (what == 'forget') {
        abzaTalkInHand(player).forEach(hand => abzaTalkEnd(player, hand.quest))
        Object.keys(ABZA_TALK_LINES).forEach(id => abzaTalkNpc(player).removeDialog(Number(id)))
        player.getPersistentData().remove('abza_talk')
        tell('Nobody of these places knows you.')
        return 1
    }
    var found = abzaTalkLookedAt(player)
    if (!found) {
        tell('Nobody of a place stands near.')
        return 0
    }
    var place = found.place, board = abzaTalkBoard(player.server, place)
    if (what == 'who') {
        var data = found.one.npc.getStoreddata()
        tell(`${found.one.npc.getName()}: ${found.one.key || 'nobody written'}, at ${place}, pieces ${data.has('abza_pieces') ? data.get('abza_pieces') : 'none yet'}`)
    } else if (what == 'jobs') {
        tell(`${place}: ${board.open.map(one => `${one.job} (${one.by})`).join(', ') || 'no job open'}; ${board.rest.length} slots resting`)
    } else {
        var by = ABZA_TALK_JOBS[name] ? abzaTalkGivers(place, name) : []
        if (!by.length) {
            tell(ABZA_TALK_JOBS[name] ? `Nobody at ${place} can give ${name}.` : `No job ${name}.`)
            return 0
        }
        board.open = board.open.filter(one => one.job != name && one.by != by[0]).concat([{ job: name, by: by[0] }])
        abzaTalkBoardSave(player.server, place, board)
        ;['refused', 'dropped'].forEach(kept => abzaTalkOwn(player, kept).remove(name))
        tell(`${name} is open, from ${by[0]}.`)
    }
    return 1
}

ServerEvents.commandRegistry(event => {
    var Commands = event.commands, Arguments = event.arguments
    var talk = Commands.literal('talk').then(Commands.literal('job').then(Commands.argument('name', Arguments.WORD.create(event))
        .executes(ctx => abzaTalkCommand(ctx.source.getPlayerOrException(), 'job', String(Arguments.WORD.getResult(ctx, 'name'))))))
    ;['who', 'jobs', 'forget'].forEach(what =>
        talk.then(Commands.literal(what).executes(ctx => abzaTalkCommand(ctx.source.getPlayerOrException(), what, ''))))
    event.register(Commands.literal('abza').requires(source => source.hasPermission(2)).then(talk))
})
