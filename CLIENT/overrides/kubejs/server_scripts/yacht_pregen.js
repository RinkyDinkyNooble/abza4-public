// Prospero's surroundings generated once per world, in the background
// - centred on the yacht (prospero.js's abza_prospero), or on spawn if it found no open ocean
// - a few chunks at a time, nearest first, each held by a ticket until it is whole, then let go to unload and save
// - it only moves while the server ticks, so a paused singleplayer world pauses it too
// - progress is saved in the world's data: a restarted world carries on where it stopped

// radius: blocks from the centre each way; inFlight: chunks generating at once
const ABZA_YACHT_PREGEN = { radius: 1024, inFlight: 4 }

const $AbzaPregenTicketType = Java.loadClass('net.minecraft.server.level.TicketType')
const $AbzaPregenChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
const $AbzaPregenComparator = Java.loadClass('java.util.Comparator')

if (!global.ABZA_PREGEN) {
    global.ABZA_PREGEN = {
        ticket: $AbzaPregenTicketType.create('abza_yacht_pregen', $AbzaPregenComparator.comparingLong(p => p.toLong())),
        flight: [],
        offsets: null,
        done: false
    }
}

// Chunk offsets in rings round the centre, the centre first
function abzaPregenOffsets(r) {
    var out = [[0, 0]]
    for (var ring = 1; ring <= r; ring++) {
        for (var i = -ring; i < ring; i++) {
            out.push([i, -ring])
            out.push([ring, i])
            out.push([-i, ring])
            out.push([-ring, -i])
        }
    }
    return out
}

// A new world, or the same one loaded again: start from its saved progress
ServerEvents.loaded(event => {
    var p = global.ABZA_PREGEN
    p.flight = []
    p.offsets = null
    p.level = null
    p.done = false
})

ServerEvents.tick(event => {
    var p = global.ABZA_PREGEN
    if (p.done) return
    var server = event.server
    var data = server.persistentData
    if (!p.offsets) {
        if (data.getBoolean('abza_pregen_done')) {
            p.done = true
            return
        }
        if (!data.contains('abza_prospero')) return
        var hub = data.getCompound('abza_prospero')
        var level = server.getOverworld()
        var spawn = level.getSharedSpawnPos()
        p.cx = (hub.contains('x') ? hub.getInt('x') : spawn.getX()) >> 4
        p.cz = (hub.contains('z') ? hub.getInt('z') : spawn.getZ()) >> 4
        p.offsets = abzaPregenOffsets(Math.ceil(ABZA_YACHT_PREGEN.radius / 16))
        p.next = data.contains('abza_pregen') ? data.getInt('abza_pregen') : 0
        p.step = Math.ceil(p.offsets.length / 10)
        p.level = level
        if (p.next == 0) console.info(`yacht_pregen.js: ${p.offsets.length} chunks round ${p.cx * 16}, ${p.cz * 16} to generate`)
    }
    var cache = p.level.getChunkSource()

    // Whole chunks let go
    var still = []
    p.flight.forEach(f => {
        if (cache.getChunkNow(f.x, f.z) == null) {
            still.push(f)
        } else {
            cache.removeRegionTicket(p.ticket, f.pos, 0, f.pos)
        }
    })
    p.flight = still

    // The next ones asked for
    while (p.flight.length < ABZA_YACHT_PREGEN.inFlight && p.next < p.offsets.length) {
        var o = p.offsets[p.next]
        var pos = new $AbzaPregenChunkPos(p.cx + o[0], p.cz + o[1])
        cache.addRegionTicket(p.ticket, pos, 0, pos)
        p.flight.push({ i: p.next, x: p.cx + o[0], z: p.cz + o[1], pos: pos })
        p.next++
        if (p.next % p.step == 0) console.info(`yacht_pregen.js: ${Math.round(100 * p.next / p.offsets.length)}% asked for`)
    }

    // Progress saved every second: the first chunk not yet whole
    if (server.getTickCount() % 20 == 0) {
        var first = p.flight.length ? Math.min.apply(null, p.flight.map(f => f.i)) : p.next
        data.putInt('abza_pregen', first)
    }
    if (p.next >= p.offsets.length && p.flight.length == 0) {
        data.putInt('abza_pregen', p.offsets.length)
        data.putBoolean('abza_pregen_done', true)
        p.done = true
        p.level = null
        console.info(`yacht_pregen.js: ${p.offsets.length} chunks round Prospero generated`)
    }
})
