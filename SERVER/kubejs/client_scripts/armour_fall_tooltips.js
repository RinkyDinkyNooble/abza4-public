// Each armour piece's safe fall distance, under its stats
const ARMOUR_FALL_TOOLTIPS = {
    '0.5': ['trol_armor:eods_helmet', 'trol_armor:eods_chestplate', 'trol_armor:eods_leggings', 'trol_armor:eods_boots'],
    '1': ['trol_armor:rigmk_1_helmet', 'trol_armor:rigmk_1_chestplate', 'trol_armor:rigmk_1_leggings', 'trol_armor:rigmk_1_boots'],
    '2': ['ad_astra:space_helmet', 'ad_astra:space_suit', 'ad_astra:space_pants', 'ad_astra:space_boots'],
    '4': ['ad_astra:netherite_space_helmet', 'ad_astra:netherite_space_suit', 'ad_astra:netherite_space_pants', 'ad_astra:netherite_space_boots'],
    '8': ['trol_armor:mk_1_helmet', 'trol_armor:mk_1_chestplate', 'trol_armor:mk_1_leggings', 'trol_armor:mk_1_boots'],
    '16': ['ad_astra:jet_suit_helmet', 'ad_astra:jet_suit', 'ad_astra:jet_suit_pants', 'ad_astra:jet_suit_boots'],
    '32': ['trol_armor:lowexo_helmet', 'trol_armor:lowexo_chestplate', 'trol_armor:lowexo_leggings', 'trol_armor:lowexo_boots'],
    '64': ['trol_armor:exo_helmet', 'trol_armor:exo_chestplate', 'trol_armor:exo_leggings', 'trol_armor:exo_boots'],
}

ItemEvents.tooltip(event => {
    Object.keys(ARMOUR_FALL_TOOLTIPS).forEach(blocks => {
        event.add(ARMOUR_FALL_TOOLTIPS[blocks], Text.translate('tooltip.abza.armour.fall_damage', blocks).blue())
    })
})
