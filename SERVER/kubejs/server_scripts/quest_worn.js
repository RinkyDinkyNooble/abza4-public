// What a player wears counts for the questbook's "have this" steps: every few seconds their armour, off hand and curios are
// looked up among the item tasks that take nothing, and a task's progress is what they wear and carry together
const $AbzaWornFile = Java.loadClass('dev.ftb.mods.ftbquests.quest.ServerQuestFile')
const $AbzaWornTask = Java.loadClass('dev.ftb.mods.ftbquests.quest.task.ItemTask')
const $AbzaWornFilters = Java.loadClass('dev.ftb.mods.ftbquests.integration.item_filtering.ItemMatchingSystem')
const $AbzaWornTeams = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')
const $AbzaWornCurios = Java.loadClass('top.theillusivec4.curios.api.CuriosApi')

const ABZA_WORN_EVERY = 60      // ticks from one look at a player to the next
const ABZA_WORN_CARRIED = 36    // the inventory's slots before the armour and the off hand

// The tasks by the item they ask for, those that ask by a filter under '*': made again when the questbook's list of them is
let abzaWornIndex = { list: null, by: {} }
function abzaWornTasks(file) {
    var list = file.getSubmitTasks()
    if (abzaWornIndex.list && abzaWornIndex.list == list) return abzaWornIndex.by
    var by = { '*': [] }
    list.forEach(task => {
        if (!(task instanceof $AbzaWornTask) || task.isOnlyFromCrafting() || task.isTaskScreenOnly()) return
        var asked = task.getItemStack(), key = $AbzaWornFilters.INSTANCE.isItemFilter(asked) ? '*' : String(asked.id)
        if (!by[key]) by[key] = []
        by[key].push(task)
    })
    abzaWornIndex = { list: list, by: by }
    return by
}

// The stacks a player wears: armour, off hand, curios
function abzaWornStacks(player) {
    var out = [], inventory = player.inventory
    for (var slot = ABZA_WORN_CARRIED; slot < inventory.getContainerSize(); slot++) out.push(inventory.getItem(slot))
    var curios = $AbzaWornCurios.getCuriosInventory(player).resolve().orElse(null)
    if (curios) {
        var worn = curios.getEquippedCurios()
        for (var place = 0; place < worn.getSlots(); place++) out.push(worn.getStackInSlot(place))
    }
    return out.filter(stack => !stack.isEmpty())
}

// Whether a task's turn has come, in a quest whose tasks are done in order
function abzaWornInTurn(data, task) {
    if (!task.getQuest().getRequireSequentialTasks()) return true
    var tasks = task.getQuest().getTasksAsList()
    for (var i = 1; i < tasks.size(); i++) if (tasks.get(i) == task) return data.isCompleted(tasks.get(i - 1))
    return true
}

function abzaWornOffer(file, player) {
    var stacks = abzaWornStacks(player)
    if (!stacks.length) return
    var by = abzaWornTasks(file), ids = stacks.map(stack => String(stack.id)).filter((id, i, all) => all.indexOf(id) == i)
    var tasks = ids.reduce((all, id) => by[id] ? all.concat(by[id]) : all, by['*'])
    if (!tasks.length) return
    var team = $AbzaWornTeams.api().getManager().getTeamForPlayer(player).orElse(null)
    var data = team ? file.getNullableTeamData(team.getId()) : null
    if (!data || data.isLocked()) return
    file.withPlayerContext(player, () => tasks.forEach(task => {
        if (data.isCompleted(task) || !data.canStartTasks(task.getQuest()) || !abzaWornInTurn(data, task)) return
        var worn = stacks.reduce((sum, stack) => task.test(stack) ? sum + stack.getCount() : sum, 0)
        if (!worn) return
        for (var slot = 0; slot < ABZA_WORN_CARRIED; slot++) {
            var carried = player.inventory.getItem(slot)
            if (!carried.isEmpty() && task.test(carried)) worn += carried.getCount()
        }
        if (worn > data.getProgress(task)) data.setProgress(task, worn)
    }))
}

// One player a tick, by their place in the server's list
ServerEvents.tick(event => {
    var players = event.server.getPlayerList().getPlayers(), at = event.server.getTickCount() % ABZA_WORN_EVERY
    if (at >= players.size()) return
    var file = $AbzaWornFile.INSTANCE
    if (file) for (; at < players.size(); at += ABZA_WORN_EVERY) abzaWornOffer(file, players.get(at))
})
