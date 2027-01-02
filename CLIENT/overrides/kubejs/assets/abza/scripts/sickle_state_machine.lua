-- The Sickle: TaCZ's default movements, and a reload with rounds left for each number of rounds fired
local base = require("tacz_default_state_machine")
local states = base.main_track_states
local idle = setmetatable({}, {__index = states.idle})
local reloads = {"reload_tactical_1", "reload_tactical_2", "reload_tactical", "reload_tactical_4", "reload_tactical_5"}

function idle.transition(this, context, input)
    local name = nil
    if (input == INPUT_RELOAD and context:getAmmoCount() > 0) then
        name = reloads[context:getMaxAmmoCount() - context:getAmmoCount()]
    end
    if (not name) then
        return states.idle.transition(this, context, input)
    end
    context:runAnimation(name, context:getTrack(base.STATIC_TRACK_LINE, base.MAIN_TRACK), false, PLAY_ONCE_STOP, 0.2)
    return this.main_track_states.idle
end

return setmetatable({main_track_states = setmetatable({idle = idle}, {__index = states})}, {__index = base})
