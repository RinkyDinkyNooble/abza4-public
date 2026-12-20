// The server's orders for the lift-off music, handed to startup_scripts/liftoff_music.js
NetworkEvents.dataReceived('abza_liftoff_music', event => {
    global.ABZA_LIFTOFF_ORDER = event.data.contains('rocket') ? 'start ' + event.data.getInt('rocket') : 'stop'
})
