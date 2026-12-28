// The questbook's last step, "The End, for Now": ticking it rolls the credits for the player who ticked it
// (client_scripts/credits_quest.js)
FTBQuestsEvents.completed('5448BFC95A8E589A', event => {
    var player = event.player
    if (player) player.sendData('abza_credits', {})
})
