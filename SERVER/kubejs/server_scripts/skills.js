// Class skill trees (data/abza/puffish_skills): experience for a player's own gun kills, the nodes that change how
// fast a player walks with a gun in hand, and the screen that resets a tree for cash. The numbers are in
// skills_table.js, a reset's price in trading_table.js.
const $AbzaSkillsApi = Java.loadClass('net.puffish.skillsmod.api.SkillsAPI')
const $AbzaSkillGuns = Java.loadClass('com.tacz.guns.api.TimelessAPI')
const $AbzaSkillLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
const $AbzaSkillAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const $AbzaSkillOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const $AbzaSkillUUID = Java.loadClass('java.util.UUID')
const $AbzaSkillNpcApi = Java.loadClass('noppes.npcs.api.NpcAPI')
const $AbzaSkillButtonEvent = Java.loadClass('noppes.npcs.api.event.CustomGuiEvent$ButtonEvent')
const $AbzaSkillPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')

const ABZA_SKILL_WALK_TICKS = 5         // between two looks at what each player holds
const ABZA_SKILL_QUEST_TICKS = 100      // between two looks for a first spent point
// The walking nodes' two modifiers, each with the id KubeJS's modifyAttribute gives it (the hash of its name, twice)
const ABZA_SKILL_WALK = 'abza_skill_walk'
const ABZA_SKILL_WALK_ID = $AbzaSkillUUID.fromString('ffffffff-b87b-d48e-ffff-ffffb87bd48e')
const ABZA_SKILL_HANDS = 'abza_skill_hands'
const ABZA_SKILL_HANDS_ID = $AbzaSkillUUID.fromString('00000000-562b-63bf-0000-0000562b63bf')
// TaCZ's own modifiers on walking speed (LivingEntitySpeedModifier): the weight of the gun in hand, and aiming or
// reloading it
const ABZA_SKILL_GUN_WEIGHT = $AbzaSkillUUID.fromString('2CB6F5AD-C6D2-9D29-4E84-0856ACD47CDB')
const ABZA_SKILL_GUN_BUSY = $AbzaSkillUUID.fromString('4D5696AE-A7C5-C59C-80E9-2A2DC8373C46')

// The player's tree for a gun class, or null while the skill mod has none of that name
function abzaSkillTree(kind) {
    var found = $AbzaSkillsApi.getCategory(new $AbzaSkillLocation('abza', kind))
    return found.isPresent() ? found.get() : null
}

// A gun id's class, as TaCZ's index names it, for the classes that have a tree; '' for any other
const ABZA_SKILL_KINDS = {}
function abzaSkillKind(gunId) {
    var id = String(gunId)
    if (!(id in ABZA_SKILL_KINDS)) {
        var index = $AbzaSkillGuns.getCommonGunIndex(gunId)
        if (!index.isPresent()) return ''
        var kind = String(index.get().getType())
        ABZA_SKILL_KINDS[id] = global.ABZA_SKILLS.classes.indexOf(kind) >= 0 ? kind : ''
    }
    return ABZA_SKILL_KINDS[id]
}

// Experience: a creature killed by a player's bullet pays the tree of the gun that fired it, by the creature's region
// and class, once a creature (every pellet that lands on the body posts the event again)
global.abzaSkillKill = (killer, killed, gunId) => {
    if (!killer || !killed || !gunId || !killer.isPlayer()) return
    var row = global.ABZA_MOBS[abzaMobKey(killed)]
    var worth = row ? (global.ABZA_SKILLS.experience[String(row[0])] || {})[row[1]] : 0
    var kind = worth ? abzaSkillKind(gunId) : ''
    if (!kind) return
    var data = killed.getPersistentData()
    if (data.getBoolean('abza_skill_paid')) return
    data.putBoolean('abza_skill_paid', true)
    var tree = abzaSkillTree(kind)
    if (tree && tree.getExperience().isPresent()) tree.getExperience().get().addTotal(killer, worth)
}

// What the nodes a player has give to walking with the gun in their hand: each kind's shares added up, or null
function abzaSkillWalkGains(player) {
    var held = player.getMainHandItem()
    if (held.isEmpty() || String(held.getId()) != 'tacz:modern_kinetic_gun') return null
    var tag = held.getNbt()
    if (!tag || !tag.contains('GunId')) return null
    var nodes = global.ABZA_SKILLS.walk[abzaSkillKind(new $AbzaSkillLocation(String(tag.getString('GunId'))))]
    if (!nodes) return null
    var tags = player.getTags()
    var gains = { stride: 0, hands: 0, weight: 0 }
    nodes.forEach(node => {
        if (!tags.contains(node.tag)) return
        gains.stride += node.stride || 0
        gains.hands += node.hands || 0
        gains.weight += node.weight || 0
    })
    return gains
}

// One of the script's modifiers on walking speed, put on, changed or taken off only when its amount is another
function abzaSkillSpeed(player, speed, name, id, amount, operation) {
    var mine = speed.getModifier(id)
    if ((mine ? mine.getAmount() : 0) == amount) return
    if (amount == 0) player.removeAttribute($AbzaSkillAttributes.MOVEMENT_SPEED, name)
    else player.modifyAttribute($AbzaSkillAttributes.MOVEMENT_SPEED, name, amount, operation)
}

// Walking speed with a gun in hand: the shares added and what TaCZ takes for the gun's weight given back, then the
// share of TaCZ's slowdown for aiming and reloading given back
function abzaSkillWalk(player) {
    var speed = player.getAttribute($AbzaSkillAttributes.MOVEMENT_SPEED)
    if (!speed) return
    var gains = abzaSkillWalkGains(player)
    var weight = gains && gains.weight ? speed.getModifier(ABZA_SKILL_GUN_WEIGHT) : null
    var busy = gains && gains.hands ? speed.getModifier(ABZA_SKILL_GUN_BUSY) : null
    var slowed = busy ? busy.getAmount() : 0
    var add = (gains ? gains.stride : 0) - (weight ? weight.getAmount() * Math.min(gains.weight, 1) : 0)
    var times = slowed < 0 && slowed > -1 ? (1 + slowed * (1 - Math.min(gains.hands, 1))) / (1 + slowed) - 1 : 0
    abzaSkillSpeed(player, speed, ABZA_SKILL_WALK, ABZA_SKILL_WALK_ID, add, $AbzaSkillOperation.MULTIPLY_BASE)
    abzaSkillSpeed(player, speed, ABZA_SKILL_HANDS, ABZA_SKILL_HANDS_ID, times, $AbzaSkillOperation.MULTIPLY_TOTAL)
}

// The points a player has spent in a tree
function abzaSkillSpent(player, kind) {
    var tree = abzaSkillTree(kind)
    return tree ? tree.getSpentPoints(player) : 0
}

ServerEvents.tick(event => {
    var now = event.server.getTickCount()
    var quest = now % ABZA_SKILL_QUEST_TICKS == 0
    if (now % ABZA_SKILL_WALK_TICKS != 0) return
    event.server.getPlayerList().getPlayers().forEach(player => {
        abzaSkillWalk(player)
        if (!quest || player.stages.has('abza_q_skill')) return
        if (global.ABZA_SKILLS.classes.some(kind => abzaSkillSpent(player, kind) > 0)) global.abzaQuestStage(player, 'skill')
    })
})

// The reset screen: a row a tree (its name, the points spent, a button with the price) and a line that says what
// happened. Every word is a lang key, which CustomNPCs' labels and buttons translate
const ABZA_SKILL_GUI = 7302
const ABZA_SKILL_PARTS = { title: 1, status: 2, name: 10, spent: 20, reset: 30 }
const ABZA_SKILL_TEXT = 0x404040
const ABZA_SKILL_RED = 0xAA2222

// What resetting a tree costs, in cents, by the points spent in it: the first row that holds that many
function abzaSkillResetPrice(spent) {
    if (spent <= 0) return 0
    var rows = global.ABZA_SKILL_RESET
    return (rows.find(row => spent <= row[0]) || rows[rows.length - 1])[1] * 100
}

function abzaSkillFill(gui, player, status, colour) {
    global.ABZA_SKILLS.classes.forEach((kind, i) => {
        var spent = abzaSkillSpent(player, kind)
        var button = gui.getComponent(ABZA_SKILL_PARTS.reset + i)
        gui.getComponent(ABZA_SKILL_PARTS.spent + i).setText(`${spent}/${global.ABZA_SKILLS.points}`)
        button.setLabel(spent > 0 ? abzaCashText(abzaSkillResetPrice(spent)) : '-')
        button.setEnabled(spent > 0)
    })
    gui.getComponent(ABZA_SKILL_PARTS.status).setText('abza_skills.reset.' + status).setColor(colour)
}

function abzaSkillScreen(player) {
    var api = $AbzaSkillNpcApi.Instance()
    var rows = global.ABZA_SKILLS.classes.length
    var gui = api.createCustomGui(ABZA_SKILL_GUI, 208, 40 + rows * 22, false, api.getIEntity(player))
    gui.setBackgroundTexture('customnpcs:textures/gui/components.png')
    gui.getBackgroundRect().setTextureOffset(0, 0)
    gui.getBackgroundRect().setRepeatingTexture(64, 64, 4)
    gui.addLabel(ABZA_SKILL_PARTS.title, 'abza_skills.reset.title', 8, 6, 192, 10)
    global.ABZA_SKILLS.classes.forEach((kind, i) => {
        gui.addLabel(ABZA_SKILL_PARTS.name + i, `abza_skills.tree.${kind}.title`, 8, 26 + i * 22, 94, 10)
        gui.addLabel(ABZA_SKILL_PARTS.spent + i, '', 104, 26 + i * 22, 34, 10)
        gui.addButton(ABZA_SKILL_PARTS.reset + i, '-', 140, 20 + i * 22, 60, 20)
    })
    gui.addLabel(ABZA_SKILL_PARTS.status, '', 8, 26 + rows * 22, 192, 10)
    abzaSkillFill(gui, player, 'hint', ABZA_SKILL_TEXT)
    return gui
}

function abzaOpenSkillReset(player) {
    $AbzaSkillNpcApi.Instance().getIEntity(player).showCustomGui(abzaSkillScreen(player))
    return true
}

// A button pressed: the price is taken and the tree reset, its points back to spend
global.abzaSkillPressed = event => {
    if (event.gui.getID() != ABZA_SKILL_GUI) return
    var player = event.player.getMCEntity()
    var kind = global.ABZA_SKILLS.classes[event.buttonId - ABZA_SKILL_PARTS.reset]
    if (!kind) return
    var price = abzaSkillResetPrice(abzaSkillSpent(player, kind))
    var status = 'nothing', colour = ABZA_SKILL_TEXT
    if (price > 0) {
        var cash = abzaCarriedCash(player)
        if (cash[0] < price) {
            status = 'short'
            colour = ABZA_SKILL_RED
        } else {
            abzaTakeCash(player, cash, price)
            abzaSkillTree(kind).resetSkills(player)
            status = 'done'
        }
    }
    abzaSkillFill(event.gui, player, status, colour)
    event.gui.update()
}

// CustomNPCs posts its screens' events on its own bus; the listener is registered once, its handler read fresh
if (!global.abzaSkillListening) {
    global.abzaSkillListening = true
    $AbzaSkillNpcApi.Instance().events().addListener($AbzaSkillPriority.NORMAL, false, $AbzaSkillButtonEvent, event => {
        try {
            if (global.abzaSkillPressed) global.abzaSkillPressed(event)
        } catch (error) {
            console.error(`skills.js: the reset screen failed: ${error}`)
        }
    })
}

// /abza skills <player>: opens the reset screen (a dialog option's command, with @dp for the player)
ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    event.register(Commands.literal('abza').requires(source => source.hasPermission(2))
        .then(Commands.literal('skills')
            .then(Commands.argument('player', Arguments.PLAYER.create(event))
                .executes(ctx => abzaOpenSkillReset(Arguments.PLAYER.getResult(ctx, 'player')) ? 1 : 0))))
})
