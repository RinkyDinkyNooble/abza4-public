// People's orders (CustomNPCs quests) beyond what CustomNPCs does itself:
// - each order handed in sets its questbook stage (abza_q_order_<name>), and a first talk with someone who has a step
//   of their own sets theirs (abza_q_met_<name>)
// - Teddy's bags: his quest's counts follow the empty backpacks the player carries, and only empty ones are taken
// - the bunker: the nearest one to where Teddy gave his first order in this world, and his sheet with its place and code
//
// /abza bunker <player> <find|note>: a dialog's or quest's command, with @dp for the player. find starts the search;
//     note gives the sheet, once the search is over
const $AbzaOrderApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaOrderTurnedIn = Java.loadClass('noppes.npcs.api.event.QuestEvent$QuestTurnedInEvent')
const $AbzaOrderTalked = Java.loadClass('noppes.npcs.api.event.NpcEvent$InteractEvent')
const $AbzaOrderBackpack = Java.loadClass('net.p3pp3rf1y.sophisticatedbackpacks.api.CapabilityBackpackWrapper')
const $AbzaOrderCompound = Java.loadClass('net.minecraft.nbt.CompoundTag')

const ABZA_ORDERS = {
    1001: 'ines', 1102: 'ruth', 1103: 'ruth_biscuits', 1202: 'teddy', 1203: 'teddy_launch', 1304: 'bram',
    2102: 'ruth_t2', 2301: 'dig_site', 2304: 'bram_t2', 2504: 'lena_t2',
    3102: 'ruth_t3', 3304: 'bram_t3', 3605: 'bello_t3',
    4002: 'ines_t4', 4805: 'paz_weight', 4806: 'paz_rover',
    5504: 'lena_t5', 5605: 'bello_t5',
    6301: 'bram_t6', 6504: 'lena_t6', 6601: 'bello_t6',
    7504: 'lena_t7', 7601: 'bello_t7',
    8101: 'ruth_t8', 8601: 'bello_t8'
}
const ABZA_MET = { Lena: 'lena', Bello: 'bello' }
// Teddy's quest and its counts: the words the quest shows, the backpack, how many
const ABZA_BAG_ORDER = {
    quest: 1202,
    bags: [
        ['Empty Tier 1 Backpacks', 'sophisticatedbackpacks:backpack', 3],
        ['Empty Tier 2 Backpack', 'sophisticatedbackpacks:copper_backpack', 1]
    ]
}
// The bunker's building, its shorter side in chunks, how far to look for one in blocks, and its hatch: the building of
// the chunk that holds it and its cell there
const ABZA_BUNKER = { building: 'abza:t1_bunker', size: 2, radius: 4000, hatch: { piece: 'abza:t1_bunker_00', x: 4, z: 4 } }

// A backpack nobody has put anything in has no contents of its own yet
function abzaBackpackIsEmpty(stack) {
    var wrapper = stack.getCapability($AbzaOrderBackpack.getCapabilityInstance()).orElse(null)
    if (!wrapper) return false
    if (!wrapper.getContentsUuid().isPresent()) return true
    return [wrapper.getInventoryHandler(), wrapper.getUpgradeHandler()].every(slots => {
        for (var i = 0; i < slots.getSlots(); i++) {
            if (!slots.getStackInSlot(i).isEmpty()) return false
        }
        return true
    })
}

// The inventory slots that hold an empty backpack of a kind, up to a number of them
function abzaEmptyBackpackSlots(player, id, most) {
    var found = []
    var inventory = player.inventory
    for (var i = 0; i < inventory.getContainerSize() && found.length < most; i++) {
        var stack = inventory.getItem(i)
        if (!stack.isEmpty() && stack.id == id && abzaBackpackIsEmpty(stack)) found.push(i)
    }
    return found
}

// Teddy's counts as the player's inventory has them now
function abzaCountBags(player) {
    var npcPlayer = $AbzaOrderApi.Instance().getIEntity(player)
    if (!npcPlayer.hasActiveQuest(ABZA_BAG_ORDER.quest)) return
    var objectives = $AbzaOrderApi.Instance().getQuests().get(ABZA_BAG_ORDER.quest).getObjectives(npcPlayer)
    ABZA_BAG_ORDER.bags.forEach(bag => {
        for (var i = 0; i < objectives.length; i++) {
            if (String(objectives[i].getText()).indexOf(bag[0]) != 0) continue
            objectives[i].setProgress(abzaEmptyBackpackSlots(player, bag[1], bag[2]).length)
        }
    })
}

ServerEvents.tick(event => {
    if (event.server.getTickCount() % 40 != 0) return
    event.server.getPlayerList().getPlayers().forEach(player => abzaCountBags(player))
})

global.abzaOrderTalked = event => {
    var player = event.player.getMCEntity()
    abzaCountBags(player)
    var met = ABZA_MET[String(event.npc.getName())]
    if (met) global.abzaQuestStage(player, 'met_' + met)
}

global.abzaOrderTurnedIn = event => {
    var order = ABZA_ORDERS[event.quest.getId()]
    if (!order) return
    var player = event.player.getMCEntity()
    global.abzaQuestStage(player, 'order_' + order)
    if (event.quest.getId() != ABZA_BAG_ORDER.quest) return
    ABZA_BAG_ORDER.bags.forEach(bag => {
        abzaEmptyBackpackSlots(player, bag[1], bag[2]).forEach(slot => player.inventory.getItem(slot).shrink(1))
    })
}

ServerEvents.loaded(event => {
    abzaListenOnce('orderTalked', $AbzaOrderTalked, 'abzaOrderTalked')
    abzaListenOnce('orderTurnedIn', $AbzaOrderTurnedIn, 'abzaOrderTurnedIn')
    global.ABZA_BUNKER_WAITING = false
})

// Starts the search for the nearest bunker, unless this world's is known or a search is running; the players waiting
// for a sheet (global.ABZA_BUNKER_WAITING, by name) get theirs when it ends
// A bunker whose ground was generated without it, in a world from before there were any, is passed over
function abzaFindBunker(player) {
    var server = player.server
    if (server.persistentData.contains('abza_bunker') || global.ABZA_BUNKER_WAITING) return
    global.ABZA_BUNKER_WAITING = []
    var level = server.getOverworld()
    var hatch = at => abzaScatteredCell(level, at, ABZA_BUNKER.hatch.piece, ABZA_BUNKER.hatch.x, ABZA_BUNKER.hatch.z)
    abzaFindBuilding(level, ABZA_BUNKER.building, ABZA_BUNKER.size, Math.floor(player.getX()),
        Math.floor(player.getZ()), ABZA_BUNKER.radius, found => {
            var at = found && hatch(found)
            if (at) {
                var saved = new $AbzaOrderCompound()
                saved.putInt('x', at.x)
                saved.putInt('z', at.z)
                server.persistentData.put('abza_bunker', saved)
            }
            var waiting = global.ABZA_BUNKER_WAITING || []
            global.ABZA_BUNKER_WAITING = false
            waiting.forEach(name => {
                var waiter = server.getPlayerList().getPlayerByName(name)
                if (waiter) abzaGiveBunkerSheet(waiter)
            })
        }, found => {
            var at = hatch(found)
            return !!at && abzaBlockEntityIn(level, at.x, at.z, 'keypad_trapdoor') !== false
        })
}

function abzaGiveBunkerSheet(player) {
    var data = player.server.persistentData
    var saved = data.getCompound('abza_bunker')
    var place = data.contains('abza_bunker') ? `x ${saved.getInt('x')}, z ${saved.getInt('z')}` : '(no address)'
    var code = abzaLockCode(player.server.getOverworld(), 'bunker', player.blockPosition())
    var nbt = ABZA_STORY_DOCS.bunker_sheet.nbt.replace('[PLACE]', place).replace('[CODE]', code)
    player.give(Item.of('minecraft:written_book', nbt))
}

function abzaBunkerNote(player) {
    if (!player.server.persistentData.contains('abza_bunker')) abzaFindBunker(player)
    if (global.ABZA_BUNKER_WAITING) global.ABZA_BUNKER_WAITING.push(player.getName().getString())
    else abzaGiveBunkerSheet(player)
}

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var run = action => ctx => {
        action(Arguments.PLAYER.getResult(ctx, 'player'))
        return 1
    }
    event.register(Commands.literal('abza').requires(source => source.hasPermission(2))
        .then(Commands.literal('bunker')
            .then(Commands.argument('player', Arguments.PLAYER.create(event))
                .then(Commands.literal('find').executes(run(abzaFindBunker)))
                .then(Commands.literal('note').executes(run(abzaBunkerNote))))))
})
