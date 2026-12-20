// A sign a player places starts in the ink its plate is read in: a glowing dye, in the world and in the editor
const $AbzaInkSign = Java.loadClass('net.minecraft.world.level.block.entity.SignBlockEntity')
const $AbzaInkDye = Java.loadClass('net.minecraft.world.item.DyeColor')
const ABZA_SIGN_INK = {
    'jungle': 'light_gray',
    'acacia': 'orange',
    'dark_oak': 'cyan',
    'mangrove': 'white',
    'cherry': 'pink',
    'bamboo': 'lime',
    'crimson': 'white',
    'warped': 'white'
}

// Both sides of a sign still in vanilla's plain black; true when the sign is one of the plates above
function abzaInkSign(sign) {
    var ink = ABZA_SIGN_INK[String(sign.getBlockState().getBlock().id).replace('minecraft:', '').replace(/_(wall_)?(hanging_)?sign$/, '')]
    if (!ink) return false
    ;[true, false].forEach(front => {
        var text = sign.getText(front)
        if (text.hasGlowingText() || String(text.getColor().getName()) != 'black') return
        sign.setText(text.setColor($AbzaInkDye.byName(ink, $AbzaInkDye.BLACK)).setHasGlowingText(true), front)
    })
    return true
}

ForgeEvents.onEvent('net.minecraftforge.event.level.BlockEvent$EntityPlaceEvent', event => {
    var sign = event.getLevel().getBlockEntity(event.getPos())
    if (sign instanceof $AbzaInkSign) abzaInkSign(sign)
})

// The editor copies the sign's ink as it opens, before the server's answer: the sign just placed is inked on this side too
function abzaInkEditor() {
    var $Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    var $Editor = Java.loadClass('net.minecraft.client.gui.screens.inventory.AbstractSignEditScreen')
    var $SignEditor = Java.loadClass('net.minecraft.client.gui.screens.inventory.SignEditScreen')
    var $HangingEditor = Java.loadClass('net.minecraft.client.gui.screens.inventory.HangingSignEditScreen')
    var $HangingSign = Java.loadClass('net.minecraft.world.level.block.entity.HangingSignBlockEntity')
    var spots = []

    ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerInteractEvent$RightClickBlock', event => {
        var level = event.getLevel()
        if (!level.isClientSide()) return
        spots = []
        if (!/_sign$/.test(String(event.getItemStack().id)) || level.getBlockEntity(event.getPos()) instanceof $AbzaInkSign) return
        spots = [event.getPos(), event.getPos().relative(event.getFace())]
    })

    ForgeEvents.onEvent('net.minecraftforge.client.event.ScreenEvent$Opening', event => {
        if (!spots.length || !(event.getNewScreen() instanceof $Editor)) return
        var game = $Minecraft.getInstance()
        var sign = spots.map(pos => game.level.getBlockEntity(pos)).find(found => found instanceof $AbzaInkSign)
        spots = []
        if (!sign || !abzaInkSign(sign)) return
        var filtered = game.isTextFilteringEnabled()
        event.setNewScreen(sign instanceof $HangingSign ? new $HangingEditor(sign, true, filtered) : new $SignEditor(sign, true, filtered))
    })
}

if (Platform.isClientEnvironment()) abzaInkEditor()
