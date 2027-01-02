// The guns an attachment names in its tooltip and in JEI (client only), without a gun that has no slot for it or isn't in the
// pack (own_guns_table.js). TaCZ adds every pack's lists together, so an entry is taken off once they are loaded: by a world, a
// server or a reload.
function abzaAttachmentLists() {
    // Gun: the entries taken off its list
    var taken = { 'tacz:fn_evolys': ['#tacz:ar_laser'] }
    var $ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

    function take() {
        var $Assets = Java.loadClass('com.tacz.guns.resource.CommonAssetsManager')
        var $Matcher = Java.loadClass('com.tacz.guns.util.AllowAttachmentTagMatcher')
        var changed = false
        Object.keys(taken).forEach(gun => {
            var list = $Assets.get().getAllowAttachmentTags(new $ResourceLocation(gun))
            if (list) taken[gun].forEach(entry => { if (list.remove(entry)) changed = true })
        })
        ;(global.ABZA_CUT_GUNS || []).forEach(gun => {
            var list = $Assets.get().getAllowAttachmentTags(new $ResourceLocation(gun))
            if (!list || list.isEmpty()) return
            list.clear()
            changed = true
        })
        if (changed) $Matcher.resetCache()
    }

    ForgeEvents.onEvent('net.minecraftforge.client.event.RecipesUpdatedEvent', event => take())
    ForgeEvents.onEvent('net.minecraftforge.event.TagsUpdatedEvent', event => take())
}

if (Platform.isClientEnvironment()) abzaAttachmentLists()
