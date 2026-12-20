// priority: -10
// People who come for an event (drop_guards.js): Raiders or a Garrison squad of their region's tier, set up as buildings'
// are (npcs.js, npc_kits.js), standing on dry ground
// - each carries its group's id, and one that loads when its group is over is gone
// - a group is kept in the world's data
// A group: { id, event, kind, tier, aggro, people: [{ id, x, z, missing }] }, and what its event adds beside it
const $AbzaGroupNpc = Java.loadClass('noppes.npcs.entity.EntityNPCInterface')
const $AbzaGroupApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaGroupUuid = Java.loadClass('java.util.UUID')
const $AbzaGroupTags = Java.loadClass('net.minecraft.nbt.TagParser')
const $AbzaGroupBox = Java.loadClass('net.minecraft.world.phys.AABB')
const $AbzaGroupVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const $AbzaGroupHeights = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const $AbzaGroupClip = Java.loadClass('net.minecraft.world.level.ClipContext')
const $AbzaGroupClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block')
const $AbzaGroupClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid')
const $AbzaGroupHit = Java.loadClass('net.minecraft.world.phys.HitResult$Type')

// The two kinds: skins, name, faction, lines, the leader's kit, and the others' kits, dealt from a shuffled hand
const ABZA_GROUP_KINDS = {
    raiders: {
        skin: 'raider', name: 'Raider', faction: 4, lines: 'raider', leader: 'raider_leader',
        kits: ['raider_pistol', 'raider_pistol', 'raider_rifle', 'raider_rifle', 'raider_brute']
    },
    garrison: {
        skin: 'garrison', name: 'Garrison', faction: 5, lines: 'garrison', leader: 'garrison_leader',
        kits: ['garrison_pistol', 'garrison_rifle', 'garrison_rifle', 'garrison_marksman']
    }
}
// Who comes in each region, with their shares
const ABZA_GROUP_WHO = { 1: { raiders: 1 }, 2: { raiders: 0.75, garrison: 0.25 }, 3: { raiders: 0.25, garrison: 0.75 } }
const ABZA_GROUP = {
    leader: 0.35,       // the share of groups of three or more with a leader
    missing: 5,         // checks in a row one isn't found in a loaded chunk before it counts as dead
    sight: 96,          // how far a player sees people, in blocks
    view: 0.3,          // the cosine of how far to the side of their look (72 degrees)
    square: 8,          // blocks of a square of the ways on foot, and how many squares they go each way
    squares: 9,
    peace: 128,         // no event within this many blocks of the Survivors', Prospero's or the Corps' people
    places: 192         // nor of these places, whose spot the world's data holds
}
const ABZA_GROUP_PLACES = ['abza_prospero', 'abza_lena_camp', 'abza_airfield']
const ABZA_GROUP_GOOD = [0, 1, 2, 3, 6]
const ABZA_GROUP_FOLLOWER = 2
// Never stood on: what a path doesn't reach, or what hurts
const ABZA_GROUP_NOT_GROUND = /(leaves|fence|fence_gate|wall|pane|bars|cactus|magma_block|campfire|pointed_dripstone)$/

// The groups out now by id, from the world's data
function abzaGroups(server) {
    var kept = global.ABZA_GROUPS_OUT
    if (kept && kept.server == server) return kept.groups
    var text = String(server.persistentData.getString('abza_drop_groups'))
    var groups = text ? JSON.parse(text) : {}
    global.ABZA_GROUPS_OUT = { server: server, groups: groups }
    return groups
}

function abzaGroupsSave(server) {
    server.persistentData.putString('abza_drop_groups', JSON.stringify(abzaGroups(server)))
}

// A difficulty's entry of a table, or null in peaceful
function abzaGroupByDifficulty(level, table) {
    return table[String(level.getDifficulty().getKey())] || null
}

// Who comes in a region, at random by its shares
function abzaGroupKind(tier) {
    var shares = ABZA_GROUP_WHO[tier]
    var roll = Math.random()
    var kinds = Object.keys(shares)
    for (var i = 0; i < kinds.length - 1; i++) {
        roll -= shares[kinds[i]]
        if (roll < 0) return kinds[i]
    }
    return kinds[kinds.length - 1]
}

// The level's players who can be fought
function abzaGroupPlayers(level) {
    var out = []
    level.getPlayers().forEach(player => {
        if (!player.isSpectator() && !player.isCreative() && player.isAlive()) out.push(player)
    })
    return out
}

// Blocks between an entity and a column
function abzaGroupAcross(entity, x, z) {
    var dx = entity.getX() - x
    var dz = entity.getZ() - z
    return Math.sqrt(dx * dx + dz * dz)
}

// How well the level's players see a person standing at a spot: 0, blocks hide it; 1, only by turning round; 2, in view
function abzaGroupSeen(level, x, y, z) {
    var seen = 0
    level.getPlayers().forEach(player => {
        if (seen == 2 || player.isSpectator() || abzaGroupAcross(player, x, z) > ABZA_GROUP.sight) return
        var eye = player.getEyePosition()
        var head = new $AbzaGroupVec(x, y + 1.6, z)
        var hit = level.clip(new $AbzaGroupClip(eye, head, $AbzaGroupClipBlock.VISUAL, $AbzaGroupClipFluid.NONE, player))
        if (hit.getType() != $AbzaGroupHit.MISS) return
        var look = player.getLookAngle()
        var to = head.subtract(eye)
        var ahead = look.x() * to.x() + look.y() * to.y() + look.z() * to.z()
        seen = Math.max(seen, ahead > ABZA_GROUP.view * to.length() ? 2 : 1)
    })
    return seen
}

// Whether the Survivors', Prospero's or the Corps' people, or one of their places, are near a spot; a player's hired
// guards don't count
function abzaGroupPeace(level, x, y, z) {
    var server = level.getServer()
    var place = ABZA_GROUP_PLACES.some(key => {
        var saved = server.persistentData.getCompound(key)
        if (!saved.contains('x')) return false
        return Math.max(Math.abs(saved.getInt('x') - x), Math.abs(saved.getInt('z') - z)) < ABZA_GROUP.places
    })
    if (place) return true
    var reach = ABZA_GROUP.peace
    var box = new $AbzaGroupBox(x - reach, y - reach, z - reach, x + reach, y + reach, z + reach)
    var found = false
    level.getEntitiesOfClass($AbzaGroupNpc, box).forEach(npc => {
        if (found || ABZA_GROUP_GOOD.indexOf(npc.getFaction().id) < 0) return
        found = !(npc.role.getType() == ABZA_GROUP_FOLLOWER && npc.role.hasOwner())
    })
    return found
}

// The block a person's feet would be in at a column, under the sky, dry, loaded and within reach of a height; or null
function abzaGroupGround(level, x, z, y, reach) {
    if (!level.isPositionEntityTicking(new BlockPos(x, y, z))) return null
    var top = level.getHeight($AbzaGroupHeights.MOTION_BLOCKING_NO_LEAVES, x, z)
    if (Math.abs(top - y) > reach) return null
    var feet = new BlockPos(x, top, z)
    var ground = level.getBlockState(feet.below())
    if (!ground.blocksMotion() || !ground.getFluidState().isEmpty()) return null
    if (ABZA_GROUP_NOT_GROUND.test(String(level.getBlock(feet.below()).id))) return null
    var open = [feet, feet.above()].every(pos => {
        var state = level.getBlockState(pos)
        return !state.blocksMotion() && state.getFluidState().isEmpty()
    })
    return open ? feet : null
}

// Up to count spots for a group round a point, each on its own column, least to most blocks from it
function abzaGroupSpots(level, at, count, least, most, reach) {
    var spots = []
    var taken = {}
    for (var i = 0; i < count * 12 && spots.length < count; i++) {
        var angle = Math.random() * 6.28319
        var off = least + Math.random() * (most - least)
        var x = Math.floor(at.getX() + 0.5 + Math.cos(angle) * off)
        var z = Math.floor(at.getZ() + 0.5 + Math.sin(angle) * off)
        if (taken[`${x},${z}`]) continue
        taken[`${x},${z}`] = true
        var spot = abzaGroupGround(level, x, z, at.getY(), reach)
        if (spot) spots.push(spot)
    }
    return spots
}

// Whether the ground at a spot is the land's own or a street's: no open space a few blocks under it, as a roof or a bridge
// has
function abzaGroupSolid(level, feet) {
    return [3, 5, 7, 9].every(down => !level.getBlockState(feet.below(down)).isAir())
}

// Whether a spot lies in the open on solid ground: most of the columns round it are ground at its height, and solid
function abzaGroupOpen(level, feet) {
    var open = 0
    for (var i = 0; i < 9; i++) {
        var ground = abzaGroupGround(level, feet.getX() + (i % 3 - 1) * 3, feet.getZ() + (Math.floor(i / 3) - 1) * 3, feet.getY(), 2)
        if (ground && abzaGroupSolid(level, ground)) open++
    }
    return open >= 6
}

// Whether feet can go from a spot to another in a line, or round one corner: up a block at a time, down three at most
function abzaGroupWalk(level, from, to) {
    var line = (x0, z0, x1, z1) => {
        var steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0))
        var last = level.getHeight($AbzaGroupHeights.MOTION_BLOCKING_NO_LEAVES, x0, z0)
        for (var i = 1; i <= steps; i++) {
            var y = level.getHeight($AbzaGroupHeights.MOTION_BLOCKING_NO_LEAVES, Math.round(x0 + (x1 - x0) * i / steps),
                Math.round(z0 + (z1 - z0) * i / steps))
            if (y > last + 1 || y < last - 3) return false
            last = y
        }
        return true
    }
    var ax = from.getX(), az = from.getZ(), bx = to.getX(), bz = to.getZ()
    return line(ax, az, bx, bz) || (line(ax, az, ax, bz) && line(ax, bz, bx, bz)) || (line(ax, az, bx, az) && line(bx, az, bx, bz))
}

// The ways on foot to a player or a block: the squares of solid ground about them that lead there, by their place
// ('x,z'), each with a spot to stand on, the square it leads to and how many squares it is from the end
function abzaGroupWays(level, end) {
    var size = ABZA_GROUP.square
    var px = Math.floor(end.getX() / size)
    var pz = Math.floor(end.getZ() / size)
    var y = Math.floor(end.getY())
    var spots = {}
    var spot = (x, z) => {
        var key = `${x},${z}`
        if (spots[key] !== undefined) return spots[key]
        spots[key] = false
        ;[[4, 4], [1, 6], [6, 1], [1, 1], [6, 6]].forEach(at => {
            var ground = spots[key] ? null : abzaGroupGround(level, x * size + at[0], z * size + at[1], y, 12)
            if (ground && abzaGroupSolid(level, ground)) spots[key] = ground
        })
        return spots[key]
    }
    var ways = {}
    var next = []
    for (var r = 0; r <= 4 && next.length == 0; r++) {
        for (var dx = -r; dx <= r; dx++) {
            for (var dz = -r; dz <= r; dz++) {
                var start = Math.max(Math.abs(dx), Math.abs(dz)) == r ? spot(px + dx, pz + dz) : null
                if (!start || Math.abs(start.getY() - y) > 4) continue
                ways[`${px + dx},${pz + dz}`] = { spot: start, to: null, n: 0 }
                next.push([px + dx, pz + dz])
            }
        }
    }
    while (next.length > 0) {
        var at = next.shift()
        var to = `${at[0]},${at[1]}`
        ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(side => {
            var x = at[0] + side[0]
            var z = at[1] + side[1]
            if (ways[`${x},${z}`] || Math.max(Math.abs(x - px), Math.abs(z - pz)) > ABZA_GROUP.squares) return
            var ground = spot(x, z)
            if (!ground || !abzaGroupWalk(level, ground, ways[to].spot)) return
            ways[`${x},${z}`] = { spot: ground, to: to, n: ways[to].n + 1 }
            next.push([x, z])
        })
    }
    return { x: px, z: pz, squares: ways }
}

// Where a group can come from, between two distances from a point, in the same region, where the ways to the point start
// and out of view: its spots, or null
function abzaGroupArrival(level, at, ways, count, ring, reach, tier) {
    var players = abzaGroupPlayers(level)
    var best = null
    for (var i = 0; i < 48 && !(best && best.seen == 0); i++) {
        var angle = Math.random() * 6.28319
        var off = ring[0] + Math.random() * (ring[1] - ring[0])
        var x = Math.floor(at.getX() + Math.cos(angle) * off)
        var z = Math.floor(at.getZ() + Math.sin(angle) * off)
        if (!ways.squares[`${Math.floor(x / ABZA_GROUP.square)},${Math.floor(z / ABZA_GROUP.square)}`]) continue
        var ground = abzaGroupGround(level, x, z, at.getY(), reach)
        if (!ground || abzaBlockRegion(level, ground) != tier) continue
        if (players.some(player => abzaGroupAcross(player, x, z) < ring[0] * 0.8)) continue
        var seen = abzaGroupSeen(level, x + 0.5, ground.getY(), z + 0.5)
        if (seen == 2 || (best && best.seen <= seen) || !abzaGroupOpen(level, ground)) continue
        var spots = abzaGroupSpots(level, ground, count, 0, 5, 3)
        if (spots.length < count || spots.some(spot => !abzaGroupSolid(level, spot) ||
            abzaGroupSeen(level, spot.getX() + 0.5, spot.getY(), spot.getZ() + 0.5) == 2)) continue
        best = { seen: seen, spots: spots }
    }
    return best ? best.spots : null
}

// A new group with nobody in it yet
function abzaGroupNew(server, event, kind, tier, aggro) {
    var id = `${event}-${server.getOverworld().getTime()}-${Math.floor(Math.random() * 1000000)}`
    var group = { id: id, event: event, kind: kind, tier: tier, aggro: aggro, people: [] }
    abzaGroups(server)[id] = group
    return group
}

// How far an NPC notices someone, in blocks
function abzaGroupNotice(entity, range) {
    var npc = $AbzaGroupApi.Instance().getIEntity(entity)
    npc.getStats().setAggroRange(range)
}

// A person of a group at a spot, facing yaw; the NPC, or null
function abzaGroupPerson(level, group, spot, leads, yaw) {
    var kind = ABZA_GROUP_KINDS[group.kind]
    if (!group.hand || !group.hand.length) group.hand = kind.kits.slice()
    var kit = leads ? kind.leader : group.hand.splice(Math.floor(Math.random() * group.hand.length), 1)[0]
    var npc = abzaSpawnNpcAt(level, spot.getX() + 0.5, spot.getY(), spot.getZ() + 0.5, 1, 'template_armed',
        $AbzaGroupTags.parseTag(`{skin:"${kind.skin}",name:"${kind.name}",faction:${kind.faction},lines:"${kind.lines}",` +
            `kit:"${kit}",tier:${group.tier},yaw:${Math.round(yaw)}f}`))
    if (typeof npc == 'string') {
        console.error(`event_groups.js: ${npc}`)
        return null
    }
    var entity = npc.getMCEntity()
    entity.getPersistentData().putString('abza_group', group.id)
    if (group.aggro) abzaGroupNotice(entity, group.aggro)
    group.people.push({ id: String(entity.getStringUuid()), x: spot.getX(), z: spot.getZ(), missing: 0 })
    return npc
}

// A group's living people whose chunks are loaded; the dead leave its list
function abzaGroupHere(level, group) {
    var here = []
    group.people = group.people.filter(person => {
        var entity = level.getEntity($AbzaGroupUuid.fromString(person.id))
        if (entity && entity.isAlive()) {
            person.x = Math.floor(entity.getX())
            person.z = Math.floor(entity.getZ())
            person.missing = 0
            here.push(entity)
            return true
        }
        if (!level.isLoaded(new BlockPos(person.x, 64, person.z))) return true
        person.missing++
        return person.missing < ABZA_GROUP.missing
    })
    return here
}

// Takes away the people no player sees, or all of them; whether nobody loaded is left
function abzaGroupLeave(level, here, all) {
    var left = here.filter(entity => !all && abzaGroupSeen(level, entity.getX(), entity.getY(), entity.getZ()) > 0)
    here.forEach(entity => { if (left.indexOf(entity) < 0) entity.discard() })
    return left.length == 0
}

// A group over: those loaded go now, the rest when their chunks load
function abzaGroupEnd(level, group) {
    abzaGroupHere(level, group).forEach(entity => entity.discard())
    delete abzaGroups(level.getServer())[group.id]
    abzaGroupsSave(level.getServer())
}

;['customnpcs:customnpc', 'customnpcs:customnpcalex'].forEach(type => EntityEvents.spawned(type, event => {
    var entity = event.entity
    var data = entity.getPersistentData()
    if (!data.contains('abza_group')) return
    var group = abzaGroups(entity.level.getServer())[String(data.getString('abza_group'))]
    if (!group) event.cancel()
    var uuid = String(entity.getStringUuid())
    if (!group.people.some(person => person.id == uuid)) {
        group.people.push({ id: uuid, x: Math.floor(entity.getX()), z: Math.floor(entity.getZ()), missing: 0 })
    }
    if (group.aggro) abzaGroupNotice(entity, group.aggro)
}))

;['customnpcs:customnpc', 'customnpcs:customnpcalex'].forEach(type => EntityEvents.death(type, event => {
    var data = event.entity.getPersistentData()
    if (!data.contains('abza_group')) return
    var group = abzaGroups(event.entity.level.getServer())[String(data.getString('abza_group'))]
    if (!group) return
    var uuid = String(event.entity.getStringUuid())
    group.people = group.people.filter(person => person.id != uuid)
}))
