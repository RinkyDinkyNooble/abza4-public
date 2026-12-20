// The planets' swarms (config/incontrol/spawner.json): The Flesh That Hates' mobs stay for good wherever they appear, so
// those of a swarm are told to leave once players are far, as other monsters do
EntityEvents.spawned(event => {
    var mob = event.entity
    if (String(mob.type).startsWith('the_flesh_that_hates:') && mob.getTags().contains('abza_swarm')) mob.mergeNbt({ PersistenceRequired: false })
})
