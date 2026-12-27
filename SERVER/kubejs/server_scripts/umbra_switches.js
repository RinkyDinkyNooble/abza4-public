// Umbra's switches: the lit console opens every shut light screen of its building, for good; the charging plate fills a worn suit
const $AbzaSwitchForge = Java.loadClass('net.minecraftforge.common.capabilities.ForgeCapabilities')
const $AbzaSwitchSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')

const ABZA_SWITCH = { console: 'abza_umbra:console_switch', shut: 'abza_umbra:screen_shut', open: 'abza_umbra:screen', plate: 'abza_umbra:charging_plate' }
// Energy a plate gives a second, in FE
const ABZA_PLATE_CHARGE = 20000

// The chunks of the building round a position: the first one's x and z, then how many of them there are each way
function abzaBuildingChunks(level, pos) {
    var cx = pos.getX() >> 4, cz = pos.getZ() >> 4
    var place = abzaPlaceAt(level, pos)
    if (place) {
        var saved = abzaPlaceSaved(level.getServer(), place.id)
        return [(saved.getInt('x') - place.gate) >> 4, (saved.getInt('z') - place.chunks[1] * 16) >> 4, place.chunks[0], place.chunks[1]]
    }
    var provider = $AbzaFindRegistration.LOSTCITY_FEATURE.get().getDimensionInfo(level)
    if (!provider) return [cx, cz, 1, 1]
    var at = $AbzaFindInfo.getBuildingInfo(new $AbzaFindCoord(provider.getType(), cx, cz), provider).multiBuildingPos
    return [cx - at.x(), cz - at.z(), at.w(), at.h()]
}

// Every block of an id in some chunks: only the sections whose palette holds it are read
function abzaBlocksIn(level, chunks, id) {
    var found = [], block = Block.getBlock(id), wanted = state => state.is(block)
    for (var i = 0; i < chunks[2] * chunks[3]; i++) {
        var chunk = level.getChunk(chunks[0] + i % chunks[2], chunks[1] + Math.floor(i / chunks[2]))
        var sections = chunk.getSections()
        for (var s = 0; s < sections.length; s++) {
            if (!sections[s].maybeHas(wanted)) continue
            var low = chunk.getSectionYFromSectionIndex(s) << 4
            for (var n = 0; n < 4096; n++) {
                if (!wanted(sections[s].getBlockState(n & 15, n >> 8, (n >> 4) & 15))) continue
                found.push(new BlockPos((chunk.getPos().x << 4) + (n & 15), low + (n >> 8), (chunk.getPos().z << 4) + ((n >> 4) & 15)))
            }
        }
    }
    return found
}

function abzaSwitchSound(level, pos, sound, volume, pitch) {
    level.playSound(null, pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, sound, 'blocks', volume, pitch)
}

// Opens the shut screens: the passable screen in their place, turned and joined as they were
function abzaOpenScreens(level, pos) {
    var open = Block.getBlock(ABZA_SWITCH.open)
    var shut = abzaBlocksIn(level, abzaBuildingChunks(level, pos), ABZA_SWITCH.shut)
    shut.forEach(at => level.setBlock(at, open.withPropertiesOf(level.getBlockState(at)), 18))
    shut.slice(0, 3).forEach(at => abzaSwitchSound(level, at, 'minecraft:block.beacon.deactivate', 1, 1.4))
    return shut.length
}

BlockEvents.rightClicked(ABZA_SWITCH.console, event => {
    if (String(event.hand) != 'MAIN_HAND' || String(event.block.id) != ABZA_SWITCH.console) return
    if (abzaOpenScreens(event.level, event.block.pos) > 0) {
        abzaSwitchSound(event.level, event.block.pos, 'minecraft:block.amethyst_block.resonate', 1, 0.8)
    }
})

// Charges the worn chestplate's energy through as many inserts as it takes, each no more than the suit lets in at once
function abzaChargeWorn(player, energy) {
    var store = player.getItemBySlot($AbzaSwitchSlot.CHEST).getCapability($AbzaSwitchForge.ENERGY).orElse(null)
    if (!store) return 0
    var given = 0
    for (var i = 0; i < 100 && given < energy; i++) {
        var step = store.receiveEnergy(energy - given, false)
        if (step <= 0) break
        given += step
    }
    return given
}

PlayerEvents.tick(event => {
    var player = event.player
    if (player.age % 10 || String(player.level.dimension) != 'abza:umbra') return
    var pos = player.blockPosition()
    if (![pos, pos.below()].some(at => String(player.level.getBlockState(at).getBlock().id) == ABZA_SWITCH.plate)) return
    if (abzaChargeWorn(player, ABZA_PLATE_CHARGE / 2) > 0) abzaSwitchSound(player.level, pos, 'minecraft:block.beacon.ambient', 0.6, 1.6)
})
