// Keys kept through death: the code notes' titles for the startup script, and the kept keys given back at respawn
const $AbzaKeptStack = Java.loadClass('net.minecraft.world.item.ItemStack')

ServerEvents.loaded(event => {
    global.ABZA_KEPT_TITLES = Object.keys(ABZA_LOCKS).map(name => ABZA_LOCKS[name].label + ' code')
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
