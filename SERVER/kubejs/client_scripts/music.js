// The server's orders for the music, handed to startup_scripts/music.js
NetworkEvents.dataReceived('abza_music', event => {
    global.ABZA_MUSIC_ORDERS += String(event.data.getString('order')) + '\n'
})
