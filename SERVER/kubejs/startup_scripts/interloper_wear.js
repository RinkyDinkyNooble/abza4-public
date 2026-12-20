// E-X pieces (I and II) stand what eats other armour: Interloper's air (server_scripts/interloper_wear.js) and Ad Astra's
// acid rain, on any planet, wear none of them, whatever is worn with them. A full set, mixed or not, also keeps the rain
// off its wearer.
const $AbzaAcidRainEvent = Java.loadClass('earth.terrarium.adastra.api.events.AdAstraEvents$AcidRainTickEvent')
const $AbzaSpaceDamage = Java.loadClass('earth.terrarium.adastra.common.registry.ModDamageSources')
const $AbzaRainSounds = Java.loadClass('net.minecraft.sounds.SoundEvents')

// Starts of the item ids of the E-X pieces
const ABZA_EX_PIECES = ['trol_armor:lowexo_', 'trol_armor:exo_']

global.abzaExPiece = stack => {
    var id = String(stack.getId())
    return ABZA_EX_PIECES.some(start => id.indexOf(start) == 0)
}

// The rain's tick on one creature: false stops Ad Astra's own. With some E-X pieces on, its hit (3 damage and the hiss)
// is dealt here and their durability put back
$AbzaAcidRainEvent.register((level, entity) => {
    var pieces = [
        entity.getHeadArmorItem(), entity.getChestArmorItem(), entity.getLegsArmorItem(), entity.getFeetArmorItem()
    ].filter(stack => global.abzaExPiece(stack))
    if (pieces.length == 4) return false
    if (!pieces.length) return true
    var worn = pieces.map(stack => stack.getDamageValue())
    pieces.forEach(stack => stack.setDamageValue(0))
    var hurt = entity.attack($AbzaSpaceDamage.create(level, $AbzaSpaceDamage.ACID_RAIN), 3)
    pieces.forEach((stack, i) => stack.setDamageValue(worn[i]))
    if (hurt) entity.playSound($AbzaRainSounds.GENERIC_BURN, 0.4, 2 + Math.random() * 0.4)
    return false
})
