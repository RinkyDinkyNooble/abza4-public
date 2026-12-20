// Places that stand once in a world: Lena's camp, Everwell's dig site, the Corps' airfield
// - searched for when a player first stands in their region: the nearest fitting ground no chunk of which was ever
//   generated, gentle enough and clear of cities, highways and the buildings outside them; a few milliseconds a tick
// - passed over if its ground, once generated, is cut by a ravine or can't be walked to its gate
// - placed from their structures (abza:<id>) once their chunks are loaded, each yard at its ground's middle height and
//   the ground round it sloped to meet it, the trees that stood there removed whole; their command blocks spawn their
//   people
// - a place's call, its note with where it lies, given once to each player who stands in its region
// /abza place <player> <id>: gives the player the note that tells where a place is (a dialog's command, with @dp)
// /uniquePlaces: where each of them is (operators)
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

// In the order they are looked for
// - id: the structure is abza:<id>, the place is saved in the world as abza_<id>
// - region: where players must stand for the search to start
// - biomes: the ones it may stand in, each with the blocks the ground round it is filled, topped and covered with; its
//   structure is drawn on the first one's
// - chunks: the lot, east and south; under: the structure's rows under the yard's own
// - gate: the gate's column, in the lot's south side
// - near: chunks from where the search starts that it doesn't look in; from: the place it starts at (a player without)
// - note: the document that tells where it is; call: the stage of a player who was given it by radio
// - split: furniture in two halves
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
    }
]

const ABZA_PLACING = {
    foot: 3,            // rows under the yard's own that every column of a lot has
    radius: 192,        // chunks from its start a search ends at
    clear: 1,           // chunks kept between a lot and a city or a highway
    slope: 8,           // blocks round the lot sloped to the yard, a block up or down for each
    trees: 2,           // blocks past the slope a tree's trunk is looked for in
    crown: 3,           // blocks from a trunk its leaves are removed in
    rise: 16,           // the most the lot's ground may rise, its slope's with it
    rough: 6,           // how far off the land's broad shape, read first, may be from its ground
    broken: 0.02,       // the share of a generated lot's columns that may lie further from the yard than the slope
    budget: 4,          // milliseconds a tick's search runs
    again: 6000,        // ticks from a search that found nothing, or a place that failed to stand, to the next search
    elsewhere: 1024     // blocks from where a search found nothing that a player must be for the next
}

// This session's search, {place, level, provider, cx, cz, ring, side, along, broad, ground, depth}, with
// {lot, yard, wait} once its lot is chosen; false when there is none. Kept over a /reload
if (global.ABZA_PLACE_SEARCH === undefined) {
    global.ABZA_PLACE_SEARCH = false
    global.ABZA_PLACE_REST = 0
    global.ABZA_PLACE_FAILED = {}
}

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
    if (String(level.getDimension()) != 'minecraft:overworld') return null
    return ABZA_PLACES.find(place => {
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
    var key = level.getBiome(new $AbzaPlaceBlockPos(x, level.getSeaLevel() + 8, z)).unwrapKey()
    return key.isPresent() ? place.biomes[String(key.get().location())] : undefined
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
    var low = 999, high = -999
    for (var i = 0; i <= place.chunks[0] + 1; i++) {
        for (var j = 0; j <= place.chunks[1] + 1; j++) {
            var broad = abzaPlaceBroad(search, cx + i, cz + j)
            if (broad == -999) return null
            low = Math.min(low, broad)
            high = Math.max(high, broad)
            if (low < level.getSeaLevel() - ABZA_PLACING.rough) return null
            if (high - low > ABZA_PLACING.rise + ABZA_PLACING.rough) return null
        }
    }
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
                if (low < level.getSeaLevel()) return null
                if (high - low > ABZA_PLACING.rise) return null
                heights.push(y)
            }
        }
    }
    heights.sort((a, b) => a - b)
    var yard = heights[Math.floor(heights.length / 2)]
    if (high - yard > ABZA_PLACING.slope || yard - low > ABZA_PLACING.slope) return null
    if (!abzaPlaceChunks(place, cx, cz, ABZA_PLACING.clear, (x, z) => abzaPlaceOpen(search.provider, x, z))) return null
    if (!abzaPlaceChunks(place, cx, cz, 1, (x, z) => abzaPlaceNew(level, x, z))) return null
    return yard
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
    if (!provider || !level.getStructureManager().get(new $AbzaPlaceLocation('abza', place.id)).isPresent()) return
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
}

// Starts the search for a region's next place, unless one is running or resting, or the last one from the same start
// found nothing
function abzaPlaceNextSearch(server, region, x, z) {
    if (global.ABZA_PLACE_SEARCH || server.getTickCount() < global.ABZA_PLACE_REST) return
    var next = ABZA_PLACES.find(place => place.region == region && !abzaPlaceSaved(server, place.id))
    if (!next) return
    var failed = global.ABZA_PLACE_FAILED[next.id]
    if (failed && (next.from || Math.max(Math.abs(failed.x - x), Math.abs(failed.z - z)) < ABZA_PLACING.elsewhere)) return
    abzaPlaceSearch(server.getOverworld(), next, x, z)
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
        if (!block.blockState.canBeReplaced() && !/_(log|wood|leaves)$|:(cactus|pumpkin)$/.test(String(block.id))) return y
    }
    return level.getMinBuildHeight()
}

// Whether a lot's ground, once generated, holds no ravine and every step of the walk out of its gate is a block at most
function abzaPlaceSound(level, place, lot, yard) {
    var x0 = lot[0] * 16, z0 = lot[1] * 16, w = place.chunks[0] * 16, d = place.chunks[1] * 16, slope = ABZA_PLACING.slope
    var columns = 0, broken = 0
    for (var x = x0 - slope; x < x0 + w + slope; x += 2) {
        for (var z = z0 - slope; z < z0 + d + slope; z += 2) {
            columns++
            if (Math.abs(abzaPlaceTop(level, x, z) - yard) > slope) broken++
        }
    }
    if (broken > columns * ABZA_PLACING.broken) return false
    for (var side = -1; side <= 1; side++) {
        var last = yard
        for (var off = 1; off <= slope + 4; off++) {
            var y = abzaPlaceTop(level, x0 + place.gate + side, z0 + d + off - 1)
            if (off <= slope) y = Math.max(yard - off, Math.min(yard + off, y))
            if (Math.abs(y - last) > 1) return false
            last = y
        }
    }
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
    var loose = state => /:(sand|red_sand|gravel)$/.test(String($AbzaPlaceBuiltIn.BLOCK.getKey(state.getBlock())))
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
    // Where a tree stood, outside the lot: earth under the trunk topped as the land is, the ground under the crown covered
    Object.keys(bare).forEach(key => {
        var x = bare[key][0], z = bare[key][1]
        if (x >= x0 && x < x0 + w && z >= z0 && z < z0 + d) return
        var y = abzaPlaceTop(level, x, z)
        if (/:(dirt|coarse_dirt|podzol|rooted_dirt)$/.test(id(at(x, y, z))) && at(x, y + 1, z).isAir()) set(x, y, z, ground[1])
        if (ground[2] && at(x, y + 1, z).isAir() && ground[2].canSurvive(level, new $AbzaPlaceBlockPos(x, y + 1, z))) set(x, y + 1, z, ground[2])
    })
    return trees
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

function abzaPlaceBuild(level, place, lot, yard) {
    var states = ids => ids.map(id => $AbzaPlaceBuiltIn.BLOCK.get(new $AbzaPlaceLocation(id)).defaultBlockState())
    var drawn = states(place.biomes[Object.keys(place.biomes)[0]])
    var ground = states(abzaPlaceBiome(level, place, (lot[0] + place.chunks[0] / 2) * 16, (lot[1] + place.chunks[1] / 2) * 16))
    var template = level.getStructureManager().get(new $AbzaPlaceLocation('abza', place.id)).get()
    var origin = new $AbzaPlaceBlockPos(lot[0] * 16, yard - place.under, lot[1] * 16)
    var settings = new $AbzaPlaceSettings().setKeepLiquids(false).setKnownShape(true)
    abzaPlaceTrees(level, place, lot, ground)
    abzaPlaceShape(level, place, lot, yard, ground)
    template.placeInWorld(level, origin, origin, settings, level.getRandom(), 18)   // 2 and 16: no block changes shape for its neighbour
    abzaPlaceHalves(level, place, template, origin, settings)
    if (!ground[1].equals(drawn[1])) abzaPlaceYard(level, place, lot, yard, drawn[1], ground[1])
    var saved = new $AbzaPlaceCompound()
    saved.putInt('x', origin.getX() + place.gate)
    saved.putInt('y', yard + 1)
    saved.putInt('z', origin.getZ() + place.chunks[1] * 16)
    level.getServer().persistentData.put('abza_' + place.id, saved)
    console.info(`unique_places.js: ${place.id} placed at ${origin.getX()} ${origin.getY()} ${origin.getZ()}`)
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
        if (!abzaPlaceSound(search.level, place, search.lot, search.yard)) {
            abzaPlaceTickets(search.level, place, search.lot, false)
            search.lot = false
            return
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
            console.warn(`unique_places.js: no ground found for ${place.id} round chunk ${search.cx}, ${search.cz}`)
            global.ABZA_PLACE_FAILED[place.id] = { x: search.cx * 16, z: search.cz * 16 }
            global.ABZA_PLACE_REST = event.server.getTickCount() + ABZA_PLACING.again
            global.ABZA_PLACE_SEARCH = false
            return
        }
        var yard = abzaPlaceFits(search, lot[0], lot[1])
        if (yard === null) continue
        search.lot = lot
        search.yard = yard
        search.wait = 0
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

// Every 2 seconds: a player in a region starts the search for its next place, and is given its places' calls once each
ServerEvents.tick(event => {
    var server = event.server
    if (server.getTickCount() % 40 != 0) return
    server.getPlayerList().getPlayers().forEach(player => {
        if (String(player.level.getDimension()) != 'minecraft:overworld') return
        var region = abzaPlayerRegion(player)
        abzaPlaceNextSearch(server, region, player.getX(), player.getZ())
        ABZA_PLACES.forEach(place => {
            if (!place.call || place.region != region || player.stages.has(place.call)) return
            if (abzaPlaceNote(player, place)) player.stages.add(place.call)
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
    event.register(Commands.literal('uniquePlaces').requires(source => source.hasPermission(2)).executes(ctx => {
        ABZA_PLACES.forEach(place => {
            var saved = abzaPlaceSaved(ctx.source.getServer(), place.id)
            ctx.source.sendSystemMessage(Text.of(`${place.name}: ` + (saved
                ? `${saved.getInt('x')}, ${saved.getInt('y')}, ${saved.getInt('z')}` : 'not placed yet')))
        })
        return 1
    }))
})
