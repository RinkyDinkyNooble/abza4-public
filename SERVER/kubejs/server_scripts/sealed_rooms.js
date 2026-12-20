// Air and warmth in the sealed rooms of buildings on airless worlds
// - /sealRoom [garden] (operators) runs from a command block in an empty cell of a room: the block goes, and the room is
//   kept in the world's data by that cell
// - while a player is near, every cell the room's walls close in has air and is warm (Ad Astra's own search from that
//   cell, through open doors and vents, never through a shut door); when nobody is, the cells are given back
// - a room that isn't closed has no air: it is tried again while a player is near, so a hole that is mended fills again
// - garden: a room with plants or water, filled from further off, before anything in it freezes or dies
// /sealedRooms: how many rooms the world keeps, how many are filled and with how many cells (operators)
const $AbzaAirSearch = Java.loadClass('earth.terrarium.adastra.common.utils.floodfill.FloodFill3D')
const $AbzaAirOxygen = Java.loadClass('earth.terrarium.adastra.api.systems.OxygenApi')
const $AbzaAirWarmth = Java.loadClass('earth.terrarium.adastra.api.systems.TemperatureApi')
const $AbzaAirSet = Java.loadClass('java.util.HashSet')

const ABZA_AIR = {
    near: 56,           // blocks from a player within which a room is filled
    garden: 144,        // the same for a garden
    leave: 24,          // blocks further than that before it is given back
    most: 24000,        // cells a room has at most; a search that finds more has found a way out
    warmth: 22,         // degrees Celsius in a filled room
    every: 10,          // ticks between two looks at the rooms
    fills: 2,           // rooms filled in one look at most, the nearest first
    wait: 40,           // ticks from the command to the first search, so the building's other commands have run
    retry: 200,         // ticks before a room with a way out is tried again
    bucket: 64          // blocks of the squares the rooms are sorted into
}

// The rooms by dimension: { id: { 'x,z of a square': [{ x, y, z, garden, from, cells }] } }, read from the world's data once
function abzaAirRooms(server) {
    if (global.ABZA_AIR_ROOMS) return global.ABZA_AIR_ROOMS
    var rooms = {}
    var data = server.persistentData.getCompound('abza_sealed_rooms')
    data.getAllKeys().forEach(dimension => {
        var saved = data.getCompound(dimension)
        saved.getAllKeys().forEach(key => {
            var at = String(key).split(' ').map(Number)
            abzaAirKeep(rooms, String(dimension), { x: at[0], y: at[1], z: at[2], garden: saved.getByte(key) == 2, from: 0, cells: null })
        })
    })
    global.ABZA_AIR_ROOMS = rooms
    return rooms
}

function abzaAirSquare(x, z) {
    return Math.floor(x / ABZA_AIR.bucket) + ',' + Math.floor(z / ABZA_AIR.bucket)
}

function abzaAirKeep(rooms, dimension, room) {
    var squares = rooms[dimension] || (rooms[dimension] = {})
    var key = abzaAirSquare(room.x, room.z)
    var list = squares[key] || (squares[key] = [])
    for (var i = 0; i < list.length; i++) {
        if (list[i].x == room.x && list[i].y == room.y && list[i].z == room.z) return list[i]
    }
    list.push(room)
    return room
}

function abzaSealRoom(source, garden) {
    var level = source.level
    var server = source.server
    var pos = BlockPos.containing(source.position)
    var dimension = String(level.dimension)
    level.removeBlock(pos, false)
    var room = abzaAirKeep(abzaAirRooms(server), dimension, { x: pos.getX(), y: pos.getY(), z: pos.getZ(), garden: garden, from: 0, cells: null })
    room.from = server.getTickCount() + ABZA_AIR.wait
    var data = server.persistentData.getCompound('abza_sealed_rooms')
    var saved = data.getCompound(dimension)
    saved.putByte(room.x + ' ' + room.y + ' ' + room.z, garden ? 2 : 1)
    data.put(dimension, saved)
    server.persistentData.put('abza_sealed_rooms', data)
    return 1
}

// Gives the cells a room closes in air and warmth; false where it has a way out
function abzaAirFill(level, room) {
    var cells = $AbzaAirSearch.run(level, new BlockPos(room.x, room.y, room.z), ABZA_AIR.most, $AbzaAirSearch.TEST_FULL_SEAL, true)
    if (cells.size() >= ABZA_AIR.most) return false
    $AbzaAirOxygen.API['setOxygen(net.minecraft.world.level.Level,java.util.Collection,boolean)'](level, cells, true)
    $AbzaAirWarmth.API['setTemperature(net.minecraft.world.level.Level,java.util.Collection,short)'](level, cells, ABZA_AIR.warmth)
    room.cells = cells
    return true
}

// Takes back a room's air and warmth, but for the cells another filled room holds too (an open door joins two)
function abzaAirGiveBack(level, room) {
    var cells = new $AbzaAirSet(room.cells)
    global.ABZA_AIR_FILLED.forEach(entry => {
        if (entry[1] != room && entry[1].cells && entry[0] == String(level.dimension)) cells.removeAll(entry[1].cells)
    })
    $AbzaAirOxygen.API['removeOxygen(net.minecraft.world.level.Level,java.util.Collection)'](level, cells)
    $AbzaAirWarmth.API['removeTemperature(net.minecraft.world.level.Level,java.util.Collection)'](level, cells)
    room.cells = null
}

// Where the players of a level stand: [[x, y, z], ...]
function abzaAirPlayers(level) {
    var out = []
    level.players.forEach(player => out.push([player.x, player.y, player.z]))
    return out
}

function abzaAirDistance(room, players) {
    var least = Infinity
    players.forEach(at => {
        var dx = at[0] - room.x, dy = at[1] - room.y, dz = at[2] - room.z
        least = Math.min(least, Math.sqrt(dx * dx + dy * dy + dz * dz))
    })
    return least
}

function abzaAirLook(level, squares, now) {
    var players = abzaAirPlayers(level)
    var seen = {}
    var open = []
    var reach = Math.ceil(ABZA_AIR.garden / ABZA_AIR.bucket)
    players.forEach(at => {
        var sx = Math.floor(at[0] / ABZA_AIR.bucket), sz = Math.floor(at[2] / ABZA_AIR.bucket)
        for (var dx = -reach; dx <= reach; dx++) {
            for (var dz = -reach; dz <= reach; dz++) {
                var key = (sx + dx) + ',' + (sz + dz)
                if (seen[key] || !squares[key]) continue
                seen[key] = true
                squares[key].forEach(room => {
                    if (room.cells || room.from > now) return
                    var far = abzaAirDistance(room, players)
                    if (far <= (room.garden ? ABZA_AIR.garden : ABZA_AIR.near)) open.push([far, room])
                })
            }
        }
    })
    open.sort((a, b) => a[0] - b[0])
    var fills = 0
    for (var i = 0; i < open.length && fills < ABZA_AIR.fills; i++) {
        var room = open[i][1]
        if (!level.hasChunksAt(room.x - 32, room.z - 32, room.x + 32, room.z + 32)) continue
        fills++
        if (abzaAirFill(level, room)) {
            global.ABZA_AIR_FILLED.push([String(level.dimension), room])
        } else {
            if (!room.told) console.warn('sealed_rooms.js: a way out of the room at ' + room.x + ' ' + room.y + ' ' + room.z)
            room.told = true
            room.from = now + ABZA_AIR.retry
        }
    }
    global.ABZA_AIR_FILLED = global.ABZA_AIR_FILLED.filter(entry => {
        if (entry[0] != String(level.dimension)) return true
        var room = entry[1]
        if (abzaAirDistance(room, players) <= (room.garden ? ABZA_AIR.garden : ABZA_AIR.near) + ABZA_AIR.leave) return true
        abzaAirGiveBack(level, room)
        return false
    })
}

if (!global.ABZA_AIR_FILLED) global.ABZA_AIR_FILLED = []
ServerEvents.loaded(event => {
    global.ABZA_AIR_ROOMS = false
    global.ABZA_AIR_FILLED = []
})

ServerEvents.tick(event => {
    var server = event.server
    var now = server.getTickCount()
    if (now % ABZA_AIR.every != 0) return
    var rooms = abzaAirRooms(server)
    Object.keys(rooms).forEach(dimension => {
        var level = server.getLevel(dimension)
        if (level) abzaAirLook(level, rooms[dimension], now)
    })
})

// The cells go back before the world is saved for the last time
ServerEvents.unloaded(event => {
    global.ABZA_AIR_FILLED.forEach(entry => {
        var level = event.server.getLevel(entry[0])
        if (level && entry[1].cells) abzaAirGiveBack(level, entry[1])
    })
    global.ABZA_AIR_FILLED = []
    global.ABZA_AIR_ROOMS = false
})

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var operator = source => source.hasPermission(2)
    event.register(Commands.literal('sealRoom').requires(operator)
        .executes(ctx => abzaSealRoom(ctx.source, false))
        .then(Commands.literal('garden').executes(ctx => abzaSealRoom(ctx.source, true))))
    event.register(Commands.literal('sealedRooms').requires(operator).executes(ctx => {
        var rooms = abzaAirRooms(ctx.source.server)
        var kept = 0, cells = 0
        Object.keys(rooms).forEach(d => Object.keys(rooms[d]).forEach(key => { kept += rooms[d][key].length }))
        global.ABZA_AIR_FILLED.forEach(entry => { cells += entry[1].cells ? entry[1].cells.size() : 0 })
        ctx.source.sendSystemMessage(Text.of('Sealed rooms: ' + kept + ', filled now: ' + global.ABZA_AIR_FILLED.length +
            ' (' + cells + ' cells)'))
        return 1
    }))
})
