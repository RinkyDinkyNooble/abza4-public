// What food gives: the hunger of dishes, the ones with Speed or Haste, and the foods that can be eaten on a full bar
const $AbzaFoodEffects = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
const $AbzaFoodEffect = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const $AbzaFoodId = Java.loadClass('net.minecraft.resources.ResourceLocation')

global.ABZA_FOOD = {
    // Dish, or the slice a bite of a pie eats: hunger, saturation
    feeds: {
        'minecraft:cookie': [2, 0.62],
        'farmersdelight:honey_cookie': [3, 0.31],
        'farmersdelight:egg_sandwich': [10, 0.8],
        'farmersdelight:barbecue_stick': [11, 0.9],
        'farmersdelight:dumplings': [11, 0.8],
        'farmersdelight:cabbage_rolls': [8, 0.65],
        'farmersdelight:stuffed_potato': [14, 0.7],
        'farmersdelight:chicken_sandwich': [15, 0.8],
        'farmersdelight:bacon_sandwich': [15, 0.8],
        'farmersdelight:hamburger': [15, 0.8],
        'farmersdelight:mutton_wrap': [11, 0.8],
        'farmersdelight:smoked_ham': [12, 0.8],
        'farmersdelight:bacon_and_eggs': [11, 0.62],
        'farmersdelight:steak_and_potatoes': [13, 0.8],
        'farmersdelight:honey_glazed_ham': [16, 0.75],
        'minecraft:mushroom_stew': [7, 0.62],
        'minecraft:beetroot_soup': [7, 0.62],
        'farmersdelight:bone_broth': [10, 0.7],
        'farmersdelight:cooked_rice': [7, 0.42],
        'minecraft:rabbit_stew': [11, 0.62],
        'farmersdelight:pumpkin_pie_slice': [6, 0.37],
        'farmersdelight:apple_pie_slice': [6, 0.37],
        'farmersdelight:beef_stew': [12, 0.8],
        'farmersdelight:chicken_soup': [12, 0.8],
        'farmersdelight:vegetable_soup': [13, 0.8],
        'farmersdelight:onion_soup': [14, 0.8],
        'farmersdelight:fish_stew': [13, 0.8],
        'farmersdelight:fried_rice': [14, 0.8],
        'farmersdelight:mushroom_rice': [14, 0.8],
        'farmersdelight:ratatouille': [13, 0.6],
        'farmersdelight:pasta_with_meatballs': [13, 0.8],
        'farmersdelight:pasta_with_mutton_chop': [12, 0.8],
        'farmersdelight:pumpkin_soup': [16, 0.75],
        'farmersdelight:baked_cod_stew': [14, 0.75],
        'farmersdelight:noodle_soup': [14, 0.75],
        'farmersdelight:roasted_mutton_chops': [16, 0.75],
        'farmersdelight:vegetable_noodles': [14, 0.75],
        'farmersdelight:squid_ink_pasta': [14, 0.75],
        'farmersdelight:grilled_salmon': [16, 0.75],
        'farmersdelight:chocolate_pie_slice': [5, 0.3],
        'farmersdelight:roast_chicken': [14, 0.75],
        'farmersdelight:stuffed_pumpkin': [14, 0.75],
        'farmersdelight:shepherds_pie': [14, 0.75],
        'farmersdelight:sweet_berry_cookie': [3, 0.42],
        'farmersdelight:melon_popsicle': [5, 0.29],
        'farmersdelight:fruit_salad': [10, 0.6],
        'farmersdelight:mixed_salad': [7, 0.6],
        'farmersdelight:salmon_roll': [10, 0.6],
        'farmersdelight:cod_roll': [9, 0.6],
        'farmersdelight:kelp_roll': [14, 0.6],
        'farmersdelight:kelp_roll_slice': [7, 0.6],
        'farmersdelight:glow_berry_custard': [10, 0.6],
        'farmersdelight:sweet_berry_cheesecake_slice': [6, 0.3],
        'farmersdelight:gleaming_salad': [14, 0.75],
        'minecraft:pumpkin_pie': [16, 0.37],
    },
    // Food, or the slice a bite of a pie eats: effect, ticks, amplifier
    effects: {
        'farmersdelight:hamburger': ['minecraft:speed', 3600, 0],
        'farmersdelight:chicken_sandwich': ['minecraft:speed', 3600, 0],
        'farmersdelight:bacon_sandwich': ['minecraft:speed', 3600, 0],
        'farmersdelight:mutton_wrap': ['minecraft:speed', 3600, 0],
        'farmersdelight:smoked_ham': ['minecraft:speed', 3600, 0],
        'minecraft:pumpkin_pie': ['minecraft:speed', 1200, 0],
        'farmersdelight:salmon_roll': ['minecraft:haste', 3600, 0],
        'farmersdelight:cod_roll': ['minecraft:haste', 3600, 0],
        'farmersdelight:kelp_roll_slice': ['minecraft:haste', 3600, 0],
        'farmersdelight:kelp_roll': ['minecraft:haste', 6000, 1],
        'farmersdelight:apple_pie_slice': ['minecraft:speed', 1200, 0],
        'farmersdelight:chocolate_pie_slice': ['minecraft:speed', 1200, 0],
        'farmersdelight:sweet_berry_cheesecake_slice': ['minecraft:speed', 1200, 0],
        'farmersdelight:pumpkin_pie_slice': ['minecraft:speed', 1200, 0],
    },
    // The tag of a dish that was crafted, and how many times shorter its effect is
    crafted: 'abza_crafted',
    shorter: 3,
    // Eaten on a full bar too
    whenFull: [
        'minecraft:honey_bottle',
        'farmersdelight:chicken_sandwich',
        'farmersdelight:bacon_sandwich',
        'farmersdelight:hamburger',
        'farmersdelight:mutton_wrap',
        'farmersdelight:smoked_ham',
        'farmersdelight:bacon_and_eggs',
        'farmersdelight:steak_and_potatoes',
        'farmersdelight:honey_glazed_ham',
        'minecraft:mushroom_stew',
        'minecraft:beetroot_soup',
        'farmersdelight:bone_broth',
        'farmersdelight:cooked_rice',
        'minecraft:rabbit_stew',
        'minecraft:pumpkin_pie',
        'farmersdelight:beef_stew',
        'farmersdelight:chicken_soup',
        'farmersdelight:vegetable_soup',
        'farmersdelight:onion_soup',
        'farmersdelight:fish_stew',
        'farmersdelight:fried_rice',
        'farmersdelight:mushroom_rice',
        'farmersdelight:ratatouille',
        'farmersdelight:pasta_with_meatballs',
        'farmersdelight:pasta_with_mutton_chop',
        'farmersdelight:pumpkin_soup',
        'farmersdelight:baked_cod_stew',
        'farmersdelight:noodle_soup',
        'farmersdelight:roasted_mutton_chops',
        'farmersdelight:vegetable_noodles',
        'farmersdelight:squid_ink_pasta',
        'farmersdelight:grilled_salmon',
        'farmersdelight:roast_chicken',
        'farmersdelight:stuffed_pumpkin',
        'farmersdelight:shepherds_pie',
        'minecraft:apple',
        'minecraft:melon_slice',
        'minecraft:sweet_berries',
        'minecraft:glow_berries',
        'farmersdelight:sweet_berry_cookie',
        'farmersdelight:melon_popsicle',
        'farmersdelight:fruit_salad',
        'farmersdelight:mixed_salad',
        'farmersdelight:apple_cider',
        'farmersdelight:salmon_roll',
        'farmersdelight:cod_roll',
        'farmersdelight:kelp_roll_slice',
        'farmersdelight:kelp_roll',
        'farmersdelight:glow_berry_custard',
        'farmersdelight:gleaming_salad',
    ],
    // What a bite of a pie eats
    slices: [
        'farmersdelight:apple_pie_slice',
        'farmersdelight:chocolate_pie_slice',
        'farmersdelight:sweet_berry_cheesecake_slice',
        'farmersdelight:pumpkin_pie_slice',
    ],
    // Blocks eaten in bites: whether a full bar takes one
    bites: {
        'minecraft:cake': false,
        'farmersdelight:apple_pie': true,
        'farmersdelight:chocolate_pie': true,
        'farmersdelight:sweet_berry_cheesecake': true,
        'farmersdelight:pumpkin_pie': true,
    }
}

ItemEvents.modification(event => {
    Object.keys(global.ABZA_FOOD.feeds).forEach(id => event.modify(id, item => {
        var fed = global.ABZA_FOOD.feeds[id]
        item.setFoodProperties(food => { food.hunger(fed[0]).saturation(fed[1]) })
    }))
    global.ABZA_FOOD.whenFull.forEach(id => event.modify(id, item => {
        item.setFoodProperties(food => { food.alwaysEdible() })
    }))
    // Farmer's Delight's own half minute of Speed, off the pies' slices
    global.ABZA_FOOD.slices.forEach(id => event.modify(id, item => {
        item.setFoodProperties(food => { food.removeEffect('minecraft:speed') })
    }))
})

// The effect, once the food is eaten: an icon and no particles
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingEntityUseItemEvent$Finish', event => {
    var eater = event.getEntity(), food = event.getItem()
    if (!eater.isPlayer() || eater.level.isClientSide()) return
    var gives = global.ABZA_FOOD.effects[String(food.getId())]
    if (!gives) return
    var crafted = food.nbt && food.nbt.getBoolean(global.ABZA_FOOD.crafted)
    var ticks = crafted ? Math.round(gives[1] / global.ABZA_FOOD.shorter) : gives[1]
    var effect = $AbzaFoodEffects.MOB_EFFECT.get(new $AbzaFoodId(gives[0]))
    eater.addEffect(new $AbzaFoodEffect(effect, ticks, gives[2], false, false, true))
})
