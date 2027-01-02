// When a player's next horde night comes (The Hordes), Ines's answer to it, and a night that is due kept through a login
//
// Hordes counts each player's own days of play. Once the day one is due has come (every fourth), it starts at the next midnight
// of the Overworld that the player is there for: from hordeStartTime on, hordeStartBuffer ticks long.
// abzaHordeNights(player): the nights until then: ABZA_HORDE_NOW while one is out for the player, 0 this night, 1 the one
//     after, and so on; ABZA_HORDE_NONE in peaceful. A night belongs to the day before it until ABZA_HORDE_DAWN
//
// Hordes moves a due day that has come on to the next fourth as its player logs in: it is put back to what it was as they left
// (abza_horde_next in the player's data), so a night that was due still comes
//
// /abza horde <player>: a dialog option's command, with @dp for the player: opens the dialog of ABZA_HORDE_SAYS that answers
const $AbzaHordeNightData = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')
const $AbzaHordeNightConfig = Java.loadClass('net.smileycorp.hordes.config.HordeEventConfig')
const $AbzaHordeNightUuid = Java.loadClass('java.util.UUID')
const $AbzaHordeNightUtil = Java.loadClass('noppes.npcs.NoppesUtilServer')
const $AbzaHordeNightDialogs = Java.loadClass('noppes.npcs.controllers.DialogController')

const ABZA_HORDE_NOW = -1, ABZA_HORDE_NONE = 99
// The time of day from which "tonight" is the coming night
const ABZA_HORDE_DAWN = 23000
// Ines's dialogs: while one is out, tonight, tomorrow night, in two nights, in three, later
const ABZA_HORDE_SAYS = { now: 1040, nights: [1041, 1042, 1043, 1044], later: 1045 }

function abzaHordeOf(player) {
    var uuid = $AbzaHordeNightUuid.fromString(String(player.getStringUuid()))
    return $AbzaHordeNightData.getData(player.server.getOverworld())['getEvent(java.util.UUID)'](uuid)
}

function abzaHordeNights(player) {
    var level = player.server.getOverworld(), horde = abzaHordeOf(player)
    if (String(level.getDifficulty().getKey()) == 'peaceful') return ABZA_HORDE_NONE
    if (horde.isActive()) return ABZA_HORDE_NOW
    var day = Number($AbzaHordeNightConfig.dayLength.get()), time = Number(level.getDayTime())
    var closes = Number($AbzaHordeNightConfig.hordeStartTime.get()) + Number($AbzaHordeNightConfig.hordeStartBuffer.get())
    var wait = Math.max(0, horde.getNextDay() * day - Number(horde.getCurrentTime(player)))
    return Math.max(0, Math.ceil((time + wait - closes) / day) - Math.floor((time + day - ABZA_HORDE_DAWN) / day))
}

function abzaHordeAnswer(player) {
    var npc = $AbzaHordeNightUtil.getEditingNpc(player)
    if (!npc) return
    var nights = abzaHordeNights(player)
    var id = nights == ABZA_HORDE_NOW ? ABZA_HORDE_SAYS.now : ABZA_HORDE_SAYS.nights[nights] || ABZA_HORDE_SAYS.later
    $AbzaHordeNightUtil.openDialog(player, npc, $AbzaHordeNightDialogs.instance.get(id))
}

PlayerEvents.loggedOut(event => {
    event.player.persistentData.putInt('abza_horde_next', abzaHordeOf(event.player).getNextDay())
})

PlayerEvents.loggedIn(event => {
    var player = event.player, data = player.persistentData
    if (!data.contains('abza_horde_next')) return
    var next = data.getInt('abza_horde_next')
    data.remove('abza_horde_next')
    player.server.scheduleInTicks(1, () => {
        var horde = abzaHordeOf(player)
        if (!horde.isActive() && next <= horde.getCurrentDay(player) && horde.getNextDay() > next) horde.setNextDay(next)
    })
})

ServerEvents.commandRegistry(event => {
    var Commands = event.commands, Arguments = event.arguments
    event.register(Commands.literal('abza').requires(source => source.hasPermission(2))
        .then(Commands.literal('horde').then(Commands.argument('player', Arguments.PLAYER.create(event)).executes(ctx => {
            abzaHordeAnswer(Arguments.PLAYER.getResult(ctx, 'player'))
            return 1
        }))))
})
