// Ponder scenes: what stands or falls in one rests on the scene's blocks
// - every registered scene gets one more element, which looks at the scene's entities after each of its ticks
// - it draws nothing, and it is there again whenever a scene starts over or is moved to another step
// - after an error it stays off until the game is started again

const ABZA_PONDER_FLOOR = { off: false }

// Puts an entity that sank into a block in this tick back on top of it
function abzaPonderRest(level, entity) {
    var from = entity.yOld, to = entity.getY(), x = Math.floor(entity.getX()), z = Math.floor(entity.getZ())
    if (to >= from) return
    for (var y = Math.floor(from + 0.001); y >= Math.floor(to); y--) {
        var pos = new BlockPos(x, y, z)
        var shape = level.getBlockState(pos).getCollisionShape(level, pos)
        if (shape.isEmpty()) continue
        var top = y + shape.bounds().maxY
        if (top > from + 0.001 || top <= to) continue
        entity.setPos(entity.getX(), top, entity.getZ())
        entity.setDeltaMovement(entity.getDeltaMovement().multiply(1, 0, 1))
        entity.setOnGround(true)
        return
    }
}

// A scene's storyboard with the element put in before its first step
function abzaPonderBoard(board, nothing) {
    var $Element = Java.loadClass('net.createmod.ponder.foundation.element.OutlinerElement')
    var $Entity = Java.loadClass('net.minecraft.world.entity.Entity')
    return (builder, util) => {
        builder.addInstruction(scene => {
            var element = new $Element(outliner => {
                if (ABZA_PONDER_FLOOR.off) return nothing
                ABZA_PONDER_FLOOR.off = true
                try {
                    scene.forEachWorldEntity($Entity, entity => abzaPonderRest(scene.getWorld(), entity))
                    ABZA_PONDER_FLOOR.off = false
                } catch (error) {
                    console.warn('ponder_floor.js: a scene\'s entities were left as they are: ' + error)
                }
                return nothing
            })
            element.forceApplyFade(1)
            scene.addElement(element)
        })
        board.program(builder, util)
    }
}

// Once a game: every scene is taken out and put back in its order, with the element
ClientEvents.loggedIn(event => {
    if (global.abzaPonderFloor || !Platform.isLoaded('ponder')) return
    global.abzaPonderFloor = true
    var $Entry = Java.loadClass('net.createmod.ponder.foundation.PonderStoryBoardEntry')['(net.createmod.ponder.api.scene.PonderStoryBoard,java.lang.String,net.minecraft.resources.ResourceLocation,net.minecraft.resources.ResourceLocation)']
    var $Params = Java.loadClass('net.createmod.catnip.outliner.Outline$OutlineParams')
    var scenes = Java.loadClass('net.createmod.ponder.foundation.PonderIndex').getSceneAccess()
    var entries = scenes.getRegisteredEntries(), nothing = new $Params(), mended = []
    entries.forEach(registered => {
        var old = registered.getValue()
        var entry = new $Entry(abzaPonderBoard(old.getBoard(), nothing), old.getNamespace(), old.getSchematicLocation(), old.getComponent())
        entry.getTags().addAll(old.getTags())
        entry.getOrderingEntries().addAll(old.getOrderingEntries())
        mended.push(entry)
    })
    entries.clear()
    mended.forEach(entry => scenes.addStoryBoard(entry))
})
