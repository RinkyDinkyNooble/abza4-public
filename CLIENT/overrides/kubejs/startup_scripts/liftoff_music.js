// Music for a player's first lift-off: it starts with the rocket's countdown, plays alone, and fades out when the
// player leaves the rocket or reaches the planet screen. server_scripts/liftoff_music.js says when it starts,
// client_scripts/liftoff_music.js passes that on, and this file plays it (client only)
global.ABZA_LIFTOFF_MUSIC = {
    // The track, from sounds.json
    sound: 'abza_liftoff:liftoff',
    // The track's volume under the player's music slider (0 to 1)
    volume: 1,
    // Ticks left on the rocket's countdown when the track starts: 200 is the countdown's start, 0 is ignition
    countdown: 200,
    // Seconds the music already playing takes to fade out when the track starts
    fadeOthers: 1.5,
    // Seconds the track takes to fade out when the player leaves the rocket, or on /liftoffMusic stop
    fadeLeave: 2,
    // Seconds the track takes to fade out when the planet screen opens
    fadePlanets: 3,
    // Sound categories that count as music: they give way to the track and stay silent until it ends
    categories: ['MUSIC', 'RECORDS']
}

// The server's latest order for this client: 'start <rocket's entity id>' (-1 without a rocket), 'stop', or ''
global.ABZA_LIFTOFF_ORDER = ''

function abzaLiftoffMusic() {
    var $Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    var $SoundInstance = Java.loadClass('net.minecraft.client.resources.sounds.SoundInstance')
    var $SimpleSound = Java.loadClass('net.minecraft.client.resources.sounds.SimpleSoundInstance')
    var $TickingSound = Java.loadClass('net.minecraft.client.resources.sounds.TickableSoundInstance')
    var $ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var $Stream = Java.loadClass('java.util.stream.Stream')
    var settings = global.ABZA_LIFTOFF_MUSIC
    var $PlanetsScreen = null
    var track = null    // the track while it plays
    var others = []     // the music giving way to it

    function isMusic(sound) {
        return settings.categories.indexOf(String(sound.getSource())) >= 0
    }

    // A playing sound and its channel in the sound engine, which `found` receives from the engine's own thread
    function voiceOf(sound, handle) {
        var found = $Stream.builder()
        handle.execute(found)
        return { sound: sound, handle: handle, found: found, channel: null, age: 0, fadeStart: 0, fadeLength: 0 }
    }

    function fade(voice, seconds) {
        voice.fadeLength = Math.max(1, seconds * 1000)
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

    function start(client, rocket) {
        var manager = client.getSoundManager()
        var channels = manager.getEngine().getSoundChannels()
        var playing = []
        $PlanetsScreen = Java.loadClass('earth.terrarium.adastra.client.screens.PlanetsScreen')
        channels.forEach((sound, handle) => {
            if (isMusic(sound)) playing.push([sound, handle])
        })
        others = []
        playing.forEach(entry => {
            if (entry[0] instanceof $TickingSound) {
                manager.stop(entry[0])
                return
            }
            var voice = voiceOf(entry[0], entry[1])
            fade(voice, settings.fadeOthers)
            others.push(voice)
        })
        var sound = new $SimpleSound(new $ResourceLocation(settings.sound), 'music', settings.volume, 1,
            $SoundInstance.createUnseededRandom(), false, 0, 'none', 0, 0, 0, true)
        track = null
        manager.getEngine().play(sound)
        var handle = channels.get(sound)
        if (!handle) return
        track = voiceOf(sound, handle)
        track.rocket = rocket
        track.seated = false
    }

    // Whether the player is in the track's rocket (two seconds are left for the game to seat them)
    function inRocket(client) {
        if (track.rocket < 0) return true
        var vehicle = client.player && client.player.isAlive() ? client.player.getVehicle() : null
        if (vehicle && vehicle.getId() == track.rocket) {
            track.seated = true
            return true
        }
        return !track.seated && track.age < 40
    }

    function tick() {
        var order = String(global.ABZA_LIFTOFF_ORDER)
        if (!order && !track && !others.length) return
        global.ABZA_LIFTOFF_ORDER = ''
        var client = $Minecraft.getInstance()
        if (!client.level) {
            track = null
            others = []
            return
        }
        if (order == 'stop' && track && !track.fadeLength) fade(track, settings.fadeLeave)
        if (order.indexOf('start') == 0) start(client, Number(order.substring(6)))
        if (track && !track.fadeLength) {
            if (client.screen && client.screen instanceof $PlanetsScreen) fade(track, settings.fadePlanets)
            else if (!inRocket(client)) fade(track, settings.fadeLeave)
        }
        others = others.filter(voice => tickVoice(client, voice))
        if (track && !tickVoice(client, track)) track = null
    }

    // Any error ends the track and lets other music play
    function guarded(action) {
        try {
            action()
        } catch (error) {
            console.error('liftoff_music.js: ' + error)
            var sound = track ? track.sound : null
            track = null
            others = []
            if (sound) $Minecraft.getInstance().getSoundManager().stop(sound)
        }
    }

    ForgeEvents.onEvent('net.minecraftforge.event.TickEvent$ClientTickEvent', event => {
        if (String(event.phase) == 'END') guarded(tick)
    })

    // While the track plays, no other music starts
    ForgeEvents.onEvent('net.minecraftforge.client.event.sound.PlaySoundEvent', event => {
        if (!track) return
        guarded(() => {
            var sound = event.getSound()
            if (sound && isMusic(sound) && String(sound.getLocation()) != settings.sound) event.setSound(null)
        })
    })
}

if (Platform.isClientEnvironment()) abzaLiftoffMusic()
