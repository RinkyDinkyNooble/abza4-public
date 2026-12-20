// priority: -10
// Guards at the world's air drops: when a world drop's crate (dyairdrop:airdroplarge; a flare's are other crates) has
// landed, people of its region's tier (event_groups.js) stand round it
// - once a crate, marked in its own data; none at sea, where they find no ground, and none near a safe place
// - they come on foot where a player already stands near the crate
// - they fight who comes near and go back to their spots; once one of them is hurt they all look further
// - they go when the crate does: stolen, or cleared away by its own clock
// /abzaDrop: a world drop near the operator
// /abzaDrop clear: every drop's guards gone
const ABZA_DROPS = {
    falling: 'dyairdrop:airdrop',
    crate: 'dyairdrop:airdroplarge',
    size: { easy: [2, 3], normal: [3, 4], hard: [4, 5] },   // by difficulty, least and most
    round: [2, 6],      // blocks from the crate they stand at, at a height within reach of its own
    reach: 3,
    close: 24,          // with a player this near the crate as it lands, they come on foot from this far off
    walk: [28, 44],
    aggro: 40,          // blocks within which they notice someone, and once one of them is hurt
    alert: 64,
    leaves: 600,        // ticks the last of them may take to leave once the crate is gone
    kept: 120000,       // ticks of the world's time after which they leave an untouched crate
    check: 40
}
const ABZA_DROP_COMMAND = 'setairdrop random @s 200 262 40 70 "dyairdrop:airdroplarge" "dyairdrop:chests/largeairdrop1" false'

// The crates in the air, kept over a /reload and forgotten with their world
if (!global.ABZA_DROPS_FALLING) global.ABZA_DROPS_FALLING = []
ServerEvents.loaded(event => { global.ABZA_DROPS_FALLING = [] })
ServerEvents.unloaded(event => { global.ABZA_DROPS_FALLING = [] })

EntityEvents.spawned('dyairdrop:airdrop', event => {
    if (String(event.entity.type) == ABZA_DROPS.falling) global.ABZA_DROPS_FALLING.push(event.entity)
})

// The crate where a falling one was last seen, or null
function abzaDropCrate(level, x, y, z) {
    for (var dy = -2; dy <= 2; dy++) {
        var pos = new BlockPos(Math.floor(x), Math.floor(y) + dy, Math.floor(z))
        if (String(level.getBlock(pos).id) == ABZA_DROPS.crate) return pos
    }
    return null
}

// A crate's guards, once; their group, or null
function abzaDropGuard(level, pos) {
    var crate = level.getBlockEntity(pos)
    if (crate.getPersistentData().getBoolean('abza_guarded')) return null
    crate.getPersistentData().putBoolean('abza_guarded', true)
    crate.setChanged()
    var tier = abzaCellRegion(level, pos)
    var size = abzaGroupByDifficulty(level, ABZA_DROPS.size)
    if (!size || !ABZA_GROUP_WHO[tier] || abzaGroupPeace(level, pos.getX(), pos.getY(), pos.getZ())) return null
    var count = size[0] + Math.floor(Math.random() * (size[1] - size[0] + 1))
    var posts = abzaGroupSpots(level, pos, count, ABZA_DROPS.round[0], ABZA_DROPS.round[1], ABZA_DROPS.reach)
    if (posts.length < 2) return null
    var from = posts
    if (abzaGroupPlayers(level).some(player => abzaGroupAcross(player, pos.getX(), pos.getZ()) < ABZA_DROPS.close)) {
        from = abzaGroupArrival(level, pos, abzaGroupWays(level, pos), posts.length, ABZA_DROPS.walk, ABZA_DROPS.reach * 2, tier)
        if (!from) return null
    }
    var group = abzaGroupNew(level.getServer(), 'drop', abzaGroupKind(tier), tier, ABZA_DROPS.aggro)
    var leads = posts.length > 2 && Math.random() < ABZA_GROUP.leader
    posts.forEach((post, i) => {
        var yaw = Math.atan2(pos.getX() - post.getX(), post.getZ() - pos.getZ()) * 57.29578
        var npc = abzaGroupPerson(level, group, from[i], leads && i == 0, yaw)
        if (npc) npc.setHome(post.getX(), post.getY(), post.getZ())
    })
    group.x = pos.getX()
    group.y = pos.getY()
    group.z = pos.getZ()
    group.until = level.getTime() + ABZA_DROPS.kept
    group.gone = 0
    abzaGroupsSave(level.getServer())
    return group
}

// A look at a crate's guards
function abzaDropLook(level, group) {
    if (level.getTime() > group.until) return abzaGroupEnd(level, group)
    var pos = new BlockPos(group.x, group.y, group.z)
    if (!level.isLoaded(pos)) return
    var here = abzaGroupHere(level, group)
    if (group.people.length == 0) return abzaGroupEnd(level, group)
    if (String(level.getBlock(pos).id) != ABZA_DROPS.crate) {
        group.gone += ABZA_DROPS.check
        if (abzaGroupLeave(level, here, group.gone > ABZA_DROPS.leaves)) abzaGroupEnd(level, group)
        return
    }
    if (group.aggro != ABZA_DROPS.alert && here.some(entity => entity.getHealth() < entity.getMaxHealth())) {
        group.aggro = ABZA_DROPS.alert
        here.forEach(entity => abzaGroupNotice(entity, group.aggro))
    }
}

ServerEvents.tick(event => {
    var server = event.server
    var ticks = server.getTickCount()
    if (ticks % 20 == 0 && global.ABZA_DROPS_FALLING.length > 0) {
        var landed = global.ABZA_DROPS_FALLING.filter(crate => crate.isRemoved())
        global.ABZA_DROPS_FALLING = global.ABZA_DROPS_FALLING.filter(crate => !crate.isRemoved())
        landed.forEach(crate => {
            // One whose chunk unloaded hasn't landed: it falls on once the chunk loads
            if (!crate.level.isLoaded(crate.blockPosition())) return
            var pos = abzaDropCrate(crate.level, crate.getX(), crate.getY(), crate.getZ())
            if (pos) abzaDropGuard(crate.level, pos)
        })
    }
    if (ticks % ABZA_DROPS.check != 0) return
    var groups = abzaGroups(server)
    var drops = Object.keys(groups).filter(id => groups[id].event == 'drop')
    if (drops.length == 0) return
    drops.forEach(id => abzaDropLook(server.getOverworld(), groups[id]))
    abzaGroupsSave(server)
})

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    event.register(Commands.literal('abzaDrop').requires(source => source.hasPermission(2))
        .executes(ctx => {
            var player = ctx.source.getPlayer()
            if (!player || String(player.level.getDimension()) != 'minecraft:overworld') return 0
            player.server.runCommandSilent(`execute as ${player.username} at @s run ${ABZA_DROP_COMMAND}`)
            return 1
        })
        .then(Commands.literal('clear').executes(ctx => {
            var server = ctx.source.getServer()
            var groups = abzaGroups(server)
            var ids = Object.keys(groups)
            ids.forEach(id => abzaGroupEnd(server.getOverworld(), groups[id]))
            return ids.length
        })))
})
