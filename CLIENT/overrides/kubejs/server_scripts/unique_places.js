// Places that stand once in a world: Lena's camp, Everwell's dig site, the Corps' airfield, the Moon's station, Cinder's
// joint camp and observatory, Eden's joint camp and colossus, Umbra's joint camp and slip, Interloper's joint camp, laboratory
// and base
// - searched for when a player first stands in their region, each in its own dimension: the nearest fitting ground no
//   chunk of which was ever generated, gentle enough and clear of cities, highways and the buildings outside them; a few
//   milliseconds a tick
// - passed over if its ground, once generated, is cut by a ravine or can't be walked to its gate, or if a spring's lava
//   runs onto it or beside it; a lava lake there is filled, and a meteor or an ice spike there taken away
// - placed from their structures (abza:<id>) once their chunks are loaded, each yard at its ground's middle height and
//   the ground round it sloped to meet it, the trees that stood there removed whole; their command blocks spawn their
//   people. One that stands on feet leaves the land between them as it lies, and is laid a chunk a tick
// - a place's call, its note with where it lies, given once to each player who stands in its region
// - a place's sliding doors open to a player who comes near and shut behind them; nothing else opens them
// - what its world's flesh turns or lays on the lot of a place that is mended stands again as it was drawn, within seconds
// /abza place <player> <id>: gives the player the note that tells where a place is (a dialog's command, with @dp)
// /uniquePlaces: where each of them is (operators)
// /uniquePlaces <id>: takes whoever runs it to the place, before its gate (operators)
const $AbzaPlaceSettings = Java.loadClass('net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings')
const $AbzaPlaceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
const $AbzaPlaceBlockPos = Java.loadClass('net.minecraft.core.BlockPos')
const $AbzaPlaceHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const $AbzaPlaceCompound = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaPlaceChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
const $AbzaPlaceTicket = Java.loadClass('net.minecraft.server.level.TicketType')
const $AbzaPlaceBuiltIn = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
const $AbzaPlaceRegistration = Java.loadClass('mcjty.lostcities.setup.Registration')
const $AbzaPlaceCoord = Java.loadClass('mcjty.lostcities.varia.ChunkCoord')
const $AbzaPlaceBlocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
const $AbzaPlacePoint = Java.loadClass('net.minecraft.world.level.levelgen.DensityFunction$SinglePointContext')
const $AbzaPlaceInfo = Java.loadClass('mcjty.lostcities.worldgen.lost.BuildingInfo')
const $AbzaPlaceRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
const $AbzaPlaceNbt = Java.loadClass('net.minecraft.nbt.NbtUtils')
const $AbzaPlaceDoor = Java.loadClass('earth.terrarium.adastra.common.blocks.SlidingDoorBlock')
const $AbzaPlaceDoorPart = Java.loadClass('earth.terrarium.adastra.common.blocks.properties.SlidingDoorPartProperty')

// In the order they are looked for
// - id: the structure is abza:<id>, the place is saved in the world as abza_<id>
// - region: where players must stand for the search to start; dimension: where it stands (none: the Overworld)
// - biomes: the ones it may stand in, each with the blocks the ground round it is filled, topped and covered with; its
//   structure is drawn on the first one's
// - chunks: the lot, east and south; under: the structure's rows under the yard's own
// - gate: the gate's column, in the lot's south side
// - near: chunks from where the search starts that it doesn't look in; from: the place it starts at (a player without)
// - note: the document that tells where it is; call: the stage of a player who was given it by radio
// - split: furniture in two halves
// - low, high: the lowest and the highest its ground may lie (none: the sea's level, any height); lava: lava lies and
//   runs on its world's surface; meteors: the structures that lie on it
// - clear: its own, in place of ABZA_PLACING's
// - jungle: its trees are many, and are felled over as many ticks as it takes before it is placed
// - mends: the mod whose blocks don't stay on its lot
// - door: the sliding door that opens to players alone; none of its region's mobs appears on the lot of a place with one,
//   and none stays in its closed air (sealed_rooms.js)
// - still: none of its region's mobs appears on its lot by itself; those a command or a boss's room calls do
// - beside: the biome that begins within so many blocks of its lot
// - spikes: ice spikes stand on its land
// - feet: it stands on these rounds of its lot alone, [x, z, radius] each, and its lot isn't levelled. The first is the
//   bare ground under its middle, whose highest block is the yard; the others reach down to its lowest row
// - pieces: its structure is one file a chunk, abza:<id>/<x>_<z>
const ABZA_PLACES = [
    {
        id: 'lena_camp', name: "Lena's camp", region: 2,
        chunks: [3, 2], under: 3, gate: 23, near: 10, note: 'camp_call', call: 'abza_camp_call',
        biomes: { 'minecraft:snowy_plains': ['minecraft:dirt', 'minecraft:grass_block', 'minecraft:snow'] },
        split: ['mdm:bedroom_set_1grey_bunk_bed', 'mdm:black_bench', 'mdm:black_office_desk', 'mdm:cork_board']
    },
    {
        id: 'dig_site', name: 'The dig site', region: 2,
        chunks: [4, 4], under: 12, gate: 31, near: 40, from: 'lena_camp', note: 'site_map',
        biomes: { 'minecraft:snowy_plains': ['minecraft:dirt', 'minecraft:grass_block', 'minecraft:snow'] },
        split: ['mdm:bedroom_set_1grey_bunk_bed', 'mdm:black_bench', 'mdm:modern_desk_2', 'mdm:standing_white_board']
    },
    {
        id: 'airfield', name: "The Corps' airfield", region: 3,
        chunks: [6, 4], under: 3, gate: 65, near: 10, note: 'corps_call', call: 'abza_corps_call',
        biomes: {
            'minecraft:badlands': ['minecraft:red_sandstone', 'minecraft:red_sand'],
            'minecraft:desert': ['minecraft:sandstone', 'minecraft:sand']
        },
        split: ['mdm:bedroom_set_1grey_bunk_bed', 'mdm:black_bench', 'mdm:white_bench', 'mdm:black_office_desk', 'mdm:modern_desk_1', 'mdm:cork_board', 'mdm:white_board']
    },
    {
        id: 'station', name: "The Moon's station", region: 4, dimension: 'ad_astra:moon',
        chunks: [6, 4], under: 3, gate: 50, near: 10, note: 'station_call', call: 'abza_station_call',
        biomes: { 'ad_astra:lunar_wastelands': ['ad_astra:moon_stone', 'ad_astra:moon_sand'] },
        split: ['ad_astra:airlock', 'mdm:bedroom_set_1grey_bunk_bed', 'mdm:bedroom_set_1wenge_double_bed', 'mdm:black_bench', 'mdm:black_office_desk', 'mdm:coffee_table_04', 'mdm:cork_board', 'mdm:modern_desk_2', 'mdm:white_bench', 'mdm:white_board']
    },
    {
        id: 'cinder_camp', name: "Cinder's joint camp", region: 5, dimension: 'abza:cinder',
        chunks: [2, 2], under: 3, gate: 23, near: 10, low: 30, high: 72, lava: true, note: 'cinder_call', call: 'abza_cinder_call',
        biomes: { 'abza:ash_wastes': ['ad_astra:mars_stone', 'ad_astra:mars_sand'] },
        split: []
    },
    {
        id: 'cinder_observatory', name: "Cinder's observatory", region: 5, dimension: 'abza:cinder',
        chunks: [4, 5], under: 12, gate: 49, near: 40, from: 'cinder_camp', low: 30, high: 72, lava: true, note: 'observatory_map',
        biomes: { 'abza:ash_wastes': ['ad_astra:mars_stone', 'ad_astra:mars_sand'] },
        split: []
    },
    {
        id: 'eden_camp', name: "Eden's joint camp", region: 6, dimension: 'abza:eden',
        chunks: [2, 2], under: 6, gate: 16, near: 10, low: 64, high: 90, note: 'eden_call', call: 'abza_eden_call',
        door: 'ad_astra:reinforced_door', jungle: true, mends: 'the_flesh_that_hates:',
        biomes: {
            'abza:overgrowth': ['minecraft:dirt', 'minecraft:grass_block'],
            'abza:ochre_highlands': ['ad_astra:venus_sandstone', 'ad_astra:venus_sand']
        },
        split: ['mdm:carpet_2', 'mdm:carpet_3']
    },
    {
        id: 'eden_colossus', name: "Eden's colossus", region: 6, dimension: 'abza:eden',
        chunks: [5, 5], under: 24, gate: 40, near: 60, from: 'eden_camp', low: 64, high: 90, clear: 3, note: 'colossus_map',
        jungle: true,
        biomes: {
            'abza:overgrowth': ['minecraft:dirt', 'minecraft:grass_block'],
            'abza:ochre_highlands': ['ad_astra:venus_sandstone', 'ad_astra:venus_sand']
        },
        split: []
    },
    {
        id: 'umbra_camp', name: "Umbra's joint camp", region: 7, dimension: 'abza:umbra',
        chunks: [2, 2], under: 6, gate: 16, near: 10, low: 54, high: 80, note: 'umbra_call', call: 'abza_umbra_call',
        door: 'ad_astra:reinforced_door',
        biomes: { 'abza:frozen_wastes': ['ad_astra:permafrost', 'minecraft:snow_block'] },
        meteors: ['abza:umbra/small_meteor', 'abza:umbra/large_meteor'],
        split: []
    },
    {
        id: 'umbra_slip', name: "Umbra's slip", region: 7, dimension: 'abza:umbra',
        chunks: [5, 5], under: 24, gate: 40, near: 60, from: 'umbra_camp', low: 54, high: 80, clear: 4, note: 'slip_map',
        biomes: { 'abza:frozen_wastes': ['ad_astra:permafrost', 'minecraft:snow_block'] },
        meteors: ['abza:umbra/small_meteor', 'abza:umbra/large_meteor'],
        split: []
    },
    {
        id: 'interloper_camp', name: "Interloper's joint camp", region: 8, dimension: 'abza:interloper',
        chunks: [2, 2], under: 6, gate: 16, near: 10, low: 40, high: 160, note: 'interloper_call', call: 'abza_interloper_call',
        door: 'ad_astra:reinforced_door', spikes: true,
        biomes: { 'abza:frozen_husks': ['spore:calcified_biomass_block', 'minecraft:snow_block'] },
        split: ['mdm:cork_board']
    },
    {
        id: 'interloper_lab', name: "Interloper's forward laboratory", region: 8, dimension: 'abza:interloper',
        chunks: [2, 2], under: 6, gate: 16, near: 20, from: 'interloper_camp', low: 40, high: 160, note: 'lab_note',
        beside: { biome: 'abza:burning_gardens', within: 48 }, spikes: true,
        biomes: { 'abza:frozen_husks': ['spore:calcified_biomass_block', 'minecraft:snow_block'] },
        split: ['mdm:cork_board', 'mdm:modern_desk_2', 'mdm:white_board']
    },
    {
        id: 'interloper_crown', name: "Interloper's base", region: 8, dimension: 'abza:interloper',
        chunks: [10, 10], under: 24, gate: 80, near: 60, from: 'interloper_camp', low: 40, high: 180, clear: 2, note: 'crown_map',
        still: true, pieces: true,
        feet: [[80, 80, 12], [103, 135, 11], [57, 135, 11], [103, 25, 11], [57, 25, 11], [135, 103, 11], [135, 57, 11], [25, 103, 11], [25, 57, 11]],
        biomes: { 'abza:burning_gardens': ['spore:infested_dirt', 'spore:biomass_block'] },
        split: []
    }
]

// The region a dimension other than the Overworld counts as
const ABZA_PLACE_REGIONS = { 'ad_astra:moon': 4, 'abza:cinder': 5, 'abza:eden': 6, 'abza:umbra': 7, 'abza:interloper': 8 }

const ABZA_PLACING = {
    foot: 3,            // rows under the yard's own that every column of a lot has
    radius: 192,        // chunks from its start a search ends at
    clear: 1,           // chunks kept between a lot and a city or a highway
    slope: 8,           // blocks round the lot sloped to the yard, a block up or down for each
    trees: 2,           // blocks past the slope a tree's trunk is looked for in
    crown: 3,           // blocks from a trunk its leaves are removed in
    rise: 16,           // the most the lot's ground may rise, its slope's with it
    rough: 6,           // how far off the land's broad shape, read first, may be from its ground
    broken: 0.02,       // the share of a generated lot's columns, its slope's with them, that may lie further over the yard
                        // than the slope, or on the slope further under it
    run: 200,           // ticks the springs near a lot run before its ground is looked at for their lava
    dry: 14,            // blocks round a lot without lava
    bare: 16,           // blocks round a lot without a meteor
    feet: { middle: 5, over: 28, spare: 4, land: 60 },  // a place on feet: the most the ground under its middle may rise, how
                        // far over the yard a foot's ground may lie, the rows of a foot that stay in the ground, the most
                        // its lot's land may rise
    budget: 4,          // milliseconds a tick's search runs
    fell: 8,            // milliseconds a tick a jungle's trees are felled
    again: 6000,        // ticks from a search that found nothing, or a place that failed to stand, to the next search
    elsewhere: 1024     // blocks from where a search found nothing that a player must be for the next
}

// A place's sliding doors: a player this many blocks from the middle of one, across, or so far under or over its foot,
// opens it; looked at every so many ticks. Which way a door's right half lies, east and south, by the side it faces
const ABZA_PLACE_DOOR = {
    across: 2.6, under: 1.5, over: 3, every: 4,
    right: { north: [1, 0], east: [0, 1], south: [-1, 0], west: [0, -1] }
}

// What a pasted growth is made of beside its mod's own blocks; a lot is looked over a chunk every so many ticks, and where a
// growth stands, what is gone so many blocks round it stands again too
const ABZA_PLACE_MEND = { others: ['minecraft:bone_block'], every: 50, round: 2 }
// The commands that set a block in their own cell
const ABZA_PLACE_SETS = /^\/?(setblock ~ ~ ~|place(Block|Keypad|KeycardReader)) /

// What the region's mobs plant in the closed air of a place that is shut, looked for every so many ticks
const ABZA_PLACE_PLANTED = { blocks: ['phayriosisreborn:pylon'], every: 40 }

// The spawn types of a mob that appears by itself
const ABZA_PLACE_STRAY = ['NATURAL', 'CHUNK_GENERATION', 'PATROL', 'REINFORCEMENT', 'EVENT']

// This session's search, {place, level, provider, cx, cz, ring, side, along, broad, ground, depth}, with
// {lot, yard, wait} once its lot is chosen; false when there is none. Kept over a /reload
if (global.ABZA_PLACE_SEARCH === undefined) {
    global.ABZA_PLACE_SEARCH = false
    global.ABZA_PLACE_REST = 0
    global.ABZA_PLACE_FAILED = {}
}

global.ABZA_PLACE_CELLS = {}

ServerEvents.loaded(event => {
    global.ABZA_PLACE_SEARCH = false
    global.ABZA_PLACE_FAILED = {}
    global.ABZA_PLACE_REST = 0
})

function abzaPlaceSaved(server, id) {
    return server.persistentData.contains('abza_' + id) ? server.persistentData.getCompound('abza_' + id) : null
}

// The unique place that stands at a position, or null
function abzaPlaceAt(level, pos) {
    var dimension = String(level.getDimension())
    return ABZA_PLACES.find(place => {
        if ((place.dimension || 'minecraft:overworld') != dimension) return false
        var saved = abzaPlaceSaved(level.getServer(), place.id)
        if (!saved || !saved.contains('x')) return false
        var x = pos.getX() - saved.getInt('x') + place.gate
        var z = pos.getZ() - saved.getInt('z') + place.chunks[1] * 16
        return x >= 0 && z >= 0 && x < place.chunks[0] * 16 && z < place.chunks[1] * 16
    }) || null
}

function abzaPlaceChunks(place, cx, cz, edge, test) {
    for (var dx = -edge; dx < place.chunks[0] + edge; dx++) {
        for (var dz = -edge; dz < place.chunks[1] + edge; dz++) {
            if (!test(cx + dx, cz + dz)) return false
        }
    }
    return true
}

// The ground's top block at a column, from the world's noise: no chunk is generated for it
function abzaPlaceGround(level, x, z) {
    var source = level.getChunkSource()
    return source.getGenerator().getBaseHeight(x, z, $AbzaPlaceHeightmap.WORLD_SURFACE_WG, level, source.randomState()) - 1
}

// The ground's blocks in the biome at a column, or undefined outside the place's biomes
function abzaPlaceBiome(level, place, x, z) {
    return place.biomes[abzaPlaceBiomeId(level, x, z)]
}

function abzaPlaceBiomeId(level, x, z) {
    var key = level.getBiome(new $AbzaPlaceBlockPos(x, level.getSeaLevel() + 8, z)).unwrapKey()
    return key.isPresent() ? String(key.get().location()) : ''
}

// Whether the biome a place lies beside begins near enough to a lot, looked for in two rings round it
function abzaPlaceBeside(level, place, cx, cz) {
    var x0 = cx * 16, z0 = cz * 16, w = place.chunks[0] * 16, d = place.chunks[1] * 16
    for (var ring = 1; ring <= 2; ring++) {
        var off = place.beside.within * ring / 2
        for (var i = -off; i <= Math.max(w, d) + off; i += 16) {
            var round = [[x0 + Math.min(i, w + off), z0 - off], [x0 + Math.min(i, w + off), z0 + d + off],
                [x0 - off, z0 + Math.min(i, d + off)], [x0 + w + off, z0 + Math.min(i, d + off)]]
            if (round.some(at => abzaPlaceBiomeId(level, at[0], at[1]) == place.beside.biome)) return true
        }
    }
    return false
}

// The land's broad height 8 blocks north-west of a chunk's corner, from the noise its terrain is built round, or -999
// outside the place's biomes; kept for the search, since every lot over that chunk asks for it
function abzaPlaceBroad(search, cx, cz) {
    var key = `${cx},${cz}`
    var height = search.broad[key]
    if (height === undefined) {
        var x = cx * 16 - 8, z = cz * 16 - 8
        height = abzaPlaceBiome(search.level, search.place, x, z) ? Math.round(128 * search.depth.compute(new $AbzaPlacePoint(x, 0, z))) : -999
        search.broad[key] = height
    }
    return height
}

// The ground's top block at a column, kept for the search
function abzaPlaceHeight(search, x, z) {
    var key = `${x},${z}`
    var height = search.ground[key]
    if (height === undefined) search.ground[key] = height = abzaPlaceGround(search.level, x, z)
    return height
}

// No city, highway or building outside cities on a chunk
function abzaPlaceOpen(provider, cx, cz) {
    var info = $AbzaPlaceInfo.getBuildingInfo(new $AbzaPlaceCoord(provider.getType(), cx, cz), provider)
    if (String(info.isCity) == 'true') return false
    if (info.getHighwayXLevel() >= 0 || info.getHighwayZLevel() >= 0) return false
    return !abzaBuildingAt(provider, cx, cz)
}

function abzaPlaceNew(level, cx, cz) {
    if (level.getChunkSource().getChunkNow(cx, cz)) return false
    var saved = level.getChunkSource().chunkMap.read(new $AbzaPlaceChunkPos(cx, cz)).join()
    return !saved.isPresent() || String(saved.get().getString('Status')) == 'minecraft:empty'
}

// The yard's height on a lot (its north-west chunk), or null where the place can't stand: its biome and broad shape
// first, then its ground from far points to near ones
function abzaPlaceFits(search, cx, cz) {
    var level = search.level, place = search.place
    var least = place.low === undefined ? level.getSeaLevel() : place.low
    var clear = place.clear || ABZA_PLACING.clear
    var low = 999, high = -999
    for (var i = 0; i <= place.chunks[0] + 1; i++) {
        for (var j = 0; j <= place.chunks[1] + 1; j++) {
            var broad = abzaPlaceBroad(search, cx + i, cz + j)
            if (broad == -999) return null
            low = Math.min(low, broad)
            high = Math.max(high, broad)
            if (low < least - ABZA_PLACING.rough) return null
            if (high - low > (place.feet ? ABZA_PLACING.feet.land : ABZA_PLACING.rise) + ABZA_PLACING.rough) return null
        }
    }
    if (place.beside && !abzaPlaceBeside(level, place, cx, cz)) return null
    if (place.feet) return abzaPlaceFeetFit(search, cx, cz, least)
    var x0 = cx * 16 - ABZA_PLACING.slope, x1 = (cx + place.chunks[0]) * 16 + ABZA_PLACING.slope
    var z0 = cz * 16 - ABZA_PLACING.slope, z1 = (cz + place.chunks[1]) * 16 + ABZA_PLACING.slope
    var heights = []
    low = 999
    high = -999
    for (var step = 64; step >= 8; step /= 2) {
        heights = []
        for (var x = x0; x <= x1; x += step) {
            for (var z = z0; z <= z1; z += step) {
                var y = abzaPlaceHeight(search, x, z)
                low = Math.min(low, y)
                high = Math.max(high, y)
                if (low < least || high > place.high) return null
                if (high - low > ABZA_PLACING.rise) return null
                heights.push(y)
            }
        }
    }
    heights.sort((a, b) => a - b)
    var yard = heights[Math.floor(heights.length / 2)]
    if (high - yard > ABZA_PLACING.slope || yard - low > ABZA_PLACING.slope) return null
    if (!abzaPlaceChunks(place, cx, cz, clear, (x, z) => abzaPlaceOpen(search.provider, x, z))) return null
    if (!abzaPlaceChunks(place, cx, cz, 1, (x, z) => abzaPlaceNew(level, x, z))) return null
    return yard
}

// The yard's height of a place on feet by the heights of its ground, a list for each round of its feet, or null where one of
// them can't stand
function abzaPlaceFeet(place, grounds) {
    var feet = ABZA_PLACING.feet
    var tops = grounds.map(points => Math.max.apply(null, points)), lows = grounds.map(points => Math.min.apply(null, points))
    var yard = tops[0]
    if (yard - lows[0] > feet.middle) return null
    for (var i = 1; i < grounds.length; i++) {
        if (tops[i] > yard + feet.over || lows[i] < yard - place.under + feet.spare) return null
    }
    return yard
}

// The same from the world's noise, the middle and four points of each round, on a lot clear of cities and new to the world
function abzaPlaceFeetFit(search, cx, cz, least) {
    var level = search.level, place = search.place, clear = place.clear || ABZA_PLACING.clear
    if (!abzaPlaceChunks(place, cx, cz, clear, (x, z) => abzaPlaceOpen(search.provider, x, z))) return null
    var grounds = []
    for (var i = 0; i < place.feet.length; i++) {
        var foot = place.feet[i], x = cx * 16 + foot[0], z = cz * 16 + foot[1], r = foot[2]
        var points = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(p => abzaPlaceHeight(search, x + p[0], z + p[1]))
        if (points.some(y => y < least || y > place.high)) return null
        grounds.push(points)
        if (abzaPlaceFeet(place, grounds) === null) return null
    }
    if (!abzaPlaceChunks(place, cx, cz, 1, (x, z) => abzaPlaceNew(level, x, z))) return null
    return abzaPlaceFeet(place, grounds)
}

// The same once the ground is generated, every second column of each round
function abzaPlaceFeetSound(level, place, lot) {
    return abzaPlaceFeet(place, place.feet.map(foot => {
        var points = []
        for (var dx = -foot[2]; dx <= foot[2]; dx += 2) for (var dz = -foot[2]; dz <= foot[2]; dz += 2) {
            if (dx * dx + dz * dz <= foot[2] * foot[2]) points.push(abzaPlaceTop(level, lot[0] * 16 + foot[0] + dx, lot[1] * 16 + foot[1] + dz))
        }
        return points
    }))
}

// The next lot of the search's rings, or null past the last one
function abzaPlaceNext(search) {
    if (search.ring > ABZA_PLACING.radius) return null
    var r = search.ring, i = search.along - r
    var at = search.side == 0 ? [i, -r] : search.side == 1 ? [r, i] : search.side == 2 ? [-i, r] : [-r, -i]
    if (++search.along >= 2 * r) {
        search.along = 0
        if (++search.side == 4) {
            search.side = 0
            search.ring++
        }
    }
    return [search.cx + at[0], search.cz + at[1]]
}

// Starts a place's search: at the place it names, or at x and z
function abzaPlaceSearch(level, place, x, z) {
    var provider = $AbzaPlaceRegistration.LOSTCITY_FEATURE.get().getDimensionInfo(level)
    if (!provider) return
    if (place.from) {
        var start = abzaPlaceSaved(level.getServer(), place.from)
        x = start.getInt('x')
        z = start.getInt('z')
    }
    global.ABZA_PLACE_SEARCH = {
        place: place, level: level, provider: provider, cx: Math.floor(x) >> 4, cz: Math.floor(z) >> 4,
        ring: place.near, side: 0, along: 0, broad: {}, ground: {},
        depth: level.getChunkSource().randomState().router().depth()
    }
    var refused = level.getServer().persistentData
    if (place.from && refused.contains('abza_refused_' + place.id)) {
        global.ABZA_PLACE_SEARCH.ring = refused.getCompound('abza_refused_' + place.id).getInt('ring')
    }
}

// Whether a place's structure is in the pack
function abzaPlaceDrawn(server, place) {
    return server.getOverworld().getStructureManager().get(new $AbzaPlaceLocation('abza', place.id + (place.pieces ? '/0_0' : ''))).isPresent()
}

// Starts the search for a region's next place, unless one is running or resting, or the last one from the same start
// found nothing; a place without a structure, or whose start isn't placed, is passed over
function abzaPlaceNextSearch(server, region, x, z) {
    if (global.ABZA_PLACE_SEARCH || server.getTickCount() < global.ABZA_PLACE_REST) return
    var next = ABZA_PLACES.find(place => place.region == region && !abzaPlaceSaved(server, place.id) &&
        abzaPlaceDrawn(server, place) && (!place.from || abzaPlaceSaved(server, place.from)))
    if (!next) return
    var level = next.dimension ? server.getLevel(next.dimension) : server.getOverworld()
    if (!level) return
    var failed = global.ABZA_PLACE_FAILED[next.id]
    if (failed && (next.from || Math.max(Math.abs(failed.x - x), Math.abs(failed.z - z)) < ABZA_PLACING.elsewhere)) return
    abzaPlaceSearch(level, next, x, z)
    abzaPlaceResume(server, next)
}

// A place in pieces whose laying the server's stop cut off goes on where it was: its lot, its yard and its next piece are
// kept in the world until it stands
function abzaPlaceResume(server, place) {
    var search = global.ABZA_PLACE_SEARCH
    if (!search || !place.pieces || !server.persistentData.contains('abza_laying_' + place.id)) return
    var kept = server.persistentData.getCompound('abza_laying_' + place.id)
    search.lot = [kept.getInt('x'), kept.getInt('z')]
    search.yard = kept.getInt('yard')
    search.piece = kept.getInt('piece')
    search.wait = 0
    search.ran = 0
    abzaPlaceTickets(search.level, place, search.lot, true)
}

function abzaPlaceTickets(level, place, lot, held) {
    var source = level.getChunkSource()
    abzaPlaceChunks(place, lot[0], lot[1], 1, (cx, cz) => {
        var pos = new $AbzaPlaceChunkPos(cx, cz)
        if (held) source.addRegionTicket($AbzaPlaceTicket.FORCED, pos, 2, pos)
        else source.removeRegionTicket($AbzaPlaceTicket.FORCED, pos, 2, pos)
        return true
    })
}

// The ground's top block as it stands at a column, under its trees, plants and snow
function abzaPlaceTop(level, x, z) {
    for (var y = level.getHeight($AbzaPlaceHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z) - 1; y > level.getMinBuildHeight(); y--) {
        var block = level.getBlock(x, y, z)
        if (!block.blockState.canBeReplaced() && !/_(log|wood|leaves|stem|stem_top|cap)$|:(cactus|pumpkin)$/.test(String(block.id))) return y
    }
    return level.getMinBuildHeight()
}

// Whether no lava runs on the ground of a lot or round it, a lake's aside
function abzaPlaceDry(level, place, lot) {
    var x0 = lot[0] * 16, z0 = lot[1] * 16, round = ABZA_PLACING.dry
    for (var x = x0 - round; x < x0 + place.chunks[0] * 16 + round; x++) {
        for (var z = z0 - round; z < z0 + place.chunks[1] * 16 + round; z++) {
            var fluid = level.getFluidState(new $AbzaPlaceBlockPos(x, level.getHeight($AbzaPlaceHeightmap.WORLD_SURFACE, x, z) - 1, z))
            if (!fluid.isEmpty() && !fluid.isSource()) return false
        }
    }
    return true
}

// The lava of a lot and round it, lying open or shut in the rock, from under its footing up: turned to the ground's stone,
// topped as the land is
function abzaPlaceQuench(level, place, lot, yard, ground) {
    var wet = state => !state.getFluidState().isEmpty()
    var round = ABZA_PLACING.dry
    var x0 = lot[0] * 16 - round, x1 = (lot[0] + place.chunks[0]) * 16 + round
    var z0 = lot[1] * 16 - round, z1 = (lot[1] + place.chunks[1]) * 16 + round
    var low = yard - place.under - ABZA_PLACING.slope
    abzaPlaceChunks(place, lot[0], lot[1], 1, (cx, cz) => {
        var chunk = level.getChunk(cx, cz)
        for (var i = chunk.getSectionIndex(low); i <= chunk.getSectionIndex(yard + ABZA_PLACING.slope * 3); i++) {
            if (!chunk.getSection(i).maybeHas(wet)) continue
            var y0 = chunk.getSectionYFromSectionIndex(i) * 16
            for (var n = 0; n < 4096; n++) {
                var x = cx * 16 + (n & 15), z = cz * 16 + ((n >> 4) & 15), y = y0 + (n >> 8)
                if (x < x0 || x >= x1 || z < z0 || z >= z1 || y < low) continue
                var pos = new $AbzaPlaceBlockPos(x, y, z)
                if (!wet(level.getBlockState(pos))) continue
                level.setBlock(pos, level.getBlockState(pos.above()).isAir() ? ground[1] : ground[0], 2)
            }
        }
        return true
    })
}

// The meteors that lie on a lot or near it, each taken away whole, with the pit it lies in: the land there as it was before
// it fell; gives how many
function abzaPlaceMeteors(level, place, lot, ground) {
    var air = $AbzaPlaceBlocks.AIR.defaultBlockState()
    var x0 = lot[0] * 16 - ABZA_PLACING.bare, x1 = (lot[0] + place.chunks[0]) * 16 + ABZA_PLACING.bare
    var z0 = lot[1] * 16 - ABZA_PLACING.bare, z1 = (lot[1] + place.chunks[1]) * 16 + ABZA_PLACING.bare
    var known = level.registryAccess().registryOrThrow($AbzaPlaceRegistries.STRUCTURE)
    var boxes = []
    abzaPlaceChunks(place, lot[0], lot[1], 2, (cx, cz) => {
        level.getChunk(cx, cz).getAllStarts().forEach((structure, start) => {
            if (!start.isValid() || place.meteors.indexOf(String(known.getKey(structure))) < 0) return
            var box = start.getBoundingBox()
            if (box.maxX() >= x0 && box.minX() < x1 && box.maxZ() >= z0 && box.minZ() < z1) boxes.push(box)
        })
        return true
    })
    boxes.forEach(box => {
        for (var x = box.minX(); x <= box.maxX(); x++) {
            for (var z = box.minZ(); z <= box.maxZ(); z++) {
                var top = abzaPlaceGround(level, x, z)
                for (var y = box.maxY(); y >= box.minY(); y--) {
                    level.setBlock(new $AbzaPlaceBlockPos(x, y, z), y > top ? air : y == top ? ground[1] : ground[0], 2)
                }
            }
        }
    })
    return boxes.length
}

// The ice spikes on a lot, its slope and a few blocks past it, taken down to the ground of the nearest column without one;
// gives how many columns
function abzaPlaceSpikes(level, place, lot, ground) {
    var air = $AbzaPlaceBlocks.AIR.defaultBlockState()
    var past = ABZA_PLACING.slope + ABZA_PLACING.trees + 4
    var x0 = lot[0] * 16 - past, z0 = lot[1] * 16 - past, w = place.chunks[0] * 16 + 2 * past, d = place.chunks[1] * 16 + 2 * past
    var isIce = (x, y, z) => /:(packed_|blue_)?ice$/.test(String(level.getBlock(x, y, z).id))
    var tops = [], next = [], spikes = []
    for (var x = 0; x < w; x++) for (var z = 0; z < d; z++) {
        var y = level.getHeight($AbzaPlaceHeightmap.MOTION_BLOCKING_NO_LEAVES, x0 + x, z0 + z) - 1
        var ice = isIce(x0 + x, y, z0 + z)
        if (ice) spikes.push([x, z, y])
        else next.push([x, z])
        tops.push(ice ? -999 : abzaPlaceTop(level, x0 + x, z0 + z))
    }
    while (next.length) {
        var from = next
        next = []
        from.forEach(at => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(step => {
            var nx = at[0] + step[0], nz = at[1] + step[1]
            if (nx < 0 || nz < 0 || nx >= w || nz >= d || tops[nx * d + nz] != -999) return
            tops[nx * d + nz] = tops[at[0] * d + at[1]]
            next.push([nx, nz])
        }))
    }
    spikes.forEach(at => {
        var want = tops[at[0] * d + at[1]], sx = x0 + at[0], sz = z0 + at[1]
        if (want == -999 || want >= at[2]) return
        for (var up = at[2]; up > want; up--) if (isIce(sx, up, sz)) level.setBlock(new $AbzaPlaceBlockPos(sx, up, sz), air, 2)
        level.setBlock(new $AbzaPlaceBlockPos(sx, want, sz), ground[1], 2)
    })
    return spikes.length
}

// Whether a lot's ground, once generated, holds no ravine and every step of the walk out of its gate is a block at most
function abzaPlaceSound(level, place, lot, yard) {
    return abzaPlaceFlaws(level, place, lot, yard) <= ABZA_PLACING.broken
}

// The share of a generated lot's columns that are broken, 1 more where its gate can't be walked up to. A hole on the lot
// itself is none: it is filled
function abzaPlaceFlaws(level, place, lot, yard) {
    var x0 = lot[0] * 16, z0 = lot[1] * 16, w = place.chunks[0] * 16, d = place.chunks[1] * 16, slope = ABZA_PLACING.slope
    var columns = 0, broken = 0
    for (var x = x0 - slope; x < x0 + w + slope; x += 2) {
        for (var z = z0 - slope; z < z0 + d + slope; z += 2) {
            columns++
            var off = abzaPlaceTop(level, x, z) - yard
            var inside = x >= x0 && x < x0 + w && z >= z0 && z < z0 + d
            if (off > slope || (off < -slope && !inside)) broken++
        }
    }
    var flaws = broken / columns
    for (var side = -1; side <= 1; side++) {
        var last = yard
        for (var out = 1; out <= slope + 4; out++) {
            var y = abzaPlaceTop(level, x0 + place.gate + side, z0 + d + out - 1)
            if (out <= slope) y = Math.max(yard - out, Math.min(yard + out, y))
            if (Math.abs(y - last) > 1) return flaws + 1
            last = y
        }
    }
    return flaws
}

// A lot refused for its ground kept in the world while it has the fewest flaws, with the ring the search has come to
function abzaPlaceRefuse(server, search, flaws) {
    var key = 'abza_refused_' + search.place.id
    var kept = server.persistentData.contains(key) ? server.persistentData.getCompound(key) : null
    if (!kept || flaws < kept.getDouble('flaws')) {
        kept = new $AbzaPlaceCompound()
        kept.putInt('x', search.lot[0])
        kept.putInt('z', search.lot[1])
        kept.putInt('yard', search.yard)
        kept.putDouble('flaws', flaws)
    }
    kept.putInt('ring', search.ring)
    server.persistentData.put(key, kept)
}

// The refused lot with the fewest flaws taken after all, once no better one was found; gives whether there is one
function abzaPlaceTakeRefused(server, search) {
    var key = 'abza_refused_' + search.place.id
    if (!server.persistentData.contains(key)) return false
    var kept = server.persistentData.getCompound(key)
    search.lot = [kept.getInt('x'), kept.getInt('z')]
    search.yard = kept.getInt('yard')
    search.felling = false
    search.bared = false
    search.wait = 0
    search.ran = 0
    search.taken = true
    abzaPlaceTickets(search.level, search.place, search.lot, true)
    return true
}

// The ground under the lot filled up to its footing, and round it cut or filled to a slope the yard's edge starts; sand
// and gravel at the top of a column, there and a few blocks past the slope, given a block to lie on where they have none
function abzaPlaceShape(level, place, lot, yard, ground) {
    var air = $AbzaPlaceBlocks.AIR.defaultBlockState()
    var x0 = lot[0] * 16, z0 = lot[1] * 16, w = place.chunks[0] * 16, d = place.chunks[1] * 16
    var slope = ABZA_PLACING.slope, past = slope + ABZA_PLACING.trees
    var at = (x, y, z) => level.getBlockState(new $AbzaPlaceBlockPos(x, y, z))
    var set = (x, y, z, state) => level.setBlock(new $AbzaPlaceBlockPos(x, y, z), state, 2)
    var loose = state => /:(sand|red_sand|gravel|moon_sand|mars_sand|venus_sand)$/.test(String($AbzaPlaceBuiltIn.BLOCK.getKey(state.getBlock())))
    var hold = (x, top, z) => {
        var y = top
        while (y > top - 16 && loose(at(x, y, z))) y--
        if (y < top && at(x, y, z).canBeReplaced()) set(x, y, z, ground[0])
    }
    for (var dx = -past; dx < w + past; dx++) {
        for (var dz = -past; dz < d + past; dz++) {
            var x = x0 + dx, z = z0 + dz
            var off = Math.max(-dx, dx - w + 1, -dz, dz - d + 1)
            var top = abzaPlaceTop(level, x, z)
            if (off <= 0) {
                hold(x, top, z)
                for (var y = top; y < yard - ABZA_PLACING.foot; y++) set(x, y, z, ground[0])
                continue
            }
            var want = off > slope ? top : Math.max(yard - off, Math.min(yard + off, top))
            if (want != top) {
                for (var up = level.getHeight($AbzaPlaceHeightmap.WORLD_SURFACE, x, z) - 1; want < top && up > want; up--) set(x, up, z, air)
                for (var fill = top; fill < want; fill++) set(x, fill, z, ground[0])
                set(x, want, z, ground[1])
                if (ground[2]) set(x, want + 1, z, ground[2])
            }
            hold(x, want, z)
        }
    }
}

// Where a tree stood, outside the lot: earth under the trunk topped as the land is, the ground under the crown covered
function abzaPlaceBare(level, place, lot, ground, bare) {
    var x0 = lot[0] * 16, z0 = lot[1] * 16, w = place.chunks[0] * 16, d = place.chunks[1] * 16
    var at = (x, y, z) => level.getBlockState(new $AbzaPlaceBlockPos(x, y, z))
    var set = (x, y, z, state) => level.setBlock(new $AbzaPlaceBlockPos(x, y, z), state, 3)
    var id = state => String($AbzaPlaceBuiltIn.BLOCK.getKey(state.getBlock()))
    Object.keys(bare).forEach(key => {
        var x = bare[key][0], z = bare[key][1]
        if (x >= x0 && x < x0 + w && z >= z0 && z < z0 + d) return
        var y = abzaPlaceTop(level, x, z)
        if (/:(dirt|coarse_dirt|podzol|rooted_dirt)$/.test(id(at(x, y, z))) && at(x, y + 1, z).isAir()) set(x, y, z, ground[1])
        if (ground[2] && at(x, y + 1, z).isAir() && ground[2].canSurvive(level, new $AbzaPlaceBlockPos(x, y + 1, z))) set(x, y + 1, z, ground[2])
    })
}

// The trees whose trunks stand on the lot, on its slope or a few blocks past it: every trunk with leaves on it removed
// with its leaves and the snow on them, the ground under it topped and covered as the land is; gives how many
function abzaPlaceTrees(level, place, lot, ground) {
    var air = $AbzaPlaceBlocks.AIR.defaultBlockState()
    var x0 = lot[0] * 16, z0 = lot[1] * 16, w = place.chunks[0] * 16, d = place.chunks[1] * 16
    var near = ABZA_PLACING.slope + ABZA_PLACING.trees, far = near + 8, crown = ABZA_PLACING.crown
    var at = (x, y, z) => level.getBlockState(new $AbzaPlaceBlockPos(x, y, z))
    var set = (x, y, z, state) => level.setBlock(new $AbzaPlaceBlockPos(x, y, z), state, 3)
    var id = state => String($AbzaPlaceBuiltIn.BLOCK.getKey(state.getBlock()))
    var isLog = state => !state.isAir() && /_(log|wood)$/.test(id(state)), isLeaf = state => !state.isAir() && /_leaves$/.test(id(state))
    var seen = {}, bare = {}, trees = 0
    // A trunk: the logs joined to one log, within reach of the lot
    var trunk = (x, y, z) => {
        var logs = [], todo = [[x, y, z]]
        seen[`${x},${y},${z}`] = true
        while (todo.length) {
            var p = todo.pop()
            logs.push(p)
            for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++) {
                var nx = p[0] + dx, ny = p[1] + dy, nz = p[2] + dz, key = `${nx},${ny},${nz}`
                if (seen[key] || nx < x0 - far || nx >= x0 + w + far || nz < z0 - far || nz >= z0 + d + far) continue
                seen[key] = true
                if (isLog(at(nx, ny, nz))) todo.push([nx, ny, nz])
            }
        }
        return logs
    }
    // Its leaves: every leaf block within the crown's reach of a log, up to the crown's height over the highest
    var leaves = logs => {
        var found = {}
        var top = logs.reduce((most, p) => Math.max(most, p[1]), -999)
        logs.forEach(p => {
            for (var dx = -crown; dx <= crown; dx++) for (var dz = -crown; dz <= crown; dz++) {
                for (var y = p[1]; y <= (p[1] == top ? top + crown : p[1]); y++) {
                    var key = `${p[0] + dx},${y},${p[2] + dz}`
                    if (found[key] === undefined) found[key] = isLeaf(at(p[0] + dx, y, p[2] + dz)) ? [p[0] + dx, y, p[2] + dz] : false
                }
            }
        })
        return Object.keys(found).map(key => found[key]).filter(p => p)
    }
    for (var x = x0 - near; x < x0 + w + near; x++) {
        for (var z = z0 - near; z < z0 + d + near; z++) {
            for (var y = level.getHeight($AbzaPlaceHeightmap.WORLD_SURFACE, x, z) - 1; y > level.getMinBuildHeight(); y--) {
                var state = at(x, y, z)
                if (isLog(state)) {
                    if (seen[`${x},${y},${z}`]) continue
                    var logs = trunk(x, y, z), crownOf = leaves(logs)
                    if (!crownOf.length) continue
                    trees++
                    crownOf.concat(logs).forEach(p => {
                        set(p[0], p[1], p[2], air)
                        bare[`${p[0]},${p[2]}`] = [p[0], p[2]]
                    })
                } else if (!isLeaf(state) && !state.canBeReplaced()) break
            }
        }
    }
    abzaPlaceBare(level, place, lot, ground, bare)
    return trees
}

// The giant fungi whose stems stand in the rounds of a place's feet or close by, taken away whole; gives how many
function abzaPlaceFungi(level, place, lot) {
    var air = $AbzaPlaceBlocks.AIR.defaultBlockState(), crown = ABZA_PLACING.crown + 1
    var id = (x, y, z) => String(level.getBlock(x, y, z).id)
    var isStem = (x, y, z) => /_stem$/.test(id(x, y, z)), isCap = (x, y, z) => /_cap$/.test(id(x, y, z))
    var seen = {}, felled = 0
    place.feet.forEach(foot => {
        var r = foot[2] + crown
        for (var dx = -r; dx <= r; dx++) for (var dz = -r; dz <= r; dz++) {
            var x = lot[0] * 16 + foot[0] + dx, z = lot[1] * 16 + foot[1] + dz
            if (dx * dx + dz * dz > r * r || seen[`${x},${z}`]) continue
            var ground = abzaPlaceTop(level, x, z)
            if (!isStem(x, ground + 1, z)) continue
            felled++
            var todo = [[x, z]], top = ground
            seen[`${x},${z}`] = true
            while (todo.length) {
                var at = todo.pop(), y = ground - 2
                while (y <= ground + 2 || isStem(at[0], y, at[1])) {
                    if (isStem(at[0], y, at[1])) level.setBlock(new $AbzaPlaceBlockPos(at[0], y, at[1]), air, 2)
                    y++
                }
                top = Math.max(top, y)
                for (var ax = -1; ax <= 1; ax++) for (var az = -1; az <= 1; az++) {
                    var nx = at[0] + ax, nz = at[1] + az
                    if (seen[`${nx},${nz}`] || !isStem(nx, ground + 2, nz)) continue
                    seen[`${nx},${nz}`] = true
                    todo.push([nx, nz])
                }
            }
            for (var cx = x - crown - 1; cx <= x + crown + 1; cx++) for (var cz = z - crown - 1; cz <= z + crown + 1; cz++) {
                for (var cy = ground + 1; cy <= top + 3; cy++) if (isCap(cx, cy, cz)) level.setBlock(new $AbzaPlaceBlockPos(cx, cy, cz), air, 2)
            }
        }
    })
    return felled
}

// The same for a jungle, a few milliseconds a tick: felling keeps where it is ({at: the column, trees, seen, bare, todo: the logs
// still to look round, logs: the trunk's so far, leaf: how many of them have had their leaves looked for, leaves: those found, crown: the
// cells looked at, top: its highest log's row, cut: what is still to be taken away, cover: the columns still to be covered}).
// Gives whether it is done
function abzaPlaceFell(level, place, lot, ground, felling, budget) {
    var until = Date.now() + budget
    var air = $AbzaPlaceBlocks.AIR.defaultBlockState()
    var near = ABZA_PLACING.slope + ABZA_PLACING.trees, far = near + 8, crown = ABZA_PLACING.crown
    var x0 = lot[0] * 16, z0 = lot[1] * 16, w = place.chunks[0] * 16, d = place.chunks[1] * 16
    var wide = w + 2 * near, deep = d + 2 * near
    var at = (x, y, z) => level.getBlockState(new $AbzaPlaceBlockPos(x, y, z))
    var id = state => String($AbzaPlaceBuiltIn.BLOCK.getKey(state.getBlock()))
    var isLog = state => !state.isAir() && /_(log|wood)$/.test(id(state)), isLeaf = state => !state.isAir() && /_leaves$/.test(id(state))
    var first = (x, z) => {                                       // the highest log of a column nobody has looked at yet
        for (var y = level.getHeight($AbzaPlaceHeightmap.WORLD_SURFACE, x, z) - 1; y > level.getMinBuildHeight(); y--) {
            var state = at(x, y, z)
            if (isLog(state)) {
                if (!felling.seen[`${x},${y},${z}`]) return [x, y, z]
            } else if (!isLeaf(state) && !state.canBeReplaced()) return null
        }
        return null
    }
    while (Date.now() < until) {
        for (var turn = 0; turn < 20; turn++) {
            if (felling.cut.length) {
                var gone = felling.cut.pop()
                level.setBlock(new $AbzaPlaceBlockPos(gone[0], gone[1], gone[2]), air, 3)
                felling.bare[`${gone[0]},${gone[2]}`] = [gone[0], gone[2]]
            } else if (felling.todo.length) {
                var p = felling.todo.pop()
                felling.logs.push(p)
                felling.top = Math.max(felling.top, p[1])
                for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++) {
                    var nx = p[0] + dx, ny = p[1] + dy, nz = p[2] + dz, key = `${nx},${ny},${nz}`
                    if (felling.seen[key] || nx < x0 - far || nx >= x0 + w + far || nz < z0 - far || nz >= z0 + d + far) continue
                    felling.seen[key] = true
                    if (isLog(at(nx, ny, nz))) felling.todo.push([nx, ny, nz])
                }
            } else if (felling.leaf < felling.logs.length) {
                var log = felling.logs[felling.leaf++]
                for (var lx = -crown; lx <= crown; lx++) for (var lz = -crown; lz <= crown; lz++) {
                    for (var ly = log[1]; ly <= (log[1] == felling.top ? felling.top + crown : log[1]); ly++) {
                        var leaf = `${log[0] + lx},${ly},${log[2] + lz}`
                        if (felling.crown[leaf]) continue
                        felling.crown[leaf] = true
                        if (isLeaf(at(log[0] + lx, ly, log[2] + lz))) felling.leaves.push([log[0] + lx, ly, log[2] + lz])
                    }
                }
                if (felling.leaf < felling.logs.length) continue
                if (felling.leaves.length) {
                    felling.cut = felling.logs.concat(felling.leaves)
                    felling.trees++
                }
                felling.logs = []
                felling.leaves = []
                felling.crown = {}
                felling.leaf = 0
                felling.top = -999
            } else if (felling.at == wide * deep) {
                if (!felling.cover) felling.cover = Object.keys(felling.bare)
                if (!felling.cover.length) return true
                var column = felling.cover.pop()
                abzaPlaceBare(level, place, lot, ground, { column: felling.bare[column] })
            } else {
                var log2 = first(x0 - near + Math.floor(felling.at / deep), z0 - near + felling.at % deep)
                if (log2) {
                    felling.seen[log2.join(',')] = true
                    felling.todo.push(log2)
                } else felling.at++
            }
        }
    }
    return false
}

// Furniture in two halves set again as the structure holds it, its loot table with it
function abzaPlaceHalves(level, place, template, origin, settings) {
    place.split.forEach(id => {
        template.filterBlocks(origin, settings, $AbzaPlaceBuiltIn.BLOCK.get(new $AbzaPlaceLocation(id))).forEach(info => {
            if (!level.getBlockState(info.pos()).equals(info.state())) level.setBlock(info.pos(), info.state(), 18)
            var entity = level.getBlockEntity(info.pos())
            if (!entity || !info.nbt()) return
            entity.load(info.nbt().copy())
            entity.setChanged()
        })
    })
}

// The yard's own ground in the blocks of the biome it stands in, where that isn't the one it is drawn on
function abzaPlaceYard(level, place, lot, yard, drawn, top) {
    for (var x = lot[0] * 16; x < (lot[0] + place.chunks[0]) * 16; x++) {
        for (var z = lot[1] * 16; z < (lot[1] + place.chunks[1]) * 16; z++) {
            var pos = new $AbzaPlaceBlockPos(x, yard, z)
            if (level.getBlockState(pos).equals(drawn)) level.setBlock(pos, top, 18)
        }
    }
}

// Where the feet of a place's sliding doors stand: "x y z", one after another, a semicolon between two
function abzaPlaceDoors(place, template, origin, settings) {
    var feet = []
    template.filterBlocks(origin, settings, $AbzaPlaceBuiltIn.BLOCK.get(new $AbzaPlaceLocation(place.door))).forEach(info => {
        if (info.state().getValue($AbzaPlaceDoor.PART) != $AbzaPlaceDoorPart.CENTER) return
        feet.push(`${info.pos().getX()} ${info.pos().getY() - 1} ${info.pos().getZ()}`)
    })
    return feet.join(';')
}

// A sliding door opened or shut, all its parts, as a hand does it
function abzaPlaceSlide(level, foot, open) {
    var state = level.getBlockState(foot)
    if (!(state.getBlock() instanceof $AbzaPlaceDoor) || (String(state.getValue($AbzaPlaceDoor.OPEN)) == 'true') == open) return
    var right = ABZA_PLACE_DOOR.right[String(state.getValue($AbzaPlaceDoor.FACING))]
    $AbzaPlaceDoorPart.values().forEach(part => {
        var pos = new $AbzaPlaceBlockPos(foot.getX() + right[0] * part.xOffset(), foot.getY() + part.yOffset(),
            foot.getZ() + right[1] * part.xOffset())
        var there = level.getBlockState(pos)
        if (there.getBlock() == state.getBlock()) level.setBlock(pos, there.cycle($AbzaPlaceDoor.OPEN), 3)
    })
}

function abzaPlaceStates(ids) {
    return ids.map(id => $AbzaPlaceBuiltIn.BLOCK.get(new $AbzaPlaceLocation(id)).defaultBlockState())
}

// The ground's blocks in the biome a lot's middle lies in
function abzaPlaceLand(level, place, lot) {
    return abzaPlaceStates(abzaPlaceBiome(level, place, (lot[0] + place.chunks[0] / 2) * 16, (lot[1] + place.chunks[1] / 2) * 16))
}

// The next piece of a place in pieces laid, and how far it is kept in the world; gives whether the place stands whole
function abzaPlaceLay(level, place, search) {
    var data = level.getServer().persistentData, n = search.piece, lot = search.lot
    var px = n % place.chunks[0], pz = Math.floor(n / place.chunks[0])
    var name = new $AbzaPlaceLocation('abza', `${place.id}/${px}_${pz}`), manager = level.getStructureManager()
    var origin = new $AbzaPlaceBlockPos((lot[0] + px) * 16, search.yard - place.under, (lot[1] + pz) * 16)
    var settings = new $AbzaPlaceSettings().setKeepLiquids(false).setKnownShape(true)
    var template = manager.get(name).get()
    template.placeInWorld(level, origin, origin, settings, level.getRandom(), 18)
    abzaPlaceHalves(level, place, template, origin, settings)
    manager.remove(name)
    search.piece++
    if (search.piece == place.chunks[0] * place.chunks[1]) {
        data.remove('abza_laying_' + place.id)
        abzaPlaceKeep(level, place, lot, search.yard, null)
        return true
    }
    var kept = new $AbzaPlaceCompound()
    kept.putInt('x', lot[0])
    kept.putInt('z', lot[1])
    kept.putInt('yard', search.yard)
    kept.putInt('piece', search.piece)
    data.put('abza_laying_' + place.id, kept)
    return false
}

// Where a place stands, kept in the world
function abzaPlaceKeep(level, place, lot, yard, doors) {
    var saved = new $AbzaPlaceCompound()
    saved.putInt('x', lot[0] * 16 + place.gate)
    saved.putInt('y', yard + 1)
    saved.putInt('z', (lot[1] + place.chunks[1]) * 16)
    if (doors !== null) saved.putString('doors', doors)
    level.getServer().persistentData.put('abza_' + place.id, saved)
    level.getServer().persistentData.remove('abza_refused_' + place.id)
    console.info(`unique_places.js: ${place.id} placed at ${lot[0] * 16} ${yard - place.under} ${lot[1] * 16}`)
}

function abzaPlaceBuild(level, place, lot, yard) {
    var drawn = abzaPlaceStates(place.biomes[Object.keys(place.biomes)[0]])
    var ground = abzaPlaceLand(level, place, lot)
    var template = level.getStructureManager().get(new $AbzaPlaceLocation('abza', place.id)).get()
    var origin = new $AbzaPlaceBlockPos(lot[0] * 16, yard - place.under, lot[1] * 16)
    var settings = new $AbzaPlaceSettings().setKeepLiquids(false).setKnownShape(true)
    if (!place.jungle) abzaPlaceTrees(level, place, lot, ground)
    if (place.lava) abzaPlaceQuench(level, place, lot, yard, ground)
    if (place.meteors) abzaPlaceMeteors(level, place, lot, ground)
    abzaPlaceShape(level, place, lot, yard, ground)
    template.placeInWorld(level, origin, origin, settings, level.getRandom(), 18)   // 2 and 16: no block changes shape for its neighbour
    abzaPlaceHalves(level, place, template, origin, settings)
    if (!ground[1].equals(drawn[1])) abzaPlaceYard(level, place, lot, yard, drawn[1], ground[1])
    abzaPlaceKeep(level, place, lot, yard, place.door ? abzaPlaceDoors(place, template, origin, settings) : null)
}

// A place on feet, once its lot is loaded: its ground looked at, the fungi there taken away, then a piece of it a tick
function abzaPlaceOnFeet(server, search) {
    var level = search.level, place = search.place
    try {
        if (search.piece === undefined) {
            var yard = abzaPlaceFeetSound(level, place, search.lot)
            if (yard === null) {
                abzaPlaceTickets(level, place, search.lot, false)
                search.lot = false
                return
            }
            search.yard = yard
            abzaPlaceFungi(level, place, search.lot)
            search.piece = 0
        } else if (abzaPlaceLay(level, place, search)) {
            search.placed = true
            search.wait = 0
        }
    } catch (e) {
        console.error(`unique_places.js: ${place.id} at chunk ${search.lot} wasn't placed: ${e}`)
        search.placed = true
        search.wait = 0
        global.ABZA_PLACE_REST = server.getTickCount() + ABZA_PLACING.again
    }
}

ServerEvents.tick(event => {
    var search = global.ABZA_PLACE_SEARCH
    if (!search) return
    var place = search.place
    if (search.lot) {
        search.wait++
        if (search.placed) {
            if (search.wait < 200) return
            abzaPlaceTickets(search.level, place, search.lot, false)
            global.ABZA_PLACE_SEARCH = false
            return
        }
        if (!abzaPlaceChunks(place, search.lot[0], search.lot[1], 1, (cx, cz) => !!search.level.getChunkSource().getChunkNow(cx, cz))) return
        if (place.lava && ++search.ran < ABZA_PLACING.run) return
        if (place.feet) return abzaPlaceOnFeet(event.server, search)
        if (place.spikes && !search.bared) {
            abzaPlaceSpikes(search.level, place, search.lot, abzaPlaceLand(search.level, place, search.lot))
            search.bared = true
        }
        if (!search.felling && !search.taken) {
            var wet = place.lava && !abzaPlaceDry(search.level, place, search.lot)
            var flaws = wet ? 0 : abzaPlaceFlaws(search.level, place, search.lot, search.yard)
            if (wet || flaws > ABZA_PLACING.broken) {
                if (!wet) abzaPlaceRefuse(event.server, search, flaws)
                abzaPlaceTickets(search.level, place, search.lot, false)
                search.lot = false
                return
            }
        }
        if (place.jungle) {
            if (!search.felling) search.felling = { at: 0, trees: 0, seen: {}, bare: {}, todo: [], logs: [], leaves: [], leaf: 0, top: -999, crown: {}, cut: [] }
            if (!abzaPlaceFell(search.level, place, search.lot, abzaPlaceLand(search.level, place, search.lot), search.felling, ABZA_PLACING.fell)) return
        }
        search.placed = true
        search.wait = 0
        try {
            abzaPlaceBuild(search.level, place, search.lot, search.yard)
        } catch (e) {
            console.error(`unique_places.js: ${place.id} at chunk ${search.lot} wasn't placed: ${e}`)
            global.ABZA_PLACE_REST = event.server.getTickCount() + ABZA_PLACING.again
        }
        return
    }
    var until = Date.now() + ABZA_PLACING.budget
    while (Date.now() < until) {
        var lot = abzaPlaceNext(search)
        if (!lot) {
            if (!search.taken && abzaPlaceTakeRefused(event.server, search)) return
            console.warn(`unique_places.js: no ground found for ${place.id} round chunk ${search.cx}, ${search.cz}`)
            global.ABZA_PLACE_FAILED[place.id] = { x: search.cx * 16, z: search.cz * 16 }
            global.ABZA_PLACE_REST = event.server.getTickCount() + ABZA_PLACING.again
            global.ABZA_PLACE_SEARCH = false
            return
        }
        var yard = abzaPlaceFits(search, lot[0], lot[1])
        if (yard === null) continue
        search.lot = lot
        search.felling = false
        search.bared = false
        search.yard = yard
        search.wait = 0
        search.ran = 0
        abzaPlaceTickets(search.level, place, lot, true)
        return
    }
})

// A place's note with where it is, or false while it isn't placed
function abzaPlaceNote(player, place) {
    var saved = abzaPlaceSaved(player.server, place.id)
    if (!saved) return false
    player.give(Item.of('minecraft:written_book', ABZA_STORY_DOCS[place.note].nbt
        .replace('[PLACE]', `x ${saved.getInt('x')}, z ${saved.getInt('z')}`)))
    return true
}

// How far a place that doesn't stand is, for an operator
function abzaPlaceProgress(place) {
    var search = global.ABZA_PLACE_SEARCH
    if (!search || search.place.id != place.id) return 'not placed yet'
    return search.lot ? 'being placed' : `being looked for, ${search.ring} of ${ABZA_PLACING.radius} chunks out`
}

// The region a player stands in (0: none): on the Overworld by its biome, elsewhere by the dimension
function abzaPlaceRegion(player) {
    var dimension = String(player.level.getDimension())
    return dimension == 'minecraft:overworld' ? abzaPlayerRegion(player) : ABZA_PLACE_REGIONS[dimension] || 0
}

// Every 2 seconds: a player in a region starts the search for its next place, and is given its places' calls once each
ServerEvents.tick(event => {
    var server = event.server
    if (server.getTickCount() % 40 != 0) return
    server.getPlayerList().getPlayers().forEach(player => {
        var region = abzaPlaceRegion(player)
        if (!region) return
        abzaPlaceNextSearch(server, region, player.getX(), player.getZ())
        ABZA_PLACES.forEach(place => {
            if (!place.call || place.region != region || player.stages.has(place.call)) return
            if (abzaPlaceNote(player, place)) player.stages.add(place.call)
        })
    })
})

// None of its region's mobs appears on the lot of a place that is shut, none by itself on one that is still
EntityEvents.spawned(event => {
    var kind = global.ABZA_MOBS ? global.ABZA_MOBS[String(event.entity.type)] : null
    if (!kind || !ABZA_PLACES.some(place => (place.door || place.still) && place.region == kind[0])) return
    var place = abzaPlaceAt(event.level, event.entity.blockPosition())
    if (place && (place.door || (place.still && abzaPlaceStray(event.entity)))) event.cancel()
})

// Whether a mob appears by itself: the game or a mod's spawner put it there
function abzaPlaceStray(mob) {
    return ABZA_PLACE_STRAY.includes(String(mob.getSpawnType()))
}

// One that got into the closed air of such a place is taken away, and what they planted there
ServerEvents.tick(event => {
    var now = event.server.getTickCount()
    if (now % 10 != 0 || !global.ABZA_AIR_FILLED || !global.ABZA_MOBS) return
    global.ABZA_AIR_FILLED.forEach(entry => {
        var room = entry[1], level = event.server.getLevel(entry[0])
        var place = level && room.cells ? abzaPlaceAt(level, new $AbzaPlaceBlockPos(room.x, room.y, room.z)) : null
        if (!place || !place.door) return
        var inside = []
        level.getEntities().forEach(entity => {
            var kind = global.ABZA_MOBS[String(entity.type)]
            if (kind && kind[0] == place.region && room.cells.contains(entity.blockPosition())) inside.push(entity)
        })
        inside.forEach(entity => entity.discard())
        if (now % ABZA_PLACE_PLANTED.every != 0) return
        var planted = []
        room.cells.forEach(pos => {
            if (ABZA_PLACE_PLANTED.blocks.includes(String(level.getBlockState(pos).getBlock().id))) planted.push(pos.immutable())
        })
        planted.forEach(pos => level.removeBlock(pos, false))
    })
})

// Every cell of a place as its structure has it: {'x y z' from its north-west foot: [state, its block entity's data]}, read once;
// a command block's as air, but for one that sets a block in its own cell
function abzaPlaceDrawnCells(level, place) {
    if (global.ABZA_PLACE_CELLS[place.id]) return global.ABZA_PLACE_CELLS[place.id]
    var saved = level.getStructureManager().get(new $AbzaPlaceLocation('abza', place.id)).get().save(new $AbzaPlaceCompound())
    var lookup = $AbzaPlaceBuiltIn.BLOCK.asLookup(), palette = saved.getList('palette', 10), blocks = saved.getList('blocks', 10)
    var states = [], cells = {}
    for (var i = 0; i < palette.size(); i++) states.push($AbzaPlaceNbt.readBlockState(lookup, palette.getCompound(i)))
    var air = $AbzaPlaceBlocks.AIR.defaultBlockState()
    for (var n = 0; n < blocks.size(); n++) {
        var block = blocks.getCompound(n), pos = block.getList('pos', 3), state = states[block.getInt('state')]
        var data = block.contains('nbt') ? block.getCompound('nbt') : null
        if (data && data.contains('Command') && !ABZA_PLACE_SETS.test(String(data.getString('Command')))) {
            state = air
            data = null
        }
        cells[`${pos.getInt(0)} ${pos.getInt(1)} ${pos.getInt(2)}`] = [state, data]
    }
    global.ABZA_PLACE_CELLS[place.id] = cells
    return cells
}

// One chunk of a mended place's lot looked over: what of the flesh stands there where none is drawn, and what is gone round it,
// set again as the structure has it; gives how many cells
function abzaPlaceMend(level, place, saved, cx, cz) {
    var chunk = level.getChunkSource().getChunkNow(cx, cz)
    if (!chunk) return 0
    var id = state => String($AbzaPlaceBuiltIn.BLOCK.getKey(state.getBlock()))
    var grown = state => id(state).startsWith(place.mends)
    var x0 = saved.getInt('x') - place.gate, z0 = saved.getInt('z') - place.chunks[1] * 16, y0 = saved.getInt('y') - 1 - place.under
    var height = level.getStructureManager().get(new $AbzaPlaceLocation('abza', place.id)).get().getSize().getY()
    var low = [99, 9999, 99], high = [-1, -9999, -1]
    for (var i = chunk.getSectionIndex(y0); i <= chunk.getSectionIndex(y0 + height - 1); i++) {
        var section = chunk.getSection(i), sy = chunk.getSectionYFromSectionIndex(i) * 16
        if (!section.maybeHas(grown)) continue
        for (var n = 0; n < 4096; n++) {
            var at = [n & 15, sy + (n >> 8), (n >> 4) & 15]
            if (at[1] < y0 || at[1] >= y0 + height || !grown(section.getBlockState(at[0], n >> 8, at[2]))) continue
            for (var a = 0; a < 3; a++) {
                low[a] = Math.min(low[a], at[a])
                high[a] = Math.max(high[a], at[a])
            }
        }
    }
    if (high[0] < 0) return 0
    var cells = abzaPlaceDrawnCells(level, place), round = ABZA_PLACE_MEND.round, mended = 0
    for (var x = Math.max(0, low[0] - round); x <= Math.min(15, high[0] + round); x++) {
        for (var z = Math.max(0, low[2] - round); z <= Math.min(15, high[2] + round); z++) {
            for (var y = Math.max(y0, low[1] - round); y <= Math.min(y0 + height - 1, high[1] + round); y++) {
                var pos = new $AbzaPlaceBlockPos(cx * 16 + x, y, cz * 16 + z)
                var drawn = cells[`${pos.getX() - x0} ${y - y0} ${pos.getZ() - z0}`]
                if (!drawn) continue
                var now = level.getBlockState(pos)
                if (now.equals(drawn[0]) || !(grown(now) || ABZA_PLACE_MEND.others.includes(id(now)) || (now.isAir() && !drawn[0].isAir() && !drawn[1]))) continue
                level.setBlock(pos, drawn[0], drawn[1] && drawn[1].contains('Command') ? 3 : 18)
                var entity = drawn[1] ? level.getBlockEntity(pos) : null
                if (entity) {
                    entity.load(drawn[1].copy())
                    entity.setChanged()
                }
                mended++
            }
        }
    }
    return mended
}

ServerEvents.tick(event => {
    var now = event.server.getTickCount()
    if (now % ABZA_PLACE_MEND.every != 0) return
    ABZA_PLACES.forEach(place => {
        var saved = place.mends ? abzaPlaceSaved(event.server, place.id) : null
        if (!saved) return
        var n = (now / ABZA_PLACE_MEND.every) % (place.chunks[0] * place.chunks[1])
        var cx = ((saved.getInt('x') - place.gate) >> 4) + n % place.chunks[0]
        var cz = (saved.getInt('z') >> 4) - place.chunks[1] + Math.floor(n / place.chunks[0])
        abzaPlaceMend(event.server.getLevel(place.dimension), place, saved, cx, cz)
    })
})

// A place's sliding doors, for the players near them
ServerEvents.tick(event => {
    var server = event.server
    if (server.getTickCount() % ABZA_PLACE_DOOR.every != 0) return
    ABZA_PLACES.forEach(place => {
        var saved = place.door ? abzaPlaceSaved(server, place.id) : null
        if (!saved || !saved.getString('doors')) return
        var level = place.dimension ? server.getLevel(place.dimension) : server.getOverworld()
        var players = []
        level.getPlayers().forEach(player => { if (player.isAlive() && !player.isSpectator()) players.push(player) })
        String(saved.getString('doors')).split(';').forEach(foot => {
            var at = foot.split(' ').map(Number)
            var pos = new $AbzaPlaceBlockPos(at[0], at[1], at[2])
            if (!level.isLoaded(pos)) return
            abzaPlaceSlide(level, pos, players.some(player => {
                var dx = player.getX() - at[0] - 0.5, dy = player.getY() - at[1], dz = player.getZ() - at[2] - 0.5
                return Math.max(Math.abs(dx), Math.abs(dz)) <= ABZA_PLACE_DOOR.across && dy >= -ABZA_PLACE_DOOR.under && dy <= ABZA_PLACE_DOOR.over
            }))
        })
    })
})

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var who = Commands.argument('player', Arguments.PLAYER.create(event))
    ABZA_PLACES.forEach(place => {
        who.then(Commands.literal(place.id).executes(ctx => {
            var player = Arguments.PLAYER.getResult(ctx, 'player')
            if (!abzaPlaceNote(player, place)) player.tell(Text.translate('message.abza.place_drawing'))
            return 1
        }))
    })
    event.register(Commands.literal('abza').requires(source => source.hasPermission(2)).then(Commands.literal('place').then(who)))
    var places = Commands.literal('uniquePlaces').requires(source => source.hasPermission(2)).executes(ctx => {
        ABZA_PLACES.forEach(place => {
            var saved = abzaPlaceSaved(ctx.source.getServer(), place.id)
            ctx.source.sendSystemMessage(Text.of(`${place.name}: ` + (saved
                ? `${saved.getInt('x')}, ${saved.getInt('y')}, ${saved.getInt('z')}` : abzaPlaceProgress(place))))
        })
        return 1
    })
    ABZA_PLACES.forEach(place => {
        places.then(Commands.literal(place.id).executes(ctx => {
            var server = ctx.source.getServer(), player = ctx.source.getPlayer()
            if (!player) return 0
            var saved = abzaPlaceSaved(server, place.id)
            if (!saved) {
                ctx.source.sendSystemMessage(Text.of(`${place.name}: ${abzaPlaceProgress(place)}`))
                return 0
            }
            server.runCommandSilent(`execute in ${place.dimension || 'minecraft:overworld'} run tp ${player.getStringUuid()} ` +
                `${saved.getInt('x') + 0.5} ${saved.getInt('y')} ${saved.getInt('z') + 3.5} 180 0`)
            return 1
        }))
    })
    event.register(places)
})
