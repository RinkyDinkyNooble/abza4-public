-- The Sidewinder: TaCZ's default movements; the hand at a longer magazine's foot; empty with a sight on, its slide stands open but level
local base = require("abza_sand_long").on(require("tacz_default_state_machine"), {reload_tactical = true, reload_empty = true})
local caught = base.bolt_caught_states.bolt_caught
local sighted = nil         -- whether the open slide shown is the one under a sight

local function show(context)
    sighted = context:getAttachment("SCOPE") ~= "tacz:empty"
    local track = context:getTrack(base.STATIC_TRACK_LINE, base.BOLT_CAUGHT_TRACK)
    context:runAnimation(sighted and "static_bolt_caught_sight" or "static_bolt_caught", track, false, LOOP, 0)
end

local open = setmetatable({}, {__index = caught})

function open.entry(this, context)
    show(context)
end

function open.update(this, context)
    if (sighted ~= (context:getAttachment("SCOPE") ~= "tacz:empty")) then
        show(context)
    end
    caught.update(this, context)
end

return setmetatable({
    bolt_caught_states = {
        normal = base.bolt_caught_states.normal,
        bolt_caught = open
    }
}, {__index = base})
