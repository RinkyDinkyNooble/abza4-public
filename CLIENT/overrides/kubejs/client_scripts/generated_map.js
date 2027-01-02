// Generated land on the player's own map in single player, with or without them near: Xaero's World Map reads a region
// from the save again, the next time it shows it, once new chunks were saved in it
// - the regions come from server_scripts/generated_map.js, which runs in the same game
// - only those of the dimension the map is open on; the others wait until it is on theirs
// - nothing on a server or in a world opened to LAN, where Unified Xaero Worldmap draws the map its players share
// - after an error it stays off until the game is started again

// ticks: how often the list is looked at. Milliseconds:
// - quiet: a region is passed on once no new chunk was saved in it for this long
// - again: and not again before this long, however many come
const ABZA_OWN_MAP = { ticks: 100, quiet: 10000, again: 180000 }
// Xaero's number for the map of the surface, beside those of its caves
const ABZA_OWN_MAP_SURFACE = 2147483647

// marked: when each region was last passed on, by 'dimension x z'
const ABZA_OWN_MAP_STATE = { off: !Platform.isLoaded('xaeroworldmap'), ticks: 0, marked: {} }

// Xaero's map while it is open on a dimension of this world's save and not busy with another one, else null
function abzaOwnMapOpen() {
    var session = Java.loadClass('xaero.map.WorldMapSession').getCurrentSession()
    if (!session || !session.isUsable()) return null
    var map = session.getMapProcessor()
    if (map.isFinalizing() || !map.isMapWorldUsable() || map.isWaitingForWorldUpdate() || map.isWritingPaused()) return null
    if (map.isCurrentMapLocked() || !map.getMapSaveLoad().isRegionDetectionComplete()) return null
    var world = map.getMapWorld(), here = world.getCurrentDimension()
    if (!here || here != world.getFutureDimension() || world.isCacheOnlyMode()) return null
    return here.isUsingWorldSave() && here.isFutureUsingWorldSaveUnsynced() ? map : null
}

function abzaOwnMapMark(map) {
    var dimension = String(map.getMapWorld().getCurrentDimensionId().location()), now = Date.now()
    var marked = ABZA_OWN_MAP_STATE.marked, regions = global.abzaMapRegions
    regions.forEach((key, saved) => {
        var part = String(key).split(' ')
        if (part[0] != dimension || now - saved < ABZA_OWN_MAP.quiet || now - (marked[key] || 0) < ABZA_OWN_MAP.again) return
        // Off the list first: a chunk saved from here on puts the region back on it
        regions.remove(key)
        var region = map.getLeafMapRegion(ABZA_OWN_MAP_SURFACE, Number(part[1]), Number(part[2]), true)
        if (!region) {
            regions.putIfAbsent(key, saved)
            return
        }
        region.setOutdatedWithOtherLayers(true)
        region.setHasHadTerrain()
        marked[key] = now
    })
}

ClientEvents.tick(event => {
    var state = ABZA_OWN_MAP_STATE
    if (state.off || ++state.ticks % ABZA_OWN_MAP.ticks != 0 || global.abzaMapRegions.isEmpty()) return
    state.off = true
    try {
        var map = abzaOwnMapOpen()
        if (map) abzaOwnMapMark(map)
        state.off = false
    } catch (error) {
        console.warn('generated_map.js: Xaero\'s World Map took no new land: ' + error)
    }
})

// Another world, another list
ClientEvents.loggedIn(event => { ABZA_OWN_MAP_STATE.marked = {} })
