// Cold Sweat's panel of eaten food: the time left counts down on the player's screen
const $AbzaTemperature = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature')
const $AbzaTrait = Java.loadClass('com.momosoftworks.coldsweat.api.util.Temperature$Trait')

ClientEvents.tick(event => {
    var player = Client.player
    if (!player || Client.isPaused()) return
    $AbzaTemperature.getModifiers(player, $AbzaTrait.BASE).forEach(food => {
        if (food.getTicksExisted() < food.getExpireTime()) food.setTicksExisted(food.getTicksExisted() + 1)
    })
})
