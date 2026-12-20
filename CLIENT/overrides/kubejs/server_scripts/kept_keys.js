// Keys kept through death: the titles of the code notes and of the dig site's two documents for the startup script and
// kept_drops.js, and the kept keys given back at respawn
const $AbzaKeptStack = Java.loadClass('net.minecraft.world.item.ItemStack')

const ABZA_KEPT_DOCS = ['dig_survey', 'buried_trials']

ServerEvents.loaded(event => {
    global.ABZA_KEPT_TITLES = Object.keys(ABZA_LOCKS).map(name => ABZA_LOCKS[name].label + ' code')
        .concat(ABZA_KEPT_DOCS.map(name => String(ABZA_STORY_DOCS[name].nbt).match(/title:"([^"]*)"/)[1]))
})

PlayerEvents.respawned(event => {
    var player = event.player
    var data = event.server.persistentData
    if (!data.contains('abza_kept_keys')) return
    var all = data.getCompound('abza_kept_keys')
    var uuid = String(player.getStringUuid())
    if (!all.contains(uuid)) return
    var kept = all.getList(uuid, 10)
    for (var i = 0; i < kept.size(); i++) player.give($AbzaKeptStack.of(kept.getCompound(i)))
    all.remove(uuid)
})
