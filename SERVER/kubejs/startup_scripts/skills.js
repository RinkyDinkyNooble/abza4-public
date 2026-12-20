// Class skill trees: TaCZ's own kill event (a bullet's hit that kills) handed to server_scripts/skills.js, on the
// server's side only
ForgeEvents.onEvent('com.tacz.guns.api.event.common.EntityKillByGunEvent', event => {
    if (String(event.getLogicalSide()) != 'SERVER' || !global.abzaSkillKill) return
    global.abzaSkillKill(event.getAttacker(), event.getKilledEntity(), event.getGunId())
})
