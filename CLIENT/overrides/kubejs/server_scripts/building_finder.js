// The nearest copy of a building, read from Lost Cities' own plan of the world: no chunk is generated for it
// - a city building or multibuilding by its id (a turned copy counts as the same building)
// - a building outside cities by its id, where Lost Cities DevTool can name the one standing on a chunk
// - a search goes out in rings from where it starts, a few milliseconds a tick
//
// abzaFindBuilding(level, id, size, x, z, radius, done, fits): size is the building's shorter side in chunks, radius in
//     blocks; done gets {x, z} (the middle of the chunk found) or null; fits, if given, gets the same and says false to
//     pass that copy over
// abzaScatteredCell(level, at, piece, x, z): where a cell of a building outside cities stands in the world, {x, z} or null:
//     at is a place in one of its chunks, piece the id of the chunk's building that holds the cell (its own id, or
//     <id>_<east><south> for a multibuilding's), x and z the cell in that chunk as the building is drawn
// abzaBlockEntityIn(level, x, z, word): whether the column holds a block entity whose id, or a command block whose
//     command, has a word in it; null where the chunk was never generated (it isn't generated for the question)
// abzaBuildingSize(level, pos): the chunks the building at a place covers, 1 where none stands
// /findBuilding <id> [size] [radius]: tells an operator the nearest one
const $AbzaFindRegistration = Java.loadClass('mcjty.lostcities.setup.Registration')
const $AbzaFindCoord = Java.loadClass('mcjty.lostcities.varia.ChunkCoord')
const $AbzaFindInfo = Java.loadClass('mcjty.lostcities.worldgen.lost.BuildingInfo')
const $AbzaFindScattering = Java.tryLoadClass('com.rinkynooble.lostcitiesdevtool.variants.Scattering')
const $AbzaFindChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
const $AbzaFindAssets = Java.loadClass('mcjty.lostcities.worldgen.lost.cityassets.AssetRegistries')

// How long a tick's search runs, in milliseconds, and how far a search goes when no radius is given, in blocks
const ABZA_FIND = { budget: 4, radius: 3000 }

if (!global.ABZA_FINDS) global.ABZA_FINDS = []
ServerEvents.loaded(event => { global.ABZA_FINDS = [] })

// The building standing on a chunk, or null: its id, a multibuilding's own id for each of its chunks
function abzaBuildingAt(provider, cx, cz) {
    var coord = new $AbzaFindCoord(provider.getType(), cx, cz)
    var info = $AbzaFindInfo.getBuildingInfo(coord, provider)
    // isCity is a field and a method of BuildingInfo: as text it's the field's value
    if (String(info.isCity) == 'true') {
        if (!info.hasBuilding) return null
        var id = String((info.multiBuilding || info.getBuilding()).getId())
        return id.replace(/\.r(90|180|270)$/, '')
    }
    if (!$AbzaFindScattering) return null
    var unit = $AbzaFindScattering.at(provider, info)
    return unit ? String(unit.multi() || unit.building()) : null
}

// Sizes read so far, by dimension and chunk
var abzaBuildingSizes = {}

function abzaBuildingSize(level, pos) {
    var cx = pos.getX() >> 4
    var cz = pos.getZ() >> 4
    var key = `${level.getDimension()}:${cx}:${cz}`
    if (abzaBuildingSizes[key] === undefined) abzaBuildingSizes[key] = abzaReadBuildingSize(level, pos, cx, cz)
    return abzaBuildingSizes[key]
}

function abzaReadBuildingSize(level, pos, cx, cz) {
    try {
        var place = abzaPlaceAt(level, pos)
        if (place) return place.chunks[0] * place.chunks[1]
        var provider = $AbzaFindRegistration.LOSTCITY_FEATURE.get().getDimensionInfo(level)
        if (!provider) return 1
        var info = $AbzaFindInfo.getBuildingInfo(new $AbzaFindCoord(provider.getType(), cx, cz), provider)
        var multi = null
        if (String(info.isCity) == 'true') multi = info.multiBuilding
        else if ($AbzaFindScattering) {
            var unit = $AbzaFindScattering.at(provider, info)
            if (unit && unit.multi()) multi = $AbzaFindAssets.MULTI_BUILDINGS.getOrThrow(level, String(unit.multi()))
        }
        return multi ? multi.getDimX() * multi.getDimZ() : 1
    } catch (e) {
        console.error(`building_finder.js: no size for the building at ${pos}: ${e}`)
        return 1
    }
}

function abzaScatteredCell(level, at, piece, x, z) {
    var provider = $AbzaFindRegistration.LOSTCITY_FEATURE.get().getDimensionInfo(level)
    if (!provider || !$AbzaFindScattering) return null
    for (var dx = -3; dx <= 3; dx++) {
        for (var dz = -3; dz <= 3; dz++) {
            var coord = new $AbzaFindCoord(provider.getType(), (at.x >> 4) + dx, (at.z >> 4) + dz)
            var unit = $AbzaFindScattering.at(provider, $AbzaFindInfo.getBuildingInfo(coord, provider))
            if (!unit || String(unit.building()) != piece) continue
            var turn = unit.transform()
            return {
                x: ((at.x >> 4) + dx) * 16 + turn.rotateX(x, z),
                z: ((at.z >> 4) + dz) * 16 + turn.rotateZ(x, z)
            }
        }
    }
    return null
}

function abzaBlockEntityIn(level, x, z, word) {
    var here = (at, tag) => at.getX() == x && at.getZ() == z &&
        (String(tag.getString('id')) + ' ' + tag.getString('Command')).indexOf(word) >= 0
    var loaded = level.getChunkSource().getChunkNow(x >> 4, z >> 4)
    if (loaded) {
        var found = false
        loaded.getBlockEntitiesPos().forEach(at => {
            if (at.getX() == x && at.getZ() == z && here(at, loaded.getBlockEntityNbtForSaving(at))) found = true
        })
        return found
    }
    var saved = level.getChunkSource().chunkMap.read(new $AbzaFindChunkPos(x >> 4, z >> 4)).join()
    if (!saved.isPresent() || String(saved.get().getString('Status')) != 'minecraft:full') return null
    var entities = saved.get().getList('block_entities', 10)
    for (var i = 0; i < entities.size(); i++) {
        var tag = entities.getCompound(i)
        if (here(new BlockPos(tag.getInt('x'), tag.getInt('y'), tag.getInt('z')), tag)) return true
    }
    return false
}

function abzaFindBuilding(level, id, size, x, z, radius, done, fits) {
    var provider = $AbzaFindRegistration.LOSTCITY_FEATURE.get().getDimensionInfo(level)
    if (!provider) return done(null)
    global.ABZA_FINDS.push({
        provider: provider, id: id, step: size, cx: x >> 4, cz: z >> 4,
        rings: Math.ceil((radius || ABZA_FIND.radius) / 16 / size), ring: 0, side: 0, along: 0, done: done, fits: fits
    })
}

// The next chunk of a search's rings: [cx, cz], or null past the last ring
function abzaFindNext(find) {
    if (find.ring > find.rings) return null
    var r = find.ring
    var i = find.along - r
    var at = find.side == 0 ? [i, -r] : find.side == 1 ? [r, i] : find.side == 2 ? [-i, r] : [-r, -i]
    if (r == 0 || ++find.along >= 2 * r) {
        find.along = 0
        if (r == 0 || ++find.side == 4) {
            find.side = 0
            find.ring++
        }
    }
    return [find.cx + at[0] * find.step, find.cz + at[1] * find.step]
}

ServerEvents.tick(event => {
    if (global.ABZA_FINDS.length == 0) return
    var find = global.ABZA_FINDS[0]
    var until = Date.now() + ABZA_FIND.budget
    while (Date.now() < until) {
        var at = abzaFindNext(find)
        try {
            if (at && abzaBuildingAt(find.provider, at[0], at[1]) != find.id) continue
            if (at && find.fits && !find.fits({ x: at[0] * 16 + 8, z: at[1] * 16 + 8 })) continue
        } catch (e) {
            console.error(`building_finder.js: the search for ${find.id} stopped at chunk ${at}: ${e}`)
            at = null
        }
        global.ABZA_FINDS.shift()
        find.done(at ? { x: at[0] * 16 + 8, z: at[1] * 16 + 8 } : null)
        return
    }
})

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var find = (ctx, size, radius) => {
        var id = String(Arguments.RESOURCE_LOCATION.getResult(ctx, 'id'))
        var source = ctx.source
        var pos = BlockPos.containing(source.position)
        abzaFindBuilding(source.level, id, size, pos.getX(), pos.getZ(), radius, at =>
            source.sendSystemMessage(Text.of(at ? `${id}: ${at.x}, ${at.z}` : `No ${id} within ${radius || ABZA_FIND.radius} blocks.`)))
        return 1
    }
    event.register(Commands.literal('findBuilding').requires(source => source.hasPermission(2))
        .then(Commands.argument('id', Arguments.RESOURCE_LOCATION.create(event))
            .executes(ctx => find(ctx, 1))
            .then(Commands.argument('size', Arguments.INTEGER.create(event))
                .executes(ctx => find(ctx, Math.max(1, Arguments.INTEGER.getResult(ctx, 'size'))))
                .then(Commands.argument('radius', Arguments.INTEGER.create(event))
                    .executes(ctx => find(ctx, Math.max(1, Arguments.INTEGER.getResult(ctx, 'size')),
                        Arguments.INTEGER.getResult(ctx, 'radius')))))))
})
