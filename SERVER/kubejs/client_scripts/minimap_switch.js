// The title screen's minimap switch: Xaero's Minimap on or off, before any world is open
// - FancyMenu's placeholder abza_minimap reads the setting in Xaero's profile in use each time: on, off, or none when it
//   can't be read
// - its action abza_minimap flips that setting and saves the profile, as Xaero's own key does
// - after an error the switch says none until the game is started again, and the title screen shows no button for it

const ABZA_MINIMAP = { id: 'abza_minimap', failed: false }

function abzaMinimapFailed(error) {
    ABZA_MINIMAP.failed = true
    console.warn('minimap_switch.js: no minimap switch on the title screen: ' + error)
}

function abzaMinimapConfigs() {
    if (!ABZA_MINIMAP.mod) {
        ABZA_MINIMAP.option = Java.loadClass('xaero.hud.minimap.common.config.option.MinimapProfiledConfigOptions').DISPLAY_MINIMAP
        ABZA_MINIMAP.mod = Java.loadClass('xaero.common.HudMod')
    }
    return ABZA_MINIMAP.mod.INSTANCE.getHudConfigs()
}

function abzaMinimapState() {
    if (ABZA_MINIMAP.failed) return 'none'
    try {
        return String(abzaMinimapConfigs().getClientConfigManager().getCurrentProfile().get(ABZA_MINIMAP.option)) == 'true' ? 'on' : 'off'
    } catch (error) {
        abzaMinimapFailed(error)
        return 'none'
    }
}

function abzaMinimapFlip() {
    var state = abzaMinimapState()
    if (state == 'none') return
    try {
        var configs = abzaMinimapConfigs(), profile = configs.getClientConfigManager().getCurrentProfile()
        profile.set(ABZA_MINIMAP.option, state == 'off')
        configs.getClientConfigProfileIO().save(profile)
    } catch (error) {
        abzaMinimapFailed(error)
    }
}

// Given to FancyMenu once, on the game's own thread; what it holds stays when the scripts load again
function abzaMinimapRegister() {
    try {
        var menu = 'de.keksuccino.fancymenu.customization.', id = ABZA_MINIMAP.id
        var placeholders = Java.loadClass(menu + 'placeholder.PlaceholderRegistry')
        if (!placeholders.getPlaceholder(id)) {
            var $AbzaMenuText = Java.loadClass(menu + 'placeholder.DeserializedPlaceholderString')
            placeholders.register(new JavaAdapter(Java.loadClass(menu + 'placeholder.Placeholder'), {
                getReplacementFor: text => abzaMinimapState(),
                getValueNames: () => null,
                getDisplayName: () => 'Minimap: on, off or none',
                getDescription: () => null,
                getCategory: () => 'ABZA',
                getDefaultPlaceholderString: () => new $AbzaMenuText(id, null, ''),
                canRunAsync: () => false
            }, id))
        }
        var actions = Java.loadClass(menu + 'action.ActionRegistry')
        if (!actions.getAction(id)) {
            actions.register(new JavaAdapter(Java.loadClass(menu + 'action.Action'), {
                hasValue: () => false,
                execute: value => abzaMinimapFlip(),
                getDisplayName: () => Text.of('Minimap on or off'),
                getDescription: () => Text.of('Flips the minimap and saves it'),
                getValueDisplayName: () => null,
                getValuePreset: () => null,
                canRunAsync: () => false
            }, id))
        }
    } catch (error) {
        abzaMinimapFailed(error)
    }
}

if (Platform.isLoaded('fancymenu') && Platform.isLoaded('xaerominimap')) Client.execute(() => abzaMinimapRegister())
