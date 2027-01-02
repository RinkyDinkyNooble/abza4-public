-- The rounds Interloper's guns carry in plain sight. The animation "rounds" has a second for each of them: what its shot does to it.
-- It stands at as many seconds as rounds are gone, and runs on by one with every shot.
-- on(base) gives a state machine that does it beside everything base does. A gun's display gives, as state_machine_param:
--   shown: the rounds "rounds" begins with
--   spend: seconds in which a shot uses its round up
--   fresh_tactical, fresh_empty: seconds into each reload when the new rounds come in sight
--   drop_tactical (if it has one): seconds into a reload with rounds left when the last few are out of sight, if fewer are left than shown
local WAIT = 0.6        -- seconds a shot is counted before the magazine's own count shows it
local LATE = 3          -- seconds the new rounds stand before the magazine's own count must show them
local INTO = 0.002      -- just past the end of the last shot

local M = {}

local function rounds(context)
    local left = context:getAmmoCount()
    if (context:hasBulletInBarrel()) then
        left = left + 1
    end
    return left
end

function M.on(base)
    local line, slot = base.STATIC_TRACK_LINE, base.PRE_PARALLEL_TRACK_1
    local tally = {now = 0, last = 0, seen = 0, shots = 0, shot = 0, fresh = 0, drop = 0, loading = false}

    local function gone(context, left)
        local shown = context:getStateMachineParams().shown
        return math.max(0, math.min(shown, shown - left))
    end

    local function show(context)
        local track = context:getTrack(line, slot)
        if (context:isStopped(track)) then
            context:runAnimation("rounds", track, false, PLAY_ONCE_HOLD, 0)
            context:pauseAnimation(track)
        end
        context:setAnimationProgress(track, tally.now + INTO, false)
    end

    function tally.entry(this, context)
        tally.seen = rounds(context)
        tally.shots = 0
        tally.shot = 0
        tally.loading = false
        tally.now = gone(context, tally.seen)
        tally.last = context:getCurrentTimestamp()
        show(context)
    end

    function tally.update(this, context)
        local time = context:getCurrentTimestamp()
        local passed = math.max(0, time - tally.last) / 1000
        tally.last = time
        local left = rounds(context)
        if (left ~= tally.seen) then
            tally.shots = math.max(0, tally.shots - math.max(0, tally.seen - left))
            if (left > tally.seen) then
                tally.shots = 0
                tally.loading = false
            end
            tally.seen = left
        end
        if (time - tally.shot > WAIT * 1000) then
            tally.shots = 0
        end
        if (tally.loading and time > tally.fresh + LATE * 1000) then
            tally.loading = false
        end
        local goal = gone(context, left - tally.shots)
        if (tally.loading and time >= tally.fresh) then
            goal = gone(context, math.max(left, context:getMaxAmmoCount()))
        elseif (tally.loading and tally.drop > 0 and time >= tally.drop and goal > 0) then
            goal = context:getStateMachineParams().shown
        end
        if (tally.now < goal and time - tally.shot < 2 * WAIT * 1000) then
            tally.now = math.min(goal, tally.now + passed / context:getStateMachineParams().spend)
        else
            tally.now = goal
        end
        show(context)
    end

    function tally.transition(this, context, input)
        if (input == INPUT_SHOOT) then
            tally.shots = tally.shots + 1
            tally.shot = context:getCurrentTimestamp()
        elseif (input == INPUT_RELOAD) then
            local param = context:getStateMachineParams()
            local wait = param.fresh_tactical
            tally.drop = 0
            if (rounds(context) <= 0) then
                wait = param.fresh_empty
            elseif (param.drop_tactical) then
                tally.drop = context:getCurrentTimestamp() + param.drop_tactical * 1000
            end
            tally.fresh = context:getCurrentTimestamp() + wait * 1000
            tally.loading = true
        end
    end

    local machine = setmetatable({tally_state = tally}, {__index = base})

    function machine:states()
        local all = base.states(self)
        all[#all + 1] = tally
        return all
    end

    return machine
end

return M
