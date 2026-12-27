// Space suits on the people of an airless world: an NPC of a good faction (ABZA_NPC_DEATH_POINTS) wears one while it
// stands in the open on a world of ABZA_SUIT_WORLDS, checked each time it is placed or loads. In a closed room, or on
// any other world, it takes off a suit it was given here.
const $AbzaSuitApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaSuitSearch = Java.loadClass('earth.terrarium.adastra.common.utils.floodfill.FloodFill3D')

const ABZA_SUIT_WORLDS = ['abza:cinder']
// Head, body, legs, feet: CustomNPCs' order
const ABZA_SUIT = ['ad_astra:netherite_space_helmet', 'ad_astra:netherite_space_suit', 'ad_astra:netherite_space_pants',
    'ad_astra:netherite_space_boots']
// Ticks from its load to the check, so its options are set and its building stands
const ABZA_SUIT_WAIT = 60
// Cells a closed room has at most; a search that finds more is in the open
const ABZA_SUIT_ROOM = 2000

function abzaInTheOpen(level, pos) {
    return $AbzaSuitSearch.run(level, pos, ABZA_SUIT_ROOM, $AbzaSuitSearch.TEST_FULL_SEAL, true).size() >= ABZA_SUIT_ROOM
}

function abzaDressForAir(entity) {
    if (!entity.isAddedToWorld() || !entity.isAlive()) return
    var api = $AbzaSuitApi.Instance()
    var npc = api.getIEntity(entity)
    var data = npc.getStoreddata()
    var level = entity.getLevel()
    var wears = data.has('abza_suit')
    var needs = ABZA_SUIT_WORLDS.indexOf(String(level.getDimension())) >= 0 &&
        global.ABZA_NPC_DEATH_POINTS.good.indexOf(Number(npc.getFaction().getId())) >= 0 &&
        abzaInTheOpen(level, entity.blockPosition().above())
    if (needs == wears) return
    ABZA_SUIT.forEach((id, slot) => npc.getInventory().setArmor(slot, needs ? api.getIItemStack(Item.of(id)) : null))
    if (needs) data.put('abza_suit', 1)
    else data.remove('abza_suit')
    npc.updateClient()
}

;['customnpcs:customnpc', 'customnpcs:customnpcalex'].forEach(type => EntityEvents.spawned(type, event => {
    var entity = event.entity
    if (ABZA_SUIT_WORLDS.indexOf(String(event.level.getDimension())) < 0 &&
        !$AbzaSuitApi.Instance().getIEntity(entity).getStoreddata().has('abza_suit')) return
    event.server.scheduleInTicks(ABZA_SUIT_WAIT, () => abzaDressForAir(entity))
}))
