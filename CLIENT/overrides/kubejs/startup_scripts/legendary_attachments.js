// A final boss's attachment (own_guns_table.js names it by region): each time the boss is killed one falls for every player
// who dealt at least a tenth of its health (abza_credit, kept on the boss by mob_damage.js), and only that player can take it
const ABZA_LEGENDARY_SHARE = 0.1
const $AbzaLegendaryUuid = Java.loadClass('java.util.UUID')

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDropsEvent', event => {
    var bosses = global.ABZA_LEGENDARY
    if (!bosses) return
    var boss = event.getEntity()
    var row = abzaMobRow(boss)
    var attachment = row && row[1] == 'final' ? bosses[String(row[0])] : null
    if (!attachment) return
    var credit = boss.getPersistentData().getCompound('abza_credit')
    var needed = boss.getMaxHealth() * ABZA_LEGENDARY_SHARE
    credit.getAllKeys().forEach(uuid => {
        if (credit.getFloat(uuid) < needed) return
        var stack = Item.of('tacz:attachment', 1, `{AttachmentId:"${attachment}"}`)
        var drop = new $ItemEntity(boss.getLevel(), boss.getX(), boss.getY() + 0.5, boss.getZ(), stack)
        drop.setTarget($AbzaLegendaryUuid.fromString(String(uuid)))
        drop.setExtendedLifetime()
        boss.getLevel().addFreshEntity(drop)
    })
})
