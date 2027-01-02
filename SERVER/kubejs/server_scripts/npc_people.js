// priority: 10
// The people /spawnNPC deals (npcs.js) and the places they stand in (npc_talk.js)
//
// ABZA_NPC_PEOPLE, by name: here those whose talk is dialogs of CustomNPCs; npc_talk.js adds everybody else's
//   dialogs  their dialogs by slot (an NPC shows the first available one)
//   suits    who can be given them: shop (an NPC with a market), guard (with a kit), hire (a guard for hire),
//            talk (none of these)
//   first    given before the group's others
//   shared   given to any number of NPCs in one place
// ABZA_NPC_GROUPS: each group's people
// ABZA_NPC_GIVEN: the group an NPC placed without /spawnNPC's people is given from, by its dialogs, or by its
// lines when it has no dialogs
// ABZA_NPC_TAKES: by their lines, the quest every NPC with them takes in once it is done (npc_talk.js)
// ABZA_TALK_PLACES: the places people stand in: what a quest log calls them, their tier, whether they stand once in
//   a world; how their people are known (spot: by the unique place they stand in; lines, markets: by their own;
//   cast: the named characters; dimension); the jobs open at a time, the days from one done to the next
// ABZA_TALK_FAMILIES: the tempers of each family; ABZA_TALK_APART: tags that can't both be true of one person
// ABZA_TALK: the collections' tables (npc_talk_<collection>.js); ABZA_TALK_LANG: by language, each text in it
const ABZA_TALK = {}, ABZA_TALK_LANG = {}
const ABZA_NPC_PEOPLE = {
    work_t1: { dialogs: [1400, 1410], suits: ["guard", "talk"], first: true },
    work_t2: { dialogs: [2400, 2410], suits: ["guard", "talk"], first: true },
    work_t3: { dialogs: [3400, 3410], suits: ["guard", "talk"], first: true },
    moon_crew: { dialogs: [4900, 4910], suits: ["talk"], shared: true },
}
const ABZA_NPC_GROUPS = {
    survivor: ["work_t1", "salt_seller", "immune", "coin_toss", "reporter", "knee", "night_ears", "dog_walker", "policyholder", "teacher", "tally_keeper", "bad_shoulder"],
    survivor_t2: ["work_t2", "warm_hands", "dressmaker", "gloves", "digger_driver", "shut_door", "roof_watcher"],
    survivor_t3: ["work_t3", "lamp_counter", "doctor", "coach_driver"],
    prospero: ["rower", "night_watch", "towel_folder", "map_reader"],
    station: ["laundry", "soil", "grateful"],
    crew: ["moon_crew"],
    camp: ["volunteer"],
}
const ABZA_NPC_GIVEN = {
    dialogs: { survivor: "survivor", survivor_t2: "survivor_t2", survivor_t3: "survivor_t3", crew: "station", camp: "camp" },
    lines: { survivor: "survivor", survivor_t2: "survivor_t2", survivor_t3: "survivor_t3", prospero: "prospero", crew: "crew" },
}
const ABZA_NPC_TAKES = { survivor: 1401, survivor_t2: 2401, survivor_t3: 3401 }
const ABZA_TALK_PLACES = {
    prospero: { name: "Prospero", tier: 1, once: true, lines: ["prospero"], cast: ["ines", "ruth", "teddy", "bram"], jobs: 3, rest: 2 },
    t1_holdout: { name: "a holdout", tier: 1, lines: ["survivor"] },
    t1_bunker: { name: "the bunker", tier: 1, lines: ["everwell"] },
    lena_camp: { name: "Lena's camp", tier: 2, once: true, spot: true, lines: ["survivor_t2"], jobs: 3, rest: 2 },
    t2_holdout: { name: "a holdout", tier: 2, lines: ["survivor_t2"] },
    airfield: { name: "the airfield", tier: 3, once: true, spot: true, lines: ["corps", "survivor_t3"], jobs: 3, rest: 2 },
    t3_holdout: { name: "a post", tier: 3, lines: ["survivor_t3", "corps"] },
    station: { name: "the station", tier: 4, once: true, spot: true, lines: ["crew"], markets: ["crew_t4"], jobs: 3, rest: 2 },
    moon_city: { name: "the Moon", tier: 4, lines: ["crew"], markets: ["crew_t4"] },
    cinder_camp: { name: "Cinder's camp", tier: 5, once: true, spot: true, lines: ["camp"], dimension: "abza:cinder", jobs: 3, rest: 2 },
    eden_camp: { name: "Eden's camp", tier: 6, once: true, spot: true, lines: ["camp"], dimension: "abza:eden", jobs: 3, rest: 2 },
    umbra_camp: { name: "Umbra's camp", tier: 7, once: true, spot: true, lines: ["camp"], dimension: "abza:umbra", jobs: 3, rest: 2 },
    interloper_camp: { name: "Interloper's camp", tier: 8, once: true, spot: true, lines: ["camp"], dimension: "abza:interloper", jobs: 3, rest: 2 },
}
const ABZA_TALK_FAMILIES = {
    short: ["counter", "plain", "watcher"],
    warm: ["host", "teller", "confessor"],
    sharp: ["arguer", "bargainer", "grumbler"],
    uneasy: ["worrier", "joker", "believer"],
}
const ABZA_TALK_APART = [["family", "alone"], ["local", "far"], ["fought", "never fought"]]
