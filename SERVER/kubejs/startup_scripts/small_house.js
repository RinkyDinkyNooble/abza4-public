// The small houses: one house at two sizes, a sixteenth and an eighth of its height, each drawn by one or two blocks

// Which piece of a house a block draws: 0 nothing, 1 the smaller house, 2 the larger one up to its lip, 3 the larger one's dome
const ABZA_HOUSE_PIECE = Java.loadClass('net.minecraft.world.level.block.state.properties.IntegerProperty').create('piece', 0, 3)

// The pieces with a lamp, and the light they give (0 to 15)
const ABZA_HOUSE_LAMPS = ['1', '2']
const ABZA_HOUSE_LIGHT = 10

StartupEvents.registry('block', event => {
    // A block to walk into that light passes through, a hair lower than a full one; no item, no drop; nothing spawns on it
    event.create('abza:small_house')
        .displayName('Small House')
        .hardness(50).resistance(1200).soundType('netherite_block').requiresTool(true)
        .tagBlock('minecraft:mineable/pickaxe').tagBlock('minecraft:needs_diamond_tool')
        .box(0, 0, 0, 16, 15.9, 16)
        .notSolid().transparent(true).noValidSpawns(true).noItem().noDrops()
        .property(ABZA_HOUSE_PIECE)
        .defaultState(state => state.set(ABZA_HOUSE_PIECE, 0))
})

BlockEvents.modification(event => {
    event.modify('abza:small_house', block => {
        block.getBlockStates().forEach(state => {
            if (ABZA_HOUSE_LAMPS.includes(String(state.getValue(ABZA_HOUSE_PIECE)))) state.setLightEmission(ABZA_HOUSE_LIGHT)
        })
    })
})
