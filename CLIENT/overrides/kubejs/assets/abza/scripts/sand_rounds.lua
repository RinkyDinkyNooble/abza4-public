-- The rounds seen on the last army's guns, by the rounds left: the animation "rounds" shows as many of them as its second says.
-- on(base, gun) gives a state machine that does it beside everything base does. gun.most: rounds from which all are seen;
-- gun.late: seconds from a shot to the moment its round is gone; gun.fresh: seconds from the start of a reload with rounds left
-- to the moment the full supply comes into sight, when the gun shows both with the same parts
local WAIT = 0.6        -- seconds a shot is counted before the gun's own count shows it
local CLEAR = 0.5       -- how far past a full second the animation stands

local M = {}

function M.on(base, gun)
    local line, slot = base.STATIC_TRACK_LINE, base.PRE_PARALLEL_TRACK_1
    local rounds = {left = 0, seen = 0, shots = {}, shot = 0, fresh = nil}

    local function show(context, count)
        local track = context:getTrack(line, slot)
        if (context:isStopped(track)) then
            context:runAnimation("rounds", track, false, PLAY_ONCE_HOLD, 0)
            context:pauseAnimation(track)
        end
        context:setAnimationProgress(track, math.max(0, math.min(gun.most, count)) + CLEAR, false)
    end

    local function count_again(left)
        rounds.left = left
        rounds.seen = left
        rounds.shots = {}
    end

    function rounds.entry(this, context)
        rounds.fresh = nil
        count_again(context:getAmmoCount())
        show(context, rounds.left)
    end

    function rounds.update(this, context)
        local time = context:getCurrentTimestamp()
        local left = context:getAmmoCount()
        if (left > rounds.seen or time - rounds.shot > WAIT * 1000) then
            if (left > rounds.seen) then
                rounds.fresh = nil
            end
            count_again(left)
        end
        rounds.seen = left
        while (#rounds.shots > 0 and time - rounds.shots[1] >= gun.late * 1000) do
            table.remove(rounds.shots, 1)
            rounds.left = math.max(0, rounds.left - 1)
        end
        rounds.left = math.min(rounds.left, left + #rounds.shots)
        if (rounds.fresh ~= nil and time > rounds.fresh and context:isStopped(context:getTrack(line, base.MAIN_TRACK))) then
            rounds.fresh = nil
        end
        if (rounds.fresh ~= nil and time >= rounds.fresh) then
            show(context, gun.most)
        else
            show(context, rounds.left)
        end
    end

    function rounds.transition(this, context, input)
        local time = context:getCurrentTimestamp()
        if (input == INPUT_SHOOT) then
            rounds.shots[#rounds.shots + 1] = time
            rounds.shot = time
        elseif (input == INPUT_RELOAD and gun.fresh ~= nil) then
            local empty = context:getAmmoCount() <= 0 and not context:hasBulletInBarrel()
            rounds.fresh = time + (empty and 0 or gun.fresh * 1000)
        end
    end

    local machine = setmetatable({rounds_state = rounds}, {__index = base})

    function machine:states()
        local all = base.states(self)
        all[#all + 1] = rounds
        return all
    end

    return machine
end

return M
