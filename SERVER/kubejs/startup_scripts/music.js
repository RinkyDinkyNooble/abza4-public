// Music for moments (a horde night, the dawn after it, a boss, a death) and for places (underground, the Moon).
// server_scripts/music.js says what each player is in the middle of, client_scripts/music.js passes that on, and this
// file plays it (client only). The sounds are moment.<name> and place.<name> in assets/abza/sounds.json
global.ABZA_MUSIC = {
    // Moments: played alone, over everything else
    //   loop: played again and again until it is stopped
    //   over: seconds the music already playing takes to fade out when it starts
    //   leave: seconds it takes to fade out when it is stopped
    //   end: the moment played in its place when it is won
    //   full: seconds it lasts; a shorter one is cut, its fade ending on the second given
    moments: {
        horde: { over: 1.5, leave: 2.1, full: 300 },
        dawn: { over: 1.5, leave: 3 },
        boss: { loop: true, over: 0.5, leave: 2, end: 'boss_end' },
        boss_end: { over: 0.3, leave: 1 },
        boss_grand: { loop: true, over: 0.5, leave: 2, end: 'boss_grand_end' },
        boss_grand_end: { over: 0.3, leave: 1 },
        final_boss: { loop: true, over: 0.5, leave: 2, end: 'final_boss_end' },
        final_boss_end: { over: 0.3, leave: 1 },
        death: { over: 0.2, leave: 1 }
    },
    // Places: background music in place of the biome's own
    //   settle: seconds in the place before its music takes over
    //   leave: seconds it takes to fade out once the player has left
    //   wait: seconds between two plays, least and most
    places: {
        underground: { settle: 20, leave: 3, wait: [300, 600] },
        moon_surface: { settle: 10, leave: 3, wait: [300, 600] },
        moon_station: { settle: 10, leave: 3, wait: [300, 600] }
    },
    // Seconds out of every place before the last one's music leaves
    outside: 5,
    // Seconds after a moment before a place's music starts again
    quiet: 60,
    // Seconds before a looping moment that something else stopped starts again
    again: 2,
    // Sound categories that count as music
    categories: ['MUSIC', 'RECORDS'],
    // Background music: the sounds a place's music replaces
    background: ['abza:music.', 'minecraft:music.']
}

// The server's orders for this client, a line each: 'play <moment> [seconds]', 'stop <moment or *>', 'win <moment>',
// 'place [name]'
global.ABZA_MUSIC_ORDERS = ''

function abzaMusic() {
    var $Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    var $SoundInstance = Java.loadClass('net.minecraft.client.resources.sounds.SoundInstance')
    var $SimpleSound = Java.loadClass('net.minecraft.client.resources.sounds.SimpleSoundInstance')
    var $TickingSound = Java.loadClass('net.minecraft.client.resources.sounds.TickableSoundInstance')
    var $ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var $DeathScreen = Java.loadClass('net.minecraft.client.gui.screens.DeathScreen')
    var $Stream = Java.loadClass('java.util.stream.Stream')
    var settings = global.ABZA_MUSIC
    var MOMENT = 'abza:moment.'
    var PLACE = 'abza:place.'
    var clock = 0       // ticks, paused ones left out
    var stage = null    // the moment while it plays
    var again = null    // a looping moment to start again: { name, at }
    var scene = null    // a place's music while it plays
    var fading = []     // music on its way out
    var place = ''      // where the server says the player is
    var held = ''       // the place whose music is in force
    var settling = 0    // ticks `place` has differed from `held`
    var next = {}       // by place: the clock from which its music may play
    var quiet = 0       // the clock from which any place's music may play
    var mourned = false // whether this death's music has played

    function isMusic(sound) {
        return settings.categories.indexOf(String(sound.getSource())) >= 0
    }

    function isOurs(id) {
        return id.indexOf(MOMENT) == 0 || id.indexOf(PLACE) == 0
    }

    function isBackground(id) {
        return settings.background.some(start => id.indexOf(start) == 0)
    }

    function isLiftoff(id) {
        return global.ABZA_LIFTOFF_MUSIC && id == global.ABZA_LIFTOFF_MUSIC.sound
    }

    // A playing sound and its channel in the sound engine, which `found` receives from the engine's own thread
    function voiceOf(name, sound, handle) {
        var found = $Stream.builder()
        handle.execute(found)
        return { name: name, sound: sound, handle: handle, found: found, channel: null, age: 0, from: clock, cut: 0,
            fadeStart: 0, fadeLength: 0 }
    }

    function fade(voice, seconds) {
        if (!voice.fadeLength) voice.fadeLength = Math.max(1, seconds * 1000)
    }

    // One tick of a playing sound: false once it has ended. Its channel is read six ticks after it was asked for, and
    // a fade starts once the channel is there
    function tickVoice(client, voice) {
        var manager = client.getSoundManager()
        if (voice.handle.isStopped() || !manager.getEngine().getSoundChannels().containsKey(voice.sound)) return false
        if (++voice.age == 6) {
            var channels = voice.found.build().toArray()
            if (channels.length > 0) voice.channel = channels[0]
        }
        if (!voice.fadeLength || voice.age < 6) return true
        if (!voice.fadeStart) voice.fadeStart = Date.now()
        var left = 1 - (Date.now() - voice.fadeStart) / voice.fadeLength
        if (left <= 0 || !voice.channel) {
            manager.stop(voice.sound)
            return false
        }
        var slider = client.options.getSoundSourceVolume(String(voice.sound.getSource()).toLowerCase())
        voice.channel.setVolume(Math.min(1, voice.sound.getVolume() * slider) * left * left)
        return true
    }

    // Starts a sound of ABZA's: its voice, or null where the game didn't play it
    function play(client, id, name, loop) {
        var engine = client.getSoundManager().getEngine()
        var sound = new $SimpleSound(new $ResourceLocation(id), 'music', 1, 1,
            $SoundInstance.createUnseededRandom(), !!loop, 0, 'none', 0, 0, 0, true)
        engine.play(sound)
        var handle = engine.getSoundChannels().get(sound)
        return handle ? voiceOf(name, sound, handle) : null
    }

    function waitOf(name) {
        var wait = settings.places[name].wait
        return clock + 20 * (wait[0] + Math.random() * (wait[1] - wait[0]))
    }

    function leaveScene(seconds) {
        if (!scene) return
        fade(scene, seconds)
        fading.push(scene)
        next[scene.name] = waitOf(scene.name)
        scene = null
    }

    function leaveStage(seconds) {
        if (!stage) return
        fade(stage, seconds)
        fading.push(stage)
        stage = null
        quiet = clock + 20 * settings.quiet
    }

    // Other music that is playing fades out: all of it, or only the background
    function hushOthers(client, seconds, all) {
        var manager = client.getSoundManager()
        var playing = []
        manager.getEngine().getSoundChannels().forEach((sound, handle) => {
            var id = String(sound.getLocation())
            if (isMusic(sound) && !isOurs(id) && (all || isBackground(id))) playing.push([sound, handle])
        })
        playing.forEach(entry => {
            if (fading.some(voice => voice.sound == entry[0])) return
            if (entry[0] instanceof $TickingSound) {
                manager.stop(entry[0])
                return
            }
            var voice = voiceOf('', entry[0], entry[1])
            fade(voice, seconds)
            fading.push(voice)
        })
    }

    function startMoment(client, name, seconds) {
        var moment = settings.moments[name]
        if (!moment || (moment.loop && stage && stage.name == name)) return
        leaveStage(moment.over)
        leaveScene(moment.over)
        hushOthers(client, moment.over, true)
        stage = play(client, MOMENT + name, name, moment.loop)
        again = !stage && moment.loop ? { name: name, at: clock + 20 * settings.again } : null
        if (stage && seconds && seconds < moment.full) stage.cut = 20 * Math.max(0, seconds - moment.leave)
    }

    function obey(client, order) {
        var name = order[1] || ''
        if (order[0] == 'play') startMoment(client, name, Number(order[2] || 0))
        if (order[0] == 'place') place = settings.places[name] ? name : ''
        if (order[0] == 'stop') {
            if (again && (name == '*' || again.name == name)) again = null
            if (stage && (name == '*' || stage.name == name)) leaveStage(settings.moments[stage.name].leave)
        }
        if (order[0] == 'win') {
            if (again && again.name == name) again = null
            if (stage && stage.name == name) startMoment(client, settings.moments[name].end, 0)
        }
    }

    function tickStage(client) {
        if (again && clock >= again.at) startMoment(client, again.name, 0)
        if (!stage) return
        var name = stage.name
        var moment = settings.moments[name]
        if (!tickVoice(client, stage)) {
            stage = null
            quiet = clock + 20 * settings.quiet
            if (moment.loop) again = { name: name, at: clock + 20 * settings.again }
        } else if (stage.cut && clock - stage.from >= stage.cut) leaveStage(moment.leave)
    }

    // Whether music that isn't background plays: a disc, or a mod's own
    function otherMusic(client) {
        var found = false
        client.getSoundManager().getEngine().getSoundChannels().forEach((sound, handle) => {
            if (!found && isMusic(sound) && !isBackground(String(sound.getLocation()))) found = true
        })
        return found
    }

    function tickPlace(client) {
        if (scene && !tickVoice(client, scene)) {
            next[scene.name] = waitOf(scene.name)
            scene = null
        }
        if (place == held) settling = 0
        else if (++settling >= 20 * (place ? settings.places[place].settle : settings.outside)) {
            if (scene) leaveScene(settings.places[scene.name].leave)
            held = place
            settling = 0
        }
        if (!held || scene || stage || again || clock % 20 != 0) return
        if (clock < quiet || clock < (next[held] || 0) || otherMusic(client)) return
        hushOthers(client, settings.places[held].leave, false)
        scene = play(client, PLACE + held, held, false)
        if (!scene) next[held] = waitOf(held)
    }

    function forget() {
        stage = null
        again = null
        scene = null
        fading = []
        place = ''
        held = ''
        settling = 0
        next = {}
        quiet = 0
        mourned = false
    }

    function tick() {
        var orders = String(global.ABZA_MUSIC_ORDERS)
        if (orders) global.ABZA_MUSIC_ORDERS = ''
        var client = $Minecraft.getInstance()
        if (!client.level) {
            forget()
            return
        }
        if (!client.isPaused()) clock++
        if (mourned && client.player && client.player.isAlive() && !(client.screen instanceof $DeathScreen)) mourned = false
        if (orders) {
            orders.split('\n').forEach(line => {
                if (line) obey(client, line.split(' '))
            })
        }
        if (fading.length) fading = fading.filter(voice => tickVoice(client, voice))
        tickStage(client)
        tickPlace(client)
    }

    // Any error ends ABZA's music and lets other music play
    function guarded(action) {
        try {
            action()
        } catch (error) {
            console.error('music.js: ' + error)
            var playing = [stage, scene].filter(voice => voice)
            forget()
            playing.forEach(voice => $Minecraft.getInstance().getSoundManager().stop(voice.sound))
        }
    }

    ForgeEvents.onEvent('net.minecraftforge.event.TickEvent$ClientTickEvent', event => {
        if (String(event.phase) == 'END') guarded(tick)
    })

    // While a moment plays no other music starts, and in a place no other background music
    ForgeEvents.onEvent('net.minecraftforge.client.event.sound.PlaySoundEvent', event => {
        if (!stage && !again && !held) return
        guarded(() => {
            var sound = event.getSound()
            if (!sound || !isMusic(sound)) return
            var id = String(sound.getLocation())
            if (isOurs(id) || isLiftoff(id)) return
            if (stage || again || isBackground(id)) event.setSound(null)
        })
    })

    ForgeEvents.onEvent('net.minecraftforge.client.event.ScreenEvent$Opening', event => {
        if (mourned || !(event.getNewScreen() instanceof $DeathScreen)) return
        mourned = true
        guarded(() => startMoment($Minecraft.getInstance(), 'death', 0))
    })
}

if (Platform.isClientEnvironment()) abzaMusic()
