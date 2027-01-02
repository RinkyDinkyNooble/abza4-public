-- The rounds that can be seen in Tier 1's magazines, shown by the count: the animation "rounds" stands at one second for each
-- round left, and runs back by a second while one is used. on(base, own) gives a state machine that does it beside everything
-- base does. own, for each gun, its times in seconds:
--   used          the input at which a round leaves the magazine
--   drop, land    after it: when the round begins to go, and when it is gone
--   wait          how long it is counted before the magazine's own count shows it
--   seen          how many rounds the animation tells apart; with more, all of them show
--   pour, each    into a reload with rounds left: when the new ones come, and how long from one to the next
--   pour_empty    the same for a reload from empty, all at once
--   fed           into a reload: from when on the magazine's count alone is shown
local M = {}

function M.on(base, own)
    local line, slot = base.STATIC_TRACK_LINE, base.PRE_PARALLEL_TRACK_1
    local rounds = {seen = 0, waiting = {}, drops = {}, filling = nil, pour = nil}

    local function show(context, left)
        local track = context:getTrack(line, slot)
        if (context:isStopped(track)) then
            context:runAnimation("rounds", track, false, PLAY_ONCE_HOLD, 0)
            context:pauseAnimation(track)
        end
        if (left > own.seen) then
            left = own.seen + (left - math.floor(left))
        end
        context:setAnimationProgress(track, left, false)
    end

    -- the magazine's count, less the rounds it still shows although they are used
    local function left(context)
        return math.max(0, context:getAmmoCount() - #rounds.waiting)
    end

    function rounds.entry(this, context)
        rounds.seen = context:getAmmoCount()
        rounds.waiting, rounds.drops, rounds.filling = {}, {}, nil
        show(context, rounds.seen)
    end

    function rounds.update(this, context)
        local time, count = context:getCurrentTimestamp(), context:getAmmoCount()
        for _ = count, rounds.seen - 1 do
            table.remove(rounds.waiting, 1)
        end
        if (count > rounds.seen) then
            rounds.waiting, rounds.filling = {}, nil
        end
        rounds.seen = count
        while (rounds.waiting[1] and time - rounds.waiting[1] > own.wait * 1000) do
            table.remove(rounds.waiting, 1)
        end
        local shown = left(context)
        while (rounds.drops[1] and time - rounds.drops[1] >= own.land * 1000) do
            table.remove(rounds.drops, 1)
        end
        for _, used in ipairs(rounds.drops) do
            local u = math.max(0, ((time - used) / 1000 - own.drop) / (own.land - own.drop))
            shown = shown + 1 - u * u
        end
        if (rounds.filling) then
            local passed = (time - rounds.filling) / 1000
            if (passed > own.fed) then
                rounds.filling = nil
            elseif (passed >= rounds.pour) then
                local new = own.seen
                if (own.each and count > 0) then
                    new = count + 1 + math.floor((passed - rounds.pour) / own.each)
                end
                shown = math.max(shown, math.min(context:getMaxAmmoCount(), own.seen, new))
            end
        end
        show(context, shown)
    end

    function rounds.transition(this, context, input)
        local time = context:getCurrentTimestamp()
        if (input == own.used and left(context) > 0) then
            table.insert(rounds.waiting, time)
            table.insert(rounds.drops, time)
        elseif (input == INPUT_RELOAD) then
            local some = context:getAmmoCount() > 0 or context:hasBulletInBarrel()
            rounds.pour = some and own.pour or own.pour_empty
            rounds.filling = rounds.pour and time
        elseif (input == INPUT_CANCEL_RELOAD) then
            rounds.filling = nil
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
