// Commands for buildings' command blocks (operators only). Each acts at its command block, in that block's dimension,
// and replaces it; a failed command logs why.
//
//   /placeBlock <block[state]{nbt}> [share]     the block, as /setblock places it; with a share, only in that share of
//                                               the building's copies, one roll a chunk: blocks of the same share in
//                                               one chunk stand in the same copies
//   /placeKeypad <block[state]{nbt}> <lock> [share]
//                                               a keypad block with the lock's code (a door's upper half too); with a
//                                               share, only in that share of the building's copies, the same ones
//                                               whose loot holds the lock's note (abzaLockHere)
//   /placeKeycardReader <block[state]> <lock>   a keycard reader taking the lock's keycards
//   /placeKeypad or /placeKeycardReader <block[state]> <lock> disabled
//                                               the lock refusing every code and keycard until its room's
//                                               boss dies (boss_rooms.js)
//   /spawnEntity <entity|class> [count] [nbt]   mobs in the middle of the block, as /summon spawns them (spawn type
//                                               command), persistent unless the NBT says otherwise; a class (common,
//                                               mini, boss, final) picks one of the region's mobs at random for each;
//                                               a Chance in the NBT ({Chance:0.5d}) is the share of command blocks
//                                               that spawn anything; a Drop ({Drop:"boss"}) is a lock whose keycard
//                                               or note each mob carries, for the lock in the command block's chunk,
//                                               and drops where it dies; Sealed ({Sealed:1b}) leaves out the mobs
//                                               of ABZA_SEALED_NEVER; a vehicle starts with 1 to 10% of its battery,
//                                               or the Energy its NBT names
//   /spawnSleeper <entity>[nbt] [above <rows>]  a mob asleep in the middle of the block: it stands still and silent, loaded
//                                               again too, until it is hurt or somebody comes within 6 blocks of it; with
//                                               above, until it is hurt or a player opens a container within 64 blocks that
//                                               lies at least so many rows over it. It goes for whoever woke it, and all
//                                               that sleep within 24 blocks of it wake with it
//   /knock                                      somebody knocks on the nearest door, at most 3 blocks off, from here: now and
//                                               then while a player is near, until that door has once been opened
//   /spawnNPC <tab> <name> [options]            a CustomNPCs clone standing in the block, set up by its options
//                                               (npcs.js), its death permanent unless they give it a respawn
//   /growPlants [times]                         bone meal on the block under it, as a player's, times over (1 to
//                                               16): on grass, tall grass and the biome's flowers round it
//   /digShaft <hatch[state]> <lock>             a buried building's way in, from its command block in the ceiling up: a
//                                               shaft three wide in walls of the block west of it, under a lid, and in
//                                               the ground over the middle the hatch with the lock's code
//   /digExit <trapdoor[state]>                  its way out: a ladder one wide up to the trapdoor, facing as it does,
//                                               with a lever under it for anyone; the trapdoor opens to nothing else
const $AbzaBlockProperties = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockStateProperties')
const $AbzaDoubleBlockHalf = Java.loadClass('net.minecraft.world.level.block.state.properties.DoubleBlockHalf')
const $AbzaNbtCompound = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $AbzaPasscodeProtected = Java.loadClass('net.geforcemods.securitycraft.api.IPasscodeProtected')
const $AbzaKeycardReader = Java.loadClass('net.geforcemods.securitycraft.blockentities.KeycardReaderBlockEntity')
const $AbzaSpawnEntityType = Java.loadClass('net.minecraft.world.entity.EntityType')
const $AbzaSpawnMob = Java.loadClass('net.minecraft.world.entity.Mob')
const $AbzaSpawnType = Java.loadClass('net.minecraft.world.entity.MobSpawnType')
const $AbzaSpawnEvents = Java.loadClass('net.minecraftforge.event.ForgeEventFactory')
const $AbzaBonemealable = Java.loadClass('net.minecraft.world.level.block.BonemealableBlock')
const $AbzaHeightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const $AbzaVehicle = Java.loadClass('com.atsuishio.superbwarfare.entity.vehicle.base.VehicleEntity')
const $AbzaNestGoal = Java.loadClass('mod.pilot.entomophobia.entity.AI.FormNestSwarmGoal')

const ABZA_VEHICLE_CHARGE = [0.01, 0.1]
const $AbzaDropStack = Java.loadClass('net.minecraft.world.item.ItemStack')
const $AbzaDropEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')

// A lock's keycard or note dropped as an item with its name shown over it, which never despawns and can't be destroyed
function abzaDropKept(level, x, y, z, stack) {
    var item = new $AbzaDropEntity(level, x, y, z, stack)
    item.setCustomName(stack.getHoverName())
    item.setCustomNameVisible(true)
    item.setUnlimitedLifetime()
    item.setInvulnerable(true)
    level.addFreshEntity(item)
}

const ABZA_MOB_CLASSES = ['common', 'mini', 'boss', 'final']
// Never in a sealed boss building: a mob that carves through reinforced blocks
const ABZA_SEALED_NEVER = ['infectious:giant_zombie']
// Never picked for a class: mobs that only move in water
const ABZA_WATER_MOBS = ['infectious:zombie_diver', 'infectious:deep_sea_diver_zombie', 'phayriosisreborn:converted_dolphin',
    'phayriosisreborn:converted_fish', 'phayriosisreborn:converted_squid', 'prionmod:bloodseeker']
// Never picked for a class in a building: nest pests, which die a minute after they appear
const ABZA_NEST_PESTS = ['entomophobia:centipede_pest', 'entomophobia:cockroach_pest', 'entomophobia:grub_pest',
    'entomophobia:spider_pest']
// Never picked for a class: incubators, which clear what stands round them and start a spread of flesh
const ABZA_INCUBATORS = ['the_flesh_that_hates:plaqueincubatorstart', 'the_flesh_that_hates:plaqueincubatorone']
// Never picked for a class but final: Phayriosis' growths, minds, bombs, worms, webs and the Kingdom
const ABZA_PHAYRIOSIS_NEVER = /^phayriosisreborn:(bulb|dome|nucleus|dreadmind|bomb|ensnaring|carrier|infestation_root|converted_spider|immaculate_kingdom|(hive|nest|next|dread)(beacon|network|warden).*|worm_.*|reinforcement_.*|scent_.*|.*engulfer|.*erupter)$/

// Where a command ran, for the log
function abzaCommandWhere(source) {
    var pos = BlockPos.containing(source.position)
    return `${source.level.getDimension()} ${pos.getX()} ${pos.getY()} ${pos.getZ()}`
}

// A failed command: logged, and told to whoever ran it
function abzaCommandFail(source, message) {
    console.error(`building_commands.js: ${message} (at ${abzaCommandWhere(source)})`)
    source.sendFailure(Text.red(message))
    return 0
}

// Places a block as /setblock does
function abzaPlaceBlock(level, pos, input) {
    if (!input.place(level, pos, 2)) return false
    level.blockUpdated(pos, input.getState().getBlock())
    return true
}

// Merges data into a block entity, as /data merge does
function abzaMergeBlockData(blockEntity, data) {
    var tag = blockEntity.saveWithoutMetadata()
    tag.merge(data)
    blockEntity.load(tag)
    blockEntity.setChanged()
}

// A keypad's positions: a door's lower half gets its upper half above it
function abzaKeypadPositions(level, pos) {
    var state = level.getBlockState(pos)
    var half = $AbzaBlockProperties.DOUBLE_BLOCK_HALF
    if (!state.hasProperty(half) || String(state.getValue(half)) != 'lower') return [pos]
    level.setBlock(pos.above(), state.setValue(half, $AbzaDoubleBlockHalf.UPPER), 3)
    return [pos, pos.above()]
}

// A lock's block entity data: its owner, and its code (a keypad) or code and accepted levels (a keycard reader)
function abzaLockData(lock, code) {
    var tag = new $AbzaNbtCompound()
    tag.putString('owner', ABZA_LOCK_OWNER.name)
    tag.putString('ownerUUID', ABZA_LOCK_OWNER.uuid)
    if (!lock.keycard) {
        tag.putString('passcode', code)
        return tag
    }
    tag.putInt('signature', parseInt(code, 10))
    var levels = new $AbzaNbtCompound()
    for (var i = 1; i <= 5; i++) levels.putBoolean(`lvl${i}`, i >= lock.keycard)
    tag.put('acceptedLevels', levels)
    return tag
}

// Whether a copy of a building has a lock placed in a share of its copies: one roll a chunk from the world's seed
function abzaLockHere(level, name, pos, share) {
    if (share >= 1) return true
    var key = `here:${name}:${level.getDimension()}:${pos.getX() >> 4}:${pos.getZ() >> 4}`
    return abzaSeededNumber(level, key, 1000) < share * 1000
}

// /placeBlock: the block; with a share, nothing in the copies without it
function abzaPlaceShared(source, input, share) {
    var level = source.level
    var pos = BlockPos.containing(source.position)
    if (share != null) {
        if (!(share > 0 && share <= 1)) return abzaCommandFail(source, `share ${share} isn't above 0 and at most 1`)
        if (!abzaLockHere(level, 'block', pos, share)) {
            level.removeBlock(pos, false)
            return 1
        }
    }
    if (abzaPlaceBlock(level, pos, input)) return 1
    return abzaCommandFail(source, `couldn't place ${input.getState().getBlock().id}`)
}

// /placeKeypad and /placeKeycardReader: the block, then the lock's data in it; nothing in a copy without the lock
function abzaPlaceLock(source, input, name, keycard, share, disabled, at) {
    var lock = ABZA_LOCKS[name]
    if (!lock) return abzaCommandFail(source, `no lock named ${name}`)
    if (!!lock.keycard != keycard) return abzaCommandFail(source, `${name} is a ${lock.keycard ? 'keycard' : 'keypad'} lock`)
    var level = source.level
    var pos = at || BlockPos.containing(source.position)
    if (share != null) {
        if (!(share > 0 && share <= 1)) return abzaCommandFail(source, `share ${share} isn't above 0 and at most 1`)
        if (!abzaLockHere(level, name, pos, share)) {
            level.removeBlock(pos, false)
            return 1
        }
    }
    var block = input.getState().getBlock().id
    if (!abzaPlaceBlock(level, pos, input)) return abzaCommandFail(source, `couldn't place ${block}`)
    var code = abzaLockCode(level, name, pos)
    var positions = keycard ? [pos] : abzaKeypadPositions(level, pos)
    for (var i = 0; i < positions.length; i++) {
        var blockEntity = level.getBlockEntity(positions[i])
        var fits = keycard ? blockEntity instanceof $AbzaKeycardReader : blockEntity instanceof $AbzaPasscodeProtected
        if (!fits) return abzaCommandFail(source, `${block} isn't a ${keycard ? 'keycard reader' : 'keypad block'}`)
        var data = abzaLockData(lock, code)
        if (disabled) data.putBoolean('disabled', true)
        abzaMergeBlockData(blockEntity, data)
    }
    if (disabled) abzaBossRecord(level, pos, 'exit')
    return 1
}

// The planets that are one region each, whatever biome a block of theirs has
const ABZA_PLANET_REGIONS = { 'abza:cinder': 5, 'abza:eden': 6, 'abza:umbra': 7, 'abza:interloper': 8 }

// The region a block is in (0: none): its planet's, or by its biome's tags
function abzaBlockRegion(level, pos) {
    var planet = ABZA_PLANET_REGIONS[String(level.getDimension())]
    if (planet) return planet
    var tags = level.getBiome(pos).tags().iterator()
    while (tags.hasNext()) {
        var region = global.ABZA_MEDICAL.regions[String(tags.next().location())]
        if (region) return region
    }
    return 0
}

// The region of a cell, or of its column's surface when the cell's own biome (a cave's) has none
function abzaCellRegion(level, pos) {
    var region = abzaBlockRegion(level, pos)
    if (region) return region
    var top = level.getHeight($AbzaHeightmap.WORLD_SURFACE, pos.getX(), pos.getZ())
    return abzaBlockRegion(level, new BlockPos(pos.getX(), top, pos.getZ()))
}

// A vehicle's battery charged to a random share of its capacity (ABZA_VEHICLE_CHARGE)
function abzaChargeVehicle(vehicle) {
    if (!vehicle.hasEnergyStorage()) return
    var share = ABZA_VEHICLE_CHARGE[0] + Math.random() * (ABZA_VEHICLE_CHARGE[1] - ABZA_VEHICLE_CHARGE[0])
    vehicle.setEnergy(Math.round(vehicle.getMaxEnergy() * share))
}

// Spawns a mob in the middle of a block; the mob, or null when it can't be made or is refused. first: what is done to it just
// before it joins the world
function abzaSpawnOne(level, pos, id, nbt, first) {
    var entity = $AbzaSpawnEntityType.byString(id).get().create(level)
    if (!entity) {
        console.error(`building_commands.js: ${id} can't be spawned`)
        return null
    }
    entity.setPositionAndRotation(pos.getX() + 0.5, pos.getY(), pos.getZ() + 0.5, level.getRandom().nextFloat() * 360, 0)
    var mob = entity instanceof $AbzaSpawnMob
    if (mob) {
        $AbzaSpawnEvents.onFinalizeSpawn(entity, level, level.getCurrentDifficultyAt(pos), $AbzaSpawnType.COMMAND, null, null)
    }
    if (nbt) entity.mergeNbt(nbt)
    if (mob && !(nbt && nbt.contains('PersistenceRequired'))) entity.setPersistenceRequired()
    if (id.startsWith('entomophobia:')) entity.getPersistentData().putBoolean('abza_placed', true)
    if (mob && global.ABZA_MOBS[id] && global.ABZA_MOBS[id][1] == 'boss') entity.getPersistentData().putLong('abza_home', pos.asLong())
    if (entity instanceof $AbzaVehicle && !(nbt && nbt.contains('Energy'))) abzaChargeVehicle(entity)
    if (first) first(entity)
    level.addFreshEntityWithPassengers(entity)
    if (!entity.isAddedToWorld()) {
        console.warn(`building_commands.js: ${id} was refused (mob locking or a cap) at ${level.getDimension()} ` +
            `${pos.getX()} ${pos.getY()} ${pos.getZ()}`)
        return null
    }
    return entity
}

// /spawnEntity: count mobs of an id or class
function abzaSpawnEntities(source, id, count, nbt) {
    var level = source.level
    var pos = BlockPos.containing(source.position)
    var region = abzaCellRegion(level, pos)
    var mobClass = id.startsWith('minecraft:') && ABZA_MOB_CLASSES.indexOf(id.substring(10)) >= 0 ? id.substring(10) : null
    var ids = [id]
    if (mobClass) {
        ids = Object.keys(global.ABZA_MOBS).filter(mobId => global.ABZA_MOBS[mobId][0] == region && global.ABZA_MOBS[mobId][1] == mobClass &&
            ABZA_WATER_MOBS.indexOf(mobId) < 0 && ABZA_NEST_PESTS.indexOf(mobId) < 0 && ABZA_INCUBATORS.indexOf(mobId) < 0 &&
            (mobClass == 'final' || !ABZA_PHAYRIOSIS_NEVER.test(mobId)))
        if (ids.length == 0) return abzaCommandFail(source, `no ${mobClass} mobs in region ${region}`)
    } else if (!$AbzaSpawnEntityType.byString(id).isPresent()) {
        return abzaCommandFail(source, `no entity ${id}`)
    } else if (global.ABZA_MOBS[id] && global.ABZA_MOBS[id][0] != region) {
        console.warn(`building_commands.js: ${id} is a region ${global.ABZA_MOBS[id][0]} mob, placed in region ${region} ` +
            `(at ${abzaCommandWhere(source)})`)
    }
    if (nbt && nbt.contains('Sealed')) {
        if (mobClass) ids = ids.filter(mobId => ABZA_SEALED_NEVER.indexOf(mobId) < 0)
        nbt = nbt.copy()
        nbt.remove('Sealed')
        if (nbt.isEmpty()) nbt = null
        if (ids.length == 0) return abzaCommandFail(source, `no ${mobClass} mobs in region ${region} for a sealed building`)
    }
    if (count < 1) return abzaCommandFail(source, `count ${count} is under 1`)
    level.removeBlock(pos, false)
    var drop = null
    if (nbt && nbt.contains('Drop')) {
        drop = String(nbt.getString('Drop'))
        if (!ABZA_LOCKS[drop]) return abzaCommandFail(source, `no lock ${drop}`)
        nbt = nbt.copy()
        nbt.remove('Drop')
        if (nbt.isEmpty()) nbt = null
    }
    if (nbt && nbt.contains('Chance')) {
        var chance = nbt.getDouble('Chance')
        nbt = nbt.copy()
        nbt.remove('Chance')
        if (nbt.isEmpty()) nbt = null
        if (Math.random() >= chance) return 1
    }
    for (var i = 0; i < count; i++) {
        var mob = abzaSpawnOne(level, pos, ids[Math.floor(Math.random() * ids.length)], nbt)
        if (!drop) continue
        var item = abzaLockItem(level, drop, pos)
        if (mob) mob.getPersistentData().put('abza_drop', item.save(new $AbzaNbtCompound()))
        else abzaDropKept(level, pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, item)
    }
    return count
}

// A placed myiatic never starts a nest swarm
EntityEvents.spawned(event => {
    var mob = event.entity
    if (!String(mob.type).startsWith('entomophobia:') || !mob.getPersistentData().contains('abza_placed')) return
    var nests = []
    mob.goalSelector.getAvailableGoals().forEach(goal => {
        if (goal.getGoal() instanceof $AbzaNestGoal) nests.push(goal.getGoal())
    })
    nests.forEach(goal => mob.goalSelector.removeGoal(goal))
})

// A placed boss held in a wall: its body in a block's shape, not a step taken for this many seconds (still: a step, in blocks), a
// player its target and its place farther than home blocks: it is set back where it was placed
const ABZA_HELD = { seconds: 5, still: 0.5, home: 3, inside: 0.1 }
if (global.ABZA_PLACED_BOSSES === undefined) global.ABZA_PLACED_BOSSES = {}
ServerEvents.loaded(event => { global.ABZA_PLACED_BOSSES = {} })

// Whether a mob's body, moved by so much, lies in the shape of a block
function abzaInBlocks(mob, x, y, z) {
    return mob.level.getBlockCollisions(mob, mob.getBoundingBox().move(x, y, z).deflate(ABZA_HELD.inside)).iterator().hasNext()
}

EntityEvents.spawned(event => {
    var mob = event.entity
    if (!mob.getPersistentData().contains('abza_home')) return
    global.ABZA_PLACED_BOSSES[String(mob.getStringUuid())] = { mob: mob, x: mob.getX(), y: mob.getY(), z: mob.getZ(), seconds: 0 }
})

ServerEvents.tick(event => {
    if (event.server.getTickCount() % 20 != 0) return
    Object.keys(global.ABZA_PLACED_BOSSES).forEach(uuid => {
        var kept = global.ABZA_PLACED_BOSSES[uuid], mob = kept.mob
        if (mob.isRemoved() || !mob.isAlive()) {
            delete global.ABZA_PLACED_BOSSES[uuid]
            return
        }
        var target = mob.getTarget()
        var still = Math.abs(mob.getX() - kept.x) + Math.abs(mob.getY() - kept.y) + Math.abs(mob.getZ() - kept.z) < ABZA_HELD.still
        if (!still) {
            kept.x = mob.getX()
            kept.y = mob.getY()
            kept.z = mob.getZ()
        }
        if (!still || !target || !target.isPlayer() || !abzaInBlocks(mob, 0, 0, 0)) {
            kept.seconds = 0
            return
        }
        if (++kept.seconds < ABZA_HELD.seconds) return
        kept.seconds = 0
        var home = BlockPos.of(mob.getPersistentData().getLong('abza_home'))
        var dx = home.getX() + 0.5 - mob.getX(), dy = home.getY() - mob.getY(), dz = home.getZ() + 0.5 - mob.getZ()
        if (dx * dx + dy * dy + dz * dz < ABZA_HELD.home * ABZA_HELD.home) return
        if (!mob.level.isLoaded(home) || abzaInBlocks(mob, dx, dy, dz)) return
        mob.getNavigation().stop()
        mob.setPosition(home.getX() + 0.5, home.getY(), home.getZ() + 0.5)
        console.info(`building_commands.js: ${mob.type} stood in a wall and is back at ${home.toShortString()}`)
    })
})

// A mob carrying a lock's keycard or note (/spawnEntity's Drop) drops it where it dies
EntityEvents.death(event => {
    var data = event.entity.getPersistentData()
    if (!data.contains('abza_drop')) return
    var mob = event.entity
    abzaDropKept(event.level, mob.getX(), mob.getY() + 0.5, mob.getZ(), $AbzaDropStack.of(data.getCompound('abza_drop')))
    data.remove('abza_drop')
})

// How a sleeper is woken: by somebody this near, or by a container opened this near; those that wake with it; how often who is
// near is asked, in ticks; and how far one that woke follows, in blocks
const ABZA_SLEEP = { near: 6, container: 64, together: 24, every: 10, follow: 64 }
const $AbzaSleepAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const $AbzaSleepParser = Java.loadClass('net.minecraft.nbt.TagParser')
const $AbzaKnockSounds = Java.loadClass('net.minecraft.sounds.SoundEvents')
const $AbzaKnockSource = Java.loadClass('net.minecraft.sounds.SoundSource')

// The sleepers loaded now, by their UUID, kept over a /reload; none of another world's
function abzaSleepers(server) {
    if (!global.ABZA_SLEEPERS || global.ABZA_SLEEPERS.server != server) global.ABZA_SLEEPERS = { server: server, all: {}, clicks: {} }
    return global.ABZA_SLEEPERS
}

// /spawnSleeper: the words after it, "<entity>[nbt] [above <rows>]". Its sleep is kept in its own data: the rows over it a
// container must lie, or -1
function abzaSpawnSleeper(source, words) {
    var read = /^([a-z0-9_.:\/-]+)(\{.*\})?(?: above (\d+))?$/.exec(words.trim())
    if (!read) return abzaCommandFail(source, `not an entity, its data and "above <rows>": ${words}`)
    var id = read[1].indexOf(':') < 0 ? 'minecraft:' + read[1] : read[1]
    if (!$AbzaSpawnEntityType.byString(id).isPresent()) return abzaCommandFail(source, `no entity ${id}`)
    var pos = BlockPos.containing(source.position), rows = read[3] ? Number(read[3]) : -1
    source.level.removeBlock(pos, false)
    return abzaSpawnOne(source.level, pos, id, read[2] ? $AbzaSleepParser.parseTag(read[2]) : null, mob => {
        mob.setNoAi(true)
        mob.setSilent(true)
        mob.setPersistenceRequired()
        mob.getPersistentData().putInt('abza_sleep', rows)
    }) ? 1 : 0
}

// One wakes, and all that sleep near it, and near those: they go for the player who woke them
function abzaSleepWake(first, player) {
    var asleep = abzaSleepers(first.level.getServer()).all
    var next = [first]
    while (next.length > 0) {
        var mob = next.pop(), uuid = String(mob.getStringUuid())
        if (!asleep[uuid]) continue
        delete asleep[uuid]
        mob.getPersistentData().remove('abza_sleep')
        mob.setNoAi(false)
        mob.setSilent(false)
        var follow = mob.getAttribute($AbzaSleepAttributes.FOLLOW_RANGE)
        if (follow && follow.getBaseValue() < ABZA_SLEEP.follow) follow.setBaseValue(ABZA_SLEEP.follow)
        if (player && player.isAlive()) mob.setTarget(player)
        Object.keys(asleep).forEach(other => {
            var one = asleep[other]
            if (one.level == mob.level && one.distanceToEntity(mob) <= ABZA_SLEEP.together) next.push(one)
        })
    }
}

// A sleeper that appears, new or loaded again
EntityEvents.spawned(event => {
    var mob = event.entity
    if (!mob.setNoAi || !mob.getPersistentData().contains('abza_sleep')) return
    abzaSleepers(event.server).all[String(mob.getStringUuid())] = mob
})

// Who comes near one; one that starves by itself is kept fed
ServerEvents.tick(event => {
    if (event.server.getTickCount() % ABZA_SLEEP.every != 0) return
    var asleep = abzaSleepers(event.server).all
    Object.keys(asleep).forEach(uuid => {
        var mob = asleep[uuid]
        if (!mob) return
        if (mob.isRemoved() || !mob.isAlive()) {
            delete asleep[uuid]
            return
        }
        if (mob.setHunger) mob.setHunger(0)
        if (mob.getPersistentData().getInt('abza_sleep') >= 0) return
        var round = mob.getBoundingBox().inflate(ABZA_SLEEP.near), near = null
        mob.level.getPlayers().forEach(player => {
            if (!near && player.isAlive() && !player.isSpectator() && !player.isCreative() && round.intersects(player.getBoundingBox())) near = player
        })
        if (near) abzaSleepWake(mob, near)
    })
})

// One is hurt
EntityEvents.hurt(event => {
    var mob = event.entity
    if (!mob.getPersistentData().contains('abza_sleep')) return
    var by = event.source.actual
    abzaSleepWake(mob, by && by.isPlayer() ? by : null)
})

// A container is opened: the block with data a player clicked in the same tick
BlockEvents.rightClicked(event => {
    if (!event.server || Object.keys(abzaSleepers(event.server).all).length == 0 || !event.block.entity) return
    abzaSleepers(event.server).clicks[String(event.player.getStringUuid())] = { tick: event.server.getTickCount(), pos: event.block.pos }
})

PlayerEvents.inventoryOpened(event => {
    var player = event.player, sleepers = abzaSleepers(event.server)
    var click = sleepers.clicks[String(player.getStringUuid())]
    if (!click || player.isSpectator()) return
    delete sleepers.clicks[String(player.getStringUuid())]
    if (event.server.getTickCount() - click.tick > 1) return
    var x = click.pos.getX() + 0.5, y = click.pos.getY(), z = click.pos.getZ() + 0.5
    Object.keys(sleepers.all).forEach(uuid => {
        var mob = sleepers.all[uuid]
        if (!mob || mob.isRemoved() || mob.level != player.level) return
        var rows = mob.getPersistentData().getInt('abza_sleep')
        var dx = x - mob.getX(), dy = y - mob.getY(), dz = z - mob.getZ()
        if (rows >= 0 && dy >= rows && dx * dx + dy * dy + dz * dz <= ABZA_SLEEP.container * ABZA_SLEEP.container) abzaSleepWake(mob, player)
    })
})

// Knocks: how near a door is looked for and a player hears them, the pause between two times in ticks, how many and how far apart
// they come, and how often it is one alone
const ABZA_KNOCK = { door: 3, near: 14, pause: [400, 1200], knocks: 3, apart: 12, single: 0.2, volume: 0.22, pitch: 0.5 }

// Whether the door at a cell stands open, or null where none stands
function abzaKnockOpen(level, pos) {
    var open = /[\[,]open=(true|false)/.exec(String(level.getBlockState(pos)))
    return open ? open[1] == 'true' : null
}

// /knock: kept in the world's data as "dimension x y z, then its door's x y z"
function abzaKnockHere(source) {
    var level = source.level, pos = BlockPos.containing(source.position), far = ABZA_KNOCK.door, door = null, least = 99
    for (var dx = -far; dx <= far; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -far; dz <= far; dz++) {
        var way = Math.abs(dx) + Math.abs(dy) + Math.abs(dz), at = pos.offset(dx, dy, dz)
        if (way < least && abzaKnockOpen(level, at) !== null) {
            least = way
            door = at
        }
    }
    if (!door) return abzaCommandFail(source, `no door within ${far} blocks to knock on`)
    level.removeBlock(pos, false)
    var data = level.getServer().persistentData, all = String(data.getString('abza_knocks'))
    var one = [level.getDimension(), pos.getX(), pos.getY(), pos.getZ(), door.getX(), door.getY(), door.getZ()].join(' ')
    if (all.split(';').indexOf(one) < 0) data.putString('abza_knocks', all ? `${all};${one}` : one)
    return 1
}

// Every fifth of a second: a door that stands open, or is gone, ends its knocks; the others come when their pause is over
if (global.ABZA_KNOCKS === undefined) global.ABZA_KNOCKS = {}
ServerEvents.loaded(event => { global.ABZA_KNOCKS = {} })

ServerEvents.tick(event => {
    var server = event.server, now = server.getTickCount(), knock = ABZA_KNOCK
    if (now % 4 != 0) return
    var all = String(server.persistentData.getString('abza_knocks'))
    if (!all) return
    var left = all.split(';').filter(one => {
        var c = one.split(' '), level = server.getLevel(c[0]), n = c.slice(1).map(Number)
        if (!level || !level.isLoaded(new BlockPos(n[0], n[1], n[2])) || !level.isLoaded(new BlockPos(n[3], n[4], n[5]))) return true
        if (abzaKnockOpen(level, new BlockPos(n[3], n[4], n[5])) !== false) return false
        var near = false
        level.getPlayers().forEach(player => { if (!player.isSpectator() && player.getDistanceSq(n[0] + 0.5, n[1], n[2] + 0.5) <= knock.near * knock.near) near = true })
        if (!near) return true
        var due = global.ABZA_KNOCKS[one]
        if (due === undefined || due > now) {
            if (due === undefined) global.ABZA_KNOCKS[one] = now + 100
            return true
        }
        global.ABZA_KNOCKS[one] = now + knock.pause[0] + Math.floor(Math.random() * (knock.pause[1] - knock.pause[0]))
        var many = Math.random() < knock.single ? 1 : knock.knocks
        for (var i = 0; i < many; i++) {
            server.scheduleInTicks(1 + i * knock.apart, () => {
                if (String(server.persistentData.getString('abza_knocks')).split(';').indexOf(one) < 0) return
                level.playSound(null, n[0] + 0.5, n[1] + 0.5, n[2] + 0.5, $AbzaKnockSounds.ZOMBIE_ATTACK_IRON_DOOR, $AbzaKnockSource.BLOCKS, knock.volume, knock.pitch)
            })
        }
        return true
    }).join(';')
    if (left != all) server.persistentData.putString('abza_knocks', left)
})

// /growPlants: bone meal on the block under the command block, until it takes no more
function abzaGrowPlants(source, times) {
    var level = source.level
    var pos = BlockPos.containing(source.position)
    var ground = pos.below()
    level.removeBlock(pos, false)
    var block = level.getBlockState(ground).getBlock()
    if (!(block instanceof $AbzaBonemealable)) return abzaCommandFail(source, `${block.id} under it takes no bone meal`)
    for (var i = 0; i < times; i++) {
        var state = level.getBlockState(ground)
        if (state.getBlock() != block || !block.isValidBonemealTarget(level, ground, state, false)) break
        block.performBonemeal(level, level.getRandom(), ground, state)
    }
    return 1
}

const $AbzaShaftTags = Java.loadClass('net.minecraft.nbt.TagParser')
// A hatch lies at most this far under the ground over its own cell, and a shaft is at least this long, in blocks
const ABZA_SHAFT = { hollow: 3, least: 5 }
// The reinforced blocks that pass for the ground's; grass for any other
const ABZA_SHAFT_GROUND = ['grass_block', 'dirt', 'coarse_dirt', 'rooted_dirt', 'stone', 'andesite', 'diorite',
    'granite', 'gravel', 'sand', 'sandstone', 'moss_block', 'calcite', 'tuff']

// The highest solid block of a column that isn't a tree's, over a height; null if there is none
function abzaGroundOver(level, x, z, from) {
    for (var y = level.getHeight($AbzaHeightmap.WORLD_SURFACE, x, z) - 1; y > from; y--) {
        var pos = new BlockPos(x, y, z)
        var state = level.getBlockState(pos)
        if (state.isSolidRender(level, pos) && !/_(log|wood)$/.test(String(state.getBlock().id))) return y
    }
    return null
}

// Where a hatch over a cell lies: the lowest ground within two blocks, so nothing under it shows on a slope, but never
// more than a hollow under its own; {hatch, ground}, or null with too little rock over the cell
function abzaHatchHeight(level, pos) {
    var ground = abzaGroundOver(level, pos.getX(), pos.getZ(), pos.getY())
    if (ground == null) return null
    var low = ground
    for (var dx = -2; dx <= 2; dx++) {
        for (var dz = -2; dz <= 2; dz++) {
            var near = abzaGroundOver(level, pos.getX() + dx, pos.getZ() + dz, pos.getY())
            low = Math.min(low, near == null ? pos.getY() : near)
        }
    }
    var hatch = Math.max(low, ground - ABZA_SHAFT.hollow)
    return hatch - pos.getY() < ABZA_SHAFT.least ? null : { hatch: hatch, ground: ground }
}

// The ground round a hatch made unbreakable, and the air over it cleared of earth and trees
function abzaHideHatch(level, pos, at) {
    for (var dx = -1; dx <= 1; dx++) {
        for (var dz = -1; dz <= 1; dz++) {
            for (var y = at.hatch + 1; y <= at.ground + 3; y++) level.removeBlock(new BlockPos(pos.getX() + dx, y, pos.getZ() + dz), false)
            if (dx == 0 && dz == 0) continue
            var cell = new BlockPos(pos.getX() + dx, at.hatch, pos.getZ() + dz)
            var name = String(level.getBlockState(cell).getBlock().id).split(':')[1]
            if (ABZA_SHAFT_GROUND.indexOf(name) < 0) name = 'grass_block'
            level.setBlock(cell, Block.id('securitycraft:reinforced_' + name).getBlockState(), 2)
        }
    }
}

function abzaDigShaft(source, input, name) {
    var level = source.level
    var pos = BlockPos.containing(source.position)
    var at = abzaHatchHeight(level, pos)
    if (!at) return abzaCommandFail(source, 'too little ground over it for a shaft')
    var wall = level.getBlockState(pos.west())
    for (var y = pos.getY(); y < at.hatch; y++) {
        for (var dx = -2; dx <= 2; dx++) {
            for (var dz = -2; dz <= 2; dz++) {
                var cell = new BlockPos(pos.getX() + dx, y, pos.getZ() + dz)
                var open = y == at.hatch - 1 ? dx == 0 && dz == 0 : Math.abs(dx) < 2 && Math.abs(dz) < 2
                if (open) level.removeBlock(cell, false)
                else level.setBlock(cell, wall, 2)
            }
        }
    }
    abzaHideHatch(level, pos, at)
    return abzaPlaceLock(source, input, name, false, null, false, new BlockPos(pos.getX(), at.hatch, pos.getZ()))
}

function abzaDigExit(source, input) {
    var level = source.level
    var pos = BlockPos.containing(source.position)
    var at = abzaHatchHeight(level, pos)
    if (!at) return abzaCommandFail(source, 'too little ground over it for a ladder')
    var wall = level.getBlockState(pos.west())
    var facing = input.getState().getValue($AbzaBlockProperties.HORIZONTAL_FACING)
    var next = pos.relative(facing)
    var out = [next.getX() - pos.getX(), next.getZ() - pos.getZ()]
    var ladder = Block.id('securitycraft:reinforced_ladder', { facing: String(facing) }).getBlockState()
    for (var y = pos.getY(); y < at.hatch; y++) {
        for (var dx = -2; dx <= 2; dx++) {
            for (var dz = -2; dz <= 2; dz++) {
                var along = dx * out[0] + dz * out[1]
                var across = Math.abs(dx * out[1]) + Math.abs(dz * out[0])
                if (across > 1 || along < -1 || along > (y == at.hatch - 1 ? 2 : 1)) continue
                var cell = new BlockPos(pos.getX() + dx, y, pos.getZ() + dz)
                if (along == 0 && across == 0) level.setBlock(cell, ladder, 2)
                else level.setBlock(cell, wall, 2)
            }
        }
    }
    abzaHideHatch(level, pos, at)
    var lever = new BlockPos(pos.getX() + out[0], at.hatch - 1, pos.getZ() + out[1])
    level.setBlock(lever, Block.id('securitycraft:reinforced_lever', { face: 'ceiling', facing: String(facing) }).getBlockState(), 2)
    abzaMergeBlockData(level.getBlockEntity(lever), $AbzaShaftTags.parseTag(
        '{allowlistEnabled:1b,Modules:[{ModuleSlot:0b,id:"securitycraft:whitelist_module",Count:1b,tag:{affectEveryone:1b}}]}'))
    return abzaPlaceBlock(level, new BlockPos(pos.getX(), at.hatch, pos.getZ()), input) ? 1 :
        abzaCommandFail(source, `couldn't place ${input.getState().getBlock().id}`)
}

// /spawnNPC: a clone in the middle of the block (a % in its name is a space)
function abzaSpawnNpc(source, tab, name, options) {
    name = name.replace(/%/g, ' ')
    var problem = abzaNpcProblem(tab, name, options)
    if (problem) return abzaCommandFail(source, problem)
    var pos = BlockPos.containing(source.position)
    source.level.removeBlock(pos, false)
    var npc = abzaSpawnNpcAt(source.level, pos.getX() + 0.5, pos.getY(), pos.getZ() + 0.5, tab, name, options)
    return typeof npc == 'string' ? abzaCommandFail(source, npc) : 1
}

ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var operator = source => source.hasPermission(2)
    var block = ctx => Arguments.BLOCK_STATE.getResult(ctx, 'block')
    var lock = ctx => String(Arguments.WORD.getResult(ctx, 'lock'))

    event.register(Commands.literal('placeBlock').requires(operator)
        .then(Commands.argument('block', Arguments.BLOCK_STATE.create(event))
            .executes(ctx => abzaPlaceShared(ctx.source, block(ctx), null))
            .then(Commands.argument('share', Arguments.WORD.create(event))
                .executes(ctx => abzaPlaceShared(ctx.source, block(ctx), parseFloat(String(Arguments.WORD.getResult(ctx, 'share'))))))))

    ;[['placeKeypad', false], ['placeKeycardReader', true]].forEach(entry => {
        event.register(Commands.literal(entry[0]).requires(operator)
            .then(Commands.argument('block', Arguments.BLOCK_STATE.create(event))
                .then(Commands.argument('lock', Arguments.WORD.create(event))
                    .executes(ctx => abzaPlaceLock(ctx.source, block(ctx), lock(ctx), entry[1], null, false))
                    .then(Commands.argument('share', Arguments.WORD.create(event))
                        .executes(ctx => {
                            var word = String(Arguments.WORD.getResult(ctx, 'share'))
                            if (word == 'disabled') return abzaPlaceLock(ctx.source, block(ctx), lock(ctx), entry[1], null, true)
                            return abzaPlaceLock(ctx.source, block(ctx), lock(ctx), entry[1], parseFloat(word), false)
                        })))))
    })

    event.register(Commands.literal('digShaft').requires(operator)
        .then(Commands.argument('block', Arguments.BLOCK_STATE.create(event))
            .then(Commands.argument('lock', Arguments.WORD.create(event))
                .executes(ctx => abzaDigShaft(ctx.source, block(ctx), lock(ctx))))))
    event.register(Commands.literal('digExit').requires(operator)
        .then(Commands.argument('block', Arguments.BLOCK_STATE.create(event))
            .executes(ctx => abzaDigExit(ctx.source, block(ctx)))))

    var entity = ctx => String(Arguments.RESOURCE_LOCATION.getResult(ctx, 'entity'))
    var count = ctx => Arguments.INTEGER.getResult(ctx, 'count')
    event.register(Commands.literal('spawnEntity').requires(operator)
        .then(Commands.argument('entity', Arguments.RESOURCE_LOCATION.create(event))
            .executes(ctx => abzaSpawnEntities(ctx.source, entity(ctx), 1, null))
            .then(Commands.argument('count', Arguments.INTEGER.create(event))
                .executes(ctx => abzaSpawnEntities(ctx.source, entity(ctx), count(ctx), null))
                .then(Commands.argument('nbt', Arguments.NBT_COMPOUND.create(event))
                    .executes(ctx => abzaSpawnEntities(ctx.source, entity(ctx), count(ctx),
                        Arguments.NBT_COMPOUND.getResult(ctx, 'nbt')))))))

    event.register(Commands.literal('spawnSleeper').requires(operator)
        .then(Commands.argument('words', Arguments.GREEDY_STRING.create(event))
            .executes(ctx => abzaSpawnSleeper(ctx.source, String(Arguments.GREEDY_STRING.getResult(ctx, 'words'))))))

    event.register(Commands.literal('knock').requires(operator).executes(ctx => abzaKnockHere(ctx.source)))

    var times = ctx => Math.min(16, Math.max(1, Arguments.INTEGER.getResult(ctx, 'times')))
    event.register(Commands.literal('growPlants').requires(operator)
        .executes(ctx => abzaGrowPlants(ctx.source, 1))
        .then(Commands.argument('times', Arguments.INTEGER.create(event))
            .executes(ctx => abzaGrowPlants(ctx.source, times(ctx)))))

    var tab = ctx => Arguments.INTEGER.getResult(ctx, 'tab')
    var npcName = ctx => String(Arguments.STRING.getResult(ctx, 'name'))
    event.register(Commands.literal('spawnNPC').requires(operator)
        .then(Commands.argument('tab', Arguments.INTEGER.create(event))
            .then(Commands.argument('name', Arguments.STRING.create(event))
                .executes(ctx => abzaSpawnNpc(ctx.source, tab(ctx), npcName(ctx), null))
                .then(Commands.argument('options', Arguments.NBT_COMPOUND.create(event))
                    .executes(ctx => abzaSpawnNpc(ctx.source, tab(ctx), npcName(ctx),
                        Arguments.NBT_COMPOUND.getResult(ctx, 'options')))))))
})
