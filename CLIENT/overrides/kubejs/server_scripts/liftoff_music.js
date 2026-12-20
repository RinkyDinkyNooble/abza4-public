// When a player hears the lift-off music (settings in startup_scripts/liftoff_music.js): at each launch until they
// first reach the planet screen in a rocket
const $AbzaLiftoffRocket = Java.loadClass('earth.terrarium.adastra.common.entities.vehicles.Rocket')
const $AbzaLiftoffPlanets = Java.loadClass('earth.terrarium.adastra.common.menus.PlanetsMenu')
const ABZA_LIFTOFF_STAGE = 'abza_liftoff_heard'

// The rocket each player's music was started for, by UUID
const ABZA_LIFTOFF_RIDES = {}

function abzaLiftoffRide(player) {
    var uuid = String(player.getStringUuid())
    var rocket = player.getVehicle()
    if (!(rocket instanceof $AbzaLiftoffRocket)) {
        delete ABZA_LIFTOFF_RIDES[uuid]
        return
    }
    if (player.stages.has(ABZA_LIFTOFF_STAGE)) return
    if (player.containerMenu instanceof $AbzaLiftoffPlanets) {
        player.stages.add(ABZA_LIFTOFF_STAGE)
        return
    }
    if (ABZA_LIFTOFF_RIDES[uuid] === rocket.getId()) return
    var counting = rocket.isLaunching() && rocket.launchTicks() <= global.ABZA_LIFTOFF_MUSIC.countdown
    if (!counting && !rocket.hasLaunched()) return
    ABZA_LIFTOFF_RIDES[uuid] = rocket.getId()
    player.sendData('abza_liftoff_music', { rocket: rocket.getId() })
}

ServerEvents.tick(event => {
    event.server.getPlayerList().getPlayers().forEach(player => abzaLiftoffRide(player))
})

PlayerEvents.loggedOut(event => {
    delete ABZA_LIFTOFF_RIDES[String(event.player.getStringUuid())]
})

// /liftoffMusic play: the track without a rocket; stop: fades it out; reset: the next launch plays it again
ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var orders = {
        play: player => {
            player.sendData('abza_liftoff_music', { rocket: -1 })
            return 'Lift-off music: playing.'
        },
        stop: player => {
            player.sendData('abza_liftoff_music', { stop: true })
            return 'Lift-off music: fading out.'
        },
        reset: player => {
            player.stages.remove(ABZA_LIFTOFF_STAGE)
            return 'Lift-off music: it plays again at your next launch.'
        }
    }
    Object.keys(orders).forEach(name => {
        event.register(Commands.literal('liftoffMusic').requires(source => source.hasPermission(2))
            .then(Commands.literal(name).executes(ctx => {
                var player = ctx.source.getPlayer()
                if (!player) return 0
                ctx.source.sendSystemMessage(Text.of(orders[name](player)))
                return 1
            })))
    })
})
