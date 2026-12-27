// Waypoints on Xaero's map for the places a player has been told of:
// - a written book that reaches a player's inventory with a place's coordinates in it tells them of that place
// - at a join the books they carry are read, and the marks prospero.js and unique_places.js keep of a letter or a call
//   they were given
// - a place told of is sent to the player's game (client_scripts/waypoints.js) at once, and again at each join until the
//   game answers that its waypoint was added
// - the world keeps each player's places by UUID (abza_waypoints): false once told of, true once added
const $AbzaWaypointCompound = Java.loadClass('net.minecraft.nbt.CompoundTag')

// Each place by its id: saved in the world as abza_<id>, named by waypoint.abza.<id> in the lang files, its dimension and
// the stage of its call from ABZA_PLACES (none: the Overworld, no call)
// - initials, colour: how it shows on the map (the colour by Xaero's name)
// - mark: what the player's data holds once they were given its letter
const ABZA_WAYPOINTS = {
    prospero: { initials: 'P', colour: 'BLUE', mark: 'abza_prospero_letter' },
    bunker: { initials: 'LD', colour: 'MAGENTA' },
    museum: { initials: 'BM', colour: 'GOLD' },
    lena_camp: { initials: 'LC', colour: 'DARK_GREEN' },
    dig_site: { initials: 'NS', colour: 'DARK_RED' },
    airfield: { initials: 'AC', colour: 'BROWN' },
    station: { initials: 'EL', colour: 'DARK_AQUA' },
    cinder_camp: { initials: 'BC', colour: 'DARK_GREEN' },
    cinder_observatory: { initials: 'OP', colour: 'DARK_PURPLE' },
    eden_camp: { initials: 'BC', colour: 'DARK_GREEN' },
    eden_colossus: { initials: 'OL', colour: 'DARK_PURPLE' },
    umbra_camp: { initials: 'BC', colour: 'DARK_GREEN' },
    umbra_slip: { initials: 'FO', colour: 'DARK_PURPLE' },
    interloper_camp: { initials: 'BC', colour: 'DARK_GREEN' },
    interloper_lab: { initials: 'ND', colour: 'DARK_AQUA' },
    interloper_crown: { initials: 'FM', colour: 'DARK_PURPLE' }
}

// Where a place is in this world, or null while it isn't known
function abzaWaypointSaved(server, id) {
    var saved = server.persistentData.getCompound('abza_' + id)
    return saved.contains('x') ? saved : null
}

function abzaWaypointPlace(id) {
    return ABZA_PLACES.find(place => place.id == id) || {}
}

// A player's places in the world's data
function abzaWaypointList(player) {
    var data = player.server.persistentData
    var uuid = String(player.getStringUuid())
    if (!data.contains('abza_waypoints')) data.put('abza_waypoints', new $AbzaWaypointCompound())
    var all = data.getCompound('abza_waypoints')
    if (!all.contains(uuid)) all.put(uuid, new $AbzaWaypointCompound())
    return all.getCompound(uuid)
}

function abzaWaypointSend(player, id) {
    var saved = abzaWaypointSaved(player.server, id)
    if (!saved) return
    var data = {
        id: id, dimension: abzaWaypointPlace(id).dimension || 'minecraft:overworld',
        x: saved.getInt('x'), z: saved.getInt('z'),
        initials: ABZA_WAYPOINTS[id].initials, colour: ABZA_WAYPOINTS[id].colour
    }
    if (saved.contains('y')) data.y = saved.getInt('y')
    player.sendData('abza_waypoint', data)
}

function abzaWaypointTell(player, id) {
    var list = abzaWaypointList(player)
    if (list.contains(id)) return
    list.putBoolean(id, false)
    abzaWaypointSend(player, id)
}

// Tells the player of each place whose coordinates a book holds, as the notes ("x 12, z 34") or the letter ("at 12, 34")
// write them
function abzaWaypointRead(player, stack) {
    if (stack.id != 'minecraft:written_book' || !stack.nbt) return
    var text = String(stack.nbt.get('pages'))
    Object.keys(ABZA_WAYPOINTS).forEach(id => {
        var saved = abzaWaypointSaved(player.server, id)
        if (!saved) return
        var x = saved.getInt('x'), z = saved.getInt('z')
        if (new RegExp(`(x ${x}, z|at ${x},) ${z}(?!\\d)`).test(text)) abzaWaypointTell(player, id)
    })
}

PlayerEvents.inventoryChanged('minecraft:written_book', event => abzaWaypointRead(event.player, event.item))

PlayerEvents.loggedIn(event => {
    var player = event.player
    var list = abzaWaypointList(player)
    Object.keys(ABZA_WAYPOINTS).forEach(id => {
        if (list.contains(id) && !list.getBoolean(id)) abzaWaypointSend(player, id)
    })
    Object.keys(ABZA_WAYPOINTS).forEach(id => {
        var mark = ABZA_WAYPOINTS[id].mark, call = abzaWaypointPlace(id).call
        if (!abzaWaypointSaved(player.server, id)) return
        if ((mark && player.getPersistentData().getBoolean(mark)) || (call && player.stages.has(call))) abzaWaypointTell(player, id)
    })
    var inventory = player.inventory
    for (var i = 0; i < inventory.getContainerSize(); i++) abzaWaypointRead(player, inventory.getItem(i))
})

// The player's game added one
NetworkEvents.dataReceived('abza_waypoint_added', event => {
    var id = String(event.data.getString('id'))
    var list = abzaWaypointList(event.player)
    if (list.contains(id)) list.putBoolean(id, true)
})
