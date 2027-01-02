// TaCZ's and LR Tactical's creative tabs: only ABZA's guns, attachments and rounds, no flash or smoke grenades

// Item -> the NBT key that names what it is
const ABZA_TAB_KEYS = {
    'tacz:modern_kinetic_gun': 'GunId',
    'tacz:attachment': 'AttachmentId',
    'tacz:ammo': 'AmmoId',
    'lrtactical:throwable': 'ThrowableId'
}
const ABZA_TAB_OUT = ['lrtactical:flash_grenade', 'lrtactical:smoke_grenade']

function abzaTabOut(stack) {
    var key = ABZA_TAB_KEYS[String(stack.id)]
    if (!key || !stack.nbt) return false
    var id = String(stack.nbt.getString(key))
    return id.startsWith('tacz:') || ABZA_TAB_OUT.indexOf(id) >= 0
}

const ABZA_TABS_CUT = ['pistol', 'sniper', 'rifle', 'shotgun', 'smg', 'rpg', 'mg', 'scope', 'muzzle', 'stock', 'grip', 'extended_mag', 'laser', 'ammo',
    'other'].map(tab => `tacz:${tab}`).concat('lrtactical:throwable')
ABZA_TABS_CUT.forEach(tab => StartupEvents.modifyCreativeTab(tab, event => event.remove(Ingredient.custom(stack => abzaTabOut(stack)))))
