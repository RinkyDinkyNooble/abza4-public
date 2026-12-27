// Commands that mods register for every player, limited to operators (permission level 2), and the order by which an eYe
// Tree or eYe Satellite removes every dropped item in every dimension, stopped

const ABZA_OPERATOR_COMMAND_PREFIXES = ['entomophobia:', 'tfth:', 'phayriosis_', 'testcode']

ServerEvents.command(event => {
    var name = String(event.getCommandName())
    if (!ABZA_OPERATOR_COMMAND_PREFIXES.some(prefix => name.startsWith(prefix))) return
    var source = event.getParseResults().getContext().getSource()
    if (source.hasPermission(2)) return
    source.sendFailure(Text.red('Only operators can use this command.'))
    event.cancel()
})

// The creature's own order comes from no entity and has no name; an operator's, the console's and a command block's do
ServerEvents.command('kill', event => {
    if (String(event.getInput()) != 'kill @e[type=item]') return
    var sender = event.getParseResults().getContext().getSource()
    if (!sender.getEntity() && String(sender.getTextName()) == '') event.cancel()
})
