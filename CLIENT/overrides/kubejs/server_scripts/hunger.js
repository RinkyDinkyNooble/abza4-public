// Each player's maximum hunger (20 and up), kept with the world by player, and the food level of those above 20: what
// they eat past the game's own 20, and a level something cut back to 20. Clicks and the amber vial are in
// startup_scripts/hunger.js.

// Players whose maximum is over 20: their food level and saturation at the end of the last tick
global.ABZA_HUNGRY = global.ABZA_HUNGRY || {}

global.abzaHungerMax = player => {
    var start = global.ABZA_HUNGER.start
    return Math.max(start, player.getServer().persistentData.getCompound('abza_max_hunger').getInt(String(player.getStringUuid())))
}

// The player's level as it is now, taken as right, and sent to their game
global.abzaHungerNoted = player => {
    var id = String(player.getStringUuid())
    var food = player.getFoodData(), max = global.abzaHungerMax(player)
    if (max > global.ABZA_HUNGER.start) {
        global.ABZA_HUNGRY[id] = { player: player, max: max, level: food.getFoodLevel(), saturation: food.getSaturationLevel() }
    } else delete global.ABZA_HUNGRY[id]
    player.resetSentInfo()
}

function abzaSetHunger(player, level, saturation) {
    var food = player.getFoodData()
    food.setFoodLevel(level)
    food.setSaturation(Math.min(level, saturation))
    global.abzaHungerNoted(player)
}

function abzaShowMaxHunger(player) {
    global.abzaHungerNoted(player)
    player.sendData('abza_hunger', { max: global.abzaHungerMax(player) })
}

function abzaSetMaxHunger(player, max) {
    var data = player.getServer().persistentData
    var all = data.getCompound('abza_max_hunger')
    if (max > global.ABZA_HUNGER.start) all.putInt(String(player.getStringUuid()), max)
    else all.remove(String(player.getStringUuid()))
    data.put('abza_max_hunger', all)
    var food = player.getFoodData()
    if (food.getFoodLevel() > max) abzaSetHunger(player, max, food.getSaturationLevel())
    abzaShowMaxHunger(player)
}

// A food eaten (startup_scripts/hunger.js): the level and saturation it should have given
global.abzaAte = (player, hunger, saturation) => {
    var last = global.ABZA_HUNGRY[String(player.getStringUuid())]
    if (!last || player.getFoodData().getFoodLevel() != Math.min(global.ABZA_HUNGER.start, last.level + hunger)) return
    abzaSetHunger(player, Math.min(last.max, last.level + hunger), last.saturation + hunger * saturation * 2)
}

// Anything else that feeds stops at 20, from above too: the level before it comes back. Feeding raises saturation, or
// holds it at 20; hunger lost does neither
ServerEvents.tick(event => {
    Object.keys(global.ABZA_HUNGRY).forEach(id => {
        var last = global.ABZA_HUNGRY[id], food = last.player.getFoodData()
        var level = food.getFoodLevel(), saturation = food.getSaturationLevel(), stop = global.ABZA_HUNGER.start
        if (level == stop && last.level > stop && (last.level - level > 2 || saturation > last.saturation || saturation == stop)) {
            abzaSetHunger(last.player, last.level, Math.max(saturation, last.saturation))
            return
        }
        last.level = level
        last.saturation = saturation
    })
})

// An amber vial injected
global.abzaUseAmberVial = player => {
    var more = global.ABZA_HUNGER.vial
    abzaSetMaxHunger(player, global.abzaHungerMax(player) + more)
    player.tell(Text.translate('abza_hunger.used', String(more)).green())
    player.level.playSound(null, player.x, player.y, player.z, 'minecraft:entity.player.hurt_sweet_berry_bush', 'players', 1, 1)
}

ServerEvents.loaded(event => { global.ABZA_HUNGRY = {} })
PlayerEvents.loggedIn(event => abzaShowMaxHunger(event.player))
PlayerEvents.respawned(event => abzaShowMaxHunger(event.player))
PlayerEvents.loggedOut(event => { delete global.ABZA_HUNGRY[String(event.player.getStringUuid())] })

// /abza hunger <player>: their maximum and level; set <maximum> and reset change the maximum
ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var hunger = (ctx, change) => {
        var player = Arguments.PLAYER.getResult(ctx, 'player'), rule = global.ABZA_HUNGER
        if (change) abzaSetMaxHunger(player, Math.max(rule.start, change()))
        var food = player.getFoodData()
        ctx.source.sendSystemMessage(Text.of(`${player.getUsername()}: hunger ${food.getFoodLevel()} of ${global.abzaHungerMax(player)}, ` +
            `saturation ${Math.round(food.getSaturationLevel() * 10) / 10}`))
        return 1
    }
    event.register(Commands.literal('abza').requires(source => source.hasPermission(2))
        .then(Commands.literal('hunger')
            .then(Commands.argument('player', Arguments.PLAYER.create(event))
                .executes(ctx => hunger(ctx))
                .then(Commands.literal('set')
                    .then(Commands.argument('maximum', Arguments.INTEGER.create(event))
                        .executes(ctx => hunger(ctx, () => Arguments.INTEGER.getResult(ctx, 'maximum')))))
                .then(Commands.literal('reset').executes(ctx => hunger(ctx, () => 0))))))
})
