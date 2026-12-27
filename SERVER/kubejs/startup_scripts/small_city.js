// The small cities: a world's city a sixteenth of its size, cut into pieces three blocks a side, each drawn by the block in
// its middle

// The worlds that have one
const ABZA_SMALL_CITIES = ['cinder', 'eden', 'umbra']

// Which piece of its city a block draws
const ABZA_CITY_PIECE = Java.loadClass('net.minecraft.world.level.block.state.properties.IntegerProperty').create('piece', 0, 127)

StartupEvents.registry('block', event => {
    // A full block to walk into that light passes through; no item, no drop; nothing spawns on it
    ABZA_SMALL_CITIES.forEach(world => {
        event.create(`abza:small_city_${world}`)
            .displayName(`Small City of ${world[0].toUpperCase()}${world.substring(1)}`)
            .hardness(50).resistance(1200).soundType('netherite_block').requiresTool(true)
            .tagBlock('minecraft:mineable/pickaxe').tagBlock('minecraft:needs_diamond_tool')
            .notSolid().transparent(true).noValidSpawns(true).noItem().noDrops()
            .property(ABZA_CITY_PIECE)
            .defaultState(state => state.set(ABZA_CITY_PIECE, 0))
    })
})
