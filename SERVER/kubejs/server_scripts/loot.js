// Loot: ABZA's pools by category and tier (global.ABZA_LOOT, loot_table.js) turned into LootJS pools. A loot table
// names the pools it rolls, each with its number of rolls (a number, or [least, most]) and, optionally, a factor on
// each stack's count; its own loot is removed first, and nothing is enchanted.
//
//   abzaLoot(event, 'abza:chests/t1_house', [['food', 1, [2, 4]], ['ammo', 1, [1, 2]], ['medical', 1, 1]])
//   abzaLoot(event, 'abza:chests/t1_armoury', [['ammo', 1, [6, 8], 3]])     // stacks three times as big
//
// A building's table (abza:chests/<name>) picks different items from the region its container stands in, more in a
// bigger container, by the weight of each source (a category, or a kind of thing in ABZA_LOOT_KINDS); it can add
// cash, and extras: a lock's note, a story document or one more item, each at a chance. The more chunks its building
// covers, the fewer of its finds are plain things (ABZA_GRADES). A Lootr container always holds a find: rounds,
// medicine, a part, cash or better (ABZA_FIND_ITEMS, ABZA_SURE_FINDS):
//
//   ['home/bedroom', [['linen', 5], ['homegear', 2], ['ammo', 0.5]], [1, 5, 0.25]]
//   ['home/keepsakes', [['linen', 4]], [5, 10], [['note', 'safe', 0.33]]]

// The regions buildings stand in: each tier's biomes
const ABZA_LOOT_REGIONS = { 1: '#abza:tier1', 2: '#abza:tier2', 3: '#abza:tier3', 4: '#abza:moon', 5: '#abza:cinder', 6: '#abza:eden', 7: '#abza:umbra', 8: '#abza:interloper' }

// Tiers whose pools are the tier's own together with the one before, by category (a category a tier has no pool for
// takes the nearest earlier tier's), and what is never found in a tier
const ABZA_POOL_JOINS = { 4: ['gear', 'materials'], 5: ['materials'], 6: ['materials'], 7: ['gear', 'materials'], 8: ['gear', 'materials', 'parts'] }
const ABZA_NEVER_FOUND = {
    4: ['superbwarfare:ancient_cpu', 'dyairdrop:flaregun1', 'dyairdrop:flaregun2', 'dyairdrop:flaregun3',
        'superbwarfare:parachute'],
    5: ['superbwarfare:ancient_cpu', 'dyairdrop:flaregun1', 'dyairdrop:flaregun2', 'dyairdrop:flaregun3',
        'superbwarfare:parachute'],
    6: ['superbwarfare:ancient_cpu', 'dyairdrop:flaregun1', 'dyairdrop:flaregun2', 'dyairdrop:flaregun3',
        'superbwarfare:parachute'],
    7: ['superbwarfare:ancient_cpu', 'dyairdrop:flaregun1', 'dyairdrop:flaregun2', 'dyairdrop:flaregun3',
        'superbwarfare:parachute'],
    8: ['superbwarfare:ancient_cpu', 'dyairdrop:flaregun1', 'dyairdrop:flaregun2', 'dyairdrop:flaregun3',
        'superbwarfare:parachute']
}

// One table entry, [item, NBT, weight, least, most, stack size], as a LootJS entry, its count times a factor but never
// more than one stack; a grappling hook comes from its own builder
function abzaLootEntry(entry, factor) {
    var item = entry[0], nbt = entry[1], weight = entry[2], stack = entry[5]
    var least = entry[3] * (factor || 1), most = entry[4] * (factor || 1)
    if (nbt.indexOf('hook:') == 0) return LootEntry.of(global.abzaGrappleHook(nbt.substring(5))).withWeight(weight)
    var count = least == most ? least : { type: 'minecraft:uniform', min: least, max: most }
    var functions = [{ function: 'minecraft:set_count', count: count }]
    if (stack && most > stack) functions.push({ function: 'minecraft:limit_count', limit: { max: stack } })
    if (nbt) functions.push({ function: 'minecraft:set_nbt', tag: nbt })
    return LootEntry.ofJson({ type: 'minecraft:item', name: item, functions: functions }).withWeight(weight)
}

// A category's entries in one tier (empty when the tier has none), their counts times a factor
function abzaLootPool(category, tier, factor) {
    var entries = global.ABZA_LOOT[category + '_t' + tier]
    if (!entries) {
        console.warn('loot.js: no loot for ' + category + ' in tier ' + tier)
        return []
    }
    return entries.map(entry => abzaLootEntry(entry, factor))
}

// Replaces a loot table's loot with rolls from the named pools: [[category, tier, rolls, factor], ...]
function abzaLoot(event, table, pools) {
    var modifier = event.addLootTableModifier(table).removeLoot(Ingredient.all)
    pools.forEach(pool => {
        var entries = abzaLootPool(pool[0], pool[1], pool[3])
        if (entries.length > 0) modifier.addWeightedLoot(pool[2], entries)
    })
}

// Replaces a loot table's loot with the pools of the region its container stands in: [[category, rolls], ...]
function abzaRegionLoot(event, table, pools) {
    [1, 2, 3].forEach(tier => {
        var modifier = event.addLootTableModifier(table).anyBiome('#abza:tier' + tier).removeLoot(Ingredient.all)
        pools.forEach(pool => {
            var entries = abzaLootPool(pool[0], tier)
            if (entries.length > 0) modifier.addWeightedLoot(pool[1], entries)
        })
    })
}

// Adds one entry to a loot table at a chance, in one region's containers when a region is given
function abzaLootChance(event, table, entry, chance, region) {
    var modifier = event.addLootTableModifier(table)
    if (region) modifier = modifier.anyBiome('#abza:tier' + region)
    modifier.randomChance(chance).addLoot(abzaLootEntry(entry))
}

// Kinds of things a place holds, drawn from the categories' pools of each tier: only the items listed, or every item
// but those listed (an id, or an id and its NBT); weights: an item's weight in this kind instead of its rank's;
// share: a factor on the weights of a category's items; tiers: from a tier on, items added to or dropped from the list and weights changed (each step kept by the tiers after it);
// stack: the least and most in a stack, in place of the pool's
const ABZA_WOOL = ['white', 'light_gray', 'gray', 'black', 'brown', 'red', 'orange', 'yellow', 'lime', 'green', 'cyan',
    'light_blue', 'blue', 'purple', 'magenta', 'pink'].map(colour => `minecraft:${colour}_wool`)
const ABZA_LOOT_KINDS = {
    // Kitchen cupboards, beside food
    kitchenware: { from: ['materials', 'gear'], only: ['minecraft:bowl', 'minecraft:glass_bottle', 'minecraft:sugar',
        'mekanism:salt', 'minecraft:paper', 'minecraft:string', 'minecraft:stick', 'minecraft:charcoal', 'minecraft:torch'],
        weights: { 'minecraft:bowl': 4, 'minecraft:glass_bottle': 4 },
        tiers: { 2: { add: ['minecraft:coal'], drop: ['minecraft:stick', 'minecraft:paper'] } } },
    // Wardrobes and beds: cloth and leather
    linen: { from: ['materials'], only: ABZA_WOOL.concat(['minecraft:leather', 'minecraft:string', 'minecraft:feather']),
        weights: { 'minecraft:leather': 24, 'minecraft:string': 16, 'minecraft:feather': 2 },
        tiers: { 2: { drop: ['minecraft:feather'].concat(['lime', 'magenta', 'pink', 'yellow', 'light_blue', 'cyan', 'orange',
            'purple', 'red', 'green', 'blue'].map(colour => `minecraft:${colour}_wool`)), weights: { 'minecraft:leather': 32 } } } },
    // Nightstands and keepsakes: papers, books, small valuables
    personal: { from: ['materials'], only: ['minecraft:book', 'minecraft:paper', 'minecraft:ink_sac', 'minecraft:feather',
        'minecraft:string', 'minecraft:gold_nugget', 'minecraft:iron_nugget', 'minecraft:lapis_lazuli'],
        weights: { 'minecraft:feather': 2, 'minecraft:ink_sac': 4 },
        tiers: { 2: { add: ['minecraft:emerald', 'minecraft:glow_ink_sac'], drop: ['minecraft:iron_nugget', 'minecraft:lapis_lazuli', 'minecraft:feather'],
            weights: { 'minecraft:emerald': 1, 'minecraft:glow_ink_sac': 1 } } } },
    // Bathrooms, beside medicine
    toiletries: { from: ['materials'], only: ['minecraft:glass_bottle', 'minecraft:paper', 'minecraft:string',
        'minecraft:white_wool', 'minecraft:light_gray_wool', 'minecraft:sugar', 'mekanism:salt', 'minecraft:honeycomb'],
        weights: { 'minecraft:honeycomb': 1, 'minecraft:white_wool': 4, 'minecraft:light_gray_wool': 4 },
        tiers: { 2: { drop: ['minecraft:honeycomb'] } } },
    // Living rooms, desks and anywhere else in a home
    household: { from: ['materials', 'gear'], only: ['minecraft:book', 'minecraft:paper', 'minecraft:ink_sac',
        'minecraft:feather', 'minecraft:string', 'minecraft:leather', 'minecraft:stick', 'minecraft:bowl',
        'minecraft:glass_bottle', 'minecraft:charcoal', 'minecraft:coal', 'minecraft:iron_nugget', 'minecraft:gold_nugget',
        'minecraft:torch'], weights: { 'minecraft:bowl': 4, 'minecraft:glass_bottle': 4, 'minecraft:feather': 2,
        'minecraft:ink_sac': 4 },
        tiers: { 2: { add: ['mekanism:nugget_lead', 'minecraft:iron_ingot', 'minecraft:glow_ink_sac'],
            drop: ['minecraft:bowl', 'minecraft:feather', 'minecraft:stick', 'minecraft:iron_nugget'], weights: { 'minecraft:glow_ink_sac': 2 } } } },
    // Things a person keeps and uses again
    homegear: { from: ['gear'], only: ['mekanism:canteen', 'minecraft:clock', 'minecraft:compass',
        'minecraft:flint_and_steel', 'minecraft:lantern', 'minecraft:shears', 'minecraft:bucket'] },
    // Hand tools
    tools: { from: ['gear'], only: ['minecraft:wooden_axe', 'minecraft:stone_axe', 'minecraft:iron_axe',
        'minecraft:diamond_axe', 'minecraft:wooden_pickaxe', 'minecraft:stone_pickaxe', 'minecraft:iron_pickaxe',
        'minecraft:diamond_pickaxe', 'minecraft:wooden_shovel', 'minecraft:stone_shovel', 'minecraft:iron_shovel',
        'minecraft:diamond_shovel', 'minecraft:wooden_hoe', 'minecraft:stone_hoe', 'minecraft:iron_hoe', 'mekanism:configurator',
        'mekanism:gauge_dropper', 'superbwarfare:repair_tool', 'tacz:target'] },
    // Grappling hooks
    hooks: { from: ['gear'], only: ['grapplemod:grapplinghook'] },
    // A lava bucket
    lavabucket: { from: ['lava'] },
    // Workshop consumables
    supplies: { from: ['gear', 'materials'], only: ['minecraft:torch', 'minecraft:string'] },
    // Vials of max health (the region's) and of max hunger
    healthvial: { from: ['vials'], not: ['abza:amber_vial'] },
    ambervial: { from: ['vials'], only: ['abza:amber_vial'] },
    // Medicine but blood packs, and blood packs alone
    medicine: { from: ['medical'], not: ['lrtactical:consumable{ConsumableId:"abza:blood_pack"}'] },
    bloodpack: { from: ['medical'], only: ['lrtactical:consumable{ConsumableId:"abza:blood_pack"}'] },
    // Workshops: metal, fuel, powder
    workshop: { from: ['materials'], not: ABZA_WOOL.concat(['minecraft:book', 'minecraft:paper', 'minecraft:feather',
        'minecraft:ink_sac', 'minecraft:bowl', 'minecraft:glass_bottle', 'minecraft:sugar', 'mekanism:salt',
        'minecraft:honeycomb', 'minecraft:rotten_flesh', 'minecraft:bone', 'minecraft:lapis_lazuli', 'minecraft:clay_ball']) },
    // Gardens, beside seeds
    gardening: { from: ['materials'], only: ['minecraft:bone', 'minecraft:stick', 'minecraft:string', 'minecraft:flint',
        'minecraft:clay_ball'] },
    // Food on a shop's shelf: nothing raw
    shelffood: { from: ['food'], not: ['minecraft:beef', 'minecraft:chicken', 'minecraft:cod', 'minecraft:mutton',
        'minecraft:porkchop', 'minecraft:rabbit', 'minecraft:salmon', 'minecraft:pufferfish', 'minecraft:tropical_fish'] },
    // Mercenary armour, the raiders' own set
    mercenary: { from: ['armour'], only: ['trol_armor:lv_1c_helmet', 'trol_armor:lv_1c_chestplate',
        'trol_armor:lv_1c_leggings', 'trol_armor:lv_1c_boots'] },
    // Trauma Team armour, the medics' set, from the second tier's pool in every tier
    trauma: { from: ['armour'], tier: 2, most: 2, only: ['trol_armor:trauma_team_helmet', 'trol_armor:trauma_team_chestplate',
        'trol_armor:trauma_team_leggings', 'trol_armor:trauma_team_boots'] },
    // Police armour, the officers' set
    police: { from: ['armour'], only: ['trol_armor:police_helmet', 'trol_armor:police_chestplate',
        'trol_armor:police_leggings', 'trol_armor:police_boots'] },
    // The soldiers' armour: Light Tactical, RIG Hazard from the third tier, the space suit on the Moon
    tactical: { from: ['armour'], only: ['trol_armor:ltv_helmet', 'trol_armor:ltv_chestplate',
        'trol_armor:ltv_leggings', 'trol_armor:ltv_boots'],
        tiers: { 3: { add: ['trol_armor:rigmk_1_helmet', 'trol_armor:rigmk_1_chestplate',
            'trol_armor:rigmk_1_leggings', 'trol_armor:rigmk_1_boots'] },
            4: { add: ['ad_astra:space_helmet', 'ad_astra:space_suit', 'ad_astra:space_pants', 'ad_astra:space_boots'] } } },
    // The flash shield
    shield: { from: ['melee'], only: ['lrtactical:flash_shield'] },
    // A pharmacy's stockroom: what medicine is made of
    dispensing: { from: ['materials'], only: ['minecraft:glass_bottle', 'minecraft:paper', 'minecraft:string',
        'minecraft:leather', 'minecraft:white_wool', 'minecraft:sugar'],
        weights: { 'minecraft:glass_bottle': 4, 'minecraft:string': 4, 'minecraft:leather': 4 } },
    // Fish and what a harbour kiosk sells
    seafood: { from: ['food'], only: ['minecraft:cod', 'minecraft:salmon', 'minecraft:cooked_cod',
        'minecraft:cooked_salmon', 'minecraft:dried_kelp', 'farmersdelight:fish_stew', 'farmersdelight:grilled_salmon',
        'farmersdelight:baked_cod_stew', 'farmersdelight:salmon_roll', 'farmersdelight:kelp_roll'] },
    // Ordnance crates: vehicle machine gun belts most, mortar shells, rockets and missiles rarely
    munitions: { from: ['ordnance'], weights: { 'superbwarfare:heavy_ammo': 8, 'superbwarfare:rifle_ammo': 4,
        'superbwarfare:mortar_shell': 3, 'superbwarfare:mortar_shell_smoke': 3, 'superbwarfare:mortar_shell_wp': 1,
        'superbwarfare:medium_rocket_he': 1, 'superbwarfare:medium_rocket_cm': 1, 'superbwarfare:medium_rocket_ap': 0.5,
        'superbwarfare:small_rocket': 1, 'superbwarfare:medium_anti_ground_missile': 0.25 } },
    // A museum's display cases: metals, stones and old books
    exhibits: { from: ['materials'], only: ['minecraft:gold_ingot', 'minecraft:gold_nugget', 'minecraft:lapis_lazuli',
        'minecraft:copper_ingot', 'minecraft:book', 'minecraft:bone', 'minecraft:flint', 'minecraft:brick',
        'minecraft:clay_ball'], weights: { 'minecraft:gold_ingot': 3, 'minecraft:lapis_lazuli': 4, 'minecraft:clay_ball': 2 } },
    // A mine's ore store: lead and silver the most, the mountain's other ores beside them
    ore: { from: ['materials'], only: ['minecraft:coal', 'minecraft:flint', 'minecraft:iron_nugget', 'mekanism:dust_iron',
        'mekanism:dust_copper', 'mekanism:dust_tin', 'mekanism:dust_lead', 'mekanism:ingot_lead', 'mekanism:nugget_lead',
        'superbwarfare:raw_silver', 'superbwarfare:silver_ingot', 'superbwarfare:scheelite'],
        weights: { 'mekanism:dust_lead': 16, 'mekanism:ingot_lead': 16, 'superbwarfare:raw_silver': 16, 'superbwarfare:silver_ingot': 12 } },
    // Lethal grenades and charges
    breaching: { from: ['explosives'], only: ['lrtactical:throwable{ThrowableId:"lrtactical:m67"}',
        'lrtactical:throwable{ThrowableId:"lrtactical:rgn"}', 'lrtactical:throwable{ThrowableId:"lrtactical:c4"}',
        'lrtactical:throwable{ThrowableId:"lrtactical:molotov"}'] },
    // Demolition charges
    demolition: { from: ['explosives'], only: ['lrtactical:throwable{ThrowableId:"lrtactical:c4"}'] },
    // EOD armour
    eod: { from: ['armour'], only: ['trol_armor:eods_helmet', 'trol_armor:eods_chestplate', 'trol_armor:eods_leggings',
        'trol_armor:eods_boots'] },
    // A boss building's strongbox: one prize
    prize: { from: ['gear'], only: ['sophisticatedbackpacks:backpack', 'tacz:ammo_box', 'dyairdrop:flaregun1',
        'grapplemod:grapplinghook'], weights: { 'sophisticatedbackpacks:backpack': 4, 'tacz:ammo_box': 4,
        'dyairdrop:flaregun1': 1, 'grapplemod:grapplinghook': 1 },
        tiers: { 2: { add: ['dyairdrop:flaregun2', 'superbwarfare:drone'], drop: ['dyairdrop:flaregun1'],
            weights: { 'sophisticatedbackpacks:backpack': 5, 'tacz:ammo_box': 3, 'dyairdrop:flaregun2': 2, 'superbwarfare:drone': 2,
                'grapplemod:grapplinghook': 2 } },
            3: { add: ['dyairdrop:flaregun3'], drop: ['dyairdrop:flaregun2'], weights: { 'dyairdrop:flaregun3': 2 } } } },
    // RIG Hazard armour
    rig: { from: ['armour'], only: ['trol_armor:rigmk_1_helmet', 'trol_armor:rigmk_1_chestplate',
        'trol_armor:rigmk_1_leggings', 'trol_armor:rigmk_1_boots'] },
    // Parachutes
    parachute: { from: ['gear'], only: ['superbwarfare:parachute'] },
    // The space suit
    spacesuit: { from: ['armour'], only: ['ad_astra:space_helmet', 'ad_astra:space_suit', 'ad_astra:space_pants',
        'ad_astra:space_boots'] },
    // The Moon's ice, and its desh raw and worked
    ice: { from: ['materials'], tier: 4, most: 4, only: ['ad_astra:ice_shard'] },
    icestore: { from: ['materials'], tier: 4, most: 4, only: ['ad_astra:ice_shard'], stack: [6, 16] },
    // A garden's harvest: the vegetables its beds grow, from the first tier's pool
    harvest: { from: ['food'], tier: 1, most: 1, only: ['farmersdelight:cabbage', 'farmersdelight:onion', 'farmersdelight:tomato',
        'minecraft:beetroot', 'minecraft:carrot', 'minecraft:potato'], stack: [8, 24] },
    // A farm's packed crates: the same vegetables in smaller stacks
    packed: { from: ['food'], tier: 1, most: 1, only: ['farmersdelight:cabbage', 'farmersdelight:onion', 'farmersdelight:tomato',
        'minecraft:beetroot', 'minecraft:carrot', 'minecraft:potato'], stack: [4, 12] },
    desh: { from: ['materials'], tier: 4, most: 4, only: ['ad_astra:raw_desh', 'ad_astra:desh_ingot', 'ad_astra:desh_nugget',
        'ad_astra:desh_plate'] },
    // Desh worked into plates and ingots
    deshwork: { from: ['materials'], tier: 4, most: 4, only: ['ad_astra:desh_plate', 'ad_astra:desh_ingot'] },
    // Power cells, and the redstone in them
    cells: { from: ['parts', 'materials'], only: ['mekanism:energy_tablet', 'minecraft:redstone'],
        weights: { 'mekanism:energy_tablet': 12, 'minecraft:redstone': 6 }, stack: [2, 4] },
    // What the Moon's residents brought with them: gems and fine metals
    treasures: { from: ['materials'], only: ['minecraft:diamond', 'minecraft:emerald', 'minecraft:gold_ingot',
        'superbwarfare:silver_ingot', 'minecraft:netherite_scrap'], weights: { 'minecraft:diamond': 5, 'minecraft:emerald': 5,
        'minecraft:netherite_scrap': 3 } },
    // Cinder's houses: cloth and hides
    weaves: { from: ['materials'], tier: 3, most: 3, only: ['minecraft:white_wool', 'minecraft:light_gray_wool', 'minecraft:gray_wool',
        'minecraft:black_wool', 'minecraft:red_wool', 'minecraft:string', 'minecraft:leather'],
        weights: { 'minecraft:string': 16, 'minecraft:leather': 16 } },
    // What a larder keeps: honey and roots from the first tier's pool, berries and mushrooms from the third's
    pantry: { from: ['food'], tier: 1, most: 1, only: ['minecraft:honey_bottle', 'minecraft:beetroot'], stack: [2, 6] },
    berries: { from: ['food', 'farming'], tier: 3, most: 3, only: ['minecraft:glow_berries', 'minecraft:brown_mushroom',
        'minecraft:red_mushroom'], weights: { 'minecraft:glow_berries': 8, 'minecraft:brown_mushroom': 4,
        'minecraft:red_mushroom': 2 }, stack: [2, 6] },
    // Small things kept at home: beads of metal, stones, a shard
    trinkets: { from: ['materials'], tier: 5, most: 5, only: ['minecraft:gold_nugget', 'minecraft:lapis_lazuli', 'minecraft:amethyst_shard',
        'superbwarfare:silver_ingot', 'minecraft:gold_ingot', 'minecraft:emerald', 'ad_astra:ostrum_nugget'],
        weights: { 'minecraft:gold_ingot': 4, 'minecraft:emerald': 3 } },
    // Amethyst, and amethyst in quantity
    amethyst: { from: ['materials'], tier: 5, most: 5, only: ['minecraft:amethyst_shard'] },
    chimes: { from: ['materials'], tier: 5, most: 5, only: ['minecraft:amethyst_shard'], stack: [8, 20] },
    // Ostrum, raw and worked, and only worked
    ostrum: { from: ['materials'], tier: 5, most: 5, only: ['ad_astra:raw_ostrum', 'ad_astra:ostrum_ingot', 'ad_astra:ostrum_nugget',
        'ad_astra:ostrum_plate'], weights: { 'ad_astra:ostrum_nugget': 3 }, stack: [1, 5] },
    ostrumwork: { from: ['materials'], tier: 5, most: 5, only: ['ad_astra:ostrum_plate', 'ad_astra:ostrum_ingot'], stack: [3, 8] },
    // Metals laid by: Cinder's own, silver, gold, tungsten, netherite scrap
    metals: { from: ['materials'], tier: 5, most: 5, only: ['ad_astra:ostrum_ingot', 'ad_astra:ostrum_plate', 'superbwarfare:silver_ingot',
        'minecraft:gold_ingot', 'superbwarfare:tungsten_ingot', 'minecraft:netherite_scrap'], weights: { 'ad_astra:ostrum_ingot': 4,
        'ad_astra:ostrum_plate': 3, 'minecraft:netherite_scrap': 2 } },
    // What holds heat: sulfur, glowstone, redstone, fluorite, uranium
    embers: { from: ['materials'], tier: 5, most: 5, only: ['mekanism:dust_sulfur', 'minecraft:glowstone_dust', 'minecraft:redstone',
        'mekanism:fluorite_gem', 'mekanism:ingot_uranium'], stack: [2, 8] },
    // Crystal tools
    crystaltools: { from: ['gear'], tier: 3, most: 3, only: ['minecraft:diamond_pickaxe', 'minecraft:diamond_axe', 'minecraft:diamond_shovel',
        'minecraft:diamond_hoe'] },
    // The eYes' parts: eyes and their discharge, nerve strings, lenses, soul essence and serum
    eyes: { from: ['organics'], tier: 5, most: 5, only: ['the_eyes_are_back:eye', 'the_eyes_are_back:eye_discharge'],
        weights: { 'the_eyes_are_back:eye_discharge': 3 } },
    nerves: { from: ['organics'], tier: 5, most: 5, only: ['the_eyes_are_back:eye_string', 'the_eyes_are_back:eye_string_bundle'],
        weights: { 'the_eyes_are_back:eye_string_bundle': 3 } },
    lenses: { from: ['organics'], tier: 5, most: 5, only: ['abza:eye_lens'] },
    essence: { from: ['organics'], tier: 5, most: 5, only: ['the_eyes_are_back:eye_soul', 'abza:ocular_serum'],
        weights: { 'the_eyes_are_back:eye_soul': 3 } },
    // Eden's houses: cloth and hides
    cloth: { from: ['materials'], tier: 3, most: 3, only: ['minecraft:white_wool', 'minecraft:brown_wool', 'minecraft:orange_wool',
        'minecraft:yellow_wool', 'minecraft:red_wool', 'minecraft:string', 'minecraft:leather'],
        weights: { 'minecraft:string': 16, 'minecraft:leather': 16 } },
    // Beads of metal and small stones; and what was dear to them, a piece or two of each
    charms: { from: ['materials'], tier: 6, most: 6, only: ['minecraft:gold_nugget', 'minecraft:lapis_lazuli', 'ad_astra:calorite_nugget',
        'superbwarfare:silver_ingot', 'minecraft:gold_ingot', 'minecraft:emerald'], weights: { 'superbwarfare:silver_ingot': 2,
        'minecraft:gold_ingot': 2, 'minecraft:emerald': 2 }, stack: [1, 4] },
    riches: { from: ['materials'], tier: 6, most: 6, only: ['minecraft:diamond', 'minecraft:emerald', 'minecraft:gold_ingot',
        'superbwarfare:silver_ingot', 'minecraft:netherite_scrap'], weights: { 'minecraft:diamond': 5, 'minecraft:emerald': 5,
        'minecraft:gold_ingot': 4, 'superbwarfare:silver_ingot': 4, 'minecraft:netherite_scrap': 2 }, stack: [1, 2] },
    // Its jars: honey and roots from the first tier's pool, its jungle's fruit from the third's, and what keeps dry
    roots: { from: ['food'], tier: 1, most: 1, only: ['minecraft:honey_bottle', 'minecraft:beetroot', 'minecraft:carrot',
        'minecraft:potato'], stack: [2, 6] },
    fruits: { from: ['food', 'farming'], tier: 3, most: 3, only: ['minecraft:sweet_berries', 'minecraft:glow_berries',
        'minecraft:melon_slice', 'minecraft:brown_mushroom'], weights: { 'minecraft:brown_mushroom': 4 }, stack: [2, 6] },
    drygoods: { from: ['farming', 'materials'], tier: 3, most: 3, only: ['minecraft:wheat_seeds', 'minecraft:beetroot_seeds',
        'minecraft:melon_seeds', 'minecraft:pumpkin_seeds', 'minecraft:cocoa_beans', 'minecraft:sugar', 'mekanism:salt'] },
    // Calorite, raw and worked, and only worked
    calorite: { from: ['materials'], tier: 6, most: 6, only: ['ad_astra:raw_calorite', 'ad_astra:calorite_ingot', 'ad_astra:calorite_nugget',
        'ad_astra:calorite_plate'], weights: { 'ad_astra:calorite_nugget': 3 }, stack: [1, 4] },
    caloritework: { from: ['materials'], tier: 6, most: 6, only: ['ad_astra:calorite_plate', 'ad_astra:calorite_ingot'], stack: [2, 4] },
    // The plaques of a hall: calorite, gold and silver, beaten or cast, and their inlay
    plaques: { from: ['materials'], tier: 6, most: 6, only: ['ad_astra:calorite_plate', 'ad_astra:calorite_ingot', 'ad_astra:calorite_nugget',
        'minecraft:gold_ingot', 'minecraft:gold_nugget', 'superbwarfare:silver_ingot', 'minecraft:lapis_lazuli', 'minecraft:emerald'],
        weights: { 'ad_astra:calorite_ingot': 6, 'ad_astra:calorite_nugget': 4, 'minecraft:gold_ingot': 3, 'minecraft:gold_nugget': 4,
            'superbwarfare:silver_ingot': 3, 'minecraft:lapis_lazuli': 4, 'minecraft:emerald': 2 }, stack: [1, 4] },
    // Metals laid by: Eden's own, silver, gold, tungsten, netherite scrap
    edenmetals: { from: ['materials'], tier: 6, most: 6, only: ['ad_astra:calorite_ingot', 'ad_astra:calorite_plate', 'superbwarfare:silver_ingot',
        'minecraft:gold_ingot', 'superbwarfare:tungsten_ingot', 'minecraft:netherite_scrap'], weights: { 'superbwarfare:silver_ingot': 4,
        'minecraft:gold_ingot': 4, 'superbwarfare:tungsten_ingot': 4, 'minecraft:netherite_scrap': 1 }, stack: [1, 3] },
    // Biometal
    biometal: { from: ['materials'], tier: 6, most: 6, only: ['phayriosisreborn:biometal_nugget', 'phayriosisreborn:biometal_ingot'],
        weights: { 'phayriosisreborn:biometal_nugget': 8, 'phayriosisreborn:biometal_ingot': 5 }, stack: [2, 6] },
    // What the flesh leaves: stomachs and the culture made of it, mutated flesh
    stomachs: { from: ['organics'], tier: 6, most: 6, only: ['the_flesh_that_hates:stomach'] },
    culture: { from: ['organics'], tier: 6, most: 6, only: ['abza:flesh_culture'] },
    mutated: { from: ['organics'], tier: 6, most: 6, only: ['the_flesh_that_hates:mutated_flesh'] },
    // The survey's data chips on Eden
    chips: { from: ['intel'], tier: 6, most: 6, only: ['superbwarfare:legendary_blueprint_data_chip', 'superbwarfare:superb_blueprint_data_chip'],
        weights: { 'superbwarfare:legendary_blueprint_data_chip': 3, 'superbwarfare:superb_blueprint_data_chip': 1 } },
    // Umbra's homes: cloth, undyed and in the colours of ice
    spun: { from: ['materials'], tier: 3, most: 3, only: ['minecraft:white_wool', 'minecraft:light_gray_wool', 'minecraft:gray_wool',
        'minecraft:light_blue_wool', 'minecraft:cyan_wool', 'minecraft:string'], weights: { 'minecraft:string': 20 } },
    // Small fine things; and what was dear, a piece or two of each
    trifles: { from: ['materials'], tier: 7, most: 7, only: ['minecraft:gold_nugget', 'minecraft:lapis_lazuli', 'minecraft:amethyst_shard',
        'phayriosisreborn:dravarium_495_nugget', 'superbwarfare:silver_ingot', 'minecraft:diamond'], weights: {
        'phayriosisreborn:dravarium_495_nugget': 5, 'superbwarfare:silver_ingot': 2, 'minecraft:diamond': 1 }, stack: [1, 4] },
    finery: { from: ['materials'], tier: 7, most: 7, only: ['minecraft:diamond', 'minecraft:emerald', 'minecraft:gold_ingot',
        'mekanism:ingot_refined_glowstone', 'minecraft:netherite_scrap'], weights: { 'minecraft:diamond': 5, 'minecraft:emerald': 5,
        'minecraft:gold_ingot': 4, 'mekanism:ingot_refined_glowstone': 3, 'minecraft:netherite_scrap': 2 }, stack: [1, 2] },
    // The fruit of its one garden
    orchard: { from: ['food'], tier: 3, most: 3, only: ['minecraft:apple', 'minecraft:glow_berries', 'minecraft:sweet_berries',
        'minecraft:melon_slice'], stack: [2, 6] },
    // What reckons: redstone, glowstone, gems and fine metal
    reckoning: { from: ['materials'], tier: 7, most: 7, only: ['minecraft:redstone', 'minecraft:glowstone_dust', 'minecraft:amethyst_shard',
        'mekanism:fluorite_gem', 'minecraft:lapis_lazuli', 'minecraft:gold_ingot', 'mekanism:ingot_refined_glowstone', 'minecraft:diamond'],
        weights: { 'mekanism:ingot_refined_glowstone': 5, 'minecraft:gold_ingot': 5, 'minecraft:diamond': 3 }, stack: [1, 5] },
    // Umbra's metals: dravarium, plutonium, plasma and crimsonscale, raw and worked; the worked ones; metals laid by
    dravarium: { from: ['materials'], tier: 7, most: 7, only: ['phayriosisreborn:unrefined_dravarium_495',
        'phayriosisreborn:dravarium_495_nugget', 'phayriosisreborn:dravarium_495_ingot'], weights: {
        'phayriosisreborn:dravarium_495_nugget': 5, 'phayriosisreborn:dravarium_495_ingot': 5 }, stack: [1, 4] },
    plutonium: { from: ['materials'], tier: 7, most: 7, only: ['phayriosisreborn:raw_plutonium', 'phayriosisreborn:plutonium_nugget',
        'phayriosisreborn:plutonium_ingot'], weights: { 'phayriosisreborn:plutonium_ingot': 4 }, stack: [1, 5] },
    plasma: { from: ['materials'], tier: 7, most: 7, only: ['phayriosisreborn:unrefined_plasma', 'phayriosisreborn:refined_plasma',
        'phayriosisreborn:plasma_ingot'], weights: { 'phayriosisreborn:plasma_ingot': 3 }, stack: [1, 4] },
    scales: { from: ['materials'], tier: 7, most: 7, only: ['phayriosisreborn:crimsonscale_fragment', 'phayriosisreborn:crimsonscale'],
        weights: { 'phayriosisreborn:crimsonscale': 4 }, stack: [1, 4] },
    umbrawork: { from: ['materials'], tier: 7, most: 7, only: ['phayriosisreborn:dravarium_495_ingot', 'phayriosisreborn:plasma_ingot',
        'phayriosisreborn:refined_plasma', 'phayriosisreborn:crimsonscale'], weights: { 'phayriosisreborn:plasma_ingot': 5,
        'phayriosisreborn:refined_plasma': 5, 'phayriosisreborn:crimsonscale': 5 }, stack: [1, 3] },
    umbrametals: { from: ['materials'], tier: 7, most: 7, only: ['phayriosisreborn:dravarium_495_ingot', 'phayriosisreborn:plutonium_ingot',
        'superbwarfare:silver_ingot', 'superbwarfare:tungsten_ingot', 'minecraft:gold_ingot', 'minecraft:netherite_scrap'], weights: {
        'phayriosisreborn:plutonium_ingot': 5, 'superbwarfare:silver_ingot': 4, 'superbwarfare:tungsten_ingot': 5, 'minecraft:gold_ingot': 4,
        'minecraft:netherite_scrap': 1 }, stack: [1, 3] },
    batteries: { from: ['materials'], tier: 7, most: 7, only: ['phayriosisreborn:plasma_battery'] },
    // What its creatures leave: flesh, a primordial carapace; the serum made of it; the eye that finds them
    remains: { from: ['organics'], tier: 7, most: 7, only: ['phayriosisreborn:converted_flesh'], stack: [2, 6] },
    carapace: { from: ['organics'], tier: 7, most: 7, only: ['phayriosisreborn:primordial_carapace_fragment'] },
    serum: { from: ['organics'], tier: 7, most: 7, only: ['abza:crimson_serum'] },
    wards: { from: ['gear'], tier: 7, most: 7, only: ['phayriosisreborn:all_seer'] },
    // The survey's data chips on Umbra, and the dearest alone
    umbrachips: { from: ['intel'], tier: 7, most: 7, only: ['superbwarfare:superb_blueprint_data_chip', 'superbwarfare:virtual_blueprint_data_chip'],
        weights: { 'superbwarfare:superb_blueprint_data_chip': 3, 'superbwarfare:virtual_blueprint_data_chip': 1 } },
    virtualchip: { from: ['intel'], tier: 7, most: 7, only: ['superbwarfare:virtual_blueprint_data_chip'] },
    // Interloper's copies: the cloth of three worlds; the small fine things of each; what was dear in all three
    patches: { from: ['materials'], tier: 3, most: 3, only: ['minecraft:white_wool', 'minecraft:gray_wool', 'minecraft:black_wool',
        'minecraft:brown_wool', 'minecraft:orange_wool', 'minecraft:red_wool', 'minecraft:light_blue_wool', 'minecraft:cyan_wool',
        'minecraft:string', 'minecraft:leather'], weights: { 'minecraft:string': 18, 'minecraft:leather': 12 }, stack: [2, 8] },
    oddments: { from: ['materials'], tier: 8, most: 8, only: ['ad_astra:ostrum_nugget', 'ad_astra:calorite_nugget',
        'phayriosisreborn:dravarium_495_nugget', 'minecraft:gold_nugget', 'minecraft:amethyst_shard', 'superbwarfare:silver_ingot',
        'minecraft:gold_ingot', 'minecraft:diamond', 'minecraft:emerald'], weights: { 'ad_astra:ostrum_nugget': 5,
        'ad_astra:calorite_nugget': 5, 'phayriosisreborn:dravarium_495_nugget': 5, 'minecraft:gold_nugget': 5, 'minecraft:amethyst_shard': 5,
        'superbwarfare:silver_ingot': 4, 'minecraft:gold_ingot': 3, 'minecraft:diamond': 2, 'minecraft:emerald': 2 }, stack: [2, 6] },
    jewels: { from: ['materials'], tier: 8, most: 8, only: ['minecraft:diamond', 'minecraft:emerald', 'minecraft:gold_ingot',
        'mekanism:ingot_refined_glowstone', 'minecraft:netherite_scrap'], weights: { 'minecraft:diamond': 5, 'minecraft:emerald': 5,
        'minecraft:gold_ingot': 4, 'mekanism:ingot_refined_glowstone': 3, 'minecraft:netherite_scrap': 3 }, stack: [2, 4] },
    // What reckons, in quantity
    circuitry: { from: ['materials'], tier: 8, most: 8, only: ['minecraft:redstone', 'minecraft:glowstone_dust', 'minecraft:amethyst_shard',
        'mekanism:fluorite_gem', 'minecraft:gold_ingot', 'mekanism:ingot_refined_glowstone', 'minecraft:diamond'],
        weights: { 'mekanism:ingot_refined_glowstone': 5, 'minecraft:gold_ingot': 5, 'minecraft:diamond': 3 }, stack: [2, 8] },
    // The metals of three worlds: raw, and worked
    rawmetals: { from: ['materials'], tier: 8, most: 8, only: ['ad_astra:raw_ostrum', 'ad_astra:raw_calorite',
        'phayriosisreborn:unrefined_dravarium_495', 'phayriosisreborn:unrefined_plasma', 'phayriosisreborn:raw_plutonium',
        'phayriosisreborn:crimsonscale_fragment'], weights: { 'ad_astra:raw_ostrum': 4, 'ad_astra:raw_calorite': 5,
        'phayriosisreborn:unrefined_dravarium_495': 8, 'phayriosisreborn:unrefined_plasma': 5, 'phayriosisreborn:raw_plutonium': 5,
        'phayriosisreborn:crimsonscale_fragment': 5 }, stack: [3, 8] },
    workedmetals: { from: ['materials'], tier: 8, most: 8, only: ['ad_astra:ostrum_plate', 'ad_astra:calorite_plate',
        'phayriosisreborn:dravarium_495_ingot', 'phayriosisreborn:plasma_ingot', 'phayriosisreborn:refined_plasma',
        'phayriosisreborn:plutonium_ingot', 'phayriosisreborn:crimsonscale'], weights: { 'ad_astra:ostrum_plate': 4,
        'ad_astra:calorite_plate': 5, 'phayriosisreborn:dravarium_495_ingot': 8, 'phayriosisreborn:plasma_ingot': 5,
        'phayriosisreborn:refined_plasma': 5, 'phayriosisreborn:plutonium_ingot': 4, 'phayriosisreborn:crimsonscale': 5 }, stack: [2, 5] },
    // Rounds, attachments, and what guns and armour are made of
    gunwork: { from: ['parts', 'materials'], tier: 8, most: 8, only: ['superbwarfare:crystal_action', 'superbwarfare:crystal_barrel',
        'superbwarfare:crystal_spring', 'superbwarfare:crystal_trigger', 'superbwarfare:superb_material_pack', 'spore:armor_plate'],
        weights: { 'superbwarfare:superb_material_pack': 3, 'spore:armor_plate': 6 }, stack: [1, 2] },
    // The growth: biomass, fibre, fragments, nerves, a tumor; what is made of it for the wounded
    growths: { from: ['organics'], tier: 8, most: 8, only: ['spore:biomass', 'spore:mutated_fiber', 'spore:armor_fragment', 'spore:nerves',
        'spore:tumor'], weights: { 'spore:biomass': 8, 'spore:mutated_fiber': 8, 'spore:armor_fragment': 9, 'spore:nerves': 5,
        'spore:tumor': 2 }, stack: [2, 6] },
    extract: { from: ['organics'], tier: 8, most: 8, only: ['abza:mycelial_extract'] },
    // Its organs, a dormant core and a living one, each alone
    organs: { from: ['organics'], tier: 8, most: 8, only: ['spore:cerebrum', 'spore:mutated_heart'], weights: { 'spore:cerebrum': 5,
        'spore:mutated_heart': 3 } },
    dormant: { from: ['organics'], tier: 8, most: 8, only: ['abza:dormant_core'] },
    living: { from: ['organics'], tier: 8, most: 8, only: ['spore:living_core'] },
    antimatter: { from: ['materials'], tier: 8, most: 8, only: ['mekanism:pellet_antimatter'] },
    // The rarest part of each world's creatures, by world
    cinderrare: { from: ['organics'], tier: 5, most: 5, only: ['abza:eye_lens', 'the_eyes_are_back:eye_soul'] },
    edenrare: { from: ['organics'], tier: 6, most: 6, only: ['the_flesh_that_hates:mutated_flesh'] },
    // Specimens of three worlds, and Interloper's own
    lostspecimens: { from: ['specimens'], tier: 6, most: 6, only: ['the_flesh_that_hates:damned_flesh_eye',
        'the_flesh_that_hates:mutant_hand', 'the_flesh_that_hates:nervous_system', 'the_flesh_that_hates:rotten_jaw'] },
    lostspecimens_two: { from: ['specimens'], tier: 7, most: 7, only: ['phayriosisreborn:converted_heart', 'phayriosisreborn:crimson_bone',
        'phayriosisreborn:eye_piece', 'phayriosisreborn:perennial_membrane'] },
    ownspecimens: { from: ['specimens'], tier: 8, most: 8 },
    // The laboratory: its plastic, canisters and frozen tumors; its two instruments
    labgoods: { from: ['lab', 'materials'], tier: 8, most: 8, only: ['spore:compound', 'spore:compound_plate', 'spore:ice_canister',
        'spore:frozen_tumor'], weights: { 'spore:frozen_tumor': 4 }, stack: [1, 4] },
    labtools: { from: ['lab'], tier: 8, most: 8, only: ['spore:cdu', 'spore:scanner'] },
    // Alien Navigation Cores, from the fourth tier's pool
    cores: { from: ['intel'], tier: 4, only: ['superbwarfare:ancient_cpu'] },
    // What a big building's containers hold in place of plain things: small valuables where papers, cloth and household
    // things lie, a workshop's better stock and parts
    valuables: { from: ['materials', 'parts'], share: { parts: 0.2 }, only: ['minecraft:gold_ingot', 'minecraft:redstone', 'mekanism:ingot_steel',
            'mekanism:energy_tablet', 'mekanism:basic_control_circuit', 'mekanism:alloy_infused', 'mekanism:upgrade_speed', 'mekanism:upgrade_energy'],
        tiers: { 2: { add: ['minecraft:diamond', 'minecraft:emerald', 'mekanism:enriched_diamond', 'mekanism:advanced_control_circuit',
            'mekanism:alloy_reinforced', 'superbwarfare:silver_ingot'], drop: ['minecraft:redstone', 'mekanism:ingot_steel'],
            weights: { 'minecraft:diamond': 5, 'minecraft:emerald': 5 } },
        3: { add: ['mekanism:elite_control_circuit', 'mekanism:alloy_atomic', 'mekanism:ingot_refined_glowstone', 'mekanism:ingot_refined_obsidian',
            'minecraft:netherite_scrap'], drop: ['minecraft:gold_ingot', 'mekanism:basic_control_circuit', 'mekanism:alloy_infused'],
            weights: { 'minecraft:netherite_scrap': 3 } } } },
    finestock: { from: ['materials', 'parts'], share: { parts: 0.2 }, only: ['mekanism:ingot_steel', 'mekanism:ingot_bronze', 'mekanism:ingot_osmium',
            'mekanism:enriched_iron', 'ad_astra:steel_plate', 'minecraft:gold_ingot', 'mekanism:steel_casing', 'mekanism:basic_control_circuit',
            'mekanism:energy_tablet', 'mekanism:alloy_infused', 'mekanism:hdpe_sheet', 'superbwarfare:motor', 'superbwarfare:steel_barrel',
            'superbwarfare:steel_action'],
        tiers: { 2: { add: ['superbwarfare:tungsten_ingot', 'superbwarfare:cemented_carbide_ingot', 'superbwarfare:silver_ingot',
            'mekanism:ingot_refined_obsidian', 'mekanism:enriched_diamond', 'mekanism:advanced_control_circuit', 'mekanism:alloy_reinforced',
            'superbwarfare:cemented_carbide_barrel', 'superbwarfare:cemented_carbide_action'],
            drop: ['mekanism:ingot_bronze', 'mekanism:enriched_iron', 'minecraft:gold_ingot', 'superbwarfare:steel_barrel', 'superbwarfare:steel_action'] },
        3: { add: ['mekanism:ingot_uranium', 'mekanism:ingot_refined_glowstone', 'mekanism:fluorite_gem', 'mekanism:elite_control_circuit',
            'mekanism:alloy_atomic', 'minecraft:netherite_scrap'], drop: ['mekanism:ingot_osmium', 'ad_astra:steel_plate', 'mekanism:basic_control_circuit',
            'mekanism:alloy_infused'], weights: { 'minecraft:netherite_scrap': 4 } } } },
    // The region's flare gun
    flares: { from: ['gear'], only: ['dyairdrop:flaregun1', 'dyairdrop:flaregun2', 'dyairdrop:flaregun3'] },
    // Parks: something to eat on a bench, a gardener's tools, a child's things, a baseball bat
    snacks: { from: ['food'], only: ['minecraft:cookie', 'farmersdelight:honey_cookie', 'minecraft:honey_bottle', 'minecraft:bread',
        'farmersdelight:egg_sandwich', 'farmersdelight:chicken_sandwich', 'farmersdelight:hot_cocoa',
        'farmersdelight:sweet_berry_cookie', 'minecraft:apple'] },
    gardentools: { from: ['gear'], only: ['minecraft:shears', 'minecraft:bucket', 'minecraft:wooden_hoe', 'minecraft:stone_hoe',
        'minecraft:iron_hoe', 'minecraft:wooden_shovel', 'minecraft:stone_shovel', 'minecraft:iron_shovel'] },
    toys: { from: ['materials'], only: ['minecraft:red_wool', 'minecraft:orange_wool', 'minecraft:yellow_wool', 'minecraft:lime_wool',
        'minecraft:light_blue_wool', 'minecraft:pink_wool', 'minecraft:book', 'minecraft:string', 'minecraft:stick', 'minecraft:feather'],
        weights: { 'minecraft:feather': 4, 'minecraft:stick': 4 } },
    bat: { from: ['melee'], only: ['lrtactical:melee{MeleeWeaponId:"lrtactical:baseball_bat"}'] },
    // Small finds: one medicine, a few rounds, a small part; on the planets a gem and a piece of the region's worked metal
    dressing: { from: ['medical'], not: ['lrtactical:consumable{ConsumableId:"abza:blood_pack"}'], stack: [1, 1] },
    handful: { from: ['ammo'], not: ['tacz:ammo{AmmoId:"tacz:40mm"}', 'tacz:ammo{AmmoId:"tacz:rpg_rocket"}'].concat(
        ['plains', 'snow', 'badlands', 'cinder', 'eden', 'umbra', 'interloper'].map(place => `tacz:ammo{AmmoId:"abza:${place}_rocket"}`)),
        stack: [6, 12] },
    smallpart: { from: ['parts'], only: ['superbwarfare:iron_spring', 'superbwarfare:steel_spring', 'superbwarfare:steel_trigger',
        'superbwarfare:copper_plate', 'mekanism:hdpe_sheet', 'mekanism:alloy_infused', 'mekanism:basic_control_circuit',
        'mekanism:energy_tablet'],
        tiers: { 2: { add: ['superbwarfare:cemented_carbide_spring', 'superbwarfare:cemented_carbide_trigger', 'mekanism:alloy_reinforced'],
            drop: ['superbwarfare:iron_spring', 'superbwarfare:copper_plate', 'mekanism:hdpe_sheet'] } } },
    gem: { from: ['materials'], only: ['minecraft:diamond', 'minecraft:emerald'], stack: [1, 1] },
    worked: { from: ['materials'], only: ['ad_astra:ostrum_ingot', 'ad_astra:ostrum_plate'], stack: [1, 1],
        tiers: { 6: { add: ['ad_astra:calorite_ingot', 'ad_astra:calorite_plate'], drop: ['ad_astra:ostrum_ingot', 'ad_astra:ostrum_plate'] },
            7: { add: ['phayriosisreborn:dravarium_495_ingot', 'phayriosisreborn:refined_plasma', 'phayriosisreborn:crimsonscale'],
                drop: ['ad_astra:calorite_ingot', 'ad_astra:calorite_plate'] },
            8: { add: ['ad_astra:ostrum_plate', 'ad_astra:calorite_plate'] } } }
}

// A category's entries in a tier, from the nearest earlier tier that has a pool when it has none of its own
function abzaPoolEntries(category, tier) {
    var from = tier
    while (from > 1 && !global.ABZA_LOOT[category + '_t' + from]) from--
    var entries = global.ABZA_LOOT[category + '_t' + from] || []
    if (ABZA_POOL_JOINS[from] && ABZA_POOL_JOINS[from].indexOf(category) >= 0) {
        entries = entries.concat(abzaPoolEntries(category, from - 1))
    }
    return entries
}

// A source's entries in a tier: a category's pool, or a kind's items from its categories' pools
const ABZA_SOURCE_ENTRIES = {}
function abzaSourceEntries(source, tier) {
    var key = source + '_t' + tier
    if (ABZA_SOURCE_ENTRIES[key]) return ABZA_SOURCE_ENTRIES[key]
    var kind = ABZA_LOOT_KINDS[source]
    var listed = (list, entry) => list.indexOf(entry[0]) >= 0 || list.indexOf(entry[0] + entry[1]) >= 0
    var only = kind && kind.only ? kind.only.slice() : null
    var weights = null
    var weigh = table => Object.keys(table).forEach(id => { weights = weights || {}; weights[id] = table[id] })
    if (kind && kind.weights) weigh(kind.weights)
    if (kind && kind.tiers) Object.keys(kind.tiers).map(Number).sort((a, b) => a - b).forEach(from => {
        if (from > tier) return
        var step = kind.tiers[from]
        if (only) only = only.filter(id => (step.drop || []).indexOf(id) < 0).concat(step.add || [])
        if (step.weights) weigh(step.weights)
    })
    var pool = Math.min(kind && kind.tier ? Math.max(tier, kind.tier) : tier, kind && kind.most ? kind.most : tier + 9)
    var entries = []
    ;(kind ? kind.from : [source]).forEach(category => {
        abzaPoolEntries(category, pool).forEach(entry => {
            if (ABZA_NEVER_FOUND[tier] && ABZA_NEVER_FOUND[tier].indexOf(entry[0]) >= 0) return
            if (only && !listed(only, entry)) return
            if (kind && kind.not && listed(kind.not, entry)) return
            var weight = weights ? weights[entry[0]] : undefined
            if (weight === undefined) weight = entry[2]
            if (kind && kind.share && kind.share[category]) weight *= kind.share[category]
            var size = kind && kind.stack ? kind.stack : [entry[3], entry[4]]
            entries.push([entry[0], entry[1], weight, size[0], size[1], entry[5]])
        })
    })
    if (entries.length == 0) console.warn('loot.js: nothing for ' + source + ' in tier ' + tier)
    ABZA_SOURCE_ENTRIES[key] = entries
    return entries
}

// One of a list by weight
function abzaWeighted(list, weight) {
    var total = list.reduce((sum, item) => sum + weight(item), 0)
    var roll = Math.random() * total
    for (var i = 0; i < list.length; i++) {
        roll -= weight(list[i])
        if (roll < 0) return list[i]
    }
    return list[list.length - 1]
}

// An entry as an item stack, its count rolled and never more than a stack
function abzaEntryStack(entry) {
    var nbt = entry[1]
    if (nbt.indexOf('hook:') == 0) return global.abzaGrappleHook(nbt.substring(5))
    var stack = nbt ? Item.of(entry[0], nbt) : Item.of(entry[0])
    var count = entry[3] + Math.floor(Math.random() * (entry[4] - entry[3] + 1))
    stack.setCount(Math.min(count, entry[5] || stack.getMaxStackSize()))
    return stack
}

// Food and rounds in buildings' storage: a share of each stack's count, rounded at random
const ABZA_STORAGE_SHARE = { food: 0.5, ammo: 0.5 }
var abzaStorageShares = null
function abzaStorageShare(entry) {
    if (!abzaStorageShares) {
        abzaStorageShares = {}
        Object.keys(global.ABZA_LOOT).forEach(key => {
            var share = ABZA_STORAGE_SHARE[key.replace(/_t\d+$/, '')]
            if (share !== undefined) global.ABZA_LOOT[key].forEach(e => { abzaStorageShares[e[0] + e[1]] = share })
        })
    }
    var share = abzaStorageShares[entry[0] + entry[1]]
    return share === undefined ? 1 : share
}

// Up to n different items from weighted sources ([[source, weight], ...]), none already taken; with keepOne, a pick
// whose share leaves nothing still gives one item when nothing else was picked
function abzaPickStacks(sources, tier, n, taken, keepOne) {
    var out = []
    var spare = null
    for (var i = 0; i < n; i++) {
        var open = []
        sources.forEach(source => {
            var entries = abzaSourceEntries(source[0], tier).filter(entry => !taken[entry[0] + entry[1]])
            if (entries.length > 0) open.push([entries, source[1]])
        })
        if (open.length == 0) break
        var entry = abzaWeighted(abzaWeighted(open, source => source[1])[0], entry => entry[2])
        taken[entry[0] + entry[1]] = true
        var stack = abzaEntryStack(entry)
        var share = abzaStorageShare(entry)
        if (share < 1) {
            var count = stack.getCount() * share
            count = Math.floor(count) + (Math.random() < count - Math.floor(count) ? 1 : 0)
            if (count == 0) {
                if (!spare) spare = stack
                continue
            }
            stack.setCount(count)
        }
        out.push(stack)
    }
    if (keepOne && out.length == 0 && spare) {
        spare.setCount(1)
        out.push(spare)
    }
    return out
}

// Plain things: of little use and found everywhere; from a tier on, its everyday metals too
const ABZA_PLAIN = {
    1: ABZA_WOOL.concat(['minecraft:bowl', 'minecraft:glass_bottle', 'minecraft:stick', 'minecraft:paper', 'minecraft:string',
        'minecraft:feather', 'minecraft:ink_sac', 'minecraft:glow_ink_sac', 'minecraft:sugar', 'mekanism:salt', 'minecraft:charcoal',
        'minecraft:flint', 'minecraft:bone', 'minecraft:clay_ball', 'minecraft:brick', 'minecraft:honeycomb', 'minecraft:rotten_flesh',
        'minecraft:book', 'minecraft:torch', 'minecraft:iron_nugget', 'minecraft:gold_nugget', 'minecraft:lapis_lazuli', 'minecraft:leather',
        'mekanism:nugget_bronze', 'mekanism:nugget_osmium', 'mekanism:nugget_steel', 'mekanism:nugget_tin', 'mekanism:nugget_lead',
        'mekanism:dust_coal', 'mekanism:dust_sulfur', 'mekanism:bio_fuel']),
    2: ['minecraft:coal', 'minecraft:copper_ingot', 'mekanism:dust_copper', 'mekanism:dust_tin', 'mekanism:ingot_tin', 'ad_astra:iron_rod',
        'ad_astra:iron_plate', 'mekanism:dust_iron'],
    3: ['minecraft:iron_ingot', 'minecraft:redstone', 'mekanism:dust_lead', 'mekanism:ingot_lead', 'mekanism:ingot_bronze', 'mekanism:nugget_uranium',
        'mekanism:enriched_iron', 'mekanism:enriched_carbon', 'mekanism:enriched_redstone', 'phayriosisreborn:bar_of_rubber', 'minecraft:gunpowder']
}
function abzaPlain(id, tier) {
    return [1, 2, 3].some(from => from <= tier && ABZA_PLAIN[from].indexOf(id) >= 0)
}

// By the chunks a building covers, from the first size of each grade on: the share of plain finds that become better ones,
// the chance a container with nothing better gets one, how many times the stock in a stack, and the cash's chance
const ABZA_GRADES = [
    { chunks: 1, better: 0, sure: 0, stock: 1, cash: 1 },
    { chunks: 2, better: 0.15, sure: 0.4, stock: 1.25, cash: 1.25 },
    { chunks: 5, better: 0.35, sure: 0.85, stock: 1.5, cash: 1.5 },
    { chunks: 10, better: 0.5, sure: 1, stock: 2, cash: 2 }
]
// What a plain find becomes, by the first of its table's sources that stands here
const ABZA_BETTER = { toiletries: 'medicine', dispensing: 'finestock', kitchenware: 'shelffood', gardening: 'farming', farming: 'farming',
    workshop: 'finestock', supplies: 'finestock', defence: 'finestock', parts: 'finestock', household: 'valuables', personal: 'valuables',
    linen: 'valuables', exhibits: 'valuables', weaves: 'treasures', trinkets: 'treasures', charms: 'riches', cloth: 'riches',
    trifles: 'finery', spun: 'finery', patches: 'jewels', oddments: 'jewels' }
// Those that only a container with nothing better gets, and the tables of no grade: Prospero's and the Survivors' holdouts
const ABZA_BETTER_ONCE = ['medicine', 'shelffood']
const ABZA_GRADELESS = /^(hub|holdout)\/|\/pot$/

// A building's grade at a place, by its size (building_finder.js)
function abzaGrade(level, pos) {
    var chunks = abzaBuildingSize(level, pos)
    return ABZA_GRADES.filter(grade => grade.chunks <= chunks).pop()
}

// A container's stacks in a graded building: plain finds turned into better ones, and bigger stacks of stock
function abzaGradeStacks(stacks, sources, tier, grade, taken) {
    if (grade.chunks == 1) return stacks
    var best = sources.filter(source => ABZA_BETTER[source[0]]).sort((a, b) => b[1] - a[1])[0]
    var plain = stack => abzaPlain(String(stack.id), tier)
    if (best) {
        var better = ABZA_BETTER[best[0]]
        var share = ABZA_BETTER_ONCE.indexOf(better) < 0 ? grade.better : 0
        var sure = stacks.every(plain) && Math.random() < grade.sure
        stacks = stacks.map(stack => {
            if (!plain(stack) || !(sure || Math.random() < share)) return stack
            sure = false
            return abzaPickStacks([[better, 1]], tier, 1, taken, true)[0] || stack
        })
    }
    if (!abzaStockIds) {
        abzaStockIds = {}
        Object.keys(global.ABZA_LOOT).filter(key => /^(materials|farming|organics)_/.test(key)).forEach(key => {
            global.ABZA_LOOT[key].forEach(entry => { abzaStockIds[entry[0]] = true })
        })
    }
    stacks.forEach(stack => {
        if (!abzaStockIds[String(stack.id)]) return
        var count = stack.getCount() * grade.stock
        stack.setCount(Math.min(Math.floor(count) + (Math.random() < count - Math.floor(count) ? 1 : 0), stack.getMaxStackSize()))
    })
    return stacks
}
var abzaStockIds = null

// Finds: rounds, medicine, parts and what is worth more, by category and by id; from a tier on, what its world gives too
const ABZA_FIND_ITEMS = {
    1: { from: ['ammo', 'medical', 'parts', 'vials', 'guns', 'intel', 'armour'], only: ['sophisticatedbackpacks:backpack', 'tacz:ammo_box',
        'grapplemod:grapplinghook', 'dyairdrop:flaregun1', 'dyairdrop:flaregun2', 'dyairdrop:flaregun3', 'superbwarfare:drone',
        'superbwarfare:parachute'] },
    5: { from: ['organics', 'specimens'], only: ['minecraft:diamond', 'minecraft:emerald', 'minecraft:netherite_scrap',
        'mekanism:ingot_refined_glowstone', 'mekanism:pellet_antimatter', 'ad_astra:ostrum_ingot', 'ad_astra:ostrum_plate',
        'ad_astra:calorite_ingot', 'ad_astra:calorite_plate', 'phayriosisreborn:biometal_ingot', 'phayriosisreborn:dravarium_495_ingot',
        'phayriosisreborn:plasma_ingot', 'phayriosisreborn:refined_plasma', 'phayriosisreborn:plutonium_ingot',
        'phayriosisreborn:crimsonscale', 'phayriosisreborn:plasma_battery', 'spore:armor_plate'] }
}
var abzaFindIds = null
function abzaIsFind(id, tier) {
    if (!abzaFindIds) {
        abzaFindIds = {}
        Object.keys(ABZA_FIND_ITEMS).forEach(from => {
            var note = found => { if (abzaFindIds[found] === undefined) abzaFindIds[found] = Number(from) }
            ABZA_FIND_ITEMS[from].only.forEach(note)
            Object.keys(global.ABZA_LOOT).forEach(key => {
                if (ABZA_FIND_ITEMS[from].from.indexOf(key.replace(/_t\d+$/, '')) >= 0) global.ABZA_LOOT[key].forEach(entry => note(entry[0]))
            })
        })
    }
    return abzaFindIds[id] !== undefined && abzaFindIds[id] <= tier
}

// What a Lootr container gets when nothing in it is a find, by its table, its table's place, or 'any': one of these by weight,
// or cash ([least, most] in tier 1 dollars)
const ABZA_SURE_FINDS = {
    any: [['cash', 1, [1, 3]], ['dressing', 1], ['handful', 1], ['smallpart', 1]],
    home: [['cash', 1, [1, 2]], ['dressing', 1], ['handful', 1]],
    'home/post': [['cash', 2, [1, 2]], ['handful', 1]],
    'home/guest': [['cash', 1, [1, 2]], ['dressing', 1]],
    'home/bedroom': [['cash', 2, [1, 2]], ['dressing', 1]],
    'home/desk': [['cash', 2, [2, 6]], ['smallpart', 1]],
    'home/garage': [['smallpart', 3], ['handful', 1]],
    'shop/locker': [['cash', 2, [1, 4]], ['dressing', 1], ['handful', 1]],
    'shop/pharmacy_office': [['cash', 1, [1, 4]], ['dressing', 1]],
    'shop/pharmacy_stock': [['dressing', 1]],
    'shop/stock': [['smallpart', 2], ['dressing', 1]],
    police: [['handful', 2], ['cash', 1, [1, 5]]],
    holdout: [['dressing', 1], ['cash', 1, [1, 2]]],
    park: [['cash', 2, [1, 4]], ['dressing', 1], ['handful', 1]],
    'park/shed': [['cash', 1, [1, 3]], ['dressing', 1], ['handful', 1], ['smallpart', 1]],
    'park/toys': [['cash', 1, [1, 3]], ['dressing', 1]],
    cinder: [['worked', 2], ['gem', 1]],
    'cinder/home': [['worked', 2], ['gem', 1], ['dressing', 1]],
    'cinder/stash': [['worked', 2], ['gem', 1], ['dressing', 1]],
    eden: [['worked', 2], ['gem', 1]],
    'eden/home': [['worked', 2], ['gem', 1], ['dressing', 1]],
    'eden/stash': [['worked', 2], ['gem', 1], ['dressing', 1]],
    'eden/well': [['worked', 1], ['dressing', 1]],
    umbra: [['worked', 2], ['gem', 1]],
    'umbra/stash': [['worked', 2], ['gem', 1], ['dressing', 1]],
    interloper: [['worked', 2], ['gem', 1]],
    'interloper/home': [['worked', 2], ['gem', 1], ['dressing', 1]],
    'interloper/kept': [['worked', 2], ['gem', 1], ['dressing', 1]],
    'interloper/stash': [['worked', 2], ['gem', 1], ['dressing', 1]]
}

// Whether a container is one of Lootr's, which every player opens for a roll of their own
function abzaIsLootr(level, pos) {
    return String(level.getBlockState(pos).getBlock().id).indexOf('lootr:') == 0
}

// A container's stacks with a find in place of one its table picked (the first `picked`): the last plain one, else the last
// that isn't food, else the last; beside them where it picked fewer than three
function abzaSureFind(name, stacks, picked, tier, taken) {
    var sources = ABZA_SURE_FINDS[name] || ABZA_SURE_FINDS[name.split('/')[0]] || ABZA_SURE_FINDS.any
    var source = abzaWeighted(sources, entry => entry[1])
    var find = source[0] == 'cash' ? abzaCashStacks(abzaDollars(source[2], tier)) :
        abzaPickStacks([[source[0], 1]], tier, 1, taken, true)
    if (picked < 3) return stacks.concat(find)
    var latest = test => {
        for (var i = picked - 1; i >= 0; i--) if (test(String(stacks[i].id))) return i
        return -1
    }
    var gone = latest(id => abzaPlain(id, tier))
    if (gone < 0) gone = latest(id => abzaStorageShare([id, '']) == 1)
    if (gone < 0) gone = picked - 1
    return stacks.filter((stack, at) => at != gone).concat(find)
}

// Cash from [least, most] in tier 1 dollars, doubled for each tier above
function abzaDollars(range, tier) {
    return (range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1))) * Math.pow(2, tier - 1)
}

// How many different items a container holds, by its size: a chest or barrel 3 to 6 (a double one 5 to 10), Lootr's pod
// as a chest on Umbra and Interloper (regions 7 and 8), other storage 1 to 2 up to 9 slots, 1 to 3 up to 18, 2 to 4 up to 27, 3 to 6 up to 36,
// 5 to 10 above; a decorated pot 1 to 2
function abzaLootCount(level, pos, region) {
    var slots = 27
    var chest = false
    try {
        var id = String(level.getBlockState(pos).getBlock().id)
        if (id == 'minecraft:decorated_pot') return 1 + Math.floor(Math.random() * 2)
        chest = (region >= 7 ? /chest|barrel|lootr_shulker/ : /chest|barrel/).test(id)
        var entity = level.getBlockEntity(pos)
        if (entity && entity.getContainerSize) slots = entity.getContainerSize()
    } catch (e) {
        console.warn('loot.js: no container size at ' + pos + ': ' + e)
    }
    var range = chest ? (slots > 27 ? [5, 10] : [3, 6]) : slots <= 9 ? [1, 2] : slots <= 18 ? [1, 3] : slots <= 27 ?
        [2, 4] : slots <= 36 ? [3, 6] : [5, 10]
    return range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1))
}

// Fills a building's loot table by the region its container stands in: different items from its sources, cash
// ([least, most, chance] in tier 1 dollars, doubled for each tier above; every time when the chance is left out) and
// extras: ['note', lock, share] the lock's note where this copy of the building has the lock (abzaLockHere),
// ['story', document, chance, region] a story document (story_notes.js; nothing where it holds none of that name),
// ['pool', source, chance] one more item; at: the tier it rolls in every region, its own region's when left out.
// A Lootr container that comes out without a find gets one (ABZA_SURE_FINDS)
function abzaBuildingLoot(event, name, sources, cash, extras, at) {
    ;[1, 2, 3, 4, 5, 6, 7, 8].forEach(region => {
        var tier = at || region
        event.addLootTableModifier('abza:chests/' + name).anyBiome(ABZA_LOOT_REGIONS[region]).apply(ctx => {
            var level = ctx.getLevel()
            var pos = ctx.getBlockPos()
            var taken = {}
            var grade = ABZA_GRADELESS.test(name) ? ABZA_GRADES[0] : abzaGrade(level, pos)
            var stacks = abzaGradeStacks(abzaPickStacks(sources, tier, abzaLootCount(level, pos, region), taken, true), sources, tier, grade, taken)
            var picked = stacks.length
            ;(extras || []).forEach(extra => {
                if (extra[0] == 'note' && abzaLockHere(level, extra[1], pos, extra[2])) {
                    stacks.push(abzaLockItem(level, extra[1], pos))
                } else if (extra[0] == 'story' && ABZA_STORY_DOCS[extra[1]] && (!extra[3] || extra[3] == region) &&
                    Math.random() < extra[2]) {
                    stacks.push(abzaStoryDoc(extra[1], level))
                } else if (extra[0] == 'pool' && Math.random() < extra[2]) {
                    stacks = stacks.concat(abzaPickStacks([[extra[1], 1]], tier, 1, taken))
                }
            })
            if (cash && (cash[2] === undefined || Math.random() < cash[2] * grade.cash)) {
                stacks = stacks.concat(abzaCashStacks(abzaDollars(cash, tier)))
            } else if (abzaIsLootr(level, pos) && !stacks.some(stack => abzaIsFind(String(stack.id), tier))) {
                stacks = abzaSureFind(name, stacks, picked, tier, taken)
            }
            stacks.forEach(stack => ctx.addLoot(LootEntry.of(stack)))
        })
    })
}

// The loot tables ABZA fills: [table, [[category, tier, rolls, factor], ...]]
const ABZA_LOOT_TABLES = [
    // Air drops called by flare guns 1 to 3 (27 slots each)
    ['dyairdrop:chests/weaponairdrop1', [['guns', 1, [2, 3]], ['ammo', 1, [7, 9], 3], ['attachments', 1, [4, 5]], ['explosives', 1, [2, 3]], ['melee', 1, [1, 2]], ['gear', 1, [1, 2]], ['ordnance', 1, [0, 1]]]],
    ['dyairdrop:chests/weaponairdrop2', [['guns', 2, [2, 3]], ['ammo', 2, [7, 9], 3], ['attachments', 2, [4, 5]], ['explosives', 2, [2, 3]], ['melee', 2, [1, 2]], ['gear', 2, [1, 2]], ['ordnance', 2, [0, 1]]]],
    ['dyairdrop:chests/weaponairdrop3', [['guns', 3, [2, 3]], ['ammo', 3, [7, 9], 3], ['attachments', 3, [4, 5]], ['explosives', 3, [2, 3]], ['melee', 3, [1, 2]], ['gear', 3, [1, 2]], ['ordnance', 3, [0, 1]]]],
    ['dyairdrop:chests/medicalairdrop1', [['medical', 1, [5, 6]], ['food', 1, [7, 8]], ['farming', 1, [2, 3]], ['materials', 1, [2, 3]], ['gear', 1, [1, 2]], ['defence', 1, [0, 1]]]],
    ['dyairdrop:chests/medicalairdrop2', [['medical', 2, [5, 6]], ['food', 2, [7, 8]], ['farming', 2, [2, 3]], ['materials', 2, [2, 3]], ['gear', 2, [1, 2]], ['defence', 2, [0, 1]]]],
    ['dyairdrop:chests/medicalairdrop3', [['medical', 3, [5, 6]], ['food', 3, [7, 8]], ['farming', 3, [2, 3]], ['materials', 3, [2, 3]], ['gear', 3, [1, 2]], ['defence', 3, [0, 1]]]],
    ['dyairdrop:chests/smallairdrop1', [['food', 1, [5, 6]], ['ammo', 1, [3, 4]], ['materials', 1, [4, 5]], ['gear', 1, [2, 3]], ['parts', 1, [2, 3]], ['defence', 1, [1, 2]], ['farming', 1, [1, 2]], ['melee', 1, [0, 1]]]],
    ['dyairdrop:chests/smallairdrop2', [['food', 2, [5, 6]], ['ammo', 2, [3, 4]], ['materials', 2, [4, 5]], ['gear', 2, [2, 3]], ['parts', 2, [2, 3]], ['defence', 2, [1, 2]], ['farming', 2, [1, 2]], ['melee', 2, [0, 1]]]],
    ['dyairdrop:chests/smallairdrop3', [['food', 3, [5, 6]], ['ammo', 3, [3, 4]], ['materials', 3, [4, 5]], ['gear', 3, [2, 3]], ['parts', 3, [2, 3]], ['defence', 3, [1, 2]], ['farming', 3, [1, 2]], ['melee', 3, [0, 1]]]]
]

// The loot tables ABZA fills by region: [table, [[category, rolls], ...]]
const ABZA_REGION_LOOT_TABLES = [
    // World air drops (27 slots)
    ['dyairdrop:chests/largeairdrop1', [['guns', 2], ['ammo', [5, 6]], ['medical', [2, 3]], ['food', [3, 4]], ['gear', 2], ['materials', [2, 4]], ['attachments', 2], ['explosives', [1, 2]], ['parts', [0, 1]]]]
]

// Buildings' loot tables, filled by region: [name, [[source, weight], ...], [least, most, chance] of cash, extras, the
// tier it rolls in every region]
const ABZA_BUILDING_LOOT_TABLES = [
    // Homes' furniture: kitchen cupboards and the oven, the fridge, wardrobes and beds, nightstands, bathroom
    // cabinets, workroom shelves and benches, garden boxes, desks, and anything else that stores (living rooms, halls)
    ['home/kitchen', [['kitchenware', 5], ['food', 0.4]]],
    ['home/fridge', [['food', 1]]],
    ['home/bedroom', [['linen', 6], ['ammo', 0.1], ['dressing', 0.12]], [1, 4, 0.15]],
    ['home/nightstand', [['personal', 5], ['medicine', 0.5], ['homegear', 0.15], ['ammo', 0.25]], [1, 6, 0.4]],
    ['home/bathroom', [['medicine', 1], ['toiletries', 4]]],
    ['home/garage', [['workshop', 6], ['supplies', 1], ['tools', 0.1], ['parts', 1], ['defence', 1]]],
    ['home/garden', [['farming', 6], ['gardening', 3], ['defence', 1], ['tools', 0.1]]],
    ['home/desk', [['household', 4], ['personal', 2], ['parts', 1], ['homegear', 0.15]], [2, 8, 0.5]],
    ['home/odds', [['household', 6]], [1, 3, 0.1]],
    // Homes' chests, a roll for every player: the main bedroom's (the house's cash, the safe's note), the one by
    // the door (the post), the second bedroom's
    ['home/keepsakes', [['personal', 4], ['linen', 2], ['medicine', 0.2], ['ammo', 0.4], ['homegear', 0.15]], [6, 12], [['note', 'safe', 0.33]]],
    ['home/post', [['household', 5]], null, [['story', 'premium_letter', 0.2, 1]]],
    // A flat's Lootr chest on a storey that repeats: the home's sure money, without the safe's note
    ['home/flat', [['personal', 4], ['linen', 2], ['medicine', 0.2], ['ammo', 0.4], ['homegear', 0.15]], [5, 10]],
    ['home/guest', [['linen', 4], ['personal', 2], ['medicine', 0.1]], null, [['story', 'booking', 0.2, 1], ['story', 'survivor_note_t2', 0.2, 2], ['story', 'desert_note', 0.2, 3]]],
    // Homes' keypad safe
    ['home/safe', [['ammo', 3], ['medicine', 1], ['gear', 1]], [10, 30], [['pool', 'guns', 0.15], ['pool', 'bloodpack', 0.15], ['pool', 'healthvial', 0.15], ['pool', 'ambervial', 0.1]]],
    // Shops: shelves, coolers, the stockroom's crates and shelves, the till, the stockroom's keypad safe
    ['shop/shelf', [['shelffood', 0.5], ['household', 3], ['toiletries', 2], ['supplies', 1], ['medicine', 0.25]]],
    ['shop/cooler', [['shelffood', 1], ['kitchenware', 1]]],
    ['shop/stock', [['shelffood', 0.3], ['household', 3], ['workshop', 2], ['supplies', 1], ['parts', 0.3]]],
    ['shop/till', [['personal', 1]], [8, 20]],
    ['shop/safe', [['ammo', 2], ['medicine', 1], ['gear', 1]], [20, 50], [['pool', 'guns', 0.15], ['pool', 'healthvial', 0.15], ['pool', 'ambervial', 0.1]]],
    // The parks: a box by a bench in the plaza, the garden's shed, the playground's toy chest
    ['park/bench', [['personal', 2], ['household', 2], ['snacks', 1.2]], [1, 4, 0.4]],
    ['park/shed', [['farming', 3], ['gardening', 2], ['gardentools', 0.35], ['dressing', 0.15]]],
    ['park/toys', [['toys', 4], ['snacks', 1.5], ['dressing', 0.2]], [1, 3, 0.4], [['pool', 'bat', 0.05]]],
    // The pharmacy: its shelves, the dispensary's cabinets and the counter, the stockroom, the office's chest
    ['shop/pharmacy', [['toiletries', 4], ['household', 1], ['shelffood', 1]]],
    ['shop/dispensary', [['medicine', 1.25], ['toiletries', 2]]],
    ['shop/pharmacy_stock', [['dispensing', 5]]],
    ['shop/pharmacy_office', [['personal', 3], ['household', 1]], null, [['story', 'pharmacy_slip', 0.25, 1]]],
    // The tech shop: the display shelves and the counter's cabinets, the workbenches and their drawers, the stockroom
    ['shop/tech', [['parts', 1.5], ['workshop', 2], ['supplies', 0.5]]],
    ['shop/bench', [['workshop', 4], ['parts', 1], ['supplies', 1], ['tools', 0.1]]],
    ['shop/tech_stock', [['workshop', 3], ['parts', 1], ['supplies', 1]]],
    // The grocery: the aisles' shelves, the back rooms, the seed and garden aisle, the staff lockers
    ['grocery/shelf', [['shelffood', 0.2], ['household', 3], ['toiletries', 2], ['supplies', 1]]],
    ['grocery/stock', [['shelffood', 0.08], ['household', 3], ['workshop', 2], ['supplies', 1], ['parts', 0.3]]],
    ['shop/garden', [['farming', 6], ['gardening', 2], ['supplies', 0.5]]],
    ['shop/locker', [['personal', 3], ['household', 1]], [1, 6, 0.2], [['note', 'safe', 0.33]]],
    // The hardware store: the tool aisle, the building aisles and timber racks, the outdoor aisles, the boxes by the loading
    // bay, the office's safe
    ['hardware/tools', [['workshop', 3], ['supplies', 1], ['homegear', 0.03], ['tools', 0.04]]],
    ['hardware/build', [['workshop', 4], ['defence', 1.5]]],
    ['hardware/outdoor', [['supplies', 1.5], ['household', 2], ['shelffood', 0.15], ['homegear', 0.03]]],
    ['shop/hardware_stock', [['shelffood', 0.3], ['household', 3], ['workshop', 2], ['supplies', 1], ['parts', 0.3]], null, [['pool', 'lavabucket', 0.3]]],
    ['hardware/safe', [['ammo', 2], ['medicine', 1], ['homegear', 1]], [20, 50], [['pool', 'hooks', 0.3], ['pool', 'healthvial', 0.15], ['pool', 'ambervial', 0.1]]],
    // The car park: the attendant's office, the maintenance room, the decks' bins, cages and cabinets, the plant room
    ['carpark/office', [['household', 3], ['personal', 2], ['parts', 0.5], ['medicine', 0.2]], [1, 6, 0.2]],
    ['carpark/workshop', [['workshop', 4], ['parts', 1.5], ['supplies', 1], ['tools', 0.1]]],
    ['carpark/deck', [['household', 3], ['workshop', 2], ['supplies', 1], ['parts', 0.15], ['shelffood', 0.12]]],
    ['carpark/plant', [['workshop', 5], ['parts', 1], ['supplies', 1]]],
    // The raider block: the armoury's racks and piles, the leader's cabinet, the taken goods on every floor, the bunks
    // and lockers, the boxes by the barricades and the lookout
    ['raider/armoury', [['ammo', 1.5], ['explosives', 0.5], ['supplies', 1.5], ['homegear', 0.1]], null, [['pool', 'guns', 0.08]]],
    ['raider/cache', [['ammo', 2], ['medicine', 1.5], ['personal', 1]], [25, 60], [['pool', 'mercenary', 0.25]]],
    ['raider/loot', [['household', 3], ['shelffood', 0.6], ['personal', 1.5], ['workshop', 1.5], ['medicine', 0.1], ['ammo', 0.05]], [1, 6, 0.2]],
    ['raider/bunk', [['linen', 4], ['personal', 2], ['ammo', 0.1]], [1, 4, 0.15]],
    ['raider/barricade', [['workshop', 3], ['defence', 2], ['explosives', 0.1]]],
    // The emergency station: the drugs store behind its keypad door, the crew's lockers, the bays' racks and cabinets,
    // the watch room's desk
    ['emergency/drugs', [['medicine', 3], ['dispensing', 2]], null, [['pool', 'bloodpack', 0.05], ['pool', 'healthvial', 0.2], ['pool', 'ambervial', 0.12]]],
    ['emergency/locker', [['personal', 3], ['toiletries', 1], ['linen', 1]], [1, 6, 0.3], [['pool', 'trauma', 0.05]]],
    ['emergency/kit', [['supplies', 2], ['household', 1], ['workshop', 1], ['medicine', 0.3], ['defence', 0.5]], null, [['pool', 'melee', 0.09]]],
    ['emergency/office', [['household', 3], ['personal', 2]], [5, 15]],
    // The police station: the armoury's racks behind its keycard reader, the evidence vault's shelves behind its keypad,
    // the officers' lockers, the desks, the cells and the custody desk
    ['police/armoury', [['ammo', 2.2], ['attachments', 1.2], ['supplies', 0.9]], null, [['pool', 'guns', 0.08], ['pool', 'police', 0.1]]],
    ['police/evidence', [['personal', 2], ['medicine', 0.5], ['homegear', 0.05], ['ammo', 0.3]], [10, 25, 0.6], [['pool', 'guns', 0.04], ['pool', 'healthvial', 0.05], ['pool', 'ambervial', 0.03]]],
    ['police/locker', [['personal', 2], ['linen', 1], ['toiletries', 1], ['ammo', 0.1]], [1, 6, 0.3], [['pool', 'police', 0.04], ['pool', 'tactical', 0.02], ['pool', 'shield', 0.03]]],
    ['police/office', [['household', 3], ['personal', 2], ['ammo', 0.05]], [1, 6, 0.2]],
    ['police/custody', [['linen', 2], ['personal', 2]]],
    ['police/stash', [['personal', 2], ['supplies', 1]]],
    // The night's checkpoint: the ordnance crates, the officers' kit boxes
    ['checkpoint/crate', [['munitions', 1]]],
    ['checkpoint/kit', [['ammo', 1.3], ['personal', 1.6], ['supplies', 1], ['medicine', 0.3], ['shelffood', 0.4]], [1, 6, 0.3], [['pool', 'police', 0.06]]],
    // The marina: the dive shop's racks and cabinets, the kiosk's coolers, the boathouse's racks, the berth holders'
    // lockers
    ['marina/dive', [['linen', 2], ['supplies', 1], ['toiletries', 1], ['medicine', 0.1], ['homegear', 0.08]]],
    ['marina/cooler', [['seafood', 3], ['shelffood', 1], ['kitchenware', 0.5]]],
    ['marina/store', [['workshop', 3], ['supplies', 1.5], ['household', 1], ['parts', 0.3], ['homegear', 0.05]]],
    ['marina/locker', [['personal', 2], ['linen', 1], ['toiletries', 1], ['medicine', 0.2]], [1, 6, 0.3]],
    // The Survivors' holdout: the bunks and their boxes, the community's store room
    ['holdout/bunk', [['linen', 5], ['personal', 2]], [1, 4, 0.1]],
    ['holdout/store', [['household', 3], ['workshop', 2], ['supplies', 1], ['defence', 0.5], ['shelffood', 0.3]]],
    // The Everwell clinic: the reception desk, the consulting and vaccination rooms, the cold room's fridges, the staff
    // lockers, the offices and the nurses' station, the cellar's store; behind the records room's door its filing
    // cabinets and the controlled-drug cabinet
    ['clinic/reception', [['household', 3], ['personal', 2]], [4, 12, 0.6]],
    ['clinic/consult', [['toiletries', 3], ['dispensing', 2], ['medicine', 0.45], ['household', 1]]],
    ['clinic/cold', [['dispensing', 2], ['medicine', 0.4]], null, [['pool', 'bloodpack', 0.03]]],
    ['clinic/locker', [['personal', 3], ['linen', 1], ['toiletries', 1]], [1, 6, 0.3]],
    ['clinic/office', [['household', 3], ['personal', 2]], [1, 6, 0.2]],
    ['clinic/store', [['dispensing', 3], ['linen', 1], ['household', 1], ['parts', 0.6], ['supplies', 0.5]]],
    ['clinic/records', [['personal', 3], ['household', 1]], null, [['pool', 'intel', 0.1]]],
    ['clinic/drugs', [['medicine', 3], ['dispensing', 1]], null, [['pool', 'bloodpack', 0.12], ['pool', 'healthvial', 0.5], ['pool', 'ambervial', 0.35]]],
    // The museum: the galleries' display cases, the gift shop's shelves, the offices, the collection store, the
    // guards' post; behind the sealed lab's door the security lockers, the weapons locker, the cold store, the lab's
    // benches and its strongbox
    ['museum/gallery', [['exhibits', 4], ['personal', 1]]],
    ['museum/shop', [['household', 3], ['personal', 2], ['shelffood', 0.5]]],
    ['museum/office', [['household', 3], ['personal', 2]], [1, 6, 0.4]],
    ['museum/store', [['household', 2], ['workshop', 2], ['exhibits', 1], ['supplies', 1]]],
    ['museum/guard', [['personal', 2.1], ['ammo', 1.1], ['supplies', 1.1], ['medicine', 0.3]], [1, 6, 0.3]],
    ['museum/security', [['ammo', 0.8], ['breaching', 1], ['supplies', 1], ['personal', 1], ['medicine', 0.4]], null, [['pool', 'eod', 0.15]]],
    ['museum/weapons', [['attachments', 2], ['ammo', 1]], null, [['pool', 'guns', 1]]],
    ['museum/cold', [['medicine', 2], ['dispensing', 1]], null, [['pool', 'bloodpack', 0.15], ['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['museum/lab', [['dispensing', 2], ['workshop', 1], ['parts', 1.5], ['supplies', 0.5]], null, [['pool', 'intel', 0.06]]],
    ['museum/strongbox', [['personal', 2], ['medicine', 1], ['ammo', 0.5]], [40, 80], [['pool', 'prize', 1], ['pool', 'bloodpack', 0.2], ['pool', 'healthvial', 1], ['pool', 'ambervial', 0.6]]],
    // The construction site: the floors' material stacks and site boxes, the welfare cabin's lockers, the blasting
    // magazine; a tower's site boxes on its storeys
    ['construction/site', [['workshop', 4], ['supplies', 1], ['defence', 0.5], ['parts', 0.2]]],
    ['construction/deck', [['workshop', 2.4], ['parts', 0.4], ['supplies', 0.8], ['defence', 0.4], ['shelffood', 0.4], ['medicine', 0.1], ['tools', 0.025]], [1, 3, 0.08]],
    ['construction/locker', [['personal', 3], ['linen', 1], ['supplies', 0.5], ['medicine', 0.15]], [1, 6, 0.3]],
    ['construction/magazine', [['supplies', 2], ['demolition', 1]]],
    // The mining depot: the ore store's bins and crates
    ['mining/ore', [['ore', 4], ['workshop', 1], ['supplies', 0.5]]],
    // The bank branch: the tellers' drawers, the managers' and staff desks, the guard's post, the safe-deposit boxes
    // and the cash cage behind the vault's keypad door
    ['bank/teller', [['personal', 1], ['household', 1]], [8, 20]],
    ['bank/office', [['household', 3], ['personal', 2]], [1, 8, 0.3]],
    ['bank/guard', [['ammo', 1.5], ['personal', 1], ['supplies', 0.5], ['medicine', 0.3]], [1, 6, 0.3], [['pool', 'guns', 0.1], ['pool', 'police', 0.05]]],
    ['bank/deposit', [['personal', 3], ['homegear', 0.05], ['medicine', 0.1]], [5, 15, 0.5], [['pool', 'prize', 0.02], ['pool', 'guns', 0.01], ['pool', 'healthvial', 0.05], ['pool', 'ambervial', 0.03]]],
    ['bank/cage', [['personal', 1]], [25, 45]],
    // Everwell's bunker under the groves, Tier 2's loot in Tier 1's region: the staff's lockers and bunks, the mess, the
    // offices, the labs' benches, the cold store, the plant room's stores, the guards' lockers, the armoury, the
    // director's strongbox
    ['bunker/bunk', [['personal', 3], ['linen', 2], ['toiletries', 1]], [1, 6, 0.3], null, 2],
    ['bunker/mess', [['kitchenware', 2], ['shelffood', 2]], null, null, 2],
    ['bunker/office', [['household', 3], ['personal', 2]], [1, 6, 0.4], [['pool', 'intel', 0.1]], 2],
    ['bunker/lab', [['dispensing', 2], ['parts', 1.5], ['workshop', 1], ['supplies', 0.5]], null, [['pool', 'intel', 0.1]], 2],
    ['bunker/cold', [['medicine', 2], ['dispensing', 1]], null, [['pool', 'bloodpack', 0.2], ['pool', 'healthvial', 0.2], ['pool', 'ambervial', 0.12]], 2],
    ['bunker/stores', [['parts', 1.2], ['workshop', 3], ['supplies', 1]], null, null, 2],
    ['bunker/guard', [['ammo', 1.5], ['personal', 1.5], ['supplies', 1], ['medicine', 0.4]], [1, 6, 0.3], [['pool', 'tactical', 0.1]], 2],
    ['bunker/armoury', [['ammo', 2], ['attachments', 1], ['breaching', 1]], null, [['pool', 'guns', 0.3]], 2],
    ['bunker/strongbox', [['personal', 2], ['medicine', 1], ['ammo', 1]], [40, 80], [['pool', 'prize', 1], ['pool', 'intel', 0.5], ['pool', 'healthvial', 1], ['pool', 'ambervial', 0.6]], 2],
    // The Hive's arena: the cots and boxes of the people who sheltered there, the team rooms' lockers, the club shop, the
    // triage room; behind the keycard reader the watch's lockers, the weapons locker, the strongbox
    ['arena/shelter', [['linen', 3], ['personal', 2], ['shelffood', 0.6], ['medicine', 0.15]], [1, 4, 0.15]],
    ['arena/locker', [['linen', 2], ['personal', 2], ['toiletries', 1], ['medicine', 0.15]], [1, 6, 0.3], [['pool', 'melee', 0.04]]],
    ['arena/shop', [['linen', 2], ['household', 2], ['supplies', 1], ['homegear', 0.05]]],
    ['arena/triage', [['medicine', 1], ['dispensing', 2], ['toiletries', 1]], null, [['pool', 'bloodpack', 0.03]]],
    ['arena/watch', [['ammo', 1.2], ['breaching', 1], ['supplies', 1], ['personal', 1], ['medicine', 0.4]], null, [['pool', 'rig', 0.12]]],
    ['arena/weapons', [['attachments', 2], ['ammo', 1], ['breaching', 0.5]], null, [['pool', 'guns', 1]]],
    ['arena/strongbox', [['personal', 2], ['medicine', 1], ['ammo', 0.5]], [40, 80], [['pool', 'prize', 1], ['pool', 'intel', 0.5], ['pool', 'bloodpack', 0.2], ['pool', 'healthvial', 1], ['pool', 'ambervial', 0.6]]],
    // The Garrison outpost: the bunks, the soldiers' lockers, the mess, the ordnance crates, the colonel's desk; the
    // armoury's racks behind its keycard reader
    ['garrison/bunk', [['linen', 3], ['personal', 2], ['toiletries', 1]], [1, 6, 0.2]],
    ['garrison/locker', [['ammo', 1], ['personal', 2], ['supplies', 1], ['medicine', 0.3]], [1, 6, 0.3], [['pool', 'tactical', 0.06]]],
    ['garrison/mess', [['shelffood', 2], ['kitchenware', 2]]],
    ['garrison/crate', [['munitions', 2], ['supplies', 1]]],
    ['garrison/desk', [['household', 2], ['personal', 2]], [5, 12], [['story', 'hart_log_41', 0.5], ['story', 'hart_log_quiet', 0.5], ['story', 'hart_log_210', 0.5], ['story', 'garrison_order', 0.35], ['story', 'soldier_letter', 0.35, 2]]],
    ['garrison/armoury', [['ammo', 2.7], ['attachments', 1.1], ['breaching', 1.2]], null, [['pool', 'guns', 0.18], ['pool', 'tactical', 0.1]]],
    // The command tower: the staff's desks and cabinets
    ['command/office', [['household', 3], ['personal', 2]], [1, 6, 0.2], [['pool', 'intel', 0.12]]],
    // Everwell's research site: the laboratories' benches and cabinets; behind the uplink room's door its racks; in the
    // core vaults a cradle each
    ['research/lab', [['dispensing', 1.5], ['parts', 1.5], ['workshop', 1], ['supplies', 0.5]], null, [['pool', 'intel', 0.06]]],
    ['research/uplink', [['parts', 2], ['personal', 1], ['supplies', 1]], null, [['pool', 'intel', 0.4], ['pool', 'flares', 0.15], ['pool', 'healthvial', 0.1], ['pool', 'ambervial', 0.06]]],
    ['research/cores', [['cores', 1]]],
    // The intelligence tower: the vault's file cabinets, the roof watch's box
    ['tower/files', [['personal', 2], ['household', 1]], null, [['pool', 'intel', 0.5]]],
    ['tower/watch', [['supplies', 1], ['linen', 1]], null, [['pool', 'parachute', 1]]],
    // The space centre: the passengers' bags, the suit room's racks; behind the clean store's keypad door its shelves
    ['space/bags', [['linen', 4], ['personal', 3], ['toiletries', 2], ['medicine', 0.2], ['shelffood', 0.3]], [1, 6, 0.25]],
    ['space/suits', [['supplies', 2], ['linen', 1], ['parts', 0.5]], null, [['pool', 'spacesuit', 0.2]]],
    // The Moon's bases: the air plant's cabinets, the ice store, a garden's harvest crates, a farm's packed crates, the
    // workshops' desh, the crew's stores
    ['moon/plant', [['workshop', 3], ['parts', 1], ['ice', 1.5]]],
    ['moon/ice', [['icestore', 4], ['workshop', 1]]],
    ['moon/harvest', [['harvest', 4], ['gardening', 1]]],
    ['moon/packed', [['packed', 4], ['gardening', 1]]],
    ['moon/desh', [['desh', 3], ['parts', 1], ['workshop', 1]]],
    ['moon/stores', [['shelffood', 0.4], ['supplies', 2], ['household', 2], ['workshop', 1], ['ice', 0.5]]],
    ['space/parts', [['parts', 3], ['workshop', 1], ['supplies', 0.5]], null, [['pool', 'intel', 0.06], ['pool', 'healthvial', 0.05], ['pool', 'ambervial', 0.03]]],
    // The port: the flight parts behind its bonded store's keypad door, the cargo bay's unclaimed personal effects
    ['moon/bonded', [['parts', 5], ['workshop', 0.5], ['supplies', 0.3]], null, [['pool', 'intel', 0.06], ['pool', 'healthvial', 0.05], ['pool', 'ambervial', 0.03]]],
    ['moon/effects', [['linen', 3], ['personal', 3], ['toiletries', 1]], [1, 6, 0.05]],
    // The residences: the residents' trunks, the strongroom's shelves behind its keycard reader
    ['moon/trunks', [['treasures', 1.5], ['linen', 2], ['personal', 1.5], ['toiletries', 1]], [1, 6, 0.05], [['pool', 'prize', 0.02], ['pool', 'healthvial', 0.01], ['pool', 'ambervial', 0.01]]],
    ['moon/strongroom', [['treasures', 5], ['personal', 1]], [5, 15, 0.25], [['pool', 'prize', 0.15], ['pool', 'guns', 0.05], ['pool', 'healthvial', 0.06], ['pool', 'ambervial', 0.04]]],
    // The station: the chest in its member's safe, a roll for every player
    ['moon/platinum', [['treasures', 4], ['personal', 1]], [40, 80], [['pool', 'prize', 1], ['pool', 'intel', 0.5], ['pool', 'healthvial', 1], ['pool', 'ambervial', 0.6]]],
    // The laboratory's finished parts, a solar lot's power cells
    ['moon/worked', [['deshwork', 3], ['parts', 2], ['workshop', 0.5]]],
    ['moon/cells', [['cells', 3], ['workshop', 1], ['parts', 0.5]]],
    // Cinder's ruins: a home's store, the healing house's cups, the weavers' spools, the hearing ring's hollows, the lens
    // house's bench, the works' store, the shut house's household store, larder and tools, an offering, the red chamber, a
    // hoard laid by, the observatory's last chest, a stash
    ['cinder/home', [['weaves', 2.5], ['trinkets', 2], ['pantry', 1], ['berries', 1], ['nerves', 0.5], ['eyes', 0.3], ['medicine', 0.25]]],
    ['cinder/cups', [['essence', 1], ['medicine', 1.2], ['eyes', 1.5], ['nerves', 1]], null, [['pool', 'healthvial', 0.015], ['pool', 'ambervial', 0.01]]],
    ['cinder/spools', [['nerves', 3], ['weaves', 2], ['medicine', 0.5], ['trinkets', 0.5]]],
    ['cinder/crystal', [['chimes', 3], ['trinkets', 1], ['ostrum', 0.5]]],
    ['cinder/bench', [['lenses', 0.6], ['amethyst', 1.5], ['eyes', 1.5], ['ostrum', 1.5]]],
    ['cinder/works', [['ostrum', 2.5], ['embers', 3], ['metals', 1]]],
    ['cinder/household', [['weaves', 2.5], ['trinkets', 2], ['pantry', 1], ['berries', 1], ['medicine', 0.5]]],
    ['cinder/larder', [['pantry', 2], ['berries', 2], ['weaves', 0.5]]],
    ['cinder/tools', [['metals', 3], ['embers', 1], ['weaves', 0.5], ['crystaltools', 0.08]]],
    ['cinder/offering', [['trinkets', 2], ['treasures', 1], ['eyes', 1.5], ['amethyst', 1], ['lenses', 0.2]]],
    ['cinder/chamber', [['ostrumwork', 2], ['treasures', 1.5], ['amethyst', 1]], null, [['pool', 'lenses', 1], ['pool', 'essence', 0.5], ['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['cinder/hoard', [['ostrumwork', 2], ['treasures', 2], ['metals', 1]], null, [['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['cinder/last', [['ostrumwork', 2], ['treasures', 2], ['amethyst', 1]], null, [['pool', 'lenses', 1], ['pool', 'essence', 1], ['pool', 'healthvial', 1], ['pool', 'ambervial', 0.6]]],
    ['cinder/stash', [['trinkets', 1.5], ['amethyst', 1], ['ostrum', 1], ['nerves', 0.5], ['medicine', 0.5]], null, [['pool', 'lenses', 0.35], ['pool', 'healthvial', 0.03], ['pool', 'ambervial', 0.02]]],
    // People from Earth on Cinder: the probe's racks and the chest with its two papers, a lost expedition's pack
    ['cinder/probe', [['parts', 3], ['cells', 1]], null, [['pool', 'intel', 0.6]]],
    ['cinder/probe_papers', [['parts', 3], ['cells', 1]], null, [['pool', 'intel', 0.6], ['story', 'probe_cinder', 1], ['story', 'probe_cinder_2', 1]]],
    ['cinder/pack', [['ammo', 2], ['medicine', 1], ['shelffood', 1], ['supplies', 0.5]], [15, 30], [['pool', 'intel', 0.35], ['pool', 'ambervial', 0.05]]],
    // Eden's cities: a home's store, a decorated pot, a jar, a workshop's store, the kilns' store, the plaques of a hall of law, the well's
    // niches, a grave, an offering, the mouth, the mouth behind a guard, a treasury, the colossus' last chest, a stash
    ['eden/home', [['cloth', 2.5], ['charms', 2], ['fruits', 0.4], ['medicine', 0.25]]],
    ['eden/pot', [['charms', 2], ['fruits', 1], ['roots', 0.6], ['riches', 0.3]]],
    ['eden/jar', [['roots', 1.8], ['fruits', 1.5], ['drygoods', 1.5]]],
    ['eden/tools', [['edenmetals', 2.5], ['embers', 1], ['cloth', 1], ['crystaltools', 0.07]]],
    ['eden/kiln', [['biometal', 2], ['calorite', 1.2], ['embers', 2]]],
    ['eden/plaque', [['plaques', 4], ['riches', 0.3]]],
    ['eden/well', [['stomachs', 1.2], ['culture', 0.4], ['medicine', 1], ['charms', 0.6], ['cloth', 0.8]], null, [['pool', 'mutated', 0.03], ['pool', 'healthvial', 0.04], ['pool', 'ambervial', 0.025]]],
    ['eden/grave', [['cloth', 2], ['charms', 2], ['treasures', 0.8]], null, [['pool', 'specimens', 0.2]]],
    ['eden/offering', [['charms', 2], ['fruits', 1], ['riches', 0.5], ['plaques', 0.3]]],
    ['eden/mouth', [['caloritework', 1.2], ['riches', 1.2], ['charms', 1]], null, [['pool', 'mutated', 0.6], ['pool', 'specimens', 0.25], ['pool', 'healthvial', 0.05], ['pool', 'ambervial', 0.03]]],
    ['eden/guarded', [['caloritework', 2], ['riches', 1.5], ['charms', 0.5]], null, [['pool', 'mutated', 0.6], ['pool', 'specimens', 0.25], ['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['eden/treasury', [['caloritework', 2], ['treasures', 2], ['edenmetals', 1]], null, [['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['eden/last', [['caloritework', 2], ['treasures', 2], ['edenmetals', 1]], null, [['pool', 'specimens', 1], ['pool', 'healthvial', 1], ['pool', 'ambervial', 0.6]]],
    ['eden/stash', [['charms', 1.5], ['calorite', 1], ['cloth', 0.5], ['fruits', 0.5], ['medicine', 0.9]], null, [['pool', 'healthvial', 0.03], ['pool', 'ambervial', 0.02]]],
    // People from Earth on Eden: the probe's racks and the chest with its two papers, a lost expedition's pack
    ['eden/probe', [['parts', 3], ['cells', 1]], null, [['pool', 'chips', 0.6]]],
    ['eden/probe_papers', [['parts', 3], ['cells', 1]], null, [['pool', 'chips', 0.6], ['story', 'probe_eden', 1], ['story', 'probe_eden_2', 1]]],
    ['eden/pack', [['ammo', 2], ['medicine', 1], ['shelffood', 1], ['supplies', 0.5]], [15, 30], [['pool', 'chips', 0.35], ['pool', 'ambervial', 0.05]]],
    // Umbra's cities: a home's vessel, what reckons, the healers' vessels, the works' store, the garden's, the hangar's tools,
    // the best find of a room, an amber room behind a guard, a treasury, what a torn ball spilled, the last chest, a stash
    ['umbra/home', [['spun', 2.5], ['trifles', 2], ['orchard', 0.4], ['medicine', 0.25]]],
    ['umbra/compute', [['reckoning', 3], ['trifles', 0.7], ['plasma', 0.5], ['ammo', 0.6]], null, [['pool', 'virtualchip', 0.025]]],
    ['umbra/medicine', [['medicine', 1.2], ['serum', 1.2], ['remains', 0.6], ['spun', 0.8], ['trifles', 0.5]], null, [['pool', 'carapace', 0.05], ['pool', 'wards', 0.02], ['pool', 'healthvial', 0.04], ['pool', 'ambervial', 0.025]]],
    ['umbra/works', [['dravarium', 2], ['plasma', 1.3], ['plutonium', 1.2], ['scales', 1], ['embers', 0.5]]],
    ['umbra/food', [['orchard', 1.8], ['roots', 1.2], ['drygoods', 0.8], ['farming', 0.8]]],
    ['umbra/tools', [['umbrametals', 2.5], ['plasma', 0.7], ['scales', 0.7], ['embers', 0.7], ['spun', 0.4], ['crystaltools', 0.07]], null, [['pool', 'batteries', 0.12]]],
    ['umbra/find', [['umbrawork', 1.2], ['finery', 1.2], ['trifles', 1]], null, [['pool', 'carapace', 0.6], ['pool', 'specimens', 0.25], ['pool', 'healthvial', 0.05], ['pool', 'ambervial', 0.03]]],
    ['umbra/amber', [['umbrawork', 2], ['finery', 1.5], ['trifles', 0.5]], null, [['pool', 'carapace', 0.6], ['pool', 'specimens', 0.25], ['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['umbra/treasury', [['umbrawork', 2], ['treasures', 2], ['umbrametals', 1]], null, [['pool', 'batteries', 0.3], ['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['umbra/broken', [['remains', 1.5], ['scales', 1.2], ['spun', 1], ['trifles', 1], ['medicine', 0.4]], null, [['pool', 'specimens', 0.12], ['pool', 'carapace', 0.08], ['pool', 'wards', 0.03]]],
    ['umbra/last', [['umbrawork', 2], ['treasures', 2], ['umbrametals', 1]], null, [['pool', 'specimens', 1], ['pool', 'healthvial', 1], ['pool', 'ambervial', 0.6]]],
    ['umbra/stash', [['trifles', 1.5], ['dravarium', 0.8], ['spun', 0.5], ['orchard', 0.5], ['medicine', 0.9]], null, [['pool', 'healthvial', 0.03], ['pool', 'ambervial', 0.02]]],
    // People from Earth on Umbra: the probe's racks and the chest with its two papers, a lost expedition's pack
    ['umbra/probe', [['parts', 3], ['cells', 1]], null, [['pool', 'umbrachips', 0.4]]],
    ['umbra/probe_papers', [['parts', 3], ['cells', 1]], null, [['pool', 'umbrachips', 0.4], ['story', 'probe_umbra', 1], ['story', 'probe_umbra_2', 1]]],
    ['umbra/pack', [['ammo', 2], ['medicine', 1], ['shelffood', 1], ['supplies', 0.5]], [15, 30], [['pool', 'umbrachips', 0.25], ['pool', 'ambervial', 0.05]]],
    // Interloper's copies: a home's vessel, a decorated pot, food and roots, the healers', what reckons, the works' store, rounds and gun
    // parts, the growth's own; the best find of a room, the one in the root behind its guard, a treasury, the lure's mouth,
    // the kept's store, a stash
    ['interloper/home', [['patches', 2.2], ['oddments', 2.2], ['jewels', 0.4], ['orchard', 0.4], ['medicine', 0.35], ['growths', 0.4]]],
    ['interloper/pot', [['oddments', 2], ['orchard', 1], ['growths', 0.5], ['jewels', 0.3]]],
    ['interloper/jar', [['roots', 1.5], ['orchard', 1.5], ['fruits', 1], ['drygoods', 1], ['farming', 0.5]]],
    ['interloper/medicine', [['medicine', 1.4], ['extract', 1.2], ['serum', 0.6], ['growths', 0.8], ['patches', 0.6]], null, [['pool', 'organs', 0.06], ['pool', 'healthvial', 0.05], ['pool', 'ambervial', 0.03]]],
    ['interloper/compute', [['circuitry', 3], ['oddments', 0.7], ['ammo', 0.7], ['plasma', 0.4]], null, [['pool', 'virtualchip', 0.03]]],
    ['interloper/works', [['workedmetals', 2], ['rawmetals', 2], ['embers', 0.5], ['growths', 0.4]], null, [['pool', 'batteries', 0.08]]],
    ['interloper/arms', [['ammo', 2.5], ['attachments', 0.8], ['gunwork', 1], ['workedmetals', 0.7]]],
    ['interloper/growth', [['growths', 4], ['extract', 0.4]], null, [['pool', 'organs', 0.1], ['pool', 'ownspecimens', 0.06]]],
    ['interloper/find', [['workedmetals', 1.3], ['jewels', 1.2], ['growths', 1]], null, [['pool', 'organs', 0.6], ['pool', 'ownspecimens', 0.25], ['pool', 'healthvial', 0.06], ['pool', 'ambervial', 0.04]]],
    ['interloper/guarded', [['workedmetals', 2], ['jewels', 1.5], ['growths', 1]], null, [['pool', 'organs', 1], ['pool', 'ownspecimens', 0.3], ['pool', 'dormant', 0.12], ['pool', 'healthvial', 0.25], ['pool', 'ambervial', 0.15]]],
    ['interloper/treasury', [['workedmetals', 2], ['jewels', 2], ['gunwork', 0.6]], null, [['pool', 'cinderrare', 0.35], ['pool', 'edenrare', 0.35], ['pool', 'carapace', 0.35], ['pool', 'batteries', 0.3], ['pool', 'healthvial', 0.3], ['pool', 'ambervial', 0.2]]],
    ['interloper/mouth', [['workedmetals', 1.5], ['jewels', 1.5], ['growths', 1.5]], null, [['pool', 'organs', 1], ['pool', 'dormant', 0.3], ['pool', 'ownspecimens', 0.5], ['pool', 'healthvial', 0.45], ['pool', 'ambervial', 0.3]]],
    ['interloper/kept', [['growths', 1], ['remains', 0.6], ['stomachs', 0.6], ['eyes', 0.6], ['patches', 0.8], ['oddments', 0.8], ['medicine', 0.7]], null, [['pool', 'lostspecimens', 0.06], ['pool', 'lostspecimens_two', 0.06], ['pool', 'ownspecimens', 0.08], ['pool', 'healthvial', 0.03], ['pool', 'ambervial', 0.02]]],
    ['interloper/stash', [['oddments', 1.5], ['ammo', 0.8], ['workedmetals', 0.7], ['orchard', 0.4], ['medicine', 1]], null, [['pool', 'healthvial', 0.03], ['pool', 'ambervial', 0.02]]],
    // Its base: a vault for each of the three worlds, and what the last one leaves
    ['interloper/vault_cinder', [['ostrumwork', 2], ['treasures', 1.5], ['chimes', 1], ['essence', 0.6]], null, [['pool', 'lenses', 1], ['pool', 'healthvial', 0.6], ['pool', 'ambervial', 0.4]]],
    ['interloper/vault_eden', [['caloritework', 2], ['jewels', 1.5], ['biometal', 1], ['culture', 0.6]], null, [['pool', 'edenrare', 1], ['pool', 'lostspecimens', 0.5], ['pool', 'healthvial', 0.6], ['pool', 'ambervial', 0.4]]],
    ['interloper/vault_umbra', [['umbrawork', 2], ['jewels', 1.5], ['plutonium', 0.8], ['serum', 0.6]], null, [['pool', 'carapace', 1], ['pool', 'batteries', 1], ['pool', 'lostspecimens_two', 0.5], ['pool', 'healthvial', 0.6], ['pool', 'ambervial', 0.4]]],
    ['interloper/last', [['workedmetals', 2], ['jewels', 2], ['gunwork', 1]], null, [['pool', 'living', 1], ['pool', 'antimatter', 1], ['pool', 'organs', 1], ['pool', 'healthvial', 1], ['pool', 'ambervial', 1]]],
    // People from Earth on Interloper: the forward laboratory's tanks and shelves, its medicine, the chest by its radio;
    // a lost expedition's pack
    ['interloper/lab', [['labgoods', 2], ['growths', 1.5], ['parts', 1], ['cells', 0.5]], null, [['pool', 'virtualchip', 0.12], ['pool', 'ownspecimens', 0.1], ['pool', 'labtools', 0.04]]],
    ['interloper/lab_medicine', [['medicine', 2], ['extract', 1.5], ['labgoods', 0.6]], null, [['pool', 'bloodpack', 0.12], ['pool', 'healthvial', 0.08], ['pool', 'ambervial', 0.05]]],
    ['interloper/lab_papers', [['labgoods', 1], ['parts', 1]], null, [['pool', 'virtualchip', 1]]],
    ['interloper/pack', [['ammo', 2], ['medicine', 1], ['shelffood', 1], ['supplies', 0.5]], [15, 30], [['pool', 'virtualchip', 0.25], ['pool', 'ambervial', 0.05]]],
    // The mountain rescue station: the bays' gear racks, the crew's lockers
    ['rescue/gear', [['supplies', 2.5], ['linen', 1], ['workshop', 1], ['medicine', 0.3], ['homegear', 0.08]], null, [['pool', 'parachute', 0.06], ['pool', 'hooks', 0.02]]],
    ['rescue/locker', [['personal', 3], ['toiletries', 1], ['linen', 1]], [1, 6, 0.3], [['pool', 'trauma', 0.1]]],
    // A stash off the main way, in any building: a Lootr chest, a roll for every player
    ['stash', [['ammo', 3], ['medicine', 1.5], ['shelffood', 1.5], ['personal', 1], ['supplies', 0.5]], [5, 15], [['pool', 'guns', 0.05]]],
    // A stash in a shop whose prize is something else (the tech shop's machines): no gun
    ['stash/shop', [['ammo', 3], ['medicine', 1.5], ['shelffood', 1.5], ['personal', 1], ['supplies', 0.5]], [5, 15]],
    // Prospero, the hub: the galley's and the bars' cupboards, the fridges, berths and wardrobes, nightstands, washbasins,
    // Ruth's cabinets, Bram's workshop and the engine room, the stores, everything else aboard
    ['hub/kitchen', [['kitchenware', 1]]],
    ['hub/fridge', [['food', 1]]],
    ['hub/cabin', [['linen', 6], ['personal', 1]]],
    ['hub/nightstand', [['personal', 5], ['household', 1]]],
    ['hub/bathroom', [['toiletries', 1]]],
    ['hub/medical', [['dispensing', 5], ['toiletries', 1]]],
    ['hub/workshop', [['workshop', 6], ['supplies', 1], ['parts', 0.3]]],
    ['hub/stores', [['household', 3], ['workshop', 2], ['kitchenware', 1], ['supplies', 1], ['shelffood', 0.3]]],
    ['hub/office', [['household', 4], ['personal', 2]]]
]

// Entries added at a chance: [table, entry, chance, region]
const ABZA_BLOOD_PACK = ['lrtactical:consumable', '{ConsumableId:"abza:blood_pack"}', 1, 1, 1]
const ABZA_LOOT_CHANCES = [
    // A blood pack in air drops, likelier in higher tiers
    ['dyairdrop:chests/weaponairdrop1', ABZA_BLOOD_PACK, 0.25],
    ['dyairdrop:chests/medicalairdrop1', ABZA_BLOOD_PACK, 0.25],
    ['dyairdrop:chests/smallairdrop1', ABZA_BLOOD_PACK, 0.25],
    ['dyairdrop:chests/weaponairdrop2', ABZA_BLOOD_PACK, 0.4],
    ['dyairdrop:chests/medicalairdrop2', ABZA_BLOOD_PACK, 0.4],
    ['dyairdrop:chests/smallairdrop2', ABZA_BLOOD_PACK, 0.4],
    ['dyairdrop:chests/weaponairdrop3', ABZA_BLOOD_PACK, 0.6],
    ['dyairdrop:chests/medicalairdrop3', ABZA_BLOOD_PACK, 0.6],
    ['dyairdrop:chests/smallairdrop3', ABZA_BLOOD_PACK, 0.6],
    ['dyairdrop:chests/largeairdrop1', ABZA_BLOOD_PACK, 0.25, 1],
    ['dyairdrop:chests/largeairdrop1', ABZA_BLOOD_PACK, 0.4, 2],
    ['dyairdrop:chests/largeairdrop1', ABZA_BLOOD_PACK, 0.6, 3],
    // An amber vial in the world's own air drops
    ['dyairdrop:chests/largeairdrop1', ['abza:amber_vial', '', 1, 1, 1], 0.5]
]

ServerEvents.chestLootTables(event => {
    ABZA_BUILDING_LOOT_TABLES.forEach(table => event.addChest('abza:' + table[0], loot => {}))
})

LootJS.modifiers(event => {
    ABZA_LOOT_TABLES.forEach(table => abzaLoot(event, table[0], table[1]))
    ABZA_REGION_LOOT_TABLES.forEach(table => abzaRegionLoot(event, table[0], table[1]))
    ABZA_BUILDING_LOOT_TABLES.forEach(table => abzaBuildingLoot(event, table[0], table[1], table[2], table[3], table[4]))
    ABZA_LOOT_CHANCES.forEach(extra => abzaLootChance(event, extra[0], extra[1], extra[2], extra[3]))
})
