-- The Mandrake's state machine: TaCZ's default movements. "static_bolt_caught" opens the mouth and lets the leaves sink; on a gun that is
-- already empty when it is drawn, it begins at the moment all of that is done.
local base = require("tacz_default_state_machine")

local DONE = 0.72       -- seconds into "static_bolt_caught" when the mouth hangs open and the leaves are down

local line, slot = base.STATIC_TRACK_LINE, base.BOLT_CAUGHT_TRACK
local drawn = {empty = false}

local function none(context)
    return not context:hasBulletInBarrel() and context:getAmmoCount() <= 0
end

function drawn.entry(this, context)
    drawn.empty = none(context)
    drawn.update(this, context)
end

function drawn.update(this, context)
    if (not drawn.empty) then
        return
    end
    local track = context:getTrack(line, slot)
    if (not none(context)) then
        drawn.empty = false
    elseif (not context:isStopped(track)) then
        context:setAnimationProgress(track, DONE, false)
        drawn.empty = false
    end
end

local M = setmetatable({drawn_state = drawn}, {__index = base})

function M:states()
    local all = base.states(self)
    all[#all + 1] = drawn
    return all
end

return M
