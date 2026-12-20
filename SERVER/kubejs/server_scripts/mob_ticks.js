// Far mobs' slowed ticks: Immersive Optimization's count of each world's ticks is kept in step with the server's, odd
// with odd and even with even. A mob looks for targets and starts walking only on every second server tick.
const $AbzaTickScheduler = Java.tryLoadClass('net.conczin.immersive_optimization.TickScheduler')

ServerEvents.tick(event => {
    var ticks = event.server.getTickCount()
    if (!$AbzaTickScheduler || ticks % 20 != 0) return
    $AbzaTickScheduler.INSTANCE.levelData.values().forEach(world => {
        if ((world.tick - ticks) % 2 != 0) world.tick = world.tick + 1
    })
})
