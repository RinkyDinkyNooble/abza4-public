// Keys kept through death: a dead player's SecurityCraft keycards and lock code notes are taken out of their drops
// (before Corpse gathers the drops) and saved in the server's data, to be given back at respawn (kept_keys.js)
const $AbzaKeptTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaKeptList = Java.loadClass('net.minecraft.nbt.ListTag')
const ABZA_KEPT_KEYCARDS = ['securitycraft:keycard_lv1', 'securitycraft:keycard_lv2', 'securitycraft:keycard_lv3',
    'securitycraft:keycard_lv4', 'securitycraft:keycard_lv5', 'securitycraft:limited_use_keycard']

function abzaKeptKey(stack) {
    var id = String(stack.getId())
    if (ABZA_KEPT_KEYCARDS.indexOf(id) >= 0) return true
    if (id != 'minecraft:written_book' || !stack.getNbt()) return false
    var titles = global.ABZA_KEPT_TITLES || []
    return titles.indexOf(String(stack.getNbt().getString('title'))) >= 0
}

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDropsEvent', event => {
    var player = event.getEntity()
    if (!player.isPlayer()) return
    var kept = new $AbzaKeptList()
    var drops = event.getDrops().iterator()
    while (drops.hasNext()) {
        var drop = drops.next()
        var stack = drop.getItem()
        if (!abzaKeptKey(stack)) continue
        kept.add(stack.save(new $AbzaKeptTag()))
        drops.remove()
    }
    if (kept.isEmpty()) return
    var data = player.getServer().persistentData
    if (!data.contains('abza_kept_keys')) data.put('abza_kept_keys', new $AbzaKeptTag())
    var all = data.getCompound('abza_kept_keys')
    var uuid = String(player.getStringUuid())
    var before = all.getList(uuid, 10)
    for (var i = 0; i < before.size(); i++) kept.add(before.get(i))
    all.put(uuid, kept)
})
