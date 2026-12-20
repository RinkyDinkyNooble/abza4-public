// Hit markers in colour (client only): gold when the creature takes more damage from the gun's class, blue when it
// takes less (client_scripts/mob_affinity_table.js), drawn over TaCZ's own marker; TaCZ's white stays for neither.
// A headshot stays red, inside a border of that colour.
const ABZA_HIT_MARKER = {
    fade: 500,          // milliseconds a coloured marker takes to fade
    push: 300,          // milliseconds TaCZ's marker takes to open by 4 on a kill
    weak: [1.0, 0.77, 0.16],
    resisted: [0.27, 0.67, 1.0],
    headshot: [1.0, 0.0, 0.0],
    marker: 'tacz:textures/crosshair/hit/hit_marker.png',
    border: 'abza:textures/gui/hit_marker_border.png'
}

// The colour of a gun's hit on a creature, or null for neither
function abzaHitColour(entity, gunId) {
    var kind = abzaGunIdClass(gunId)
    var id = String($AbzaEntityType.getKey(entity.getType()))
    if (!kind) return null
    if ((global.ABZA_HIT_FINALS || []).indexOf(id) >= 0) return kind == 'explosive' ? null : ABZA_HIT_MARKER.resisted
    var kinds = (global.ABZA_HIT_AFFINITY || {})[id]
    var factor = kinds ? kinds[kind] : null
    if (!factor || factor == 1) return null
    return factor > 1 ? ABZA_HIT_MARKER.weak : ABZA_HIT_MARKER.resisted
}

function abzaHitMarkers() {
    var $Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    var $RenderSystem = Java.loadClass('com.mojang.blaze3d.systems.RenderSystem')
    var $ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var $RenderConfig = Java.loadClass('com.tacz.guns.config.client.RenderConfig')
    var marker = new $ResourceLocation(ABZA_HIT_MARKER.marker)
    var border = new $ResourceLocation(ABZA_HIT_MARKER.border)
    var last = { colour: null, time: 0, kill: 0, headshot: false }

    function hit(event, entity, kill) {
        if (String(event.getLogicalSide()) != 'CLIENT' || !entity) return
        var attacker = event.getAttacker()
        if (!attacker || attacker != $Minecraft.getInstance().player) return
        last.time = Date.now()
        if (kill) last.kill = last.time
        last.headshot = event.isHeadShot()
        last.colour = abzaHitColour(entity, event.getGunId())
    }

    // The marker's four arms, `open` out from the middle of the screen
    function arms(graphics, window, texture, open, colour, alpha) {
        var left = window.getGuiScaledWidth() / 2 - 8
        var top = window.getGuiScaledHeight() / 2 - 8
        graphics.setColor(colour[0], colour[1], colour[2], alpha)
        for (var i = 0; i < 4; i++) {
            var right = i % 2, low = i > 1 ? 1 : 0
            graphics.blit(texture, Math.floor(left + (right ? 8 + open : -open)), Math.floor(top + (low ? 8 + open : -open)),
                right * 8, low * 8, 8, 8, 16, 16)
        }
    }

    ForgeEvents.onEvent('com.tacz.guns.api.event.common.EntityHurtByGunEvent$Post', event => hit(event, event.getHurtEntity(), false))
    ForgeEvents.onEvent('com.tacz.guns.api.event.common.EntityKillByGunEvent', event => hit(event, event.getKilledEntity(), true))
    ForgeEvents.onEvent('net.minecraftforge.client.event.RenderGuiEvent$Post', event => {
        if (!last.colour) return
        var now = Date.now()
        var age = now - last.time
        if (age >= ABZA_HIT_MARKER.fade) {
            last.colour = null
            return
        }
        var killed = now - last.kill
        var open = $RenderConfig.HIT_MARKET_START_POSITION.get()
        if (killed < ABZA_HIT_MARKER.fade) open += 4 * Math.min(1, killed / ABZA_HIT_MARKER.push)
        var alpha = 1 - age / ABZA_HIT_MARKER.fade
        var graphics = event.getGuiGraphics(), window = event.getWindow()
        $RenderSystem.enableBlend()
        $RenderSystem.defaultBlendFunc()
        arms(graphics, window, marker, open, last.headshot ? ABZA_HIT_MARKER.headshot : last.colour, alpha)
        if (last.headshot) arms(graphics, window, border, open, last.colour, alpha)
        graphics.setColor(1, 1, 1, 1)
    })
}

if (Platform.isClientEnvironment()) abzaHitMarkers()
