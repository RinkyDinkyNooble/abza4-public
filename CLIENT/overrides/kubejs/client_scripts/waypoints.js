// The places the server tells this player of (server_scripts/waypoints.js), added to Xaero's Minimap as waypoints:
// - each in the list of its own dimension, in the set shown there, named by waypoint.abza.<id> in the lang files, and
//   saved in Xaero's own file; a waypoint already standing at its coordinates is left as it is
// - after a join they wait until Xaero has opened this world's list, looking once a second for a minute at most
// - the server is told of each one added
const $AbzaWaypointKey = Java.loadClass('net.minecraft.resources.ResourceKey')
const $AbzaWaypointRegistries = Java.loadClass('net.minecraft.core.registries.Registries')
const $AbzaWaypointLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

const ABZA_WAYPOINT_WAIT = { ticks: 20, tries: 60 }
const ABZA_WAYPOINT_QUEUE = { places: [], tries: 0, waiting: false }

// Xaero's list of a dimension in the world being played, or null while the world isn't open yet
function abzaWaypointWorld(session, dimension) {
    var worlds = session.getWorldManager()
    var here = worlds.getAutoWorld()
    if (!here) return null
    var key = $AbzaWaypointKey.create($AbzaWaypointRegistries.DIMENSION, new $AbzaWaypointLocation(dimension))
    var folder = session.getDimensionHelper().getDimensionDirectoryName(key)
    var container = worlds.getWorldContainer(session.getWorldState().getAutoRootContainerPath().resolve(folder))
    if (container.equals(here.getContainer())) return here
    return container.getFirstWorldConnectedTo(here) || container.getFirstWorld() ||
        container.addWorld(session.getWorldStateUpdater().getPotentialWorldNode(key, false))
}

// Adds a place's waypoint; false while Xaero isn't ready
function abzaWaypointAdd(place) {
    var session = Java.loadClass('xaero.hud.minimap.BuiltInHudModules').MINIMAP.getCurrentSession()
    var world = session ? abzaWaypointWorld(session, place.dimension) : null
    if (!world) return false
    var stands = false
    world.getIterableWaypointSets().forEach(set => set.getWaypoints().forEach(point => {
        if (point.getX() == place.x && point.getZ() == place.z) stands = true
    }))
    if (stands) return true
    var Waypoint = Java.loadClass('xaero.common.minimap.waypoints.Waypoint')
    var colour = Java.loadClass('xaero.hud.minimap.waypoint.WaypointColor').valueOf(place.colour)
    var purpose = Java.loadClass('xaero.hud.minimap.waypoint.WaypointPurpose').NORMAL
    world.getCurrentWaypointSet().add(new Waypoint(place.x, place.y, place.z, 'waypoint.abza.' + place.id, place.initials,
        colour, purpose, false, place.high))
    session.getWorldManagerIO().saveWorld(world)
    return true
}

function abzaWaypointsAdd() {
    var queue = ABZA_WAYPOINT_QUEUE
    try {
        queue.places = queue.places.filter(place => {
            if (!abzaWaypointAdd(place)) return true
            Client.player.sendData('abza_waypoint_added', { id: place.id })
            return false
        })
    } catch (error) {
        console.warn('waypoints.js: Xaero\'s Minimap took no waypoint: ' + error)
        queue.places = []
    }
    if (!queue.places.length || queue.waiting) return
    if (++queue.tries > ABZA_WAYPOINT_WAIT.tries) {
        queue.places = []
        return
    }
    queue.waiting = true
    Client.scheduleInTicks(ABZA_WAYPOINT_WAIT.ticks, () => {
        queue.waiting = false
        abzaWaypointsAdd()
    })
}

NetworkEvents.dataReceived('abza_waypoint', event => {
    if (!Platform.isLoaded('xaerominimap')) return
    var data = event.data
    ABZA_WAYPOINT_QUEUE.places.push({
        id: String(data.getString('id')), dimension: String(data.getString('dimension')),
        x: data.getInt('x'), y: data.getInt('y'), z: data.getInt('z'), high: data.contains('y'),
        initials: String(data.getString('initials')), colour: String(data.getString('colour'))
    })
    ABZA_WAYPOINT_QUEUE.tries = 0
    abzaWaypointsAdd()
})

// Another world's places are dropped
function abzaWaypointsForget() {
    ABZA_WAYPOINT_QUEUE.places = []
    ABZA_WAYPOINT_QUEUE.tries = 0
}
ClientEvents.loggedIn(event => abzaWaypointsForget())
ClientEvents.loggedOut(event => abzaWaypointsForget())
