// Kill quests that name the Raiders or the Garrison count each of their people a player kills, whatever name that person
// carries; CustomNPCs counts by itself only those who carry the quest's own word as their name. A hired guard's kill
// counts for their employer, as CustomNPCs has it.
const $AbzaQuestApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaQuestNpc = Java.loadClass('noppes.npcs.entity.EntityNPCInterface')

const ABZA_QUEST_FOES = { '4': 'Raider', '5': 'Garrison' }      // the word a quest names them by, by faction
const ABZA_QUEST_KILLS = [2, 4]                                 // CustomNPCs' kill and area kill quests

function abzaCountKill(player, word) {
    var who = $AbzaQuestApi.Instance().getIEntity(player)
    who.getActiveQuests().forEach(quest => {
        if (ABZA_QUEST_KILLS.indexOf(quest.getType()) < 0) return
        quest.getObjectives(who).forEach(goal => {
            if (String(goal.getText()).indexOf(word + ':') != 0 || goal.isCompleted()) return
            goal.setProgress(goal.getProgress() + 1)
        })
    })
}

;['customnpcs:customnpc', 'customnpcs:customnpcalex'].forEach(type => EntityEvents.death(type, event => {
    var npc = event.entity
    var word = ABZA_QUEST_FOES[String(npc.getFaction().id)]
    if (!word || npc.getName().getString() == word) return
    var killer = event.source.getActual()
    if (killer instanceof $AbzaQuestNpc) killer = killer.getOwner()
    if (killer && killer.isPlayer()) abzaCountKill(killer, word)
}))
