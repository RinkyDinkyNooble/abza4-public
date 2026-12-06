// Blocks a fall may drop without damage, added by worn armour: per piece, added up over the pieces worn
const ARMOUR_SAFE_FALL = {
    'trol_armor:eods_helmet': 0.5,
    'trol_armor:eods_chestplate': 0.5,
    'trol_armor:eods_leggings': 0.5,
    'trol_armor:eods_boots': 0.5,
    'trol_armor:rigmk_1_helmet': 1,
    'trol_armor:rigmk_1_chestplate': 1,
    'trol_armor:rigmk_1_leggings': 1,
    'trol_armor:rigmk_1_boots': 1,
    'ad_astra:space_helmet': 2,
    'ad_astra:space_suit': 2,
    'ad_astra:space_pants': 2,
    'ad_astra:space_boots': 2,
    'ad_astra:netherite_space_helmet': 4,
    'ad_astra:netherite_space_suit': 4,
    'ad_astra:netherite_space_pants': 4,
    'ad_astra:netherite_space_boots': 4,
    'trol_armor:mk_1_helmet': 8,
    'trol_armor:mk_1_chestplate': 8,
    'trol_armor:mk_1_leggings': 8,
    'trol_armor:mk_1_boots': 8,
    'ad_astra:jet_suit_helmet': 16,
    'ad_astra:jet_suit': 16,
    'ad_astra:jet_suit_pants': 16,
    'ad_astra:jet_suit_boots': 16,
    'trol_armor:lowexo_helmet': 32,
    'trol_armor:lowexo_chestplate': 32,
    'trol_armor:lowexo_leggings': 32,
    'trol_armor:lowexo_boots': 32,
    'trol_armor:exo_helmet': 64,
    'trol_armor:exo_chestplate': 64,
    'trol_armor:exo_leggings': 64,
    'trol_armor:exo_boots': 64,
}

// The fall counts as that much shorter before its damage is worked out
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingFallEvent', event => {
    let entity = event.getEntity()
    let worn = [entity.headArmorItem, entity.chestArmorItem, entity.legsArmorItem, entity.feetArmorItem]
    let safe = 0
    worn.forEach(stack => { safe += ARMOUR_SAFE_FALL[String(stack.id)] || 0 })
    if (safe > 0) event.setDistance(Math.max(0, event.getDistance() - safe))
})
