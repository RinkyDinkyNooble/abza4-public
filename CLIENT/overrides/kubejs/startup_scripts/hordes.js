// Horde nights: the table for the region a player stands in, at the step that the hordes the player has faced in
// that region (stages abza_horde_<region>_<n>, kept through death) give at the world's difficulty. The tables, the
// pace, wave sizes, lengths, messages, runners and extra health are in server_scripts/horde_table.js.
const $AbzaHordeTables = Java.loadClass('net.smileycorp.hordes.hordeevent.data.HordeTableLoader')
const $AbzaHordeSpawnTypes = Java.loadClass('net.smileycorp.hordes.hordeevent.HordeSpawnTypes')
const $AbzaHordeId = Java.loadClass('net.minecraft.resources.ResourceLocation')

// The region (t1, t2, t3) of the biome under the player, or null
function abzaHordeRegion(player) {
    var regions = global.ABZA_HORDES.regions
    var tags = player.serverLevel().getBiome(player.blockPosition()).tags().iterator()
    while (tags.hasNext()) {
        var region = regions[String(tags.next().location())]
        if (region) return region
    }
    return null
}

// How many of the region's hordes the player has faced, up to the count kept
function abzaHordeCount(player, region) {
    var n = 0
    while (n < global.ABZA_HORDES.counted && player.stages.has('abza_horde_' + region + '_' + (n + 1))) n++
    return n
}

// The step that a count of hordes gives at the world's difficulty (0 in peaceful)
function abzaHordeStep(player, region) {
    var pace = global.ABZA_HORDES.pace[String(player.serverLevel().getDifficulty().getKey())]
    if (!pace) return 0
    var n = Math.max(1, abzaHordeCount(player, region))
    return Math.min(global.ABZA_HORDES.steps, Math.floor((n - 1) / pace[0]) + 1 + pace[1])
}

// The horde nights a player has survived, every region's together, kept in the world's data
function abzaHordesSurvived(player) {
    return player.getServer().persistentData.getCompound('abza_hordes_survived').getInt(String(player.getStringUuid()))
}

// A table and its settings onto a night: its mobs, wave size, length, pace and messages
function abzaHordeApply(data, id) {
    var row = global.ABZA_HORDES.tables[id]
    data.setTable($AbzaHordeTables.INSTANCE.getTable(new $AbzaHordeId(id)))
    data.setSpawnType($AbzaHordeSpawnTypes.AVOID_FLUIDS)
    if (!row) return
    data.setSpawnAmount(row.amount)
    data.setSpawnDuration(row.duration)
    if (row.interval) data.setSpawnInterval(row.interval)
    data.setStartMessage(row.start)
    data.setEndMessage(row.end)
}

// A scheduled horde counts one more of the region's hordes; a horde started by command with one of these tables
// takes that table's settings
ForgeEvents.onEvent('net.smileycorp.hordes.common.event.HordeStartEvent', event => {
    if (!global.ABZA_HORDES) return
    var player = event.getPlayer()
    if (event.wasCommand()) {
        var data = event.getHorde().getSpawnData()
        if (!data || !data.getTable()) return
        var id = String(data.getTable().getName())
        if (global.ABZA_HORDES.tables[id]) abzaHordeApply(data, id)
        return
    }
    var region = abzaHordeRegion(player)
    if (!region || String(player.serverLevel().getDifficulty().getKey()) == 'peaceful') return
    var n = abzaHordeCount(player, region)
    if (n < global.ABZA_HORDES.counted) player.stages.add('abza_horde_' + region + '_' + (n + 1))
})

// The night's table: the region's, at the player's step, or its big one when the night is one of those; an empty one (no horde that night) outside every region
// and in peaceful
ForgeEvents.onEvent('net.smileycorp.hordes.common.event.HordeBuildSpawnDataEvent', event => {
    if (!global.ABZA_HORDES) return
    var player = event.getPlayer()
    var region = abzaHordeRegion(player)
    var id = 'abza:none'
    if (region) {
        var step = abzaHordeStep(player, region)
        var night = abzaHordesSurvived(player) + 1
        var name = 'abza:' + region + '_' + (global.ABZA_HORDES.nights.indexOf(night) >= 0 ? 'night_' + night : step)
        if (step && global.ABZA_HORDES.tables[name]) id = name
    }
    abzaHordeApply(event.getSpawnData(), id)
})

// Each mob a night spawns: its table's share of runners and extra health
ForgeEvents.onEvent('net.smileycorp.hordes.common.event.HordeSpawnEntityEvent', event => {
    if (!global.ABZA_HORDES || !global.abzaRunner) return
    var data = event.getSpawnData()
    if (!data || !data.getTable()) return
    var row = global.ABZA_HORDES.tables[String(data.getTable().getName())]
    if (!row) return
    var mob = event.getEntity()
    if (row.runners > 0) global.abzaRunner(mob, row.runners)
    if (row.health > 0) global.abzaHordeHealth(mob, row.health)
})

// Whether a horde runs on an event table
global.abzaEventHorde = horde => {
    var data = horde ? horde.getSpawnData() : null
    if (!data || !data.getTable() || !global.ABZA_HORDES) return false
    var row = global.ABZA_HORDES.tables[String(data.getTable().getName())]
    return !!(row && row.event)
}

// A horde's end with its player alive: the questbook's stage for a first horde night, and one more night survived; a
// horde on an event table (horde_table.js), started by a script, isn't a night
ForgeEvents.onEvent('net.smileycorp.hordes.common.event.HordeEndEvent', event => {
    var player = event.getPlayer()
    var uuid = String(player.getStringUuid())
    if (global.abzaEventHorde(event.getHorde())) return
    if (!player.isAlive() || !global.abzaQuestStage) return
    global.abzaQuestStage(player, 'horde')
    var data = player.getServer().persistentData
    var counts = data.getCompound('abza_hordes_survived')
    counts.putInt(uuid, abzaHordesSurvived(player) + 1)
    data.put('abza_hordes_survived', counts)
})

// A player who respawns in the Overworld during their horde: the mobs already out follow them again
const $AbzaHordeData = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')
const $AbzaHordeUUID = Java.loadClass('java.util.UUID')

ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$PlayerRespawnEvent', event => {
    var player = event.getEntity()
    var level = player.level
    if (String(level.dimension) != 'minecraft:overworld') return
    var horde = $AbzaHordeData.getData(level)['getEvent(java.util.UUID)']($AbzaHordeUUID.fromString(String(player.getStringUuid())))
    if (horde && horde.isActive()) horde.setPlayer(player)
})
