// Spore's Infected Scientist doesn't freeze: the cold of the Frozen Husks, a frozen tumor and a C.D.U. hurt every member of
// the tag, nested tags' members too, but the Scientist
ServerEvents.tags('entity_type', event => {
    var cold = event.get('minecraft:freeze_hurts_extra_types')
    var members = []
    cold.getObjectIds().forEach(id => { if (String(id) != 'spore:inf_hazmat') members.push(String(id)) })
    cold.removeAll()
    cold.add(members)
})
