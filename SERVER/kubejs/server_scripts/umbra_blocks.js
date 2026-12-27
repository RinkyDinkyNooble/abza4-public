// Umbra's slabs and stairs: out of the tags every slab and stair is in, and turned by Lost Cities as before

ServerEvents.tags('block', event => {
    ['shell', 'field', 'lining'].forEach(name => {
        event.remove('minecraft:slabs', `lathe:abza__umbral_${name}_slab`)
        event.remove('minecraft:stairs', `lathe:abza__umbral_${name}_stairs`)
        event.add('lostcities:rotatable', `lathe:abza__umbral_${name}_stairs`)
    })
})
