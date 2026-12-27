// The Moon's kill quest, whose man never stands up again. When he dies there, by any hand or none, every player within
// reach of him who has the quest gets its kill, and the world keeps that he is dead. From then on whoever has the quest
// gets its kill as they take it, as they join or respawn, or as they talk to the person who takes it in.
const $AbzaCreditApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaCreditStarted = Java.loadClass('noppes.npcs.api.event.QuestEvent$QuestStartEvent')
const $AbzaCreditTalked = Java.loadClass('noppes.npcs.api.event.NpcEvent$InteractEvent')

// The quest, the name it counts, his dimension, the reach in blocks, and the world's record of his death
const ABZA_CREDIT = { quest: 4804, name: 'Julian', dimension: 'ad_astra:moon', reach: 128, record: 'abza_quest_4804_dead' }

// The quest's kill for a living player who has the quest without it
function abzaCreditKill(player) {
    if (!player.isAlive()) return
    var who = $AbzaCreditApi.Instance().getIEntity(player)
    if (!who.hasActiveQuest(ABZA_CREDIT.quest)) return
    $AbzaCreditApi.Instance().getQuests().get(ABZA_CREDIT.quest).getObjectives(who).forEach(goal => {
        if (!goal.isCompleted()) goal.setProgress(goal.getMaxProgress())
    })
}

// The same once he is dead
function abzaCreditLate(player) {
    if (player.server.persistentData.getBoolean(ABZA_CREDIT.record)) abzaCreditKill(player)
}

;['customnpcs:customnpc', 'customnpcs:customnpcalex'].forEach(type => EntityEvents.death(type, event => {
    var npc = event.entity
    if (npc.getName().getString() != ABZA_CREDIT.name || String(npc.level.dimension) != ABZA_CREDIT.dimension) return
    event.server.persistentData.putBoolean(ABZA_CREDIT.record, true)
    npc.level.getPlayers().forEach(player => {
        if (player.distanceToEntity(npc) <= ABZA_CREDIT.reach) abzaCreditKill(player)
    })
}))

PlayerEvents.loggedIn(event => abzaCreditLate(event.player))
PlayerEvents.respawned(event => abzaCreditLate(event.player))

// CustomNPCs lists a quest as the player's only after its start event
global.abzaCreditStarted = event => {
    if (event.quest.getId() != ABZA_CREDIT.quest) return
    var player = event.player.getMCEntity()
    player.server.scheduleInTicks(1, () => abzaCreditLate(player))
}

global.abzaCreditTalked = event => {
    var quest = $AbzaCreditApi.Instance().getQuests().get(ABZA_CREDIT.quest)
    if (quest && String(event.npc.getName()) == String(quest.getNpcName())) abzaCreditLate(event.player.getMCEntity())
}

ServerEvents.loaded(event => {
    abzaListenOnce('creditStarted', $AbzaCreditStarted, 'abzaCreditStarted')
    abzaListenOnce('creditTalked', $AbzaCreditTalked, 'abzaCreditTalked')
})
