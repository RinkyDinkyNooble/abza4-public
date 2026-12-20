// The hunger number (27/30) beside the food bar, shown once this player's maximum is over 20 and while the bar is. On a
// narrow screen it stands a row higher, clear of the gun's picture.
const ABZA_HUNGER_NUMBER = {
    x: 'floor($screenW/2)+92',
    y: '$screenH-if($screenW<476,53,38.5)',
    colour: '#FFB84D',
    shown: ''
}

ClientEvents.loggedIn(event => {
    global.ABZA_HUNGER.seen = global.ABZA_HUNGER.start
    ABZA_HUNGER_NUMBER.shown = ''
})

NetworkEvents.dataReceived('abza_hunger', event => {
    global.ABZA_HUNGER.seen = event.data.getInt('max')
})

// Painted again only when it changes
ClientEvents.tick(event => {
    var player = Client.player
    if (!player || !Client.gameMode) return
    var max = global.ABZA_HUNGER.seen, mount = player.getVehicle()
    var bar = max > global.ABZA_HUNGER.start && Client.gameMode.canHurtPlayer() && !(mount && mount.isLiving())
    var text = bar ? `${player.getFoodData().getFoodLevel()}/${max}` : ''
    if (text == ABZA_HUNGER_NUMBER.shown) return
    ABZA_HUNGER_NUMBER.shown = text
    player.paint({
        abza_hunger: text ? {
            type: 'text', draw: 'ingame', shadow: true, text: text,
            x: ABZA_HUNGER_NUMBER.x, y: ABZA_HUNGER_NUMBER.y, color: ABZA_HUNGER_NUMBER.colour
        } : { remove: true }
    })
})
