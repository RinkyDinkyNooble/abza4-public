// Eden's guns slow the creatures their bullets hit: Slowness II for 2 seconds. Only a player's own shot does it, and never
// to a final boss. The guns are own_guns_table.js's
const ABZA_EDEN_SLOW = { tier: 6, ticks: 40, amplifier: 1 }
const $AbzaEdenEffect = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const $AbzaEdenEffects = Java.loadClass('net.minecraft.world.effect.MobEffects')

ForgeEvents.onEvent('com.tacz.guns.api.event.common.EntityHurtByGunEvent$Post', event => {
    var traits = global.ABZA_GUN_TRAITS
    if (!traits || traits[String(event.getGunId())] != ABZA_EDEN_SLOW.tier) return
    if (String(event.getLogicalSide()) != 'SERVER' || !(event.getAttacker() instanceof $AbzaPlayer)) return
    var target = event.getHurtEntity()
    if (!(target instanceof $AbzaMob)) return
    var row = abzaMobRow(target)
    if (row && row[1] == 'final') return
    target.addEffect(new $AbzaEdenEffect($AbzaEdenEffects.MOVEMENT_SLOWDOWN, ABZA_EDEN_SLOW.ticks, ABZA_EDEN_SLOW.amplifier))
})
