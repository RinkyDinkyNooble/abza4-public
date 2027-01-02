// Dropped items that stay on the ground: each is named over it as it lands (Clear Lag spares a named item), never
// despawns, and neither a blast, fire nor lava destroys it. Keycards, lock code notes, the dig site's two documents and the
// final bosses' trophies
const ABZA_KEPT_DROPS = ['securitycraft:keycard_lv1', 'securitycraft:keycard_lv2', 'securitycraft:keycard_lv3',
    'securitycraft:keycard_lv4', 'securitycraft:keycard_lv5', 'securitycraft:limited_use_keycard',
    'prionmod:element_120', 'entomophobia:milk_bucket', 'the_flesh_that_hates:brain',
    'phayriosisreborn:mindshell_fragment', 'spore:amalgamated_heart']
const ABZA_KEPT_DOCS = ['dig_survey', 'buried_trials']

// The titles of the code notes and the documents
let abzaKeptTitles = []
ServerEvents.loaded(event => {
    abzaKeptTitles = Object.keys(ABZA_LOCKS).map(name => ABZA_LOCKS[name].label + ' code')
        .concat(ABZA_KEPT_DOCS.map(name => String(ABZA_STORY_DOCS[name].nbt).match(/title:"([^"]*)"/)[1]))
})

function abzaKeptDrop(stack) {
    var id = String(stack.getId())
    if (ABZA_KEPT_DROPS.indexOf(id) >= 0) return true
    if (id != 'minecraft:written_book' || !stack.getNbt()) return false
    return abzaKeptTitles.indexOf(String(stack.getNbt().getString('title'))) >= 0
}

EntityEvents.spawned(event => {
    var item = event.entity
    if (String(item.getType()) != 'minecraft:item') return
    var stack = item.getItem()
    if (stack.isEmpty() || !abzaKeptDrop(stack)) return
    if (!item.hasCustomName()) {
        item.setCustomName(stack.getHoverName())
        item.setCustomNameVisible(true)
    }
    item.setUnlimitedLifetime()
    item.setInvulnerable(true)
})
