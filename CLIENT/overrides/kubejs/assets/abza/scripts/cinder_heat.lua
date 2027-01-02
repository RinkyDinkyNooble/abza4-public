-- The fire of Cinder's guns, shown by the rounds left: the animation "heat" runs from cold (its start) to white-hot (its end),
-- and stands at the share of the magazine that is full. on(base) gives a state machine that does it beside everything base does.
local LENGTH = 10       -- seconds the animation "heat" is long
local FULL = 0.999      -- just short of its end
local RISE = 0.45       -- seconds from cold to white-hot when rounds go in
local FALL = 0.15       -- and back, when they are gone
local WAIT = 0.6        -- seconds a shot is counted before the magazine's own count shows it

local M = {}

local function rounds(context)
    local left = context:getAmmoCount()
    if (context:hasBulletInBarrel()) then
        left = left + 1
    end
    return left
end

local function share(context, left)
    local most = context:getMaxAmmoCount()
    if (most <= 0) then
        return 0
    end
    return math.max(0, math.min(1, left / most))
end

function M.on(base)
    local line, slot = base.STATIC_TRACK_LINE, base.PRE_PARALLEL_TRACK_1
    local heat = {now = 0, last = 0, seen = 0, shots = 0, shot = 0}

    local function show(context)
        local track = context:getTrack(line, slot)
        if (context:isStopped(track)) then
            context:runAnimation("heat", track, false, PLAY_ONCE_HOLD, 0)
            context:pauseAnimation(track)
        end
        context:setAnimationProgress(track, heat.now * FULL * LENGTH, false)
    end

    function heat.entry(this, context)
        heat.seen = rounds(context)
        heat.shots = 0
        heat.now = share(context, heat.seen)
        heat.last = context:getCurrentTimestamp()
        show(context)
    end

    function heat.update(this, context)
        local time = context:getCurrentTimestamp()
        local passed = math.max(0, time - heat.last) / 1000
        heat.last = time
        local left = rounds(context)
        if (left ~= heat.seen) then
            heat.shots = math.max(0, heat.shots - math.max(0, heat.seen - left))
            if (left > heat.seen) then
                heat.shots = 0
            end
            heat.seen = left
        end
        if (time - heat.shot > WAIT * 1000) then
            heat.shots = 0
        end
        local goal = share(context, left - heat.shots)
        if (heat.now < goal) then
            heat.now = math.min(goal, heat.now + passed / RISE)
        else
            heat.now = math.max(goal, heat.now - passed / FALL)
        end
        show(context)
    end

    function heat.transition(this, context, input)
        if (input == INPUT_SHOOT) then
            heat.shots = heat.shots + 1
            heat.shot = context:getCurrentTimestamp()
        end
    end

    local machine = setmetatable({heat_state = heat}, {__index = base})

    function machine:states()
        local all = base.states(self)
        all[#all + 1] = heat
        return all
    end

    return machine
end

return M
