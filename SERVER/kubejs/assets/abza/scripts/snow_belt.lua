-- A belt of rounds that runs out: the animation "belt" stands at the rounds left. on(base) gives a state machine that does it beside everything base does.
-- The animation: in its first second the belt moves on by a round and is full again; then a second for each round that is missing,
-- the first of them with none missing. In each the belt moves on by a round, and is one round shorter at its end.
-- state_machine_param: belt_rounds (those in sight), belt_move (seconds a shot moves the belt), belt_full_tactical and belt_full_empty
-- (seconds into each reload at which the full belt is there).
local STOP = 0.998      -- the end of a move, within its second
local WAIT = 600        -- milliseconds a shot is counted before the magazine's own count shows it
local LONG = 3000       -- milliseconds a reload's full belt is shown before the magazine's own count shows it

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
    local belt = {seen = 0, shots = {}, last = 0, full = nil}

    local function show(context, seconds)
        local track = context:getTrack(line, slot)
        if (context:isStopped(track)) then
            context:runAnimation("belt", track, false, PLAY_ONCE_HOLD, 0)
            context:pauseAnimation(track)
        end
        context:setAnimationProgress(track, seconds, false)
    end

    -- the second at which a belt with this many rounds left starts
    local function start(context, left)
        local most = context:getStateMachineParams().belt_rounds
        if (left > most) then
            return 0
        end
        return 1 + most - math.max(0, left)
    end

    function belt.entry(this, context)
        belt.seen = rounds(context)
        belt.shots = {}
        belt.last = 0
        belt.full = nil
        show(context, start(context, belt.seen))
    end

    function belt.update(this, context)
        local time, left = context:getCurrentTimestamp(), rounds(context)
        if (left > belt.seen) then
            belt.shots = {}
            belt.full = nil
        end
        for i = 1, math.min(#belt.shots, belt.seen - left) do
            table.remove(belt.shots, 1)
        end
        belt.seen = left
        while (belt.shots[1] and time - belt.shots[1] > WAIT) do
            table.remove(belt.shots, 1)
        end
        left = math.max(0, left - #belt.shots)
        if (belt.full and time >= belt.full) then
            left = context:getStateMachineParams().belt_rounds + 1
            if (time > belt.full + LONG) then
                belt.full = nil
            end
        end
        local moved = (time - belt.last) / (context:getStateMachineParams().belt_move * 1000)
        if (moved < 1) then
            show(context, start(context, left + 1) + STOP * math.max(0, moved))
        else
            show(context, start(context, left))
        end
    end

    function belt.transition(this, context, input)
        local time = context:getCurrentTimestamp()
        if (input == INPUT_SHOOT) then
            belt.shots[#belt.shots + 1] = time
            belt.last = time
        elseif (input == INPUT_RELOAD) then
            local params = context:getStateMachineParams()
            if (rounds(context) > 0) then
                belt.full = time + params.belt_full_tactical * 1000
            else
                belt.full = time + params.belt_full_empty * 1000
            end
        end
    end

    local machine = setmetatable({belt_state = belt}, {__index = base})

    function machine:states()
        local all = base.states(self)
        all[#all + 1] = belt
        return all
    end

    return machine
end

return M
