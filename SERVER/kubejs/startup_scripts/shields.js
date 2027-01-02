// ABZA's shields: LR Tactical's flash shield without its flash, each with a durability, a weight, a hit and a look of its
// own. As the flash shield, one blocks whatever comes from in front for as long as it is in the main hand.
const $AbzaShieldBase = Java.loadClass('me.xjqsh.lrtactical.item.FlashShieldItem')
const $AbzaShieldAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const $AbzaShieldModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const $AbzaShieldOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const $AbzaShieldMultimap = Java.loadClass('com.google.common.collect.ImmutableMultimap')
const $AbzaShieldSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
const $AbzaShieldUse = Java.loadClass('net.minecraft.world.InteractionResultHolder')

// Each shield: the damage it stops before it breaks, the share of walking speed it takes, the damage of its left click
const ABZA_SHIELDS = {
    bulkhead: { durability: 1800, slow: 0.25, hit: 30 },
    barn_owl: { durability: 4500, slow: 0.25, hit: 110 }
}

function abzaShield(kind) {
    var held = $AbzaShieldMultimap.builder()
        .put($AbzaShieldAttributes.MOVEMENT_SPEED, new $AbzaShieldModifier('Shield modifier', -kind.slow, $AbzaShieldOperation.MULTIPLY_BASE))
        .put($AbzaShieldAttributes.ATTACK_DAMAGE, new $AbzaShieldModifier('Shield modifier', kind.hit - 1, $AbzaShieldOperation.ADDITION))
        .build()
    var nothing = $AbzaShieldMultimap.of()
    return new JavaAdapter($AbzaShieldBase, {
        getMaxDamage: stack => kind.durability,
        getAttributeModifiers: (slot, stack) => slot == $AbzaShieldSlot.MAINHAND ? held : nothing,
        // The right click, which is the flash
        m_7203_: (level, player, hand) => $AbzaShieldUse.pass(player.getItemInHand(hand))
    })
}

StartupEvents.registry('item', event => {
    Object.keys(ABZA_SHIELDS).forEach(id => event.createCustom(`abza:${id}`, () => abzaShield(ABZA_SHIELDS[id])))
})

// Where a shield is drawn, as the flash shield is: [turn in degrees, place in sixteenths of a block, size]
const ABZA_SHIELD_PLACES = {
    left: [[0, 0, 0], [-6.5, 3, 9.75], 1],
    right: [[0, 0, 0], [6.5, 3, 9.75], 1],
    head: [[0, 0, 0], [6, -3.75, 0], 1],
    gui: [[15, 180, 5], [-2.25, 3.5, 0], 0.4],
    ground: [[0, 0, 0], [2, 4.75, 3], 0.25],
    fixed: [[0, 0, 0], [2.75, 3.5, 5.25], 0.5]
}

// The look of each, given to it once a world's recipes have arrived (client only): its model, its paint and its picture in
// the inventory, moved by the flash shield's own movements. Each gets the flash shield's own look first, and keeps it if its
// own can't be read
function abzaShieldLooks() {
    ForgeEvents.onEvent('net.minecraftforge.client.event.RecipesUpdatedEvent', event => {
        var resources = Java.loadClass('net.minecraft.client.Minecraft').getInstance().getResourceManager()
        var drawn = {}
        Object.keys(ABZA_SHIELDS).forEach(id => {
            drawn[id] = Item.of(`abza:${id}`).getItem().getRenderPropertiesInternal().getCustomRenderer()
            drawn[id].onResourceManagerReload(resources)
        })
        var $Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
        var $Display = Java.loadClass('me.xjqsh.lrtactical.client.renderer.item.FlashShieldItemRenderer$ShieldDisplay')
        var $Place = Java.loadClass('net.minecraft.client.renderer.block.model.ItemTransform')
        var $Places = Java.loadClass('net.minecraft.client.renderer.block.model.ItemTransforms')
        var $Vector = Java.loadClass('org.joml.Vector3f')
        var place = name => {
            var p = ABZA_SHIELD_PLACES[name]
            return new $Place(new $Vector(p[0][0], p[0][1], p[0][2]), new $Vector(p[1][0] / 16, p[1][1] / 16, p[1][2] / 16),
                new $Vector(p[2], p[2], p[2]))
        }
        var places = new $Places(place('left'), place('right'), $Place.NO_TRANSFORM, $Place.NO_TRANSFORM, place('head'),
            place('gui'), place('ground'), place('fixed'))
        Object.keys(ABZA_SHIELDS).forEach(id => {
            var display = new $Display(new $Location('abza', `shield/${id}_geo`), new $Location('lrtactical', 'shield/flash_shield'),
                new $Location('lrtactical', 'flash_shield_state_machine'), new $Location('abza', `shield/${id}`),
                new $Location('abza', `shield/slot/${id}`), places, null)
            try {
                drawn[id].init(display)
            } catch (error) {
                console.error(`shields.js: the look of abza:${id} could not be read: ${error}`)
                drawn[id].onResourceManagerReload(resources)
            }
        })
    })
}

if (Platform.isClientEnvironment()) abzaShieldLooks()
