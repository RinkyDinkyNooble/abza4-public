// Health vials: permanent max health, part of what mob_stats.js counts as earned. The numbers are in
// startup_scripts/health_vials_table.js, the items in startup_scripts/health_vials.js.

// Max health a player has from vials, kept with the world by player
function abzaVialHealth(player) {
    return player.getServer().persistentData.getCompound('abza_vial_health').getInt(String(player.getStringUuid()))
}

function abzaSetVialHealth(player, health) {
    var data = player.getServer().persistentData
    var all = data.getCompound('abza_vial_health')
    if (health > 0) all.putInt(String(player.getStringUuid()), health)
    else all.remove(String(player.getStringUuid()))
    data.put('abza_vial_health', all)
    abzaRebuildHealth(player)
}

// A vial injected
global.abzaUseVial = (player, tier) => {
    var health = global.ABZA_HEALTH_VIALS[String(tier)].health
    abzaSetVialHealth(player, abzaVialHealth(player) + health)
    player.tell(Text.translate('abza_vials.used', String(health)).green())
    player.level.playSound(null, player.x, player.y, player.z, 'minecraft:entity.player.hurt_sweet_berry_bush', 'players', 1, 1)
    player.level.playSound(null, player.x, player.y, player.z, 'minecraft:entity.player.levelup', 'players', 0.5, 0.8)
}

// /abza vials <player>: their max health from vials; set <health> and reset change it
ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var vials = (ctx, change) => {
        var player = Arguments.PLAYER.getResult(ctx, 'player')
        if (change) abzaSetVialHealth(player, Math.max(0, change()))
        ctx.source.sendSystemMessage(Text.of(`${player.getUsername()}: ${abzaVialHealth(player)} max health from vials, ` +
            `${player.getMaxHealth()} in all`))
        return 1
    }
    event.register(Commands.literal('abza').requires(source => source.hasPermission(2))
        .then(Commands.literal('vials')
            .then(Commands.argument('player', Arguments.PLAYER.create(event))
                .executes(ctx => vials(ctx))
                .then(Commands.literal('set')
                    .then(Commands.argument('health', Arguments.INTEGER.create(event))
                        .executes(ctx => vials(ctx, () => Arguments.INTEGER.getResult(ctx, 'health')))))
                .then(Commands.literal('reset').executes(ctx => vials(ctx, () => 0))))))
})
