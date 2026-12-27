// Carved clay: terracotta with rows of ten strokes cut into its sides, as a whole block and as a half one, and terracotta
// with a face carved into one side

// The clays, by the block each is made of
const ABZA_COUNTED = ['terracotta']

// The way a half block's strokes or a face look; it turns with the building it stands in
const ABZA_COUNT_FACING = Java.loadClass('net.minecraft.world.level.block.HorizontalDirectionalBlock').FACING

// A face: which of eight people it is, whether the eyes are open, and whether it stands on its head
const ABZA_FACE_PERSON = Java.loadClass('net.minecraft.world.level.block.state.properties.IntegerProperty').create('person', 0, 7)
const ABZA_FACE_EYES = Java.loadClass('net.minecraft.world.level.block.state.properties.BooleanProperty').create('eyes')
const ABZA_FACE_FLIPPED = Java.loadClass('net.minecraft.world.level.block.state.properties.BooleanProperty').create('flipped')

StartupEvents.registry('block', event => {
    // Strength, sound and drop of the plain terracotta; no item of its own
    let clay = (block, plain) => {
        block.hardness(1.25).resistance(4.2).stoneSoundType().requiresTool(true)
            .tagBlock('minecraft:mineable/pickaxe').renderType('cutout').noItem()
        block.lootTable = loot => loot.addPool(pool => pool.addItem(`minecraft:${plain}`))
        return block
    }

    // A block that looks one way turns and mirrors with its building
    let turning = block => block
        .rotateState(state => state.setValue(ABZA_COUNT_FACING, state.rotate(state.getValue(ABZA_COUNT_FACING))))
        .mirrorState(state => state.setValue(ABZA_COUNT_FACING, state.mirror(state.getValue(ABZA_COUNT_FACING))))

    ABZA_COUNTED.forEach(plain => {
        let name = plain.split('_').map(word => word[0].toUpperCase() + word.substring(1)).join(' ')

        // The whole block, strokes on its four sides
        clay(event.create(`abza:counted_${plain}`), plain)
            .displayName(`Counted ${name}`)
            .model(`abza:block/counted/${plain}`)

        // The half block: it fills the half behind its face, and the strokes are on the face
        turning(clay(event.create(`abza:counted_${plain}_face`, 'cardinal'), plain))
            .displayName(`Counted ${name} Vertical Slab`)
            .model(`abza:block/counted/${plain}_face`)
            .box(0, 0, 8, 16, 16, 16)
            .notSolid()
    })

    // The face, on the side the block looks to
    turning(clay(event.create('abza:clay_face', 'cardinal'), 'terracotta'))
        .displayName('Carved Terracotta')
        .model('abza:block/clay_face/0_shut')
        .property(ABZA_FACE_PERSON)
        .property(ABZA_FACE_EYES)
        .property(ABZA_FACE_FLIPPED)
        .defaultState(state => state.set(ABZA_FACE_PERSON, 0).set(ABZA_FACE_EYES, false).set(ABZA_FACE_FLIPPED, false))
})
