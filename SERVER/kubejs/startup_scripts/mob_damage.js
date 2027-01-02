// Mob damage to players, final bosses against plain bullets, creatures against weapon classes, blasts on the creatures
// that ignore them, armour that grows with wounds, bosses' last hits, credit for final boss kills, and natural spawns of
// mini-bosses, bosses and final bosses.
// The numbers are in server_scripts/mob_stats_table.js.
const $AbzaEntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
const $AbzaPlayer = Java.loadClass('net.minecraft.world.entity.player.Player')

const ABZA_PLAIN_BULLETS = ['tacz:bullet', 'tacz:bullet_void']
const ABZA_FINAL_BULLET_SHARE = 0.1

function abzaMobRow(entity) {
    var mobs = global.ABZA_MOBS
    if (!mobs || !entity) return null
    return mobs[String($AbzaEntityType.getKey(entity.getType()))] || null
}

function abzaDamageType(source) {
    var key = source.typeHolder().unwrapKey()
    return key.isPresent() ? String(key.get().location()) : ''
}

// The players who earn credit for a hit: the attacker, or everyone aboard the vehicle it fires from
function abzaCreditedPlayers(attacker) {
    var out = []
    if (!attacker) return out
    var vehicle = attacker instanceof $AbzaPlayer ? attacker.getVehicle() : attacker
    if (attacker instanceof $AbzaPlayer && !vehicle) return [attacker]
    if (!vehicle) return out
    vehicle.getPassengers().forEach(p => {
        if (p instanceof $AbzaPlayer) out.push(p)
    })
    if (attacker instanceof $AbzaPlayer && out.indexOf(attacker) < 0) out.push(attacker)
    return out
}

// Damage types a mod deals its mobs' hits with, from inside its own attack handler and with no attacker: the mob
// attacking at that moment is taken as the attacker
const ABZA_UNATTRIBUTED_HITS = { 'phayriosisreborn:wasconverted': 'phayriosisreborn' }
const ABZA_ATTACKING = { target: null, attacker: null }
const $AbzaForgeBus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS
const $AbzaEventPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority')
const $AbzaLivingAttackEvent = Java.loadClass('net.minecraftforge.event.entity.living.LivingAttackEvent')
const $AbzaLivingHurtEvent = Java.loadClass('net.minecraftforge.event.entity.living.LivingHurtEvent')

// A mob's attack on a player: noted before the mods' own handlers run, cleared after them
try {
    $AbzaForgeBus.addListener($AbzaEventPriority.HIGH, false, $AbzaLivingAttackEvent, event => {
        var attacker = event.getSource().getActual()
        if (!attacker || attacker instanceof $AbzaPlayer || !(event.getEntity() instanceof $AbzaPlayer)) return
        ABZA_ATTACKING.target = event.getEntity()
        ABZA_ATTACKING.attacker = attacker
    })
    $AbzaForgeBus.addListener($AbzaEventPriority.LOWEST, false, $AbzaLivingAttackEvent, event => {
        if (event.getSource().getActual() != ABZA_ATTACKING.attacker || event.getEntity() != ABZA_ATTACKING.target) return
        ABZA_ATTACKING.target = null
        ABZA_ATTACKING.attacker = null
    })
} catch (error) {
    console.error('mob_damage.js: the attack listeners could not be registered: ' + error)
}

function abzaUnattributedAttacker(target, source) {
    var mod = ABZA_UNATTRIBUTED_HITS[abzaDamageType(source)]
    var attacker = ABZA_ATTACKING.attacker
    if (!mod || !attacker || ABZA_ATTACKING.target != target) return null
    return String($AbzaEntityType.getKey(attacker.getType())).split(':')[0] == mod ? attacker : null
}

// Damage types mobs deal from their own tick with no attacker (Spore's Verfalldrache, its fallen head and the
// Conductor strike with vanilla's lightning): the closest of those mobs near the player is taken as the attacker
const ABZA_NEARBY_HITS = { 'minecraft:lightning_bolt': ['spore:verfall', 'spore:verfall_head', 'spore:conductor'] }
const ABZA_NEARBY_RANGE = 48
const $AbzaMob = Java.loadClass('net.minecraft.world.entity.Mob')
const $AbzaLiving = Java.loadClass('net.minecraft.world.entity.LivingEntity')

function abzaNearbyAttacker(target, source) {
    var ids = ABZA_NEARBY_HITS[abzaDamageType(source)]
    if (!ids) return null
    var best = null
    var bestDistance = ABZA_NEARBY_RANGE * ABZA_NEARBY_RANGE
    target.getLevel().getEntitiesOfClass($AbzaMob, target.getBoundingBox().inflate(ABZA_NEARBY_RANGE)).forEach(mob => {
        if (ids.indexOf(String($AbzaEntityType.getKey(mob.getType()))) < 0) return
        var dx = mob.getX() - target.getX()
        var dy = mob.getY() - target.getY()
        var dz = mob.getZ() - target.getZ()
        var distance = dx * dx + dy * dy + dz * dz
        if (distance < bestDistance) {
            best = mob
            bestDistance = distance
        }
    })
    return best
}

// Spore's Knight and Inquisitor gain armour as they lose health, half a point for each point they miss, which assumes
// Spore's own health: with ABZA's the rise follows the share of health they miss. [Spore's max health, the most
// armour it reaches (0: no cap)]
const ABZA_WOUND_ARMOUR = {
    'spore:knight': [25, 0],
    'spore:inquisitor': [60, 21]
}
const $AbzaArmourAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')

function abzaWoundArmour(mob, row) {
    var wound = ABZA_WOUND_ARMOUR[String($AbzaEntityType.getKey(mob.getType()))]
    var armour = mob.getAttribute($AbzaArmourAttributes.ARMOR)
    if (!wound || !armour || mob.getMaxHealth() <= 0) return
    var value = row[3] + (1 - mob.getHealth() / mob.getMaxHealth()) * wound[0] / 2
    armour.setBaseValue(wound[1] > 0 ? Math.min(value, wound[1]) : value)
}

// Damage types with a factor of their own, in place of the factor of the mob that deals them: the myiatic creeper's
// blast, and what a mob returns of the hit it takes
const ABZA_TYPE_FACTORS = { 'entomophobia:myiatic_explode': 1, 'minecraft:thorns': 1 }

// Mobs that return the same number for every hit: at their own factor
const ABZA_FIXED_RETURNS = ['spore:slasher']

// The same for explosions, by the mob that makes them ('shot': by what it throws)
const ABZA_BLAST_FACTORS = {
    'spore:volatile': 2.82, 'spore:inf_hazmat': 2.82, 'spore:chemist': 3.58,
    'spore:griefer': 4.9, 'spore:griefer radioactive': 2.47, 'spore:busser': 4.9, 'spore:gargoyle': 4.9,
    'spore:spitter shot': 4.9, 'spore:hindenburg shot': 5.97,
    'spore:hindenburg': 0.935, 'spore:tumoroid_nuke': 0.935
}
const ABZA_GRIEFER_RADIOACTIVE = 2

// A final boss's blast from its room (server_scripts/boss_rooms.js) does its own number too; other creatures' sonic booms are at
// their own factor
function abzaOwnFactor(source, direct, attacker) {
    var type = abzaDamageType(source)
    if (type == 'minecraft:sonic_boom' && attacker.getPersistentData().contains('abza_boss_room')) return 1
    var own = ABZA_TYPE_FACTORS[type]
    var id = String($AbzaEntityType.getKey(attacker.getType()))
    if (type == 'minecraft:thorns' && ABZA_FIXED_RETURNS.indexOf(id) >= 0) return undefined
    if (own !== undefined || !source.is($AbzaDamageTypeTags.IS_EXPLOSION)) return own
    if (direct != attacker) id += ' shot'
    else if (id == 'spore:griefer' && attacker.getTypeVariant() == ABZA_GRIEFER_RADIOACTIVE) id += ' radioactive'
    return ABZA_BLAST_FACTORS[id]
}

// Before armour, after Superb Warfare passes part of a seated player's hit to the vehicle: mobs hit players at their
// region's numbers; Superb Warfare's own damage (its vehicles, wrecks and shells) isn't a mob's hit
function abzaPlayerHurt(event) {
    var target = event.getEntity()
    if (!(target instanceof $AbzaPlayer)) return
    var source = event.getSource()
    var direct = source.getImmediate()
    if (direct && String($AbzaEntityType.getKey(direct.getType())).indexOf('superbwarfare:') == 0) return
    var attacker = source.getActual() || abzaUnattributedAttacker(target, source) || abzaNearbyAttacker(target, source)
    if (attacker && !(attacker instanceof $AbzaPlayer)) {
        var row = abzaMobRow(attacker)
        var own = abzaOwnFactor(source, direct, attacker)
        if (own !== undefined) event.setAmount(event.getAmount() * own)
        else if (row) event.setAmount(event.getAmount() * row[4])
    }
}

try {
    $AbzaForgeBus.addListener($AbzaEventPriority.LOW, false, $AbzaLivingHurtEvent, event => abzaPlayerHurt(event))
} catch (error) {
    console.error('mob_damage.js: the player hurt listener could not be registered: ' + error)
}

// A hit's weapon class: a TaCZ gun's own type (its launchers are explosives), any explosion, Superb Warfare's vehicle
// guns and shells, a player's melee hit; null for anything else
const $AbzaDamageTypeTags = Java.loadClass('net.minecraft.tags.DamageTypeTags')
var $AbzaTimelessAPI = null
try {
    $AbzaTimelessAPI = Java.loadClass('com.tacz.guns.api.TimelessAPI')
} catch (error) {
    console.error('mob_damage.js: the gun index of TaCZ could not be loaded: ' + error)
}
const ABZA_GUN_TYPES = { pistol: 'pistol', smg: 'smg', rifle: 'rifle', shotgun: 'shotgun', sniper: 'sniper', mg: 'mg', rpg: 'explosive' }
const ABZA_DAMAGE_CLASSES = {
    'superbwarfare:gunfire': 'mg', 'superbwarfare:gunfire_headshot': 'mg', 'superbwarfare:gunfire_absolute': 'mg',
    'superbwarfare:gunfire_headshot_absolute': 'mg', 'superbwarfare:projectile_hit': 'explosive',
    'superbwarfare:projectile_hit_headshot': 'explosive', 'superbwarfare:grapeshot_hit': 'explosive',
    'superbwarfare:mine': 'explosive', 'superbwarfare:vehicle_explosion': 'explosive',
    'superbwarfare:drone_hit': 'explosive', 'minecraft:player_attack': 'melee'
}
const ABZA_GUN_CLASS = {}

// A gun id's weapon class (hit_markers.js reads it too)
function abzaGunIdClass(id) {
    if (!id || !$AbzaTimelessAPI) return null
    var key = String(id)
    if (!(key in ABZA_GUN_CLASS)) {
        var index = $AbzaTimelessAPI.getCommonGunIndex(id)
        ABZA_GUN_CLASS[key] = index.isPresent() ? ABZA_GUN_TYPES[String(index.get().getType())] || null : null
    }
    return ABZA_GUN_CLASS[key]
}

function abzaGunClass(bullet) {
    return bullet && bullet.getGunId ? abzaGunIdClass(bullet.getGunId()) : null
}

function abzaWeaponClass(source) {
    var type = abzaDamageType(source)
    if (type.indexOf('tacz:bullet') == 0) return abzaGunClass(source.getImmediate())
    if (source.is($AbzaDamageTypeTags.IS_EXPLOSION)) return 'explosive'
    return ABZA_DAMAGE_CLASSES[type] || null
}

// Before armour: plain bullets do a tenth to final bosses; a creature takes more or less from a weapon class by its
// kind, a boss or final boss about half from melee (ABZA_AFFINITY); Spore's wounded Knight and Inquisitor
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingHurtEvent', event => {
    var target = event.getEntity()
    var source = event.getSource()
    if (target instanceof $AbzaPlayer) return
    var own = abzaMobRow(target)
    if (own) abzaWoundArmour(target, own)
    if (own && own[1] == 'final' && ABZA_PLAIN_BULLETS.indexOf(abzaDamageType(source)) >= 0) {
        event.setAmount(event.getAmount() * ABZA_FINAL_BULLET_SHARE)
    }
    var affinity = own ? (global.ABZA_AFFINITY || {})[String($AbzaEntityType.getKey(target.getType()))] : null
    if (!affinity) return
    var weapon = abzaWeaponClass(source)
    if (weapon && affinity[weapon]) event.setAmount(event.getAmount() * affinity[weapon])
})

// Blasts on the creatures that ignore them: any listed creature that takes no explosion, and these two. Each blast hurts
// them as a projectile hit of Superb Warfare's, once, by the rule of the mod that made it, less with distance and cover.
// A blast with no maker, or made by a creature of the same mod, leaves them alone.
const ABZA_BLASTPROOF = ['undead_revamp2:clogger', 'undead_revamp2:theheavy']
const ABZA_BLAST = { target: null }
const $AbzaExplosion = Java.loadClass('net.minecraft.world.level.Explosion')
const $AbzaDetonateEvent = Java.loadClass('net.minecraftforge.event.level.ExplosionEvent$Detonate')

// Whether a creature died to a blast: an explosion's own damage, or the projectile hit below (mob_drops.js reads it)
function abzaDiedToBlast(entity, source) {
    return source.is($AbzaDamageTypeTags.IS_EXPLOSION) || ABZA_BLAST.target == entity
}

function abzaModOf(entity) {
    return String($AbzaEntityType.getKey(entity.getType())).split(':')[0]
}

function abzaIgnoresBlasts(entity) {
    if (!(entity instanceof $AbzaMob) || !entity.isAlive() || !abzaMobRow(entity)) return false
    return entity.ignoreExplosion() || ABZA_BLASTPROOF.indexOf(String($AbzaEntityType.getKey(entity.getType()))) >= 0
}

// The explosions of Superb Warfare (shell), TaCZ (gun) and LR Tactical (grenade), and what reading them takes
const ABZA_BLASTS = {}
try {
    ABZA_BLASTS.shell = Java.loadClass('com.atsuishio.superbwarfare.tools.CustomExplosion')
    ABZA_BLASTS.shellConfig = Java.loadClass('com.atsuishio.superbwarfare.config.server.ExplosionConfig')
    ABZA_BLASTS.damage = Java.loadClass('com.atsuishio.superbwarfare.init.ModDamageTypes')
    ABZA_BLASTS.gun = Java.loadClass('com.tacz.guns.util.block.ProjectileExplosion')
    ABZA_BLASTS.gunConfig = Java.loadClass('com.tacz.guns.config.sync.SyncConfig')
    ABZA_BLASTS.gunOperator = Java.loadClass('com.tacz.guns.api.entity.IGunOperator')
    ABZA_BLASTS.grenade = Java.loadClass('me.xjqsh.lrtactical.util.CustomExplosion')
    $AbzaForgeBus.addListener($AbzaEventPriority.LOWEST, false, $AbzaDetonateEvent, event => abzaBlastproofHurt(event))
} catch (error) {
    console.error('mob_damage.js: the blast listener could not be registered: ' + error)
}

// The blast damage of a TaCZ bullet: from the gun in its shooter's hands with its attachments when the blast is that
// gun's, else from the bullet's own gun
function abzaBulletBlast(bullet, shooter, radius) {
    var data = null
    if (shooter instanceof $AbzaLiving) {
        var held = ABZA_BLASTS.gunOperator.fromLivingEntity(shooter).getCacheProperty()
        data = held ? held.getCache('explosion') : null
    }
    if (!data || !data.isExplode() || Math.abs(data.getRadius() - radius) > 0.01) {
        var index = bullet && bullet.getGunId ? $AbzaTimelessAPI.getCommonGunIndex(bullet.getGunId()) : null
        data = index && index.isPresent() ? index.get().getBulletData().getExplosionData() : null
    }
    return data ? data.getDamage() * ABZA_BLASTS.gunConfig.DAMAGE_BASE_MULTIPLIER.get() : 0
}

// A blast's reach, its full damage, the least share of it that passes cover, and whether it falls in a straight line
// with distance (TaCZ's) or on vanilla's curve (Superb Warfare's, LR Tactical's, and any other's from its radius)
function abzaBlastRule(explosion, maker, direct) {
    if (explosion instanceof ABZA_BLASTS.shell) {
        return {
            reach: explosion.getRadius() * 2, power: explosion.getDamage(), line: false,
            cover: ABZA_BLASTS.shellConfig.EXPLOSION_PENETRATION_RATIO.get() * 0.01
        }
    }
    var radius = explosion.superbwarfare$getRadius()
    if (explosion instanceof ABZA_BLASTS.gun) {
        return { reach: radius, power: abzaBulletBlast(direct, maker, radius), line: true, cover: 0 }
    }
    if (explosion instanceof ABZA_BLASTS.grenade) return { reach: radius * 2, power: direct.getDamage(), line: false, cover: 0.01 }
    return { reach: radius * 2, power: radius * 14, line: false, cover: 0 }
}

// What a blast does to a creature: a straight fall is measured from the nearest point of its body, the curve from its feet
function abzaBlastAmount(rule, centre, mob) {
    var x = centre.x(), y = centre.y(), z = centre.z()
    if (rule.line) {
        var body = mob.getBoundingBox()
        x -= Math.max(body.minX, Math.min(x, body.maxX))
        y -= Math.max(body.minY, Math.min(y, body.maxY))
        z -= Math.max(body.minZ, Math.min(z, body.maxZ))
    } else {
        x -= mob.getX()
        y -= mob.getY()
        z -= mob.getZ()
    }
    var distance = Math.sqrt(x * x + y * y + z * z)
    var share = rule.reach > 0 ? 1 - distance / rule.reach : 0
    if (share <= 0) return 0
    share *= Math.max($AbzaExplosion.getSeenPercent(centre, mob), rule.cover)
    return (rule.line ? share : (share * share + share) / 2) * rule.power
}

function abzaBlastproofHurt(event) {
    var level = event.getLevel()
    if (ABZA_BLAST.target || level.isClientSide()) return
    var mobs = []
    event.getAffectedEntities().forEach(entity => {
        if (abzaIgnoresBlasts(entity)) mobs.push(entity)
    })
    if (mobs.length == 0) return
    var explosion = event.getExplosion()
    var source = explosion.getDamageSource()
    var direct = source.getImmediate()
    var attacker = source.getActual()
    var maker = attacker || direct
    if (!maker) return
    var rule = abzaBlastRule(explosion, maker, direct)
    var centre = explosion.getPosition()
    mobs.forEach(mob => {
        if (abzaModOf(maker) == abzaModOf(mob)) return
        var amount = abzaBlastAmount(rule, centre, mob)
        if (amount <= 0 || !mob.isAlive()) return
        ABZA_BLAST.target = mob
        try {
            mob.attack(ABZA_BLASTS.damage.causeProjectileHitDamage(level.registryAccess(), direct, attacker), amount)
        } finally {
            ABZA_BLAST.target = null
        }
        // Superb Warfare's blasts leave no hit immunity behind
        if (explosion instanceof ABZA_BLASTS.shell) mob.invulnerableTime = 1
    })
}

// After armour: the time of a player's last hit on a boss or final boss, and the damage each player deals to a final
// boss, kept on the mob
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingDamageEvent', event => {
    var target = event.getEntity()
    var row = abzaMobRow(target)
    if (!row || (row[1] != 'final' && row[1] != 'boss')) return
    var players = abzaCreditedPlayers(event.getSource().getActual())
    if (players.length == 0) return
    var data = target.getPersistentData()
    data.putLong('abza_hit', target.getLevel().getTime())
    if (row[1] != 'final') return
    var amount = Math.min(event.getAmount(), target.getHealth())
    var credit = data.getCompound('abza_credit')
    players.forEach(p => {
        var id = String(p.getStringUuid())
        credit.putFloat(id, credit.getFloat(id) + amount)
    })
    data.put('abza_credit', credit)
})

// Natural spawns: final bosses never; mini-bosses and bosses only by chance
ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn', event => {
    var row = abzaMobRow(event.getEntity())
    if (!row) return
    var type = String(event.getSpawnType().name())
    if (type != 'NATURAL' && type != 'CHUNK_GENERATION') return
    if (row[1] == 'final') {
        event.setSpawnCancelled(true)
        return
    }
    var chance = (global.ABZA_NATURAL_CHANCE || {})[row[1]]
    if (chance !== undefined && Math.random() >= chance) event.setSpawnCancelled(true)
})
