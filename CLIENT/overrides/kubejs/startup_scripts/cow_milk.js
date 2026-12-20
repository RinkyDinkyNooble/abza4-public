// The Myiatic Cow gives its milk once: a bucket used on it again stays empty
const $AbzaMilkCow = Java.loadClass('mod.pilot.entomophobia.entity.myiatic.MyiaticCowEntity')
const $AbzaMilkEvent = Java.loadClass('net.minecraftforge.event.entity.player.PlayerInteractEvent$EntityInteract')
const $AbzaMilkPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')
const $AbzaMilkItems = Java.loadClass('net.minecraft.world.item.Items')

Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS.addListener($AbzaMilkPriority.HIGHEST, false, $AbzaMilkEvent, event => {
    var cow = event.getTarget()
    if (!(cow instanceof $AbzaMilkCow)) return
    var player = event.getEntity()
    if (player.level.isClientSide() || !player.getMainHandItem().is($AbzaMilkItems.BUCKET)) return
    var data = cow.getPersistentData()
    if (!data.getBoolean('abza_milked')) {
        data.putBoolean('abza_milked', true)
        return
    }
    event.setCanceled(true)
    player.inventoryMenu.sendAllDataToRemote()
})
