// The hunger bar past 20: each player has a maximum of their own, raised by the amber vial, and only food fills the part
// above 20. The maximum is kept in server_scripts/hunger.js; client_scripts/hunger.js shows it.
const $AbzaClickResult = Java.loadClass('net.minecraft.world.InteractionResult')
const $AbzaClickPart = Java.loadClass('net.minecraftforge.eventbus.api.Event$Result')
const $AbzaPlacing = Java.loadClass('net.minecraft.world.item.context.BlockPlaceContext')
const $AbzaPlacedItem = Java.loadClass('net.minecraft.world.item.BlockItem')

// start: every player's maximum at first, and where the game itself stops; vial: what one adds; seen: the maximum this
// game was told; bite: ticks from one bite of a pie to the next on a full bar, as long as any food takes to eat
global.ABZA_HUNGER = { start: 20, vial: 2, seen: 20, bite: 32 }

function abzaMaxHunger(player) {
    if (player.level.isClientSide()) return global.ABZA_HUNGER.seen
    return global.abzaHungerMax ? global.abzaHungerMax(player) : global.ABZA_HUNGER.start
}

// The amber vial, held to use like a vaccine
StartupEvents.registry('item', event => {
    event.create('abza:amber_vial').displayName('Amber Vial').texture('abza:item/amber_vial')
        .useAnimation('bow')
        .useDuration(stack => 32)
        .use((level, player, hand) => true)
        .finishUsing((stack, level, entity) => {
            if (!level.isClientSide() && entity.isPlayer() && global.abzaUseAmberVial) {
                global.abzaUseAmberVial(entity)
                if (!entity.isCreative()) stack.shrink(1)
            }
            return stack
        })
})

// Food in hand at 20 or more: eaten under the player's maximum, refused at it; a food that can always be eaten is left
// to the game
ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerInteractEvent$RightClickItem', event => {
    var player = event.getEntity(), stack = event.getItemStack()
    if (!stack.isEdible() || player.isCreative()) return
    var hunger = player.getFoodData().getFoodLevel()
    if (hunger < global.ABZA_HUNGER.start) return
    var food = stack.getFoodProperties(player)
    if (!food || food.canAlwaysEat()) return
    var room = hunger < abzaMaxHunger(player)
    if (room) player.startUsingItem(event.getHand())
    event.setCancellationResult(room ? $AbzaClickResult.CONSUME : $AbzaClickResult.FAIL)
    event.setCanceled(true)
})

// A bite of a cake or pie where it stands: the bar is emptied for the block's own code, then set to what it was and the
// bite's food
function abzaBite(event, player, state, before, max) {
    var food = player.getFoodData(), saturation = food.getSaturationLevel()
    var now = before, full = saturation, result = null
    food.setFoodLevel(1)
    food.setSaturation(0)
    try {
        result = state.use(event.getLevel(), player, event.getHand(), event.getHitVec())
        now = Math.min(max, before + food.getFoodLevel() - 1)
        full = Math.min(now, saturation + food.getSaturationLevel())
    } finally {
        food.setFoodLevel(now)
        food.setSaturation(full)
        if (!event.getLevel().isClientSide() && global.abzaHungerNoted) global.abzaHungerNoted(player)
    }
    if (!result.consumesAction()) return
    event.setCancellationResult(result)
    event.setCanceled(true)
}

// A click on a cake or pie: under the maximum a bite past 20; at it a cake is refused, with Nourishment too, and a pie
// gives one bite at a time
function abzaClickFood(event, player, state, before, whenFull) {
    var max = abzaMaxHunger(player)
    if (before < max) {
        if (max > global.ABZA_HUNGER.start) abzaBite(event, player, state, before, max)
        return
    }
    if (!whenFull) {
        if (player.canEat(false)) event.setUseBlock($AbzaClickPart.DENY)
        return
    }
    var pie = state.getBlock().asItem(), waits = player.getCooldowns()
    if (waits.isOnCooldown(pie)) {
        event.setCancellationResult($AbzaClickResult.FAIL)
        event.setCanceled(true)
        return
    }
    abzaBite(event, player, state, before, max)
    waits.addCooldown(pie, global.ABZA_HUNGER.bite)
}

ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerInteractEvent$RightClickBlock', event => {
    var player = event.getEntity()
    var before = player.getFoodData().getFoodLevel()
    if (before < global.ABZA_HUNGER.start - 2 || player.isCreative() || player.isSpectator()) return
    var state = event.getLevel().getBlockState(event.getPos())
    var whenFull = global.ABZA_FOOD.bites[String(state.getBlock().getId())]
    if (whenFull != undefined) {
        if (player.isSecondaryUseActive() && !(player.getMainHandItem().isEmpty() && player.getOffhandItem().isEmpty())) return
        abzaClickFood(event, player, state, before, whenFull)
        return
    }
    // A crop eaten while looking at a block it can't be planted on
    var stack = event.getItemStack(), item = stack.getItem()
    if (before < global.ABZA_HUNGER.start || !stack.isEdible() || !(item instanceof $AbzaPlacedItem)) return
    var spot = new $AbzaPlacing(player, event.getHand(), stack, event.getHitVec())
    if (spot.canPlace() && item.getBlock().defaultBlockState().canSurvive(event.getLevel(), spot.getClickedPos())) return
    event.setUseItem($AbzaClickPart.DENY)
})

// Food eaten (the game stops at 20)
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingEntityUseItemEvent$Finish', event => {
    var player = event.getEntity()
    if (!player.isPlayer() || player.level.isClientSide() || !global.abzaAte) return
    var food = event.getItem().getFoodProperties(player)
    if (food) global.abzaAte(player, food.getNutrition(), food.getSaturationModifier())
})
