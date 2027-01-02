-- The Pitchfork: TaCZ's movements for a gun with a bolt, and the rounds in its tin
return require("abza_plains_rounds").on(require("tacz_manual_action_state_machine"),
    {used = INPUT_BOLT, seen = 5, drop = 0.40, land = 0.50, wait = 1.5, pour = 1.0, pour_empty = 1.40, fed = 3.3})
