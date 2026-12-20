// Class skill trees: experience for a kill by the creature's region and class, and the nodes that change how
// fast a player walks with a gun of their class in hand, each by the tag it puts on the player: a share added
// (stride), a share of what aiming and reloading take given back (hands), or of what the gun's weight takes
// (weight)
global.ABZA_SKILLS = {
    classes: ['pistol', 'smg', 'rifle', 'shotgun', 'sniper', 'mg'],
    points: 60,
    experience: {
        '1': { common: 5, mini: 20, boss: 125, final: 300 },
        '2': { common: 10, mini: 40, boss: 250, final: 600 },
        '3': { common: 20, mini: 80, boss: 500, final: 1200 },
        '5': { common: 40, mini: 160, boss: 1000, final: 2400 },
        '6': { common: 80, mini: 320, boss: 2000, final: 4800 },
        '7': { common: 160, mini: 640, boss: 4000, final: 9600 },
        '8': { common: 320, mini: 1280, boss: 8000, final: 19200 }
    },
    walk: {
        pistol: [
            { tag: 'abza_skill_pistol_walk_1', stride: 0.01 },
            { tag: 'abza_skill_pistol_walk_2', stride: 0.01 },
            { tag: 'abza_skill_pistol_walk_3', stride: 0.02 },
            { tag: 'abza_skill_pistol_walk_4', hands: 0.05 },
            { tag: 'abza_skill_pistol_walk_5', hands: 0.05 },
            { tag: 'abza_skill_pistol_walk_6', hands: 0.05 },
            { tag: 'abza_skill_pistol_walk_7', hands: 0.1 },
            { tag: 'abza_skill_pistol_walk_8', stride: 0.01 },
            { tag: 'abza_skill_pistol_walk_9', stride: 0.01 },
            { tag: 'abza_skill_pistol_walk_10', stride: 0.02 },
            { tag: 'abza_skill_pistol_walk_11', stride: 0.04 },
            { tag: 'abza_skill_pistol_walk_12', hands: 0.1 }
        ],
        smg: [
            { tag: 'abza_skill_smg_walk_1', stride: 0.01 },
            { tag: 'abza_skill_smg_walk_2', hands: 0.05 },
            { tag: 'abza_skill_smg_walk_3', hands: 0.1 },
            { tag: 'abza_skill_smg_walk_4', hands: 0.05 },
            { tag: 'abza_skill_smg_walk_5', stride: 0.01 },
            { tag: 'abza_skill_smg_walk_6', stride: 0.01 },
            { tag: 'abza_skill_smg_walk_7', stride: 0.02 },
            { tag: 'abza_skill_smg_walk_8', hands: 0.05 },
            { tag: 'abza_skill_smg_walk_9', stride: 0.01 },
            { tag: 'abza_skill_smg_walk_10', stride: 0.01 },
            { tag: 'abza_skill_smg_walk_11', stride: 0.04 },
            { tag: 'abza_skill_smg_walk_12', hands: 0.1 },
            { tag: 'abza_skill_smg_walk_13', stride: 0.15 }
        ],
        rifle: [
            { tag: 'abza_skill_rifle_walk_1', hands: 0.05 },
            { tag: 'abza_skill_rifle_walk_2', hands: 0.05 },
            { tag: 'abza_skill_rifle_walk_3', stride: 0.01 },
            { tag: 'abza_skill_rifle_walk_4', stride: 0.02 },
            { tag: 'abza_skill_rifle_walk_5', stride: 0.01 },
            { tag: 'abza_skill_rifle_walk_6', stride: 0.01 },
            { tag: 'abza_skill_rifle_walk_7', stride: 0.01 },
            { tag: 'abza_skill_rifle_walk_8', hands: 0.05 },
            { tag: 'abza_skill_rifle_walk_9', hands: 0.05 },
            { tag: 'abza_skill_rifle_walk_10', hands: 0.2 },
            { tag: 'abza_skill_rifle_walk_11', hands: 0.1 }
        ],
        shotgun: [
            { tag: 'abza_skill_shotgun_walk_1', hands: 0.05 },
            { tag: 'abza_skill_shotgun_walk_2', hands: 0.05 },
            { tag: 'abza_skill_shotgun_walk_3', stride: 0.01 },
            { tag: 'abza_skill_shotgun_walk_4', stride: 0.01 },
            { tag: 'abza_skill_shotgun_walk_5', stride: 0.01 },
            { tag: 'abza_skill_shotgun_walk_6', stride: 0.01 },
            { tag: 'abza_skill_shotgun_walk_7', hands: 0.05 },
            { tag: 'abza_skill_shotgun_walk_8', hands: 0.05 },
            { tag: 'abza_skill_shotgun_walk_9', hands: 0.1 },
            { tag: 'abza_skill_shotgun_walk_10', stride: 0.04 },
            { tag: 'abza_skill_shotgun_walk_11', stride: 0.02 }
        ],
        sniper: [
            { tag: 'abza_skill_sniper_walk_1', hands: 0.05 },
            { tag: 'abza_skill_sniper_walk_2', hands: 0.05 },
            { tag: 'abza_skill_sniper_walk_3', hands: 0.05 },
            { tag: 'abza_skill_sniper_walk_4', hands: 0.05 },
            { tag: 'abza_skill_sniper_walk_5', hands: 0.1 },
            { tag: 'abza_skill_sniper_walk_6', stride: 0.04 },
            { tag: 'abza_skill_sniper_walk_7', hands: 0.2 },
            { tag: 'abza_skill_sniper_walk_8', weight: 1 }
        ],
        mg: [
            { tag: 'abza_skill_mg_walk_1', stride: 0.01 },
            { tag: 'abza_skill_mg_walk_2', stride: 0.01 },
            { tag: 'abza_skill_mg_walk_3', hands: 0.05 },
            { tag: 'abza_skill_mg_walk_4', hands: 0.05 },
            { tag: 'abza_skill_mg_walk_5', hands: 0.05 },
            { tag: 'abza_skill_mg_walk_6', hands: 0.05 },
            { tag: 'abza_skill_mg_walk_7', hands: 0.1 },
            { tag: 'abza_skill_mg_walk_8', stride: 0.01 },
            { tag: 'abza_skill_mg_walk_9', stride: 0.01 },
            { tag: 'abza_skill_mg_walk_10', stride: 0.02 },
            { tag: 'abza_skill_mg_walk_11', stride: 0.04 },
            { tag: 'abza_skill_mg_walk_12', weight: 1 }
        ]
    }
}
