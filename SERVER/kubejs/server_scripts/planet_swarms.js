// The planets' swarms (config/incontrol/spawner.json): The Flesh That Hates' mobs stay for good wherever they appear, so
// those of a swarm are told to leave once players are far, as other monsters do
EntityEvents.spawned(event => {
    var mob = event.entity
    if (String(mob.type).startsWith('the_flesh_that_hates:') && mob.getTags().contains('abza_swarm')) mob.mergeNbt({ PersistenceRequired: false })
})

// Interloper's creatures that never leave by themselves (Spore's evolved ones, mini-bosses, organoids): over so many a
// player, the farthest go, once a minute, but none within ABZA_SPORE_NEAR blocks of a player or in a player's sight. What was
// placed (/spawnEntity marks it as staying), what has a name, bosses and whoever leaves by themselves aren't counted.
const ABZA_SPORE_STAY = 16
const ABZA_SPORE_NEAR = 48
const $AbzaSwarmMob = Java.loadClass('net.minecraft.world.entity.Mob')

function abzaSporeStays(mob) {
    if (!(mob instanceof $AbzaSwarmMob) || !String(mob.type).startsWith('spore:') || !mob.isAlive()) return false
    if (mob.isPersistenceRequired() || mob.hasCustomName() || mob.removeWhenFarAway(65536)) return false
    var row = global.ABZA_MOBS[String(mob.type)]
    return !row || (row[1] != 'boss' && row[1] != 'final')
}

ServerEvents.tick(event => {
    if (event.server.getTickCount() % 1200 != 600) return
    var level = event.server.getLevel('abza:interloper')
    if (!level) return
    var players = []
    level.getPlayers().forEach(player => { players.push(player) })
    if (players.length == 0) return
    var staying = []
    level.getEntities().forEach(mob => {
        if (abzaSporeStays(mob)) staying.push([Math.min.apply(null, players.map(player => player.distanceToEntity(mob))), mob])
    })
    var over = staying.length - ABZA_SPORE_STAY * players.length
    if (over <= 0) return
    staying.sort((a, b) => b[0] - a[0])
    for (var i = 0; i < staying.length && over > 0; i++) {
        var mob = staying[i][1]
        if (staying[i][0] < ABZA_SPORE_NEAR || players.some(player => player.hasLineOfSight(mob))) continue
        mob.discard()
        over--
    }
})
