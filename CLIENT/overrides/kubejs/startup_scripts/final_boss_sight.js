// Final bosses are drawn wherever the game draws an entity of their size: the checks that hide an entity behind blocks,
// in land that isn't in sight or at the edge of the screen leave them alone (global.ABZA_HIT_FINALS, mob_affinity_table.js)
ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityJoinLevelEvent', event => {
    if (!event.getLevel().isClientSide()) return
    var entity = event.getEntity()
    if (global.ABZA_HIT_FINALS && global.ABZA_HIT_FINALS.indexOf(String(entity.type)) >= 0) entity.noCulling = true
})
