// Lena's order at Eden's camp: the sapling in its glass box, set into the camp's empty frame when the order is handed in

// cells: each block and where, from the camp's north-west corner: east, up from its floor, south
const ABZA_EDEN_BOX = {
    quest: 6504,
    place: 'eden_camp',
    cells: [
        ['minecraft:dirt', [[6, 0, 13], [7, 0, 13]]],
        ['minecraft:cherry_sapling', [[6, 1, 13]]],
        ['mekanism:structural_glass', [
            [5, 1, 12], [6, 1, 12], [7, 1, 12], [8, 1, 12], [5, 1, 13], [8, 1, 13], [5, 1, 14], [6, 1, 14], [7, 1, 14], [8, 1, 14],
            [6, 2, 13], [7, 2, 13]
        ]]
    ]
}

function abzaSetEdenBox(server) {
    var place = ABZA_PLACES.find(one => one.id == ABZA_EDEN_BOX.place)
    var saved = abzaPlaceSaved(server, place.id)
    if (!saved) return
    var level = server.getLevel(place.dimension)
    var x = saved.getInt('x') - place.gate, y = saved.getInt('y') - 1, z = saved.getInt('z') - place.chunks[1] * 16
    ABZA_EDEN_BOX.cells.forEach(row => row[1].forEach(cell => level.getBlock(x + cell[0], y + cell[1], z + cell[2]).set(row[0])))
}

global.abzaEdenBoxTurnedIn = event => {
    if (event.quest.getId() == ABZA_EDEN_BOX.quest) abzaSetEdenBox(event.player.getMCEntity().server)
}

ServerEvents.loaded(event => {
    abzaListenOnce('edenBox', $AbzaOrderTurnedIn, 'abzaEdenBoxTurnedIn')
})
