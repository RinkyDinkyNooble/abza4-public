// ABZA's doors
ServerEvents.recipes(event => {
    // Front door: a dark wood slab, a glass slot, a steel bar
    event.shaped(Item.of('abza:front_door', 2), ['PG', 'PP', 'PN'], {
        P: 'minecraft:dark_oak_planks', G: 'minecraft:glass_pane', N: 'minecraft:iron_nugget'
    }).id('abza:doors/front_door')
    // Interior door: a pale wood slab, a lever
    event.shaped(Item.of('abza:interior_door', 3), ['PP', 'PP', 'PN'], {
        P: 'minecraft:birch_planks', N: 'minecraft:iron_nugget'
    }).id('abza:doors/interior_door')
    // Glass door: a metal frame round glass
    event.shaped(Item.of('abza:glass_door', 2), ['IG', 'IG', 'IG'], {
        I: 'minecraft:iron_ingot', G: 'minecraft:glass'
    }).id('abza:doors/glass_door')
    // Steel door: a steel slab, a wired window
    event.shaped(Item.of('abza:steel_door', 3), ['SS', 'SB', 'SS'], {
        S: 'mekanism:ingot_steel', B: 'minecraft:iron_bars'
    }).id('abza:doors/steel_door')
})
