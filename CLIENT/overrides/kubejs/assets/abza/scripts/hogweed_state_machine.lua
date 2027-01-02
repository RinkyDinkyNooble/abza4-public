-- The Hogweed's state machine: TaCZ's default movements, and the sap in the glass, which stands as high as the share of the rounds left:
-- of a full magazine, or of all it was last fed with when a round in the barrel makes that one more.
-- The animation "left" runs from an empty glass (its start) to a full one (its end) and is held at that share.
local base = require("tacz_default_state_machine")

local LENGTH = 10       -- seconds the animation "left" is long
local FULL = 0.999      -- just short of its end
local RISE = 0.45       -- seconds from empty to full when rounds go in
local FALL = 0.60       -- and from full to empty

local line, slot = base.STATIC_TRACK_LINE, base.PRE_PARALLEL_TRACK_1
local sap = {now = 0, last = 0, left = 0, full = 0}

local function share(context)
    local left = context:getAmmoCount()
    if (context:hasBulletInBarrel()) then
        left = left + 1
    end
    if (left > sap.left) then
        sap.full = left
    end
    sap.left = left
    local most = math.max(context:getMaxAmmoCount(), sap.full)
    if (most <= 0) then
        return 0
    end
    return math.max(0, math.min(1, left / most))
end

local function show(context)
    local track = context:getTrack(line, slot)
    if (context:isStopped(track)) then
        context:runAnimation("left", track, false, PLAY_ONCE_HOLD, 0)
        context:pauseAnimation(track)
    end
    context:setAnimationProgress(track, sap.now * FULL * LENGTH, false)
end

function sap.entry(this, context)
    sap.left = 0
    sap.now = share(context)
    sap.last = context:getCurrentTimestamp()
    show(context)
end

function sap.update(this, context)
    local time = context:getCurrentTimestamp()
    local passed = math.max(0, time - sap.last) / 1000
    local goal = share(context)
    sap.last = time
    if (sap.now < goal) then
        sap.now = math.min(goal, sap.now + passed / RISE)
    else
        sap.now = math.max(goal, sap.now - passed / FALL)
    end
    show(context)
end

local M = setmetatable({sap_state = sap}, {__index = base})

function M:states()
    local all = base.states(self)
    all[#all + 1] = sap
    return all
end

return M
