// The people of the camps in ABZA_NIGHT_GUNS take up weapons on a horde night, and put them away in the morning
//
// Every few seconds: at night, with a horde (The Hordes) out for a player near a camp, each of its people without a weapon
// or a name of the story's is given their faction's kit (npc_kits.js) at their region's tier. What they were is kept
// on them (abza_night in their persistent data: the night's number, their stats, movement, hands and search range) and put
// back once that night is over, or as they load after it, dead or alive.
const $AbzaNightApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaNightTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaNightAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const $AbzaNightNpcs = Java.loadClass('noppes.npcs.CustomNpcs')

const ABZA_NIGHT_GUNS = {
    places: ['lena_camp', 'airfield'],                  // of ABZA_TALK_PLACES (npc_people.js)
    kits: { 1: 'survivor_guard', 2: 'corps_rifle' },    // by faction, of ABZA_NPC_KITS
    roles: [0, 1],                                      // CustomNPCs' roles of those who take one up: 0 none, 1 a trader
    near: 64,                                           // blocks from a player to one of the camp's people
    dusk: 13000, dawn: 1200,                            // times of day: a horde of midnight is over by this dawn
    every: 100,                                         // ticks from one look to the next
    lines: {                                            // said aloud by one of them as they do
        lena_camp: ['Everybody up. I can hear them in the snow.', "I'm awake. Pass me mine.", "Stay by the stove. We'll do this."],
        airfield: ["On your feet. They're coming across the sand.", 'Leave the engine. Get your weapon.', 'Lights on. I want to see them coming.']
    }
}
Object.keys(ABZA_NIGHT_GUNS.kits).forEach(faction => {
    var kit = ABZA_NIGHT_GUNS.kits[faction]
    if (!global.ABZA_NPC_KITS[kit]) console.error(`night_guns.js: no NPC kit ${kit}`)
})

// The number of the night it is now, or null by day
function abzaNightNow(server) {
    var time = Number(server.getOverworld().getDayTime()), hour = time % 24000
    if (hour >= ABZA_NIGHT_GUNS.dawn && hour < ABZA_NIGHT_GUNS.dusk) return null
    return Math.floor((time - ABZA_NIGHT_GUNS.dawn) / 24000)
}

// Whether an NPC holds a weapon for a night other than this one
function abzaNightOver(entity, night) {
    var data = entity.getPersistentData()
    return data.contains('abza_night') && (night === null || data.getCompound('abza_night').getInt('night') != night)
}

function abzaNightTakes(one) {
    var data = one.npc.getStoreddata(), entity = one.entity
    if (!entity.isAlive() || data.has('abza_kit') || data.has('abza_cast') || entity.getPersistentData().contains('abza_night')) return false
    return ABZA_NIGHT_GUNS.roles.indexOf(Number(entity.role.getType())) >= 0 && entity.job.getType() == ABZA_NPC_NO_JOB &&
        !!global.ABZA_NPC_KITS[ABZA_NIGHT_GUNS.kits[Number(one.npc.getFaction().getId())]]
}

function abzaNightArm(server, one, night) {
    var entity = one.entity, before = new $AbzaNightTag()
    before.putInt('night', night)
    before.put('stats', entity.stats.save(new $AbzaNightTag()))
    before.put('ais', entity.ais.save(new $AbzaNightTag()))
    before.put('hands', entity.inventory.save(new $AbzaNightTag()))
    before.putDouble('follow', entity.getAttribute($AbzaNightAttributes.FOLLOW_RANGE).getBaseValue())
    entity.getPersistentData().put('abza_night', before)
    abzaArmNpcs(server.createCommandSourceStack(), [entity], ABZA_NIGHT_GUNS.kits[Number(one.npc.getFaction().getId())], null)
}

// loaded: as it loads, when CustomNPCs gives everybody the config's search range
function abzaNightDisarm(npc, loaded) {
    var entity = npc.getMCEntity(), data = entity.getPersistentData(), before = data.getCompound('abza_night')
    abzaClearKit(npc)
    npc.getStoreddata().remove('abza_tier')
    entity.stats.readToNBT(before.getCompound('stats'))
    entity.ais.readToNBT(before.getCompound('ais'))
    entity.inventory.load(before.getCompound('hands'))
    entity.getAttribute($AbzaNightAttributes.FOLLOW_RANGE).setBaseValue(loaded ? $AbzaNightNpcs.NpcNavRange : before.getDouble('follow'))
    entity.updateAI = true
    if (entity.isAlive()) {
        entity.setTarget(null)
        npc.setHealth(Math.min(entity.getHealth(), entity.getMaxHealth()))
    }
    data.remove('abza_night')
    npc.updateClient()
}

// A player near some of a camp's people with a horde night's horde out for them, or null
function abzaNightPlayer(server, people) {
    var found = null, reach = ABZA_NIGHT_GUNS.near * ABZA_NIGHT_GUNS.near
    server.getPlayerList().getPlayers().forEach(player => {
        if (found || !player.isAlive() || player.isSpectator()) return
        var near = people.some(one => String(one.entity.getLevel().getDimension()) == String(player.level.getDimension()) &&
            player.distanceToEntitySqr(one.entity) <= reach)
        if (!near) return
        var horde = abzaHordeOf(player)
        if (horde.isActive() && !global.abzaEventHorde(horde)) found = player
    })
    return found
}

function abzaNightLook(server) {
    var night = abzaNightNow(server)
    ABZA_NIGHT_GUNS.places.forEach(place => {
        var people = abzaTalkPeople(place, true)
        people.filter(one => abzaNightOver(one.entity, night)).forEach(one => abzaNightDisarm(one.npc, false))
        if (night === null || !people.length) return
        var player = abzaNightPlayer(server, people)
        if (!player) return
        var first = !people.some(one => one.entity.getPersistentData().contains('abza_night'))
        var taking = people.filter(abzaNightTakes)
        taking.forEach(one => abzaNightArm(server, one, night))
        if (!first || !taking.length) return
        taking.sort((a, b) => player.distanceToEntitySqr(a.entity) - player.distanceToEntitySqr(b.entity))
        abzaTalkSay(taking[0], abzaTalkPick(ABZA_NIGHT_GUNS.lines[place]))
    })
}

ServerEvents.tick(event => {
    if (event.server.getTickCount() % ABZA_NIGHT_GUNS.every == 53) abzaNightLook(event.server)
})

;['customnpcs:customnpc', 'customnpcs:customnpcalex'].forEach(type => EntityEvents.spawned(type, event => {
    if (abzaNightOver(event.entity, abzaNightNow(event.server))) abzaNightDisarm($AbzaNightApi.Instance().getIEntity(event.entity), true)
}))
