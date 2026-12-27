// Cinder's building block: an open eYe log whose eye is on the side the block faces

const ABZA_EYE_FACING = Java.loadClass('net.minecraft.world.level.block.HorizontalDirectionalBlock').FACING

StartupEvents.registry('block', event => {
    // Strength, sound and drop of the open eYe log; no item of its own; it turns and mirrors with its building
    let log = event.create('abza:open_eye_log', 'cardinal')
        .displayName('Open eYe Log')
        .hardness(3).resistance(20).soundType('wood').mapColor('crimson_stem')
        .tagBlock('minecraft:mineable/axe')
        .model('the_eyes_are_back:block/eyeballlog')
        .noItem()
        .rotateState(state => state.setValue(ABZA_EYE_FACING, state.rotate(state.getValue(ABZA_EYE_FACING))))
        .mirrorState(state => state.setValue(ABZA_EYE_FACING, state.mirror(state.getValue(ABZA_EYE_FACING))))
    log.lootTable = loot => loot.addPool(pool => pool.addItem('the_eyes_are_back:eyeballlog'))
})
