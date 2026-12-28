// The credits screen, opened when the server says the questbook's last step was ticked (Custom Credits' own command)
NetworkEvents.dataReceived('abza_credits', event => {
    Java.loadClass('com.serilum.customcredits_common_forge.cmds.CommandCredits').show()
})
