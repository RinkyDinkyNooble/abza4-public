// A building's decorated pot broken by hand drops its finds, as one shot does (gun_breaks.js)
BlockEvents.broken('minecraft:decorated_pot', event => {
    if (event.player && event.player.isCreative()) return
    global.abzaSpillPot(event.level, event.block.pos)
})
