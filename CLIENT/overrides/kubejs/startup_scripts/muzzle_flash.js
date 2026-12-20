// The player's own muzzle flash, seen from their eyes (client only): TaCZ holds a flash where the gun first stood after the
// shot. A gun drawn earlier in the same frame, on the player's own body, hands its place on to the gun in the hand.
function abzaMuzzleFlash() {
    var $Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    var $MuzzleFlash = null
    var fired = false

    ForgeEvents.onEvent('com.tacz.guns.api.event.common.GunFireEvent', event => {
        if (String(event.getLogicalSide()) != 'CLIENT') return
        if (event.getShooter() == $Minecraft.getInstance().player) fired = true
    })

    ForgeEvents.onEvent('net.minecraftforge.client.event.RenderPlayerEvent$Post', event => {
        if (!fired) return
        var game = $Minecraft.getInstance()
        if (event.getEntity() != game.player || !game.options.getCameraType().isFirstPerson()) return
        if (!$MuzzleFlash) $MuzzleFlash = Java.loadClass('com.tacz.guns.client.model.functional.MuzzleFlashRender')
        $MuzzleFlash.onShoot()
    })

    // The frame is drawn
    ForgeEvents.onEvent('net.minecraftforge.event.TickEvent$RenderTickEvent', event => {
        if (fired && String(event.phase) == 'END') fired = false
    })
}

if (Platform.isClientEnvironment()) abzaMuzzleFlash()
