// The small cup and jars of Interloper's great room, hidden from JEI
JEIEvents.hideItems(event => {
  ['cup', 'jar_lidded', 'jar_fallen'].forEach(piece => event.hide(`abza_interloper:${piece}`))
})
