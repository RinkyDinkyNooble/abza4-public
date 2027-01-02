// The map of all generated land: every chunk is drawn on every player's map once it is generated and saved, in every
// dimension, with or without anybody near
// - startup_scripts/generated_map.js passes on the new chunks; they are gathered by region, 32 by 32 chunks
// - on a server, and in a world opened to LAN, Unified Xaero Worldmap draws them into the map its players share, by its
//   own command (/uxwm render around): one region at a time, the square round the region's new chunks
// - in single player the regions are listed for the player's own map (client_scripts/generated_map.js)
// - what waits is kept in the world's data (abza_map_shared, abza_map_own), and a restarted world carries on with it

// Seconds:
// - quiet: a region is drawn once no new chunk was saved in it for this long
// - latest: or this long after its first one, and again later for what is still to come
// - again: until the next drawing after one that was refused or cancelled, and a region's next try after a failed one
// - lost: a drawing that hasn't answered by then has failed
// Counts:
// - tries: failed drawings of one region before it is given up
// - perTick: new chunks sorted into their regions a tick
// - regions: the most regions that wait at once
const ABZA_MAP = { quiet: 60, latest: 300, again: 60, lost: 900, tries: 5, perTick: 40, regions: 10000 }

const $AbzaMapCompound = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaMapSource = Java.loadClass('net.minecraft.server.rcon.RconConsoleSource')

// regions: those that wait for Unified, by 'dimension x z' of the region
// - box: the west, north, east and south chunk of what is to be drawn, 0 to 31 within the region
// - chunks: how many new ones; first, last: when the first and the last of them was saved
// - tries: failed drawings; after: the time of the next try
// job: the drawing that runs, or false; after: no drawing starts before this time; ready: whether the command is there
if (!global.ABZA_MAP_WAITING) global.ABZA_MAP_WAITING = { regions: {}, job: false, after: 0 }

// A list of regions in the world's data
function abzaMapSaved(server, name) {
    var data = server.persistentData
    if (!data.contains(name)) data.put(name, new $AbzaMapCompound())
    return data.getCompound(name)
}

// Whether Unified shares a map in this world, and has its command
function abzaMapShared(server) {
    var map = global.ABZA_MAP_WAITING
    if (!server.isPublished()) return false
    if (map.ready === undefined) {
        map.ready = !!server.getCommands().getDispatcher().getRoot().getChild('uxwm')
        if (!map.ready) console.info('generated_map.js: no /uxwm command here, so only land that players have seen is on the map')
    }
    return map.ready
}

// A new chunk, as 'dimension x z', into its region
function abzaMapNote(server, chunk, shared) {
    var part = chunk.split(' '), x = Number(part[1]), z = Number(part[2])
    var key = `${part[0]} ${x >> 5} ${z >> 5}`
    if (!server.isDedicated() && global.abzaMapRegions.size() < ABZA_MAP.regions) {
        global.abzaMapRegions.put(key, Date.now())
        abzaMapSaved(server, 'abza_map_own').putBoolean(key, true)
    }
    if (!shared) return
    var regions = global.ABZA_MAP_WAITING.regions, region = regions[key], now = Date.now() / 1000
    x &= 31
    z &= 31
    if (!region) {
        if (Object.keys(regions).length >= ABZA_MAP.regions) return
        region = regions[key] = { box: [x, z, x, z], chunks: 0, first: now, tries: 0, after: 0 }
    }
    var box = region.box
    region.box = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)]
    region.chunks++
    region.last = now
    abzaMapSaved(server, 'abza_map_shared').putInt(key, region.box[0] | region.box[1] << 5 | region.box[2] << 10 | region.box[3] << 15)
}

function abzaMapForget(server, key) {
    delete global.ABZA_MAP_WAITING.regions[key]
    abzaMapSaved(server, 'abza_map_shared').remove(key)
}

// Asks Unified for the first region on the list that is due. Its answers, the last one when the drawing has ended, stay
// with the source the command is given and are read from there; no player is told.
function abzaMapAsk(server) {
    var map = global.ABZA_MAP_WAITING, now = Date.now() / 1000
    if (map.after > now) return
    var due = Object.keys(map.regions).find(key => {
        var region = map.regions[key]
        return region.after <= now && (now - region.last >= ABZA_MAP.quiet || now - region.first >= ABZA_MAP.latest)
    })
    if (!due) return
    var part = due.split(' '), region = map.regions[due], box = region.box
    var side = Math.max(box[2] - box[0], box[3] - box[1]) + 1
    var middle = (at, first) => (Number(at) * 32 + Math.min(first, 32 - side)) * 16 + side * 8
    var source = new $AbzaMapSource(server)
    map.job = { key: due, source: source, at: now, chunks: now - region.last < ABZA_MAP.quiet ? 0 : region.chunks }
    server.getCommands().performPrefixedCommand(source.createCommandSourceStack(),
        `uxwm render around ${side * 8 - 1} ${middle(part[1], box[0])} ${middle(part[2], box[1])} ${part[0]}`)
}

// Reads what Unified has answered so far. A region leaves the list only when all its chunks were drawn or were already on
// the map, and none was saved in it since.
function abzaMapAnswer(server) {
    var map = global.ABZA_MAP_WAITING, job = map.job, now = Date.now() / 1000
    var said = String(job.source.getCommandResponse()).trim(), region = map.regions[job.key]
    var end = /Render finished: (\d+) regions, (\d+) chunks drawn.*real-tile=(\d+)/.exec(said)
    if (!end && said.indexOf('Render started') >= 0 && said.indexOf('Render failed') < 0 && now - job.at < ABZA_MAP.lost) return
    map.job = false
    if (!region) return
    if (end && Number(end[1]) > 0 && Number(end[2]) + Number(end[3]) >= job.chunks) {
        region.tries = 0
        if (job.at - region.last >= ABZA_MAP.quiet) abzaMapForget(server, job.key)
        else region.first = now
        return
    }
    // Refused, or cancelled before its region was drawn
    if ((end && Number(end[1]) == 0) || /Another task is running|queue is full|not running/.test(said)) {
        map.after = now + ABZA_MAP.again
        return
    }
    region.after = now + ABZA_MAP.again
    if (++region.tries < ABZA_MAP.tries) return
    abzaMapForget(server, job.key)
    console.warn(`generated_map.js: region ${job.key} was not drawn after ${ABZA_MAP.tries} tries: ${said.replace(/\n/g, ' ')}`)
}

function abzaMapTick(server) {
    var saved = global.abzaSavedChunks, map = global.ABZA_MAP_WAITING, ticks = server.getTickCount()
    if (!saved.isEmpty()) {
        var shared = abzaMapShared(server)
        for (var i = 0; i < ABZA_MAP.perTick && !saved.isEmpty(); i++) abzaMapNote(server, String(saved.poll()), shared)
    }
    if (ticks % 20 != 0) return
    if (map.job) abzaMapAnswer(server)
    if (!map.job && abzaMapShared(server)) abzaMapAsk(server)
    // Regions the player's own map has taken since
    if (server.isDedicated() || ticks % 200 != 0) return
    var own = abzaMapSaved(server, 'abza_map_own'), keys = own.getAllKeys().toArray()
    for (var k = 0; k < keys.length; k++) if (!global.abzaMapRegions.containsKey(keys[k])) own.remove(keys[k])
}

// What waited when the world was last saved: on a server for Unified, else for the player's own map. A world opened to
// LAN starts with an empty shared list: Unified itself draws what changed since the last time it was open.
function abzaMapStart(server) {
    var map = global.ABZA_MAP_WAITING = { regions: {}, job: false, after: 0 }
    if (!server.isDedicated()) server.persistentData.remove('abza_map_shared')
    var saved = abzaMapSaved(server, server.isDedicated() ? 'abza_map_shared' : 'abza_map_own')
    var keys = saved.getAllKeys().toArray()
    for (var i = 0; i < keys.length; i++) {
        var key = String(keys[i]), box = saved.getInt(key)
        if (!server.isDedicated()) global.abzaMapRegions.put(key, 0)
        else map.regions[key] = {
            box: [box & 31, box >> 5 & 31, box >> 10 & 31, box >> 15 & 31], chunks: 0, first: 0, last: 0, tries: 0, after: 0
        }
    }
}

// All that was noted, the chunks not saved yet too: the world saves them right after this
function abzaMapStop(server) {
    var shared = abzaMapShared(server), saved = global.abzaSavedChunks
    while (!saved.isEmpty()) abzaMapNote(server, String(saved.poll()), shared)
    global.abzaNewChunks.keySet().forEach(chunk => abzaMapNote(server, String(chunk), shared))
    global.abzaNewChunks.clear()
}

ServerEvents.tick(event => abzaMapTick(event.server))
ServerEvents.loaded(event => abzaMapStart(event.server))
ServerEvents.unloaded(event => abzaMapStop(event.server))
