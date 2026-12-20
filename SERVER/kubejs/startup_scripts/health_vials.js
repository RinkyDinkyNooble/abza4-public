// Health vials: an injector a tier (health_vials_table.js), held to use like a vaccine. What one does is in
// server_scripts/health_vials.js.
StartupEvents.registry('item', event => {
    Object.keys(global.ABZA_HEALTH_VIALS).forEach(tier => {
        var row = global.ABZA_HEALTH_VIALS[tier]
        event.create(row.item).displayName(row.name).texture('abza:item/' + row.item.split(':')[1])
            .useAnimation('bow')
            .useDuration(stack => 32)
            .use((level, player, hand) => true)
            .finishUsing((stack, level, entity) => {
                if (!level.isClientSide() && entity.isPlayer() && global.abzaUseVial) {
                    global.abzaUseVial(entity, tier)
                    if (!entity.isCreative()) stack.shrink(1)
                }
                return stack
            })
    })
})
