// ABZA's doors: door blocks with their own sounds, each a vanilla door underneath

const $AbzaDoorBlock = Java.loadClass('net.minecraft.world.level.block.DoorBlock')
const $AbzaDoorSetType = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockSetType')
const $AbzaDoorProperties = Java.loadClass('net.minecraft.world.level.block.state.BlockBehaviour$Properties')
const $AbzaDoorVanilla = Java.loadClass('net.minecraft.world.level.block.Blocks')
const $AbzaDoorSoundType = Java.loadClass('net.minecraft.world.level.block.SoundType')
const $AbzaDoorSoundEvent = Java.loadClass('net.minecraft.sounds.SoundEvent')
const $AbzaDoorLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
const $AbzaDoorItem = Java.loadClass('net.minecraft.world.item.DoubleHighBlockItem')
const $AbzaDoorItemProperties = Java.loadClass('net.minecraft.world.item.Item$Properties')

// Each door: its id, the vanilla door its strength and tool come from, and its block sound
const ABZA_DOOR_KINDS = [
    { id: 'front_door', base: () => $AbzaDoorVanilla.OAK_DOOR, sound: () => $AbzaDoorSoundType.WOOD },
    { id: 'interior_door', base: () => $AbzaDoorVanilla.OAK_DOOR, sound: () => $AbzaDoorSoundType.WOOD },
    { id: 'glass_door', base: () => $AbzaDoorVanilla.IRON_DOOR, sound: () => $AbzaDoorSoundType.GLASS },
    { id: 'steel_door', base: () => $AbzaDoorVanilla.IRON_DOOR, sound: () => $AbzaDoorSoundType.METAL }
]

// The blocks, sounds and items made, by id
const ABZA_DOOR_MADE = { blocks: {}, sounds: [] }

function abzaDoorSound(name) {
    let event = $AbzaDoorSoundEvent.createVariableRangeEvent(new $AbzaDoorLocation('abza', name))
    ABZA_DOOR_MADE.sounds.push({ name: name, event: event })
    return event
}

// A door opened by hand, with its own open and close sounds
function abzaDoorBlock(kind) {
    let open = abzaDoorSound(`block.${kind.id}.open`)
    let close = abzaDoorSound(`block.${kind.id}.close`)
    let type = new $AbzaDoorSetType(`abza_${kind.id}`, true, kind.sound(), close, open, close, open, close, open, close, open)
    let block = new $AbzaDoorBlock($AbzaDoorProperties.copy(kind.base()), type)
    ABZA_DOOR_MADE.blocks[kind.id] = block
    return block
}

StartupEvents.registry('block', event => {
    ABZA_DOOR_KINDS.forEach(kind => event.createCustom(`abza:${kind.id}`, () => abzaDoorBlock(kind)))
})

StartupEvents.registry('item', event => {
    ABZA_DOOR_KINDS.forEach(kind => event.createCustom(`abza:${kind.id}`,
        () => new $AbzaDoorItem(ABZA_DOOR_MADE.blocks[kind.id], new $AbzaDoorItemProperties())))
})

StartupEvents.registry('sound_event', event => {
    ABZA_DOOR_MADE.sounds.forEach(s => event.createCustom(`abza:${s.name}`, () => s.event))
})

StartupEvents.modifyCreativeTab('minecraft:building_blocks', event => {
    event.add(ABZA_DOOR_KINDS.map(kind => `abza:${kind.id}`))
})
