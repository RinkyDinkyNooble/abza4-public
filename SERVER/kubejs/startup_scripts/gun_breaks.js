// What a bullet breaks besides glass: decorated pots and light furniture that stores things. What it held drops
const $AbzaPotParams = Java.loadClass('net.minecraft.world.level.storage.loot.LootParams$Builder')
const $AbzaPotParam = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
const $AbzaPotSets = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParamSets')
const $AbzaPotVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const $AbzaPotBlock = Java.loadClass('net.minecraft.world.level.block.Block')
const $AbzaPotId = Java.loadClass('net.minecraft.resources.ResourceLocation')

const ABZA_POT = 'minecraft:decorated_pot'

// Boxes, nightstands, desk drawers and the seasoning rack
const ABZA_BULLET_FURNITURE = [
    'mdm:boxes',
    'mdm:bedroom_set_1grey_nightstand_1', 'mdm:bedroom_set_1grey_nightstand_2',
    'mdm:bedroom_set_1wengenightstand_1', 'mdm:bedroom_set_1wengenighstand_2',
    'mdm:bedroom_set_1whitenightstand_1', 'mdm:bedroom_set_1whitenighstand_2',
    'mdm:set_1_night_table',
    'mdm:office_set_1_desk_1_cabinet', 'mdm:office_set_1_desk_1_cabinet_var_2',
    'mdm:office_set_1_desk_1_cabinet_var_3', 'mdm:office_set_1_desk_1_cabinet_var_4',
    'mdm:seasoning_rack'
]

// Drops a pot's finds: the loot table its abza_loot names, rolled once. A pot without one holds nothing
global.abzaSpillPot = (level, pos) => {
    var pot = level.getBlockEntity(pos)
    if (!pot) return
    var data = pot.getPersistentData()
    var table = String(data.getString('abza_loot'))
    if (!table) return
    data.remove('abza_loot')
    var params = new $AbzaPotParams(level).withParameter($AbzaPotParam.ORIGIN, $AbzaPotVec.atCenterOf(pos)).create($AbzaPotSets.CHEST)
    level.getServer().getLootData().getLootTable(new $AbzaPotId(table)).getRandomItems(params)
        .forEach(stack => $AbzaPotBlock.popResource(level, pos, stack))
}

ForgeEvents.onEvent('com.tacz.guns.api.event.server.AmmoHitBlockEvent', event => {
    let level = event.getLevel()
    if (level.isClientSide()) return
    let id = String(event.getState().getBlock().id)
    if (id != ABZA_POT && !ABZA_BULLET_FURNITURE.includes(id)) return
    let pos = event.getHitResult().getBlockPos()
    if (String(level.getBlockState(pos).getBlock().id) != id) return
    if (id == ABZA_POT) global.abzaSpillPot(level, pos)
    level.destroyBlock(pos, false, event.getAmmo().getOwner())
})
