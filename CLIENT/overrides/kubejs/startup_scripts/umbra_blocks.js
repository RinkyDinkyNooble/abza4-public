// Umbra's building blocks: the black shell, its blacker field, the pale lining, the deep blue, shell and lining with a
// thin line of light on their faces, and posts of light

// The sides a line runs to, clockwise from the north, then up and down
const ABZA_LINE_SIDES = {
    north: BlockProperties.NORTH, east: BlockProperties.EAST, south: BlockProperties.SOUTH, west: BlockProperties.WEST,
    up: BlockProperties.UP, down: BlockProperties.DOWN
}
const ABZA_LINE_ROUND = [Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST]

const $AbzaLineBlock = Java.loadClass('dev.latvian.mods.kubejs.block.custom.BasicBlockJS')
const $AbzaLineBuilder = Java.loadClass('dev.latvian.mods.kubejs.block.custom.BasicBlockJS$Builder')
const $AbzaLineRegistry = Java.loadClass('dev.latvian.mods.kubejs.registry.RegistryInfo')
const $AbzaLineShapes = Java.loadClass('net.minecraft.world.phys.shapes.Shapes')
const $AbzaLineId = Java.loadClass('net.minecraft.resources.ResourceLocation')

// A post's box for each set of sides it runs to, as its model is drawn: an arm to each side and the middle; two sides at
// a right angle are joined by a slant, in steps
// ABZA_POST_ENDS: for each side, its axis (0 x, 1 y, 2 z) and whether it lies at that axis' far end
const ABZA_POST_ENDS = { north: [2, false], east: [0, true], south: [2, true], west: [0, false], up: [1, true], down: [1, false] }
const ABZA_POST_STEPS = [[5, 8, 13.25, 16], [8, 11, 10.25, 16], [11, 14, 7.25, 15.75], [14, 16, 5, 13.25]]

function abzaPostBox(from, to) {
    return $AbzaLineShapes.box(from[0] / 16, from[1] / 16, from[2] / 16, to[0] / 16, to[1] / 16, to[2] / 16)
}

// The part of an axis from a to b, counted from the end away from the side
function abzaPostSpan(from, to, end, a, b) {
    from[end[0]] = end[1] ? a : 16 - b
    to[end[0]] = end[1] ? b : 16 - a
}

function abzaPostShape(sides) {
    let ends = sides.map(side => ABZA_POST_ENDS[side])
    let boxes = []
    if (ends.length == 2 && ends[0][0] != ends[1][0]) {
        ABZA_POST_STEPS.forEach(step => {
            let from = [5, 5, 5], to = [11, 11, 11]
            abzaPostSpan(from, to, ends[0], step[0], step[1])
            abzaPostSpan(from, to, ends[1], step[2], step[3])
            boxes.push(abzaPostBox(from, to))
        })
    } else {
        boxes.push(abzaPostBox([5, 5, 5], [11, 11, 11]))
        ends.forEach(end => {
            let from = [5, 5, 5], to = [11, 11, 11]
            abzaPostSpan(from, to, end, 8, 16)
            boxes.push(abzaPostBox(from, to))
        })
    }
    return boxes.reduce((whole, box) => $AbzaLineShapes.or(whole, box))
}

// By the sides' places in ABZA_LINE_SIDES, a bit each
const ABZA_POST_SHAPES = []
for (let bits = 0; bits < 64; bits++) {
    ABZA_POST_SHAPES.push(abzaPostShape(Object.keys(ABZA_LINE_SIDES).filter((side, i) => bits >> i & 1)))
}

function abzaPostShapeOf(state) {
    let bits = 0
    Object.keys(ABZA_LINE_SIDES).forEach((side, i) => { if (state.getValue(ABZA_LINE_SIDES[side])) bits += 1 << i })
    return ABZA_POST_SHAPES[bits]
}

// The blocks with a line: name, and the light it gives (0 to 15)
const ABZA_LINES = {
    umbral_line: ['Umbral Line', 14],
    umbral_line_amber: ['Amber Umbral Line', 14],
    umbral_line_dead: ['Dead Umbral Line', 0],
    umbral_seam: ['Umbral Seam', 14],
    umbral_seam_dead: ['Dead Umbral Seam', 0],
    umbral_post: ['Umbral Post', 14],
    umbral_post_dead: ['Dead Umbral Post', 0]
}

StartupEvents.registry('block', event => {
    // Strength, sound and drop of them all; no item of their own; nothing spawns on them
    let casing = (block, name, colour) => {
        block.displayName(name).hardness(50).resistance(1200).soundType('netherite_block').mapColor(colour).requiresTool(true)
            .tagBlock('minecraft:mineable/pickaxe').tagBlock('minecraft:needs_diamond_tool').noValidSpawns(true).noItem()
        block.lootTable = loot => loot.addPool(pool => pool.addItem('abza_umbra:umbral_plate'))
        return block
    }

    // A block whose box follows its state (m_5940_ is Minecraft's getShape)
    let shaped = (id, shapeOf) => {
        let builder = new JavaAdapter($AbzaLineBuilder, {
            createObject: () => new JavaAdapter($AbzaLineBlock, { m_5940_: state => shapeOf(state) }, builder)
        }, new $AbzaLineId(id))
        $AbzaLineRegistry.BLOCK.addBuilder(builder)
        event.created.add(builder)
        return builder
    }

    casing(event.create('abza:umbral_shell'), 'Umbral Shell', 'color_black').model('abza:block/umbra/shell')
    casing(event.create('abza:umbral_field'), 'Umbral Field', 'color_black').model('abza:block/umbra/field')
    casing(event.create('abza:umbral_lining'), 'Umbral Lining', 'quartz').model('abza:block/umbra/lining')
    casing(event.create('abza:umbral_deep'), 'Umbral Deep', 'color_blue').model('abza:block/umbra/deep')

    // A line on each face, from side to side as its state says; it turns with the building it stands in
    Object.keys(ABZA_LINES).forEach(id => {
        let post = id.includes('post')
        let block = casing(post ? shaped(`abza:${id}`, abzaPostShapeOf) : event.create(`abza:${id}`), ABZA_LINES[id][0],
            id.includes('seam') ? 'quartz' : 'color_black')
        block.lightLevel((ABZA_LINES[id][1] + 0.5) / 15).tagBlock('lostcities:rotatable')
        // A post is a line that stands free: a body passes through it
        if (post) block.box(5, 5, 5, 11, 11, 11).noCollision().notSolid()
        Object.keys(ABZA_LINE_SIDES).forEach(side => block.property(ABZA_LINE_SIDES[side]))
        block.defaultState(state => Object.keys(ABZA_LINE_SIDES).forEach(side => state.set(ABZA_LINE_SIDES[side], false)))
        block.rotateState(state => {
            let was = ABZA_LINE_ROUND.map(way => state.getValue(ABZA_LINE_SIDES[way.getName()]))
            ABZA_LINE_ROUND.forEach((way, i) => state.setValue(ABZA_LINE_SIDES[state.rotate(way).getName()], was[i]))
        })
        block.mirrorState(state => {
            let was = ABZA_LINE_ROUND.map(way => state.getValue(ABZA_LINE_SIDES[way.getName()]))
            ABZA_LINE_ROUND.forEach((way, i) => state.setValue(ABZA_LINE_SIDES[state.mirror(way).getName()], was[i]))
        })
    })
})
