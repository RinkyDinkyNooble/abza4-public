-- The last army's reloads with a longer magazine fitted: on(base, moves) gives a state machine that plays, from the second size on,
-- the movement's other version, where the hand holds the magazine farther down ("reload_empty_long" for "reload_empty").
-- moves: the movements that have one
local LONG = 2          -- the magazine's size from which it is played

local M = {}

function M.on(base, moves)
    local idle = setmetatable({}, {__index = base.main_track_states.idle})

    local function play(context, name)
        if (context:getMagExtentLevel() < LONG) then
            return false
        end
        if (not context:hasBulletInBarrel() and context:getAmmoCount() <= 0) then
            name = name .. "_empty"
        elseif (name == "reload") then
            name = "reload_tactical"
        end
        if (not moves[name]) then
            return false
        end
        context:runAnimation(name .. "_long", context:getTrack(base.STATIC_TRACK_LINE, base.MAIN_TRACK), false, PLAY_ONCE_STOP, 0.2)
        return true
    end

    function idle.transition(this, context, input)
        if (input == INPUT_RELOAD and play(context, "reload")) then
            return this.main_track_states.idle
        end
        if (input == INPUT_INSPECT and context:getAimingProgress() < 1 and play(context, "inspect")) then
            return this.main_track_states.inspect
        end
        return base.main_track_states.idle.transition(this, context, input)
    end

    return setmetatable({
        main_track_states = setmetatable({idle = idle}, {__index = base.main_track_states})
    }, {__index = base})
end

return M
