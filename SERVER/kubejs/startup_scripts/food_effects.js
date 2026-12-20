// What food gives beside hunger: the dishes with Speed or Haste, and the foods that can be eaten on a full bar
const $AbzaFoodEffects = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
const $AbzaFoodEffect = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const $AbzaFoodId = Java.loadClass('net.minecraft.resources.ResourceLocation')

global.ABZA_FOOD = {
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
    // Eaten on a full bar too
    whenFull: [
        'farmersdelight:hamburger',
        'farmersdelight:chicken_sandwich',
        'farmersdelight:bacon_sandwich',
        'farmersdelight:mutton_wrap',
        'farmersdelight:smoked_ham',
        'minecraft:pumpkin_pie',
        'farmersdelight:salmon_roll',
        'farmersdelight:cod_roll',
        'farmersdelight:kelp_roll_slice',
        'farmersdelight:kelp_roll',
        'minecraft:mushroom_stew',
        'minecraft:beetroot_soup',
        'farmersdelight:bone_broth',
        'farmersdelight:cooked_rice',
        'minecraft:rabbit_stew',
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
    var eater = event.getEntity()
    if (!eater.isPlayer() || eater.level.isClientSide()) return
    var gives = global.ABZA_FOOD.effects[String(event.getItem().getId())]
    if (!gives) return
    var effect = $AbzaFoodEffects.MOB_EFFECT.get(new $AbzaFoodId(gives[0]))
    eater.addEffect(new $AbzaFoodEffect(effect, gives[1], gives[2], false, false, true))
})
