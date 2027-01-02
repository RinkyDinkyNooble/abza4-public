-- The Mattock: TaCZ's default movements, and the shells in its hopper's slot
return require("abza_plains_rounds").on(require("tacz_default_state_machine"),
    {used = INPUT_SHOOT, seen = 6, drop = 0.10, land = 0.19, wait = 0.6, pour = 1.0, each = 0.06, fed = 2.9})
