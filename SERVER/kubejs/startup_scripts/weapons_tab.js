// ABZA Weapons creative tab: ABZA's own guns tier by tier, then its melee weapons, its shields and its attachments.

// The first word of a tier's rounds, in the order of the tiers
const ABZA_TAB_ROUNDS = ['plains', 'snow', 'badlands', 'cinder', 'eden', 'umbra', 'interloper']

const ABZA_TAB_MELEE = [
    'ice_axe', 'splitting_maul',
    'billhook', 'scythe',
    'flint', 'stoker',
    'henbane', 'blackthorn',
    'saw_whet', 'nighthawk',
    'lancet', 'ribsplitter'
]

// Every gun of ABZA's as TaCZ's own tabs hold it, loaded; its tier is read from the round it fires
function abzaTabGuns() {
    var $Api = Java.loadClass('com.tacz.guns.api.TimelessAPI')
    var $Guns = Java.loadClass('com.tacz.guns.api.item.gun.AbstractGunItem')
    var $Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var types = Java.loadClass('com.tacz.guns.api.item.GunTabType').values()
    var rows = []
    for (var i = 0; i < types.length; i++) {
        $Guns.fillItemCategory(types[i]).forEach(stack => {
            var id = String(stack.nbt.getString('GunId'))
            if (!id.startsWith('abza:')) return
            var round = String($Api.getCommonGunIndex(new $Location(id)).get().getGunData().getAmmoId())
            var tier = ABZA_TAB_ROUNDS.indexOf(round.split(':')[1].split('_')[0])
            rows.push({ place: (tier < 0 ? ABZA_TAB_ROUNDS.length : tier) * 1000 + rows.length, stack: stack })
        })
    }
    return rows.sort((a, b) => a.place - b.place).map(row => row.stack)
}

// Every attachment of ABZA's by its id, which begins with its tier; the final bosses' come last
function abzaTabAttachments() {
    var $Attachments = Java.loadClass('com.tacz.guns.item.AttachmentItem')
    var types = Java.loadClass('com.tacz.guns.api.item.attachment.AttachmentType').values()
    var rows = []
    for (var i = 0; i < types.length; i++) {
        $Attachments.fillItemCategory(types[i]).forEach(stack => {
            var id = String(stack.nbt.getString('AttachmentId'))
            if (!id.startsWith('abza:')) return
            rows.push({ place: (id.startsWith('abza:legend_') ? '1' : '0') + id, stack: stack })
        })
    }
    return rows.sort((a, b) => a.place < b.place ? -1 : a.place > b.place ? 1 : 0).map(row => row.stack)
}

StartupEvents.registry('creative_mode_tab', event => {
    event.create('abza:weapons')
        .displayName(Text.of('ABZA Weapons'))
        .icon(() => Item.of('tacz:modern_kinetic_gun', '{GunId:"abza:thresher"}'))
        .content(() => abzaTabGuns()
            .concat(ABZA_TAB_MELEE.map(id => Item.of('lrtactical:melee', `{MeleeWeaponId:"abza:${id}"}`)))
            .concat(Object.keys(ABZA_SHIELDS).map(id => Item.of(`abza:${id}`)))
            .concat(abzaTabAttachments()))
})
