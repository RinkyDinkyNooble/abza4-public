// The player's own muzzle flash, seen from their eyes (client only): TaCZ holds a flash where the gun first stood after the
// shot. A gun drawn earlier in the same frame, on the player's own body, hands its place on to the gun in the hand.
// With a muzzle attachment on one of ABZA's guns, the flash stands at the attachment's end.
function abzaMuzzleFlash() {
    var $Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    var $MuzzleFlash = null
    var fired = false

    // Muzzle attachment -> where the flash stands, in sixteenths of a block before the gun's muzzle
    var ends = { 'abza:t2_brake': 5.3, 'abza:t3_barrel': 12, 'abza:t5_muzzle': 4.2, 'abza:t8_muzzle': 7.4 }
    // Gun -> where its own flash stands
    var own = {}
    var broken = false
    var $TimelessAPI = null
    var $AttachmentType = null

    function placeFlash(stack) {
        if (!$TimelessAPI) {
            $TimelessAPI = Java.loadClass('com.tacz.guns.api.TimelessAPI')
            $AttachmentType = Java.loadClass('com.tacz.guns.api.item.attachment.AttachmentType')
        }
        var gun = String(stack.getItem().getGunId(stack))
        if (!gun.startsWith('abza:')) return
        var display = $TimelessAPI.getGunDisplay(stack)
        if (!display.isPresent()) return
        var model = display.get().getGunModel()
        var flash = model && model.getNode('muzzle_flash')
        var muzzle = model && model.getNode('muzzle_pos')
        if (!flash || !muzzle) return
        if (own[gun] === undefined) own[gun] = Number(flash.z)
        var end = ends[String(stack.getItem().getAttachmentId(stack, $AttachmentType.MUZZLE))]
        flash.z = end === undefined ? own[gun] : Number(muzzle.z) - end
    }

    ForgeEvents.onEvent('com.tacz.guns.api.event.common.GunFireEvent', event => {
        if (String(event.getLogicalSide()) != 'CLIENT') return
        if (event.getShooter() != $Minecraft.getInstance().player) return
        fired = true
        if (broken) return
        try {
            placeFlash(event.getGunItemStack())
        } catch (error) {
            broken = true
            console.error('The muzzle flash keeps its place: ' + error)
        }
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
