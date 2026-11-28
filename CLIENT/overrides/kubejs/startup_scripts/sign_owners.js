// Placed signs keep no owner and no linked container (Saro's Money's chest shop data, removed after it is written)
const $AbzaSignEntity = Java.loadClass('net.minecraft.world.level.block.entity.SignBlockEntity')
const $AbzaSignPlaceEvent = Java.loadClass('net.minecraftforge.event.level.BlockEvent$EntityPlaceEvent')
const $AbzaSignBus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS
const $AbzaSignPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')

$AbzaSignBus.addListener($AbzaSignPriority.LOWEST, false, $AbzaSignPlaceEvent, event => {
    var sign = event.getLevel().getBlockEntity(event.getPos())
    if (!(sign instanceof $AbzaSignEntity)) return
    var data = sign.getPersistentData()
    if (!data.contains('OwnerUUID')) return
    data.remove('OwnerUUID')
    data.remove('ContainerPos')
    sign.setChanged()
})
