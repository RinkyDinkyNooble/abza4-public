// The chestplates with an oxygen tank and energy (defaultconfigs/adastraflightexpansion-server.toml), given to a world
// whose own config lists none: one made before the list existed
const $AbzaTankConfig = Java.loadClass('com.rinkynooble.adastraflightexpansion.Config')
const $AbzaTankList = Java.loadClass('java.util.ArrayList')
const ABZA_TANKS = [
    'trol_armor:mk_1_chestplate oxygen=3000',
    'trol_armor:lowexo_chestplate oxygen=6000 energy=2000000 hover=50 full=100',
    'trol_armor:exo_chestplate oxygen=9000 energy=4000000 hover=50 full=100'
]

ForgeEvents.onEvent('net.minecraftforge.event.server.ServerAboutToStartEvent', event => {
    if (!$AbzaTankConfig.SPEC.isLoaded() || !$AbzaTankConfig.CHESTPLATES.get().isEmpty()) return
    var list = new $AbzaTankList()
    ABZA_TANKS.forEach(entry => list.add(entry))
    $AbzaTankConfig.CHESTPLATES.set(list)
    console.info('armour_tanks.js: the suits\' tanks are in this world\'s config now')
})
