// An empty server's land: while nobody is online The Hordes holds every world still (pauseEventServer), and a world that
// stands still unloads nothing. The chunks nothing asks for any more are unloaded and saved here meanwhile.

// time: milliseconds a tick this may take
const ABZA_EMPTY_SERVER = { time: 20 }

const $AbzaHordesConfig = Java.loadClass('net.smileycorp.hordes.config.HordeEventConfig')

ServerEvents.tick(event => {
    var server = event.server
    if (server.getPlayerCount() > 0 || !$AbzaHordesConfig.pauseEventServer.get()) return
    var until = Date.now() + ABZA_EMPTY_SERVER.time
    server.getAllLevels().forEach(level => {
        level.getChunkSource().tick(() => Date.now() < until, false)
    })
})
