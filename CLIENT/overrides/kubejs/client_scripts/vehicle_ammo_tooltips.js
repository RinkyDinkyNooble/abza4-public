// The vehicles that fire each shell, missile, rocket and bomb, under its tier

// Vehicle names that are words: their lang keys
const VEHICLE_WORDS = {"Mortar": "entity.superbwarfare.mortar", "Rocket Pickup": "tooltip.abza.vehicle.rocket_pickup", "TOW Pickup": "tooltip.abza.vehicle.tow_pickup"}

// [the lines of names, the ammo those vehicles fire]
const FIRED_BY = [
    [[["A-10", "J-16", "Mi-28"]], [
        'abza:cinder_large_ag_missile', 'abza:eden_large_ag_missile', 'abza:interloper_large_ag_missile',
        'abza:umbra_large_ag_missile', 'superbwarfare:large_anti_ground_missile',
    ]],
    [[["AC-130H", "BL-132", "FH-77BW", "M1A2", "Mk 42", "Mle 1934"], ["PLZ-05", "T-90A", "YX-100", "ZTZ-99A"]], [
        'abza:cinder_large_ap_shell', 'abza:cinder_large_he_shell', 'abza:eden_large_ap_shell',
        'abza:eden_large_he_shell', 'abza:interloper_large_ap_shell', 'abza:interloper_large_he_shell',
        'abza:umbra_large_ap_shell', 'abza:umbra_large_he_shell', 'superbwarfare:large_shell_ap',
        'superbwarfare:large_shell_he',
    ]],
    [[["A-10", "Kirov"]], [
        'abza:cinder_large_bomb', 'abza:eden_large_bomb', 'abza:interloper_large_bomb',
        'abza:umbra_large_bomb', 'superbwarfare:large_aerial_bomb',
    ]],
    [[["LAV-AD", "Mi-28"]], [
        'abza:cinder_medium_aa_missile', 'abza:eden_medium_aa_missile', 'abza:interloper_medium_aa_missile',
        'abza:umbra_medium_aa_missile', 'superbwarfare:medium_anti_air_missile',
    ]],
    [[["BMP-2", "LAV-25", "M2 Bradley", "Mi-28", "TOW", "TOW Pickup"]], [
        'abza:cinder_medium_ag_missile', 'abza:eden_medium_ag_missile', 'abza:interloper_medium_ag_missile',
        'abza:umbra_medium_ag_missile', 'superbwarfare:medium_anti_ground_missile',
    ]],
    [[["AC-130H"]], [
        'abza:cinder_medium_ap_shell', 'abza:cinder_medium_he_shell', 'abza:eden_medium_ap_shell',
        'abza:eden_medium_he_shell', 'abza:interloper_medium_ap_shell', 'abza:interloper_medium_he_shell',
        'abza:umbra_medium_ap_shell', 'abza:umbra_medium_he_shell', 'superbwarfare:medium_shell_ap',
        'superbwarfare:medium_shell_he',
    ]],
    [[["A-10", "Ju 87"]], [
        'abza:cinder_medium_bomb', 'abza:eden_medium_bomb', 'abza:interloper_medium_bomb',
        'abza:umbra_medium_bomb', 'superbwarfare:medium_aerial_bomb',
    ]],
    [[["LAV-AD"]], [
        'abza:cinder_small_aa_shell', 'abza:eden_small_aa_shell', 'abza:interloper_small_aa_shell',
        'abza:umbra_small_aa_shell', 'superbwarfare:small_shell_aa',
    ]],
    [[["A-10", "AC-130H", "AH-6", "BMP-2", "H/PJ-11", "J-16", "LAV-25"], ["LAV-150", "M2 Bradley", "Mi-28", "YX-100"]], [
        'abza:cinder_small_ap_shell', 'abza:cinder_small_he_shell', 'abza:eden_small_ap_shell',
        'abza:eden_small_he_shell', 'abza:interloper_small_ap_shell', 'abza:interloper_small_he_shell',
        'abza:umbra_small_ap_shell', 'abza:umbra_small_he_shell', 'superbwarfare:small_shell_ap',
        'superbwarfare:small_shell_he',
    ]],
    [[["Ju 87"]], [
        'abza:cinder_small_bomb', 'abza:eden_small_bomb', 'abza:interloper_small_bomb',
        'abza:umbra_small_bomb', 'superbwarfare:small_aerial_bomb',
    ]],
    [[["A-10", "AH-6", "Mi-28"]], [
        'abza:cinder_small_rocket', 'abza:eden_small_rocket', 'abza:interloper_small_rocket',
        'abza:umbra_small_rocket', 'superbwarfare:small_rocket',
    ]],
    [[["BL-132", "FH-77BW", "Mk 42", "Mle 1934", "PLZ-05"]], [
        'superbwarfare:large_shell_cm', 'superbwarfare:large_shell_wp',
    ]],
    [[["M1A2", "T-90A", "YX-100", "ZTZ-99A"]], [
        'superbwarfare:large_shell_gs',
    ]],
    [[["Rocket Pickup", "Type 63"]], [
        'superbwarfare:medium_rocket_ap', 'superbwarfare:medium_rocket_cm', 'superbwarfare:medium_rocket_he',
    ]],
    [[["Mortar"]], [
        'superbwarfare:mortar_shell', 'superbwarfare:mortar_shell_smoke', 'superbwarfare:mortar_shell_wp',
    ]],
    [[["BMP-2", "LAV-25", "LAV-150", "M2 Bradley", "YX-100"]], [
        'superbwarfare:small_shell_gs',
    ]],
    [[["YX-100"]], [
        'superbwarfare:swarm_drone',
    ]],
]
const DRONE_ROCKETS = ["superbwarfare:rpg_rocket_standard", "superbwarfare:rpg_rocket_tbg"]

function vehicleNames(names, more) {
    var line = Text.empty()
    names.forEach((name, i) => {
        if (i > 0) line = line.append(Text.of(', '))
        line = line.append(VEHICLE_WORDS[name] ? Text.translate(VEHICLE_WORDS[name]) : Text.of(name))
    })
    return more ? line.append(Text.of(',')) : line
}

ItemEvents.tooltip(event => {
    FIRED_BY.forEach(row => {
        event.add(row[1], row[0].map((names, i) => {
            var line = vehicleNames(names, i < row[0].length - 1)
            return Text.gray(i == 0 ? Text.translate('tooltip.abza.fired_by', line) : line)
        }))
    })
    event.add(DRONE_ROCKETS, Text.gray(Text.translate('tooltip.abza.carried_by', Text.translate('entity.superbwarfare.drone'))))
})
