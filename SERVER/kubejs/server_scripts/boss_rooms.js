// Boss rooms: a building's boss is woken by a player on its floor, calls its escort as its health falls, answers a
// target it can't reach, and on its death opens the room's exit and fills the way out, with a horde outside.
//
//   /bossMark wake <radius> <height>   the boss's cell; a player within radius of it across and 0 to height above
//                                      its floor wakes it (the region's final boss, carrying the room's keycard)
//   /bossMark escort                   a cell where its escort spawns, in waves at 75%, 50% and 25% health; a cell 3
//                                      or more above the boss's takes ranged mobs (ABZA_BOSS_RANGED)
//   /bossMark escape                   a cell on the way out where mobs spawn when the boss dies
//   /bossMark arrive                   the building's entrance; a player's first time within ABZA_BOSS_ARRIVE blocks
//                                      of it starts the region's arrival horde for them
// A mark belongs to the nearest wake cell within ABZA_BOSS_ROOM_REACH blocks across. Keycard readers and keypads
// placed "disabled" in a room (building_commands.js) are its exits, enabled when the boss dies.
const $AbzaBossUuid = Java.loadClass('java.util.UUID')
const $AbzaBossEffects = Java.loadClass('net.minecraft.world.effect.MobEffects')
const $AbzaBossEffect = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const $AbzaBossClip = Java.loadClass('net.minecraft.world.level.ClipContext')
const $AbzaBossClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block')
const $AbzaBossClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid')
const $AbzaBossHit = Java.loadClass('net.minecraft.world.phys.HitResult$Type')
const $AbzaBossParticles = Java.loadClass('net.minecraft.core.particles.ParticleTypes')
const $AbzaBossSounds = Java.loadClass('net.minecraft.sounds.SoundEvents')
const $AbzaBossSoundSource = Java.loadClass('net.minecraft.sounds.SoundSource')
const $AbzaBossTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaBossHordes = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')

const ABZA_BOSS_ROLES = ['wake', 'escort', 'escape', 'arrive', 'exit']
const ABZA_BOSS_ROOM_REACH = 30
const ABZA_BOSS_ARRIVE = 24
const ABZA_BOSS_WAVES = [0.75, 0.5, 0.25]
// Never in a boss room's waves: mobs that break blocks, or heal or hurt its boss (tools/mobs/reach.csv)
const ABZA_BOSS_NEVER = ['infectious:giant_zombie', 'undead_revamp2:clogger',
    'undead_revamp2:thesmoker', 'infectious:mutant_zombie', 'infectious:mecha_zombie',
    'infectious:zombie_soldier', 'infectious:psycho_zombie', 'infectious:robotic_zombie', 'infectious:zombie_bomber',
    'infectious:zombie_farmer', 'infectious:zombie_lumberjack', 'infectious:zombie_miner']
// Ranged mobs that hit a player below them, for escort cells above the boss
const ABZA_BOSS_RANGED = ['infectious:radioactive_zombie', 'undead_revamp2:theheavy', 'undead_revamp2:thepregnant',
    'infectious:zombie_spiter', 'infectious:acid_zombie', 'infectious:maggot_zombie']
// The ranged answer: a target this far above it or across is out of reach; after OUT seconds out of reach, a blast
// WIND_UP ticks after its roar, stopped by any block between them; then COOLDOWN seconds
const ABZA_BOSS_REACH = { above: 3, across: 12, out: 3, windUp: 30, cooldown: 6, damage: 8, push: 1.2, range: 40 }

// The rooms and their marks, kept in the world's data
function abzaBossRooms(server) {
    if (global.ABZA_BOSS_DATA && global.ABZA_BOSS_DATA.server == server) return global.ABZA_BOSS_DATA.rooms
    var text = String(server.persistentData.getString('abza_boss_rooms'))
    var rooms = text ? JSON.parse(text) : { wakes: {}, marks: [] }
    global.ABZA_BOSS_DATA = { server: server, rooms: rooms }
    return rooms
}

function abzaBossSave(server) {
    server.persistentData.putString('abza_boss_rooms', JSON.stringify(abzaBossRooms(server)))
}

// Records a mark at a block
function abzaBossRecord(level, pos, role, radius, height) {
    var rooms = abzaBossRooms(level.getServer())
    var cell = { dim: String(level.getDimension()), x: pos.getX(), y: pos.getY(), z: pos.getZ() }
    if (role == 'wake') {
        cell.r = radius
        cell.h = height
        cell.woke = false
        cell.dead = false
        cell.wave = 0
        rooms.wakes[`${cell.dim} ${cell.x} ${cell.y} ${cell.z}`] = cell
    } else {
        cell.role = role
        rooms.marks.push(cell)
    }
    abzaBossSave(level.getServer())
}

// The wake cell a position belongs to: the nearest within reach in its dimension, or null
function abzaBossRoomOf(rooms, cell) {
    var best = null
    var bestDistance = 0
    Object.keys(rooms.wakes).forEach(key => {
        var wake = rooms.wakes[key]
        if (wake.dim != cell.dim) return
        var dx = Math.abs(wake.x - cell.x)
        var dz = Math.abs(wake.z - cell.z)
        if (dx > ABZA_BOSS_ROOM_REACH || dz > ABZA_BOSS_ROOM_REACH) return
        var distance = dx * dx + dz * dz + (wake.y - cell.y) * (wake.y - cell.y)
        if (best == null || distance < bestDistance) {
            best = key
            bestDistance = distance
        }
    })
    return best
}

// A room's marks of a role, in the order they were placed; each mark's room is kept once found
function abzaBossMarks(rooms, key, role) {
    return rooms.marks.filter(mark => {
        if (mark.role != role) return false
        if (!mark.room || !rooms.wakes[mark.room]) mark.room = abzaBossRoomOf(rooms, mark)
        return mark.room == key
    })
}

// The region's event horde for a player, unless one of theirs is running (Hordes runs one a player); not counted
// as a horde night (startup_scripts/hordes.js)
function abzaBossHorde(level, player, cell, event) {
    var id = `abza:t${abzaCellRegion(level, new BlockPos(cell.x, cell.y, cell.z))}_${event}`
    if (!global.ABZA_HORDES || !global.ABZA_HORDES.tables[id]) return
    var horde = $AbzaBossHordes.getData(level).getEvent(player.getUuid())
    if (horde && horde.isActive()) return
    global.ABZA_EVENT_HORDES[String(player.getStringUuid())] = true
    level.getServer().runCommandSilent(`hordes start ${player.username} 0 ${id}`)
}

// A player's first time near a room's entrance: the arrival horde
function abzaBossArrivals(level, rooms, key, room, players) {
    var cells = abzaBossMarks(rooms, key, 'arrive')
    if (cells.length == 0) return
    if (!room.arrived) room.arrived = []
    for (var i = 0; i < players.size(); i++) {
        var player = players.get(i)
        var uuid = String(player.getStringUuid())
        if (player.isSpectator() || room.arrived.indexOf(uuid) >= 0) continue
        var near = cells.some(cell => Math.abs(player.getX() - cell.x) <= ABZA_BOSS_ARRIVE &&
            Math.abs(player.getZ() - cell.z) <= ABZA_BOSS_ARRIVE && Math.abs(player.getY() - cell.y) <= ABZA_BOSS_ARRIVE)
        if (!near) continue
        room.arrived.push(uuid)
        abzaBossSave(level.getServer())
        abzaBossHorde(level, player, cells[0], 'arrive')
    }
}

// /bossMark: the command block replaced by nothing, its cell recorded
function abzaBossMark(source, role, radius, height) {
    if (ABZA_BOSS_ROLES.indexOf(role) < 0 || role == 'exit') return abzaCommandFail(source, `no boss mark ${role}`)
    if (role == 'wake' && !(radius >= 1 && radius <= 48 && height >= 1 && height <= 48)) {
        return abzaCommandFail(source, 'a wake mark needs a radius and a height of 1 to 48')
    }
    var pos = BlockPos.containing(source.position)
    source.level.removeBlock(pos, false)
    abzaBossRecord(source.level, pos, role, radius, height)
    return 1
}

// One of the region's mobs of a class, ranged ones only where asked and the region has some; or null
function abzaBossPick(region, mobClass, ranged) {
    var pool = Object.keys(global.ABZA_MOBS).filter(id => global.ABZA_MOBS[id][0] == region &&
        global.ABZA_MOBS[id][1] == mobClass && ABZA_BOSS_NEVER.indexOf(id) < 0)
    if (ranged) {
        var shooters = pool.filter(id => ABZA_BOSS_RANGED.indexOf(id) >= 0)
        if (shooters.length > 0) pool = shooters
    }
    if (pool.length == 0) return null
    return pool[Math.floor(Math.random() * pool.length)]
}

// Spawns one of the region's mobs of a class at a recorded cell; the mob, or null
function abzaBossSpawn(level, cell, mobClass, ranged) {
    var pos = new BlockPos(cell.x, cell.y, cell.z)
    if (!level.isLoaded(pos)) return null
    var id = abzaBossPick(abzaCellRegion(level, pos), mobClass, ranged)
    if (!id) {
        console.error(`boss_rooms.js: no ${mobClass} mob for the region at ${cell.dim} ${cell.x} ${cell.y} ${cell.z}`)
        return null
    }
    return abzaSpawnOne(level, pos, id, null)
}

// Wakes a room's boss: the region's final boss at its cell, carrying the boss lock's keycard for that chunk
function abzaBossWake(level, room, key) {
    var boss = abzaBossSpawn(level, room, 'final', false)
    if (!boss) return
    var pos = new BlockPos(room.x, room.y, room.z)
    var data = boss.getPersistentData()
    data.putString('abza_boss_room', key)
    data.put('abza_drop', abzaLockItem(level, 'boss', pos).save(new $AbzaBossTag()))
    room.woke = true
    room.uuid = String(boss.getStringUuid())
    abzaBossSave(level.getServer())
}

// Whether a player stands in a room's waking box
function abzaBossInBox(room, player) {
    if (player.isSpectator()) return false
    var dy = player.getY() - room.y
    return Math.abs(player.getX() - room.x - 0.5) <= room.r && Math.abs(player.getZ() - room.z - 0.5) <= room.r &&
        dy >= -1 && dy <= room.h
}

// The escort's waves. On the floor: commons, commons, then mini-bosses. Above it: ranged mini-bosses at the first
// half of its cells, then at the other half, then ranged commons at all
function abzaBossEscort(level, rooms, key, room, wave) {
    var cells = abzaBossMarks(rooms, key, 'escort')
    var above = cells.filter(cell => cell.y - room.y >= 3)
    var floor = cells.filter(cell => cell.y - room.y < 3)
    floor.forEach(cell => abzaBossSpawn(level, cell, wave == 3 ? 'mini' : 'common', false))
    var half = Math.ceil(above.length / 2)
    above.forEach((cell, i) => {
        if (wave == 3) abzaBossSpawn(level, cell, 'common', true)
        else if ((wave == 1) == (i < half)) abzaBossSpawn(level, cell, 'mini', true)
    })
}

// Busy: frozen by its own attack, its rise or a wind-up
function abzaBossBusy(boss) {
    var slow = boss.getEffect($AbzaBossEffects.MOVEMENT_SLOWDOWN)
    return slow != null && slow.getAmplifier() >= 95
}

// A target out of its reach for long enough: a roar, then a blast WIND_UP ticks later
function abzaBossReach(server, boss) {
    var uuid = String(boss.getStringUuid())
    var state = global.ABZA_BOSS_STATE[uuid]
    if (!state) state = global.ABZA_BOSS_STATE[uuid] = { out: 0, cool: 0 }
    if (state.cool > 0) state.cool--
    var target = boss.getTarget()
    if (!target || !target.isPlayer() || abzaBossBusy(boss)) {
        state.out = 0
        return
    }
    var dx = target.getX() - boss.getX()
    var dz = target.getZ() - boss.getZ()
    var out = target.getY() - boss.getY() >= ABZA_BOSS_REACH.above ||
        Math.sqrt(dx * dx + dz * dz) >= ABZA_BOSS_REACH.across
    state.out = out ? state.out + 1 : 0
    if (state.out < ABZA_BOSS_REACH.out || state.cool > 0) return
    state.out = 0
    state.cool = ABZA_BOSS_REACH.cooldown
    var wind = ABZA_BOSS_REACH.windUp
    boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.MOVEMENT_SLOWDOWN, wind, 100, false, false))
    boss.addEffect(new $AbzaBossEffect($AbzaBossEffects.WEAKNESS, wind, 100, false, false))
    if (boss.setAnimation) boss.setAnimation('animation.ancient_zombie_boss.attack4')
    boss.level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.WARDEN_SONIC_CHARGE,
        $AbzaBossSoundSource.HOSTILE, 3.0, 0.8)
    global.ABZA_BOSS_SHOTS.push({ boss: boss, target: target, at: server.getTickCount() + wind })
}

// The blast: along the line from its eyes to the target's, stopped by the first block in the way
function abzaBossBlast(shot) {
    var boss = shot.boss
    var target = shot.target
    if (!boss.isAlive() || !target.isAlive() || target.level != boss.level) return
    if (boss.distanceToEntity(target) > ABZA_BOSS_REACH.range) return
    var level = boss.level
    var from = boss.getEyePosition()
    var to = target.getEyePosition()
    var hit = level.clip(new $AbzaBossClip(from, to, $AbzaBossClipBlock.COLLIDER, $AbzaBossClipFluid.NONE, boss))
    var blocked = hit.getType() != $AbzaBossHit.MISS
    var end = blocked ? hit.getLocation() : to
    var length = end.subtract(from).length()
    for (var step = 1; step < length; step += 1.5) {
        var point = from.add(end.subtract(from).scale(step / length))
        level.sendParticles($AbzaBossParticles.SONIC_BOOM, point.x(), point.y(), point.z(), 1, 0, 0, 0, 0)
    }
    level.playSound(null, boss.getX(), boss.getY(), boss.getZ(), $AbzaBossSounds.WARDEN_SONIC_BOOM,
        $AbzaBossSoundSource.HOSTILE, 3.0, 0.8)
    if (blocked) return
    target.attack(boss.damageSources().sonicBoom(boss), ABZA_BOSS_REACH.damage)
    var dx = target.getX() - boss.getX()
    var dz = target.getZ() - boss.getZ()
    var across = Math.max(0.01, Math.sqrt(dx * dx + dz * dz))
    target.setMotionX(target.getMotionX() + dx / across * ABZA_BOSS_REACH.push)
    target.setMotionY(target.getMotionY() + 0.35)
    target.setMotionZ(target.getMotionZ() + dz / across * ABZA_BOSS_REACH.push)
    target.hurtMarked = true
}

// The boss's death: the room's exits enabled, the way out filled, and the players in the room told
function abzaBossDied(level, key) {
    var server = level.getServer()
    var rooms = abzaBossRooms(server)
    var room = rooms.wakes[key]
    if (!room || room.dead) return
    room.dead = true
    abzaBossSave(server)
    var enable = new $AbzaBossTag()
    enable.putBoolean('disabled', false)
    abzaBossMarks(rooms, key, 'exit').forEach(cell => {
        var pos = new BlockPos(cell.x, cell.y, cell.z)
        var blockEntity = level.isLoaded(pos) ? level.getBlockEntity(pos) : null
        if (blockEntity) abzaMergeBlockData(blockEntity, enable)
        else console.error(`boss_rooms.js: no exit to enable at ${cell.dim} ${cell.x} ${cell.y} ${cell.z}`)
    })
    abzaBossMarks(rooms, key, 'escape').forEach((cell, i) => abzaBossSpawn(level, cell, i % 3 == 2 ? 'mini' : 'common', false))
    level.getPlayers().forEach(player => {
        if (Math.abs(player.getX() - room.x) > ABZA_BOSS_ROOM_REACH || Math.abs(player.getZ() - room.z) > ABZA_BOSS_ROOM_REACH) return
        server.runCommandSilent(`title ${player.username} title {"text":"Containment failed","color":"dark_red"}`)
        abzaBossHorde(level, player, room, 'escape')
    })
}

global.ABZA_BOSS_STATE = {}
global.ABZA_BOSS_SHOTS = []
if (!global.ABZA_EVENT_HORDES) global.ABZA_EVENT_HORDES = {}

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var role = ctx => String(Arguments.WORD.getResult(ctx, 'role'))
    var number = (ctx, name) => Arguments.INTEGER.getResult(ctx, name)
    event.register(Commands.literal('bossMark').requires(source => source.hasPermission(2))
        .then(Commands.argument('role', Arguments.WORD.create(event))
            .executes(ctx => abzaBossMark(ctx.source, role(ctx), null, null))
            .then(Commands.argument('radius', Arguments.INTEGER.create(event))
                .then(Commands.argument('height', Arguments.INTEGER.create(event))
                    .executes(ctx => abzaBossMark(ctx.source, role(ctx), number(ctx, 'radius'), number(ctx, 'height')))))))
})

// Every second: rooms woken by a player in their box; woken bosses' escort waves and ranged answer
ServerEvents.tick(event => {
    var server = event.server
    if (server.getTickCount() % 20 != 0) return
    var rooms = abzaBossRooms(server)
    var keys = Object.keys(rooms.wakes)
    if (keys.length == 0) return
    server.getAllLevels().forEach(level => {
        var players = level.getPlayers()
        if (players.isEmpty()) return
        var dim = String(level.getDimension())
        keys.forEach(key => {
            var room = rooms.wakes[key]
            if (room.dim != dim || room.dead) return
            abzaBossArrivals(level, rooms, key, room, players)
            if (!room.woke) {
                for (var i = 0; i < players.size(); i++) {
                    if (!abzaBossInBox(room, players.get(i))) continue
                    abzaBossWake(level, room, key)
                    break
                }
                return
            }
            var boss = level.getEntity($AbzaBossUuid.fromString(room.uuid))
            if (!boss || !boss.isAlive()) return
            var share = boss.getHealth() / boss.getMaxHealth()
            var due = ABZA_BOSS_WAVES.filter(wave => share <= wave).length
            while (room.wave < due) {
                room.wave++
                abzaBossEscort(level, rooms, key, room, room.wave)
                abzaBossSave(server)
            }
            abzaBossReach(server, boss)
        })
    })
})

// Blasts whose wind-up is over
ServerEvents.tick(event => {
    if (global.ABZA_BOSS_SHOTS.length == 0) return
    var now = event.server.getTickCount()
    var due = global.ABZA_BOSS_SHOTS.filter(shot => shot.at <= now)
    if (due.length == 0) return
    global.ABZA_BOSS_SHOTS = global.ABZA_BOSS_SHOTS.filter(shot => shot.at > now)
    due.forEach(shot => abzaBossBlast(shot))
})

// A room's boss dies
EntityEvents.death(event => {
    var data = event.entity.getPersistentData()
    if (!data.contains('abza_boss_room')) return
    delete global.ABZA_BOSS_STATE[String(event.entity.getStringUuid())]
    abzaBossDied(event.entity.level, String(data.getString('abza_boss_room')))
})
