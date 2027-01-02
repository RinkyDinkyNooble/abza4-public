-- Reloads for a longer magazine: reload_tactical_xmag_1 to _3 and reload_empty_xmag_1 to _3 are played in place of the plain
-- two. on(base) gives a state machine that does it beside everything base does.
local M = {}

function M.on(base)
    local states = base.main_track_states
    local idle = setmetatable({}, {__index = states.idle})

    function idle.transition(this, context, input)
        local level = 0
        if (input == INPUT_RELOAD) then
            level = context:getMagExtentLevel()
        end
        if (level < 1 or level > 3) then
            return states.idle.transition(this, context, input)
        end
        local name = "reload_tactical_xmag_"
        if ((not context:hasBulletInBarrel()) and context:getAmmoCount() <= 0) then
            name = "reload_empty_xmag_"
        end
        context:runAnimation(name .. level, context:getTrack(base.STATIC_TRACK_LINE, base.MAIN_TRACK), false, PLAY_ONCE_STOP, 0.2)
        return this.main_track_states.idle
    end

    return setmetatable({main_track_states = setmetatable({idle = idle}, {__index = states})}, {__index = base})
end

return M
