// Interloper wears armour down: every third second a player spends on the planet outside a room with air, each piece of
// armour they wear loses 1 durability. E-X pieces lose none, whatever is worn with them
// (startup_scripts/interloper_wear.js), nor does anything on players in creative or spectator mode. A piece at a quarter of
// its durability or less is announced in chat before it wears any further, once for each stay on the planet.
const $AbzaWearAir = Java.loadClass('earth.terrarium.adastra.api.systems.OxygenApi')

const ABZA_WEAR = {
    dimension: 'abza:interloper',
    every: 3,                                                   // seconds outside for each point of durability
    amount: 1,
    warn: 0.25,                                                 // share of durability left
    mark: 'abza_wear_warned',                                   // on a piece that has been announced
    outside: {}                                                 // seconds outside by player UUID, for those on the planet
}

// What a player wears, each with the entity event that shows and sounds it breaking: [[stack, event], ...]
function abzaWearPieces(player) {
    return [
        [player.getHeadArmorItem(), 49], [player.getChestArmorItem(), 50],
        [player.getLegsArmorItem(), 51], [player.getFeetArmorItem(), 52]
    ]
}

function abzaWearMarked(stack) {
    var tag = stack.getNbt()
    return tag ? tag.getBoolean(ABZA_WEAR.mark) : false
}

function abzaWearUnmark(stack) {
    if (abzaWearMarked(stack)) stack.getNbt().remove(ABZA_WEAR.mark)
}

function abzaWearPiece(player, stack, breakEvent) {
    if (stack.isEmpty() || !stack.isDamageableItem() || global.abzaExPiece(stack)) return
    var left = (stack.getMaxDamage() - stack.getDamageValue()) / stack.getMaxDamage()
    if (left > ABZA_WEAR.warn) {
        abzaWearUnmark(stack)
    } else if (!abzaWearMarked(stack)) {
        stack.getOrCreateTag().putBoolean(ABZA_WEAR.mark, true)
        player.tell(Text.translate('message.abza.interloper_wear', stack.getHoverName(), String(Math.ceil(left * 100))).red())
        return
    }
    stack.hurtAndBreak(ABZA_WEAR.amount, player, broken => player.getLevel().broadcastEntityEvent(player, breakEvent))
}

// One second of a player on the planet; the seconds they've been outside, before it and after it
function abzaWearSecond(player, seconds) {
    var pieces = abzaWearPieces(player)
    if (seconds === undefined) {
        pieces.forEach(piece => abzaWearUnmark(piece[0]))
        seconds = 0
    }
    if (player.isCreative() || player.isSpectator() || !player.isAlive()) return seconds
    if ($AbzaWearAir.API['hasOxygen(net.minecraft.world.entity.Entity)'](player)) return seconds
    seconds++
    if (seconds % ABZA_WEAR.every == 0) pieces.forEach(piece => abzaWearPiece(player, piece[0], piece[1]))
    return seconds
}

ServerEvents.tick(event => {
    if (event.server.getTickCount() % 20 != 0) return
    var level = event.server.getLevel(ABZA_WEAR.dimension)
    var outside = {}
    if (level) {
        level.players.forEach(player => {
            var id = String(player.getStringUuid())
            outside[id] = abzaWearSecond(player, ABZA_WEAR.outside[id])
        })
    }
    ABZA_WEAR.outside = outside
})
