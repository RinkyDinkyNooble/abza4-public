// A bullet breaks the shapes cut from glass (Lathe's slabs, stairs, corners and the rest), as it breaks glass blocks
// and panes
ForgeEvents.onEvent('com.tacz.guns.api.event.server.AmmoHitBlockEvent', event => {
    let level = event.getLevel()
    if (level.isClientSide()) return
    let id = String(event.getState().getBlock().id)
    if (!id.startsWith('lathe:') || !id.includes('glass')) return
    level.destroyBlock(event.getHitResult().getBlockPos(), false, event.getAmmo().getOwner())
})
