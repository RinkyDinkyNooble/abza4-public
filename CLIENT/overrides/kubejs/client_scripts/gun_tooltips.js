// priority: -1
// Gun tooltips: damage, headshot, armour piercing, fire rate, range, pierce, movement, condition and jamming,
// read from each gun's data with its attachments counted. TaCZ's own parts are hidden through the gun's
// HideFlags (its bits: description 1, ammo 2, base 4, extra 8, attachment tip 16, gun pack 32), keeping the
// ammo part and Gun Durability's jam chance line. Runs after item_tooltips.js, so the spacer sits above the
// tier lines. Labels and phrases are lang keys (tooltip.abza.gun.*), numbers their arguments.
// An attachment only a final boss drops names that boss's tier under its name (own_guns_table.js, ABZA_LEGENDARY).
const TimelessAPI = Java.loadClass('com.tacz.guns.api.TimelessAPI')
const AttachmentDataUtils = Java.loadClass('com.tacz.guns.util.AttachmentDataUtils')
const SyncConfig = Java.loadClass('com.tacz.guns.config.sync.SyncConfig')
const GunDurabilityData = Java.loadClass('mod.cdv.gdb.DataLookup')
const GunResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

const GUN_HIDE_FLAGS = 1 | 4 | 8 | 16 | 32

// Each stat's label colour, by group: damage warm reds, fire rate amber, range blues, movement greens,
// condition purples. Values are white.
const GUN_KEY_COLOURS = {
    'damage': 0xE8826F,
    'explosion': 0xE89A5C,
    'headshot': 0xE07A9A,
    'armour_piercing': 0xD4A373,
    'fire_rate': 0xE6C86E,
    'full_damage': 0x7FB8E6,
    'pierces': 0x6CCFC8,
    'speed': 0x8FD17A,
    'aiming': 0xA9CF8C,
    'reloading': 0x7DBF9A,
    'condition': 0xB49BE0,
    'jams_below': 0xC98BD6
}
const GUN_TEXT = 'tooltip.abza.gun.'
const GUN_TRAIT_COLOUR = 0xE3D8A0

function trimmed(value) {
    return String(Math.round(value * 100) / 100)
}

function signedPercent(value) {
    const rounded = Math.round(value * 1000) / 10
    return (rounded > 0 ? '+' : '') + rounded + '%'
}

function statLine(parts) {
    let line = Text.empty()
    parts.forEach((part, i) => {
        if (i > 0) line = line.append(Text.darkGray(' · '))
        const colour = GUN_KEY_COLOURS[part[0]]
        const label = Text.translate(GUN_TEXT + part[0]).append(Text.of(' '))
        const key = colour ? label.color(colour) : Text.gray(label)
        line = line.append(key).append(Text.white(part[1]))
    })
    return line
}

ItemEvents.tooltip(event => {
    event.addAdvanced('tacz:modern_kinetic_gun', (item, advanced, text) => {
        const tag = item.nbt
        if (!tag || !tag.contains('GunId')) return
        const index = TimelessAPI.getCommonGunIndex(new GunResourceLocation(tag.getString('GunId')))
        if (!index.isPresent()) return
        if (tag.getInt('HideFlags') != GUN_HIDE_FLAGS) tag.putInt('HideFlags', GUN_HIDE_FLAGS)
        const data = index.get().getGunData()
        const bullet = data.getBulletData()
        const extra = bullet.getExtraDamage()

        // Spacer below Gun Durability's jam chance line
        text.add(1, Text.empty())

        // Damage, pellets and explosion
        let damage = trimmed(AttachmentDataUtils.getDamageWithAttachment(item, data))
        if (bullet.getBulletAmount() > 1) damage = Text.translate(GUN_TEXT + 'pellets', damage, String(bullet.getBulletAmount()))
        const damageParts = [['damage', damage]]
        const explosion = bullet.getExplosionData()
        if (explosion && (explosion.isExplode() || AttachmentDataUtils.isExplodeEnabled(item, data))) {
            damageParts.push(['explosion', trimmed(explosion.getDamage() * SyncConfig.DAMAGE_BASE_MULTIPLIER.get())])
        }
        text.add(statLine(damageParts))

        // Headshot and armour piercing
        text.add(statLine([
            ['headshot', '×' + trimmed(AttachmentDataUtils.getHeadshotMultiplier(item, data))],
            ['armour_piercing', Math.round(AttachmentDataUtils.getArmorIgnoreWithAttachment(item, data) * 100) + '%']
        ]))

        // Fire rate, full damage range and pierce
        const handling = [['fire_rate', Text.translate(GUN_TEXT + 'per_minute', String(data.getRoundsPerMinute()))]]
        const falloff = extra ? extra.getDamageAdjust() : null
        if (falloff && !falloff.isEmpty()) {
            const distance = falloff.getFirst().getDistance()
            handling.push(['full_damage', distance > 100000 ? Text.translate(GUN_TEXT + 'any_range')
                : Text.translate(GUN_TEXT + 'to_blocks', String(Math.round(distance)))])
        }
        text.add(statLine(handling))
        if (bullet.getPierce() > 1) text.add(statLine([['pierces', Text.translate(GUN_TEXT + 'up_to_mobs', String(bullet.getPierce()))]]))

        // What sets its tier's guns apart (own_guns_table.js)
        const trait = (global.ABZA_GUN_TRAITS || {})[String(tag.getString('GunId'))]
        if (trait) text.add(Text.translate(GUN_TEXT + 'trait_' + trait).color(GUN_TRAIT_COLOUR))

        // Movement: the weight slowdown times the gun's holding, aiming or reloading value
        const weightFactor = 1 - AttachmentDataUtils.getWightWithAttachment(item, data) * SyncConfig.WEIGHT_SPEED_MULTIPLIER.get()
        const move = data.getMoveSpeed()
        text.add(statLine([
            ['speed', signedPercent(weightFactor * (1 + move.getBaseMultiplier()) - 1)],
            ['aiming', signedPercent(weightFactor * (1 + move.getAimMultiplier()) - 1)],
            ['reloading', signedPercent(weightFactor * (1 + move.getReloadMultiplier()) - 1)]
        ]))

        // Condition and when jamming starts
        if (item.getMaxDamage() > 0) {
            const condition = [['condition', Math.round((1 - item.getDamageValue() / item.getMaxDamage()) * 100) + '%']]
            const durability = GunDurabilityData.getModifiers(item)
            if (durability && durability.jam()) condition.push(['jams_below', Math.round(durability.jamThreshold() * 100) + '%'])
            text.add(statLine(condition))
        }
    })

    event.addAdvanced('tacz:attachment', (item, advanced, text) => {
        const tag = item.nbt
        const bosses = global.ABZA_LEGENDARY
        if (!tag || !bosses) return
        const attachment = String(tag.getString('AttachmentId'))
        const tier = Object.keys(bosses).find(region => bosses[region] == attachment)
        if (tier) text.add(1, Text.translate('tooltip.abza.attachment.final_boss', tier).color(GUN_TRAIT_COLOUR))
    })
})
