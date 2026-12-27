// What each player is in the middle of, sent to their game for its music (startup_scripts/music.js plays it)
// - a horde night from its first wave, and the dawn after it; an event horde (horde_table.js) has none
// - a fight with a boss or final boss: one that hunts a player or was hit by one, heard by everyone near it
// - a place: underground on Earth, the Moon's surface, a room with air on the Moon
// A final boss comes before a horde night, and a horde night before a boss
const $AbzaMusicHordes = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')
const $AbzaMusicUuid = Java.loadClass('java.util.UUID')
const $AbzaMusicLight = Java.loadClass('net.minecraft.world.level.LightLayer')
const $AbzaMusicOxygen = Java.loadClass('earth.terrarium.adastra.api.systems.OxygenApi')

const ABZA_MUSIC = {
    every: 10,                  // ticks between two looks
    near: 48,                   // blocks from a fighting boss within which its music starts
    far: 64,                    // blocks from it beyond which the music stops
    hit: 200,                   // ticks a player's hit keeps a boss fighting
    lost: 300,                  // ticks the music outlasts a fight that has stopped
    rest: 180,                  // ticks after a boss's death before another moment
    dawn: 140,                  // ticks from a horde night's end to the dawn
    last: 'spore:howitzer',     // the boss with the last boss's music; every other final boss has the grand one
    below: 62                   // the height under which a place without sky light is underground
}

// The bosses in the world by UUID, and what each player hears by UUID, kept while the server runs
global.ABZA_MUSIC_BOSSES = global.ABZA_MUSIC_BOSSES || {}
global.ABZA_MUSIC_PLAYERS = global.ABZA_MUSIC_PLAYERS || {}

function abzaMusicOrder(player, order) {
    player.sendData('abza_music', { order: order })
}

EntityEvents.spawned(event => {
    var entity = event.entity
    if (!entity.isLiving()) return
    var id = abzaMobKey(entity)
    var row = global.ABZA_MOBS[id]
    if (!row || (row[1] != 'boss' && row[1] != 'final')) return
    global.ABZA_MUSIC_BOSSES[String(entity.getStringUuid())] = {
        entity: entity, final: row[1] == 'final', fighting: false,
        moment: id == ABZA_MUSIC.last ? 'final_boss' : row[1] == 'final' ? 'boss_grand' : 'boss'
    }
})

// Whether a boss hunts a player, or was hit by one a moment ago (startup_scripts/mob_damage.js keeps the time)
function abzaMusicFighting(entity) {
    var target = entity.getTarget ? entity.getTarget() : null
    if (target && target.isPlayer()) return true
    var hit = entity.getPersistentData().getLong('abza_hit')
    return hit > 0 && entity.getLevel().getTime() - hit < ABZA_MUSIC.hit
}

// The bosses still in the world, each marked as fighting or not; a dead one is left to the players who heard it
function abzaMusicBosses() {
    var bosses = []
    Object.keys(global.ABZA_MUSIC_BOSSES).forEach(uuid => {
        var boss = global.ABZA_MUSIC_BOSSES[uuid]
        if (boss.entity.isRemoved() || !boss.entity.isAlive()) {
            delete global.ABZA_MUSIC_BOSSES[uuid]
            return
        }
        boss.fighting = abzaMusicFighting(boss.entity)
        bosses.push(boss)
    })
    return bosses
}

// The boss a player is fighting or beside, or null: the one they have while its fight lasts, unless a final boss joins
function abzaMusicBoss(player, state, bosses, now) {
    var level = String(player.level.dimension)
    var distance = boss => String(boss.entity.level.dimension) == level ? player.distanceToEntitySqr(boss.entity) : Infinity
    var boss = state.boss
    if (boss) {
        if (boss.fighting) state.seen = now
        if (!boss.entity.isAlive() || now - state.seen > ABZA_MUSIC.lost ||
            distance(boss) > ABZA_MUSIC.far * ABZA_MUSIC.far) boss = null
    }
    if (!boss || !boss.final) {
        var best = ABZA_MUSIC.near * ABZA_MUSIC.near
        bosses.forEach(other => {
            if (!other.fighting || (boss && !other.final)) return
            var away = distance(other)
            if (away > best) return
            best = away
            boss = other
            state.seen = now
        })
    }
    return boss
}

// A player's horde: '' not looked at yet, none, event (a script's), night (its music from the first wave), late (a
// night without its music: joined, died in or left halfway). Its end is followed by the dawn
function abzaMusicHorde(server, player, state, now) {
    if (String(player.level.dimension) != 'minecraft:overworld') {
        if (state.horde == 'night') state.horde = 'late'
        return
    }
    var uuid = String(player.getStringUuid())
    var horde = $AbzaMusicHordes.getData(server.getOverworld())['getEvent(java.util.UUID)']($AbzaMusicUuid.fromString(uuid))
    if (horde && horde.isActive()) {
        if (state.horde == 'none') {
            var spawns = horde.getSpawnData()
            state.horde = global.abzaEventHorde && global.abzaEventHorde(horde) ? 'event' : 'night'
            state.lasts = spawns ? spawns.getSpawnDuration() : 0
            state.ends = now + state.lasts
        } else if (!state.horde) state.horde = 'late'
        return
    }
    var early = state.horde == 'night' && now < state.ends - 40
    if ((state.horde == 'night' || state.horde == 'late') && !early && player.isAlive()) state.dawn = now + ABZA_MUSIC.dawn
    if (early) abzaMusicOrder(player, 'stop horde')
    state.horde = 'none'
}

function abzaMusicPlace(player) {
    var level = player.level
    var dimension = String(level.dimension)
    var head = player.blockPosition().above()
    if (dimension == 'ad_astra:moon') {
        var air = $AbzaMusicOxygen.API['hasOxygen(net.minecraft.world.level.Level,net.minecraft.core.BlockPos)'](level, head)
        return air ? 'moon_station' : 'moon_surface'
    }
    if (dimension != 'minecraft:overworld' || player.getY() >= ABZA_MUSIC.below || player.isUnderWater()) return ''
    return level.getBrightness($AbzaMusicLight.SKY, head) == 0 ? 'underground' : ''
}

function abzaMusicLook(server, player, bosses, now) {
    var uuid = String(player.getStringUuid())
    var state = global.ABZA_MUSIC_PLAYERS[uuid]
    if (!state) {
        state = { moment: '', boss: null, seen: 0, horde: '', lasts: 0, ends: 0, dawn: 0, rest: 0, place: '' }
        global.ABZA_MUSIC_PLAYERS[uuid] = state
    }
    var place = abzaMusicPlace(player)
    if (place != state.place) {
        state.place = place
        abzaMusicOrder(player, 'place ' + place)
    }
    abzaMusicHorde(server, player, state, now)
    if (!player.isAlive()) {
        if (state.horde == 'night') state.horde = 'late'
        if (state.moment) abzaMusicOrder(player, 'stop ' + state.moment)
        state.moment = ''
        state.boss = null
        state.dawn = 0
        return
    }
    // The boss whose music plays has died
    if (state.boss && state.boss.entity.getHealth() <= 0) {
        if (state.moment == state.boss.moment) {
            abzaMusicOrder(player, 'win ' + state.moment)
            state.moment = ''
            state.rest = now + ABZA_MUSIC.rest
        }
        state.boss = null
    }
    if (now < state.rest) return
    state.boss = abzaMusicBoss(player, state, bosses, now)
    var moment = state.horde == 'night' ? 'horde' : ''
    if (state.boss && (state.boss.final || !moment)) moment = state.boss.moment
    if (moment != state.moment) {
        if (state.moment == 'horde' && state.horde == 'night') state.horde = 'late'
        if (moment == 'horde') abzaMusicOrder(player, 'play horde ' + Math.round(state.lasts / 20))
        else if (moment) abzaMusicOrder(player, 'play ' + moment)
        else if (state.moment != 'horde') abzaMusicOrder(player, 'stop ' + state.moment)
        state.moment = moment
    }
    if (!state.dawn || now < state.dawn) return
    state.dawn = 0
    if (!moment) abzaMusicOrder(player, 'play dawn')
}

ServerEvents.tick(event => {
    var server = event.server
    var now = server.getTickCount()
    if (now % ABZA_MUSIC.every != 0) return
    var bosses = abzaMusicBosses()
    server.getPlayerList().getPlayers().forEach(player => abzaMusicLook(server, player, bosses, now))
})

PlayerEvents.loggedIn(event => {
    delete global.ABZA_MUSIC_PLAYERS[String(event.player.getStringUuid())]
})

PlayerEvents.loggedOut(event => {
    delete global.ABZA_MUSIC_PLAYERS[String(event.player.getStringUuid())]
})

ServerEvents.unloaded(event => {
    global.ABZA_MUSIC_BOSSES = {}
    global.ABZA_MUSIC_PLAYERS = {}
})

// /abzaMusic play <moment> [seconds]: a moment's music, cut to the seconds given; win <moment>: its end; place <name>:
// a place's music; stop: fades out what plays
ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    var Arguments = event.arguments
    var send = (ctx, order) => {
        var player = ctx.source.getPlayer()
        if (!player) return 0
        abzaMusicOrder(player, order)
        ctx.source.sendSystemMessage(Text.of('Music: ' + order))
        return 1
    }
    var root = () => Commands.literal('abzaMusic').requires(source => source.hasPermission(2))
    event.register(root().then(Commands.literal('stop').executes(ctx => send(ctx, 'stop *'))))
    Object.keys(global.ABZA_MUSIC.moments).forEach(name => {
        event.register(root().then(Commands.literal('play').then(Commands.literal(name)
            .executes(ctx => send(ctx, 'play ' + name))
            .then(Commands.argument('seconds', Arguments.INTEGER.create(event))
                .executes(ctx => send(ctx, `play ${name} ${Arguments.INTEGER.getResult(ctx, 'seconds')}`))))))
        event.register(root().then(Commands.literal('win').then(Commands.literal(name)
            .executes(ctx => send(ctx, 'win ' + name)))))
    })
    Object.keys(global.ABZA_MUSIC.places).forEach(name => {
        event.register(root().then(Commands.literal('place').then(Commands.literal(name)
            .executes(ctx => send(ctx, 'place ' + name)))))
    })
})
