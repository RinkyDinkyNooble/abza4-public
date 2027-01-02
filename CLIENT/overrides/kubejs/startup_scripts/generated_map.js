// Newly generated chunks, noted for the map (server_scripts/generated_map.js), in every dimension: each one when it is
// made, then passed on once the world saves it.
const $AbzaChunkMap = Java.loadClass('java.util.concurrent.ConcurrentHashMap')
const $AbzaChunkQueue = Java.loadClass('java.util.concurrent.LinkedBlockingQueue')

// The most chunks either list holds
const ABZA_NEW_CHUNKS_MOST = 65536

// Made and not saved yet, by 'dimension x z'
global.abzaNewChunks = new $AbzaChunkMap()
// Saved since, the oldest first, as the same text
global.abzaSavedChunks = new $AbzaChunkQueue()
// For the player's own map in single player (client_scripts/generated_map.js): each region of 32 by 32 chunks with new
// land, by 'dimension x z' of the region, and when its last chunk was saved
global.abzaMapRegions = new $AbzaChunkMap()

function abzaChunkName(event) {
    var pos = event.getChunk().getPos()
    return `${event.getLevel().dimension} ${pos.x} ${pos.z}`
}

ForgeEvents.onEvent('net.minecraftforge.event.level.ChunkEvent$Load', event => {
    if (!event.isNewChunk() || event.getLevel().isClientSide()) return
    if (global.abzaNewChunks.size() < ABZA_NEW_CHUNKS_MOST) global.abzaNewChunks.put(abzaChunkName(event), true)
})

ForgeEvents.onEvent('net.minecraftforge.event.level.ChunkDataEvent$Save', event => {
    if (global.abzaNewChunks.isEmpty()) return
    var name = abzaChunkName(event), saved = global.abzaSavedChunks
    if (global.abzaNewChunks.remove(name) && saved.size() < ABZA_NEW_CHUNKS_MOST) saved.offer(name)
})

// A world about to load: nothing of the one before it is left
ForgeEvents.onEvent('net.minecraftforge.event.server.ServerAboutToStartEvent', event => {
    global.abzaNewChunks.clear()
    global.abzaSavedChunks.clear()
    global.abzaMapRegions.clear()
})
