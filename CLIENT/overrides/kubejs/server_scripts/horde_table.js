// Horde nights: each Earth region's biome tag, the ladder's length, the hordes counted in a region (enough for
// the slowest pace to reach the top), each difficulty's pace (hordes faced for each step, steps above step 1
// at the start) and each table's wave size, length in ticks, start and end messages, runners' share of the
// commons and extra health (interval: the ticks between its waves, where they aren't Hordes' own); an event table
// (event) is started by a script and isn't a horde night; nights: the big ones, by the nights a player has survived,
// the coming one included, each with a table in every region (<region>_night_<n>)
global.ABZA_HORDES = {
    steps: 8,
    counted: 15,
    pace: {"easy": [2, 0], "normal": [1, 0], "hard": [1, 1]},
    regions: {"abza:tier1": "t1", "abza:tier2": "t2", "abza:tier3": "t3"},
    nights: [10, 25, 50, 100],
    tables: {
        "abza:t1_1": {"amount": 3, "duration": 3000, "runners": 0, "health": 0, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_2": {"amount": 8, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_3": {"amount": 12, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_4": {"amount": 15, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_5": {"amount": 20, "duration": 6000, "runners": 0.15, "health": 0, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_6": {"amount": 20, "duration": 6000, "runners": 0.2, "health": 0, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_7": {"amount": 20, "duration": 6000, "runners": 0.3, "health": 0.25, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_8": {"amount": 20, "duration": 6000, "runners": 0.4, "health": 0.5, "start": "message.abza.horde.t1.start", "end": "message.abza.horde.t1.end"},
        "abza:t1_night_10": {"amount": 20, "duration": 6000, "interval": 750, "runners": 0.4, "health": 0.5, "start": "message.abza.horde.night_10.start", "end": "message.abza.horde.night_10.end"},
        "abza:t1_night_25": {"amount": 18, "duration": 6000, "interval": 600, "runners": 0.5, "health": 0.75, "start": "message.abza.horde.night_25.start", "end": "message.abza.horde.night_25.end"},
        "abza:t1_night_50": {"amount": 20, "duration": 6000, "interval": 600, "runners": 0.6, "health": 1.0, "start": "message.abza.horde.night_50.start", "end": "message.abza.horde.night_50.end"},
        "abza:t1_night_100": {"amount": 20, "duration": 6000, "interval": 500, "runners": 0.75, "health": 1.5, "start": "message.abza.horde.night_100.start", "end": "message.abza.horde.night_100.end"},
        "abza:t1_arrive": {"amount": 12, "duration": 3000, "runners": 0, "health": 0, "start": "message.abza.horde.arrive.start", "end": "message.abza.horde.arrive.end", "event": true},
        "abza:t1_escape": {"amount": 15, "duration": 2000, "runners": 0.15, "health": 0, "start": "message.abza.horde.escape.start", "end": "message.abza.horde.escape.end", "event": true},
        "abza:t2_1": {"amount": 3, "duration": 3000, "runners": 0, "health": 0, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_2": {"amount": 8, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_3": {"amount": 12, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_4": {"amount": 15, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_5": {"amount": 20, "duration": 6000, "runners": 0.15, "health": 0, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_6": {"amount": 20, "duration": 6000, "runners": 0.2, "health": 0, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_7": {"amount": 20, "duration": 6000, "runners": 0.3, "health": 0.25, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_8": {"amount": 20, "duration": 6000, "runners": 0.4, "health": 0.5, "start": "message.abza.horde.t2.start", "end": "message.abza.horde.t2.end"},
        "abza:t2_night_10": {"amount": 20, "duration": 6000, "interval": 750, "runners": 0.4, "health": 0.5, "start": "message.abza.horde.night_10.start", "end": "message.abza.horde.night_10.end"},
        "abza:t2_night_25": {"amount": 18, "duration": 6000, "interval": 600, "runners": 0.5, "health": 0.75, "start": "message.abza.horde.night_25.start", "end": "message.abza.horde.night_25.end"},
        "abza:t2_night_50": {"amount": 20, "duration": 6000, "interval": 600, "runners": 0.6, "health": 1.0, "start": "message.abza.horde.night_50.start", "end": "message.abza.horde.night_50.end"},
        "abza:t2_night_100": {"amount": 20, "duration": 6000, "interval": 500, "runners": 0.75, "health": 1.5, "start": "message.abza.horde.night_100.start", "end": "message.abza.horde.night_100.end"},
        "abza:t2_arrive": {"amount": 12, "duration": 3000, "runners": 0, "health": 0, "start": "message.abza.horde.arrive.start", "end": "message.abza.horde.arrive.end", "event": true},
        "abza:t2_escape": {"amount": 15, "duration": 2000, "runners": 0.15, "health": 0, "start": "message.abza.horde.escape.start", "end": "message.abza.horde.escape.end", "event": true},
        "abza:t3_1": {"amount": 2, "duration": 3000, "runners": 0, "health": 0, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_2": {"amount": 5, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_3": {"amount": 8, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_4": {"amount": 10, "duration": 6000, "runners": 0, "health": 0, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_5": {"amount": 13, "duration": 6000, "runners": 0.15, "health": 0, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_6": {"amount": 13, "duration": 6000, "runners": 0.2, "health": 0, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_7": {"amount": 13, "duration": 6000, "runners": 0.3, "health": 0.25, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_8": {"amount": 13, "duration": 6000, "runners": 0.4, "health": 0.5, "start": "message.abza.horde.t3.start", "end": "message.abza.horde.t3.end"},
        "abza:t3_night_10": {"amount": 13, "duration": 6000, "interval": 750, "runners": 0.4, "health": 0.5, "start": "message.abza.horde.night_10.start", "end": "message.abza.horde.night_10.end"},
        "abza:t3_night_25": {"amount": 12, "duration": 6000, "interval": 600, "runners": 0.5, "health": 0.75, "start": "message.abza.horde.night_25.start", "end": "message.abza.horde.night_25.end"},
        "abza:t3_night_50": {"amount": 13, "duration": 6000, "interval": 600, "runners": 0.6, "health": 1.0, "start": "message.abza.horde.night_50.start", "end": "message.abza.horde.night_50.end"},
        "abza:t3_night_100": {"amount": 13, "duration": 6000, "interval": 500, "runners": 0.75, "health": 1.5, "start": "message.abza.horde.night_100.start", "end": "message.abza.horde.night_100.end"},
        "abza:t3_arrive": {"amount": 8, "duration": 3000, "runners": 0, "health": 0, "start": "message.abza.horde.arrive.start", "end": "message.abza.horde.arrive.end", "event": true},
        "abza:t3_escape": {"amount": 10, "duration": 2000, "runners": 0.15, "health": 0, "start": "message.abza.horde.escape.start", "end": "message.abza.horde.escape.end", "event": true}
    }
}

// Runners: a slow walker's speed (at most slow) times factor, to at most top, and its health changed by
// health; share: each region's share of runners among its commons outside hordes
global.ABZA_RUNNERS = {"slow": 0.25, "factor": 1.7, "top": 0.36, "health": -0.3, "share": {"1": 0.1}}
