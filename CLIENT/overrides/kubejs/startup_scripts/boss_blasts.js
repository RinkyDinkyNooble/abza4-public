// The rings of the final bosses' blasts (server_scripts/boss_rooms.js), a particle for each colour: Minecraft's sonic boom drawn
// with ABZA's own white rings, tinted.
const ABZA_BLAST_COLOURS = {
    green: [0.52, 0.78, 0.24],
    red: [0.78, 0.05, 0.08],
    amber: [1.0, 0.7, 0.18],
    orange: [1.0, 0.4, 0.06],
    yellow: [0.82, 0.96, 0.12],
    violet: [0.62, 0.26, 1.0]
}

StartupEvents.registry('particle_type', event => {
    Object.keys(ABZA_BLAST_COLOURS).forEach(name => event.create(`abza:blast_${name}`).overrideLimiter(true))
})

// How each is drawn (client only)
function abzaBlastLooks() {
    ForgeModEvents.onEvent('net.minecraftforge.client.event.RegisterParticleProvidersEvent', event => {
        var $Boom = Java.loadClass('net.minecraft.client.particle.SonicBoomParticle$Provider')
        var $Location = Java.loadClass('net.minecraft.resources.ResourceLocation')
        var types = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').PARTICLE_TYPE
        Object.keys(ABZA_BLAST_COLOURS).forEach(name => {
            var colour = ABZA_BLAST_COLOURS[name]
            event.registerSpriteSet(types.get(new $Location('abza', `blast_${name}`)), sprites => {
                var boom = new $Boom(sprites)
                return (type, level, x, y, z, dx, dy, dz) => {
                    var ring = boom.createParticle(type, level, x, y, z, dx, dy, dz)
                    ring.setColor(colour[0], colour[1], colour[2])
                    return ring
                }
            })
        })
    })
}

if (Platform.isClientEnvironment()) abzaBlastLooks()
